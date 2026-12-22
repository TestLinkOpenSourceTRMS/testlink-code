<?php
// Regression test: CREATE USER password-escape (installer, MySQL/MariaDB).
//
// Background
// ----------
// install/installUtils.php :: _mysql_make_user() previously embedded the
// admin-supplied $passwd raw into:
//
//     CREATE USER '<login>' @'<host>' IDENTIFIED BY '<passwd>'
//
// A password containing a single quote (e.g. pwn'); --) would break out of
// the string literal and inject SQL. The fix escapes the password with the
// same ADODB prepare_string() helper used for the other values.
//
// What this test proves (against a LIVE MySQL/MariaDB server)
// -----------------------------------------------------------
// 1. The REAL _mysql_make_user() is called with a hostile password that
//    contains a single quote, a comment sequence, and a trailing token.
// 2. The user is created and can authenticate with the LITERAL password
//    string (i.e. the quote did not break out of the clause).
// 3. The user CANNOT authenticate with the pre-quote fragment (i.e. the
//    breakout interpretation was not accepted by the server).
// 4. The test user is dropped again (idempotent).
//
// Usage (from repository root, PHP 8, mysqli extension):
//   php install/tests/verify_mysql_make_user_escape.php \
//        --host 127.0.0.1 --port 3307 \
//        --admin-user root --admin-pass secret \
//        --test-db testlink20
//
// If config.inc.php is reachable from CWD, the test falls back to its
// DB_HOST / DB_USER / DB_PASS / DB_NAME / DB_TYPE constants.
//
// Exit code 0 = PASS, 1 = FAIL, 2 = environment/bad-args error.
error_reporting(E_ALL & ~E_DEPRECATED);

// --- arg parsing -------------------------------------------------------------
$opts = getopt('h:p:u:P:d:', ['host:','port:','admin-user:','admin-pass:','test-db:']);
$host = $opts['h'] ?? ($opts['host'] ?? null);
$port = $opts['p'] ?? ($opts['port'] ?? null);
$admin_user  = $opts['u'] ?? ($opts['admin-user'] ?? null);
$admin_pass  = $opts['P'] ?? ($opts['admin-pass'] ?? null);
$test_db     = $opts['d'] ?? ($opts['test-db'] ?? null);

// --- fallback to config.inc.php -----------------------------------------------
$root = dirname(__DIR__, 2);
chdir($root);
set_include_path(get_include_path() . ';' . $root . '/cfg' . ';' . $root . '/vendor/adodb/adodb-php');

if ($host === null || $admin_user === null || $admin_pass === null || $test_db === null) {
  $cfg = $root . '/config.inc.php';
  if (file_exists($cfg)) {
    include_once $cfg;
    if ($host === null)       { $host = defined('DB_HOST') ? DB_HOST : null; }
    if ($port === null)        { $port = defined('DB_PORT') ? DB_PORT : null; }
    if ($admin_user === null)  { $admin_user = defined('DB_USER') ? DB_USER : null; }
    if ($admin_pass === null)  { $admin_pass = defined('DB_PASS') ? DB_PASS : null; }
    if ($test_db === null)     { $test_db = defined('DB_NAME') ? DB_NAME : null; }
  }
}
foreach (['host' => $host, 'admin_user' => $admin_user, 'admin_pass' => $admin_pass, 'test_db' => $test_db] as $k => $v) {
  if ($v === null || $v === false) {
    fwrite(STDERR, "FAIL: missing --$k (and no config.inc.php fallback)\n");
    exit(2);
  }
}
$port = (int) $port;

// --- bootstrap the real code under test --------------------------------------
global $tlCfg;
$tlCfg = new stdClass(); // const.inc.php assigns $tlCfg->*
require_once($root . '/vendor/adodb/adodb-php/adodb.inc.php');
require_once($root . '/lib/functions/database.class.php');
require_once($root . '/install/installUtils.php');

// --- hostile password ---------------------------------------------------------
// Contains: single quote, close-paren, semicolon, double-dash comment.
$login  = 'escapetest' . substr(md5(uniqid('', true)), 0, 6);
$passwd = "pwn'); --";
$fragment = 'pwn'; // the part before the injected quote

function connectMysqli($host, $port, $user, $pass) {
  // Returns true if the (user, pass) pair authenticates, false otherwise.
  // NOTE: mysqli runs in warning mode here (real_connect returns false
  // on auth failure instead of throwing), so the return value is authoritative.
  $m = @mysqli_init();
  $ok = @mysqli_real_connect($m, $host, $user, $pass, '', $port);
  @mysqli_close($m);
  return (bool) $ok;
}

// --- idempotent pre-clean ------------------------------------------------------
$preOk = connectMysqli($host, $port, $admin_user, $admin_pass);
if (!$preOk) { fwrite(STDERR, "FAIL: cannot connect as admin\n"); exit(2); }
$pre = @mysqli_init();
@mysqli_real_connect($pre, $host, $admin_user, $admin_pass, '', $port);
foreach (['localhost', '127.0.0.1', '%'] as $h) {
  @mysqli_query($pre, "DROP USER IF EXISTS '$login'@'$h'");
}
@mysqli_close($pre);

// --- call the REAL _mysql_make_user() ------------------------------------------
// The wizard connects to the server and picks the driver from $dbtype.
$adminConnectHost = str_contains($host, ':') ? $host : "$host:$port";
$db = new database('mysql');
$res = $db->connect(false, $adminConnectHost, $admin_user, $admin_pass, 'mysql');
if (($res['status'] ?? 0) != 1) {
  fwrite(STDERR, "FAIL: admin connect via ADODB: " . ($db->error_msg() ?? 'unknown') . "\n");
  exit(2);
}

echo "[*] login  = $login\n";
echo "[*] passwd = " . var_export($passwd, true) . "\n";
echo "[*] Calling real _mysql_make_user()...\n";

$op = _mysql_make_user($db, 'localhost', $test_db, $login, $passwd);
$db->close();

if (empty($op->status_ok)) {
  fwrite(STDERR, "FAIL: _mysql_make_user() => " . var_export($op->msg, true) . "\n");
  exit(1);
}
echo "[*] _mysql_make_user() => status_ok=true msg=" . var_export($op->msg, true) . "\n";

// --- functional auth assertions -----------------------------------------------
$okLiteral  = connectMysqli('127.0.0.1', $port, $login, $passwd);
$okBreakout = connectMysqli('127.0.0.1', $port, $login, $fragment);

echo "[*] auth with LITERAL password   : " . ($okLiteral ? 'YES (escaping correct)' : 'NO (BAD)') . "\n";
echo "[*] auth with broken-out fragment: " . ($okBreakout ? 'YES (BAD - breakout worked)' : 'no (good)') . "\n";

// --- cleanup -------------------------------------------------------------------
if (connectMysqli($host, $port, $admin_user, $admin_pass)) {
  $post = @mysqli_init();
  @mysqli_real_connect($post, $host, $admin_user, $admin_pass, '', $port);
  foreach (['localhost', '127.0.0.1', '%'] as $h) {
    @mysqli_query($post, "DROP USER IF EXISTS '$login'@'$h'");
  }
  @mysqli_close($post);
}
echo "[*] cleaned up $login\n";

$pass = ($okLiteral && !$okBreakout);
echo $pass ? "RESULT: PASS - CREATE USER password escaped correctly\n"
           : "RESULT: FAIL\n";
exit($pass ? 0 : 1);
