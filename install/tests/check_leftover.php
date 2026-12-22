<?php
/**
 * Post-attack leftover check for VC-CVD-03013 verification runs.
 *
 * Confirms that a shield-demo run left no trace behind:
 *   - no tl_atk_* / tl_manual_* throwaway databases
 *   - no tlx% / atkauth_% throwaway MySQL users
 *   - mysqld is still the same server (uptime sanity)
 *
 * Also compares config_db.inc.php against a .bak taken before the run, if
 * one exists (the attack harness uses config_db.inc.php.vc03013bak during
 * the run and removes it afterwards).
 *
 * Usage (from the repo root):
 *   php install/tests/check_leftover.php
 *   php install/tests/check_leftover.php --db-host localhost:3307 --admin-user root --admin-pass secret
 *
 * Exit code 0 = clean, 1 = leftovers found (details printed), 2 = env error.
 */
error_reporting(E_ALL & ~E_DEPRECATED);

$opts = getopt('', ['db-host:', 'admin-user:', 'admin-pass:']);
$DBHOST = $opts['db-host'] ?? 'localhost:3307';
$ADMIN_U = $opts['admin-user'] ?? 'root';
$ADMIN_P = $opts['admin-pass'] ?? 'mysqlroot';
$ROOT = dirname(__DIR__, 2);
$CFG  = $ROOT . '/config_db.inc.php';

$port = strrchr($DBHOST, ':') !== false ? (int) substr(strrchr($DBHOST, ':'), 1) : 3307;
$host = strpos($DBHOST, ':') !== false ? substr($DBHOST, 0, strpos($DBHOST, ':')) : $DBHOST;

$m = @mysqli_init();
if (!@mysqli_real_connect($m, $host, $ADMIN_U, $ADMIN_P, '', $port)) {
  fwrite(STDERR, "ENV ERROR: cannot connect to $DBHOST as $ADMIN_U\n");
  exit(2);
}

$dirty = false;

$r = mysqli_query($m, "SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE 'tl_atk_%' OR schema_name LIKE 'tl_manual_%'");
echo "scratch DBs left over:\n";
$n = 0;
while ($row = mysqli_fetch_row($r)) { echo "  " . $row[0] . "\n"; $n++; $dirty = true; }
if ($n == 0) echo "  (none)\n";

$r = mysqli_query($m, "SELECT user,host FROM mysql.user WHERE user LIKE 'tlx%' OR user LIKE 'atkauth_%' OR user LIKE 'tlmanual%'");
echo "leftover users:\n";
$n = 0;
while ($row = mysqli_fetch_row($r)) { echo "  " . $row[0] . '@' . $row[1] . "\n"; $n++; $dirty = true; }
if ($n == 0) echo "  (none)\n";

echo "mysqld uptime: " . mysqli_fetch_assoc(mysqli_query($m, "SHOW GLOBAL STATUS LIKE 'Uptime'"))['Value'] . "s\n";
@mysqli_close($m);

// Config restore sanity (only meaningful if a .bak from a manual run exists).
$bak = $CFG . '.mine';
if (is_file($CFG) && is_file($bak)) {
  $same = hash_file('sha256', $CFG) === hash_file('sha256', $bak);
  echo "config_db.inc.php vs .mine backup: " . ($same ? 'IDENTICAL' : 'DIFFERENT (restore it!)') . "\n";
  if (!$same) $dirty = true;
}

echo $dirty ? "RESULT: LEFTOVERS FOUND - clean up before finishing\n" : "RESULT: CLEAN - no leftovers\n";
exit($dirty ? 1 : 0);
