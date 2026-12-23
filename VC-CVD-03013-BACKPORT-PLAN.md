# Backport Plan — VC-CVD-03013 (installer security fix) → `testlink_1_9_20_fixed`

- **Date:** 2026-12-22
- **Source branch:** `2.0.0-20261222-VC-CVD-03013` (commit `4125be802`)
- **Target branch:** `testlink_1_9_20_fixed` (commit `1e60c26d4`)
- **Reference docs (source branch):** `INSTALL_LOCK.md`, `VC-CVD-03013-ATTACK-INSTRUCTIONS.md`, `README.md`

---

## 1. Summary of the fix (what is being backported)

VC-CVD-03013 is an installer security issue (unauthenticated attack via
`install/installNewDB.php`: code injection through `tl_loginpassword` plus
re-installation over a live, configured installation, which drops tables).
The remediation, done in 5 commits on `2.0.0-20261222-VC-CVD-03013`, has two
parts:

**A. `install.lock` mechanism** (commits `d7ca64ebf` + docs):
1. On successful DB install, `install/installNewDB.php` creates
   `install/install.lock` (function `create_install_lock()` in `installUtils.php`).
2. Installer entry points refuse to run when both `config_db.inc.php` and
   `install/install.lock` exist (`exit_if_install_locked()`, HTTP 403 page),
   so a re-run can no longer silently drop tables of a working installation.
3. The application refuses to start (`HTTP 503` page in
   `checkConfiguration()`, `lib/functions/configCheck.php`) while `install/`
   is still present **without** `install.lock`, closing the window in which
   the web installer could be launched while TestLink is running.
4. `write_config_db()` now serializes every value with `var_export()`, so the
   generated `config_db.inc.php` is safe for any value (quotes, backslashes,
   newlines, unicode) — removes injection into the generated config file.

**B. SQL-injection escape in `CREATE USER`** (commit `cbe846e66`):
`_mysql_make_user()` in `install/installUtils.php` now escapes the password
with `$dbhandler->prepare_string()` (`$safePasswd`) and uses it in both the
MySQL and MariaDB `IDENTIFIED BY` clauses, so a quote in the password cannot
break out of the SQL statement.

**C. Tests + docs** (commits `7825ae163`, `6cf7d36c2`, `4125be802`):
regression tests under `install/tests/` and the docs
(`INSTALL_LOCK.md`, attacker runbook, README updates).

### Commits in scope (source branch, old → new)

| # | Commit | Subject |
|---|--------|---------|
| 1 | `d7ca64ebf` | Installer lock: refuse re-run when configured, require finished install to start app |
| 2 | `6cf7d36c2` | Docs: install.lock change report (INSTALL_LOCK.md) |
| 3 | `7825ae163` | Docs: record VulnCheck code-injection PoC verification in INSTALL_LOCK.md |
| 4 | `cbe846e66` | Installer: escape CREATE USER password (remediation #3) + regression test |
| 5 | `4125be802` | Docs+tests: VC-CVD-03013 attacker runbook and live shield-demo harness |

Net change: **11 files, +1235 / −8 lines.**

---

## 2. Why not `git cherry-pick` / `git merge`

The two branches have no common merge base in this repo
(`git merge-base testlink_1_9_20_fixed 2.0.0-20261222-VC-CVD-03013` returns
`2f6a6f4dd` but the 2.0.0 branch is a heavily reworked codebase — AdminLTE 4
UI, different installer layout, `vendor/adodb/adodb-php` vs `lib/adodb5`).
Cherry-picking the range `683ae0da2..4125be802` would drag in unrelated UI
commits. **Strategy: manual backport of the 6 code files, with the exact
diffs from the source branch, adapted where the 1.9.20 file layout differs.**

---

## 3. Per-file backport specification

### 3.1 `install/installUtils.php` — **modify** (core of the fix)

Adapt from source `d331f769a → 14973031c`.

**Change 1 — `_mysql_make_user()` (1.9.20 line ~497, after `$safeLogin = ...`):**

```php
  // Escape the password the same way as the other SQL string values,
  // so a quote in it cannot break out of the CREATE USER ... IDENTIFIED BY clause.
  $safePasswd = $dbhandler->prepare_string($passwd);
```

**Change 2 — same function, MySQL branch (1.9.20 line ~533):**

```php
-      " IDENTIFIED WITH mysql_native_password BY '$passwd' ";
+      " IDENTIFIED WITH mysql_native_password BY '$safePasswd' ";
```

> ⚠️ **Adaptation vs source:** the 2.0.0 branch uses
> `caching_sha2_password`; the 1.9.20 branch uses `mysql_native_password`
> (kept intentionally for MySQL 5.x compatibility, see comment in the
> function). Backport must keep `mysql_native_password` — only the
> `'$passwd'` → `'$safePasswd'` change applies.

**Change 3 — same function, MariaDB branch (1.9.20 line ~538):**

```php
-      " IDENTIFIED  BY '$passwd' ";
+      " IDENTIFIED  BY '$safePasswd' ";
```

**Change 4 — append at end of file (after `important_reminder()`):**
the whole `install.lock` block from the source diff, verbatim:
- `define('TL_INSTALL_LOCK_FILENAME', 'install.lock');`
- `function create_install_lock($install_dir)`
- `function check_install_lock($install_dir)`
- `function exit_if_install_locked($install_dir, $caller)`

(Exact code: `git diff 683ae0da2 4125be802 -- install/installUtils.php`,
hunk `@@ -984,3 +988,90 @@`. No adaptation needed — it only uses
`file_put_contents`, `chmod`, `date()`, `htmlspecialchars()`,
`dirname()`/`is_file()`.)

---

### 3.2 `install/index.php` — **modify**

Insert after the header doc-comment, before `if(!isset($tlCfg))` (1.9.20
line ~12):

```php
require_once('installUtils.php');
// Refuse to run the installer when the installation is finished and locked.
// See check_install_lock() on installUtils.php.
exit_if_install_locked(__DIR__, 'install');
```

No conflict: 1.9.20 `install/index.php` header matches the 2.0.0 pre-image
identically.

> Note: `installStart.php` / `installDbInput.php` / `installCheck.php` are
> only reachable through the index → intro → newDB flow, so the three lock
> guards (index, intro, newDB) cover every entry point, same as on 2.0.0.
> The only other PHP under `install/` is `install/util/sysinfo.php`
> (sysinfo helper, no DB writes, not an install step) — left unguarded,
> consistent with the source branch.

---

### 3.3 `install/installIntro.php` — **modify**

Insert after the header doc-comment, before `session_start();` (1.9.20
line ~16):

```php
require_once('installUtils.php');
exit_if_install_locked(__DIR__, 'installIntro.php');
```

No conflict.

---

### 3.4 `install/installNewDB.php` — **modify** (3 changes)

**Change 1 — after the `session_start()` guard (1.9.20 line ~38, before
`// catch DB input data`):**

```php
// Refuse to re-run the database installation on a finished, locked
// installation (see check_install_lock() on installUtils.php).
exit_if_install_locked(dirname(__FILE__), 'installNewDB.php');
```

**Change 2 — after the `write_config_db()` success check, before
`manual_operations($db_type);` (1.9.20 line ~555):**

```php
// Mark the installation as finished: with install.lock present the
// installer refuses to run again, and the application is allowed to start.
create_install_lock(dirname(__FILE__));
```

**Change 3 — `write_config_db()`, the 6 `define(...)` lines (1.9.20 lines
~619-624), replace string-concatenation with `var_export()`:**

```php
-  $configString .= "define('DB_TYPE', '" . $db_type . "');\n";
-  $configString .= "define('DB_USER', '" . $db_login . "');\n";
-  $configString .= "define('DB_PASS', '" . $db_passwd . "');\n";
-  $configString .= "define('DB_HOST', '" . $db_host . "');\n";
-  $configString .= "define('DB_NAME', '" . $db_name . "');\n";
-  $configString .= "define('DB_TABLE_PREFIX', '" . $db_table_prefix . "');\n";
+  // Every value is serialized with var_export() so the generated file is safe
+  // for any value (quotes, backslashes, newlines, unicode, ...). var_export()
+  // always produces a valid PHP literal, no manual escaping needed.
+  $configString .= "define('DB_TYPE', " . var_export($db_type, true) . ");\n";
+  $configString .= "define('DB_USER', " . var_export($db_login, true) . ");\n";
+  $configString .= "define('DB_PASS', " . var_export($db_passwd, true) . ");\n";
+  $configString .= "define('DB_HOST', " . var_export($db_host, true) . ");\n";
+  $configString .= "define('DB_NAME', " . var_export($db_name, true) . ");\n";
+  $configString .= "define('DB_TABLE_PREFIX', " . var_export($db_table_prefix, true) . ");\n";
```

No conflict (identical pre-image in both branches).

---

### 3.5 `lib/functions/configCheck.php` — **modify**

In `checkConfiguration()` (1.9.20 line ~124-132), insert after the
`config_db.inc.php` missing-file redirect block, before the closing `}`:

```php
  // The database is configured, but the install/ directory is still present
  // without install.lock: the installation is not finished/locked. Refuse to
  // start the application until an administrator either deletes the whole
  // install/ directory or creates install/install.lock (the installer creates
  // it automatically on success). This closes the time window in which the
  // installer could be launched and drop tables.
  $tl_install_dir = dirname(__FILE__) . '/../../install';
  if (is_file($tl_install_dir . '/index.php')
      && !is_file($tl_install_dir . '/install.lock')) {
    header('HTTP/1.1 503 Service Unavailable');
    echo '<html><head><title>TestLink - Installation not finished</title></head><body>';
    ... (verbatim from source diff, hunk @@ -116,6 +116,34 @@)
    exit();
  }
```

No conflict: 1.9.20 `checkConfiguration()` body matches the 2.0.0 pre-image
(`clearstatcache(); $file_to_check = "config_db.inc.php"; ...`).

---

### 3.6 `README.md` — **modify** (2 inserts, exact anchors verified)

**Insert A** — after the "or similar URL and follow instructions." paragraph
(1.9.20 line ~249, before "Check Installation manual..."), the
`install.lock` explanation block from the 2.0.0 README (verbatim from
`git diff 683ae0da2 4125be802 -- README.md`).

**Insert B** — at the top of section `## 5. Upgrade and Migration`
(1.9.20 line ~253, before "When accessing Installer page you will find only
the **new installation** option."), the "If your installation is **locked**"
paragraph (verbatim from the same diff).

---

### 3.7 New files — **add**

| File | Source | Adaptation for 1.9.20 |
|------|--------|----------------------|
| `install/tests/verify_mysql_make_user_escape.php` | `cbe846e66` | **Must adapt:** line 72 `require_once($root . '/vendor/adodb/adodb-php/adodb.inc.php')` → `$root . '/lib/adodb5/adodb.inc.php'` (1.9.20 has no `vendor/adodb/adodb-php`; adodb lives in `lib/adodb5/`). Also check `lib/functions/database.class.php` bootstrap requirements in 1.9.20 (it may need `config.inc.php` / `$tlCfg` defined — run the script and fix the require order if it fatals). |
| `install/tests/check_leftover.php` | `4125be802` | Check same adodb path reference; otherwise verbatim. |
| `install/tests/vc_cvd_03013_attack.php` | `4125be802` | Same adodb path check (line 260, conditional require for the DB-verify phase). This is a live-HTTP harness (`--base-url`), intended to run against a deployed test instance; copy verbatim with the path fix. |
| `INSTALL_LOCK.md` | source branch tip | Verbatim change report (documents the lock, state table, verification). |
| `VC-CVD-03013-ATTACK-INSTRUCTIONS.md` | source branch tip | Optional: attacker runbook kept for security reference (matches how the source branch keeps it). Include for parity. |

> `install/tests/` does **not** exist in 1.9.20 — create the directory.

---

## 4. Backport procedure

1. **Pre-flight (on `testlink_1_9_20_fixed`, clean tree for the 6 code files):**
   - `git status` — note the currently modified files; do NOT stage the
     83 unrelated modified files. Work on a copy or stage per-file with
     `git checkout -- <file>` only for files we touch (after verifying no
     local edits matter there).
2. **Apply code changes** in this order (each a logical unit):
   1. `install/installUtils.php` (§3.1) — escape + lock functions
   2. `install/index.php`, `install/installIntro.php`, `install/installNewDB.php` (§3.2-3.4) — guards + lock creation + `var_export`
   3. `lib/functions/configCheck.php` (§3.5) — 503 gate
   4. `README.md` (§3.6)
   5. New files (§3.7) with adodb path adaptation
3. **Commit granularity (mirror source, adapted):**
   - Commit 1: `Installer lock: refuse re-run when configured, require finished install to start app (backport from 2.0.0-20261222-VC-CVD-03013, VC-CVD-03013)` — files: `installUtils.php`, `index.php`, `installIntro.php`, `installNewDB.php`, `configCheck.php`, `README.md`
   - Commit 2: `Docs: install.lock change report (INSTALL_LOCK.md) (backport, VC-CVD-03013)` — `INSTALL_LOCK.md`, `VC-CVD-03013-ATTACK-INSTRUCTIONS.md`
   - Commit 3: `Installer: escape CREATE USER password (backport, VC-CVD-03013)` — already in commit 1's `installUtils.php` if applied there; otherwise split. **Recommendation:** put the `_mysql_make_user` escape in commit 1 (it is part of the same function the lock tests exercise) OR keep the source ordering by doing the escape as its own commit first. Either is acceptable; keep commit messages referencing `VC-CVD-03013`.
   - Commit 4: `Tests: VC-CVD-03013 regression + live shield demo (backport, VC-CVD-03013)` — `install/tests/*`
4. **Static verification:**
   - `php -l` on all 6 modified PHP files.
   - `git diff` review against §3 specs (hunk-for-hunk).
5. **Functional verification** (see §5).
6. **Tag/label** the resulting commit range for release notes:
   "Security: installer lock + SQL/config injection fixes (VC-CVD-03013),
   backported from 2.0.0."

## 5. Verification plan

**Unit (no DB needed):**
- `php -l install/installUtils.php install/index.php install/installIntro.php install/installNewDB.php lib/functions/configCheck.php`
- Smoke: in a scratch copy of the repo, run
  `php -r "require 'install/installUtils.php'; var_dump(check_install_lock(__DIR__.'/install'));"`
  and confirm `exit_if_install_locked` does nothing without `config_db.inc.php` + `install.lock`.

**Regression (MySQL available):**
- `php install/tests/verify_mysql_make_user_escape.php --db-host ... --admin-user ... --admin-pass ... --db-name ...`
  (after adodb path adaptation). Must show `status_ok=true` with a hostile
  password (e.g. `p@ss'$(malicious)`) and the created user must exist with
  that literal password.

**Behavioral (local web server, e.g. Apache vhost pointing at the repo):**
1. Fresh install with installer → succeeds, `install/install.lock` exists,
   generated `config_db.inc.php` uses `var_export` form.
2. `GET install/index.php` → **403** "TestLink Installer - Locked".
3. `POST install/installNewDB.php` (fresh-install payload, hostile
   `tl_loginpassword`) → **403**, no SQL executed, tables intact
   (verify with `SELECT COUNT(*)` on a couple of tables before/after, or via
   `install/tests/vc_cvd_03013_attack.php --base-url http://127.0.0.1/...`
   which automates S1/S1b/S1c/S2 checks).
4. Delete `install/install.lock` → `GET index.php` (app) → **503**
   "Installation not finished" page.
5. Re-create empty `install/install.lock` (or delete `install/`) → app starts
   normally; installer refused again.
6. Delete `config_db.inc.php` → app redirects to `./install/index.php` and
   installer runs (normal first-install path still works end-to-end).

**Upgrade-path sanity (important for 1.9.20 users):**
- Existing 1.9.x install, no `install.lock`, `install/` present: app will
  now return **503** until the admin creates `install/install.lock` or deletes
  `install/`. This is the intended behavior (same as 2.0.0) and must be
  called out in the release notes/CHANGELOG for this branch.

## 6. Risks & open points

| # | Item | Mitigation |
|---|------|-----------|
| R1 | 1.9.20 keeps `mysql_native_password` (MySQL 5.x compat) while 2.0.0 uses `caching_sha2_password` | Keep `mysql_native_password`; backport only the `$safePasswd` change. Flag to security team that 1.9.20 users stay on the legacy plugin (out of scope for VC-CVD-03013). |
| R2 | Existing 1.9.20 installations break with 503 until locked/`install/` removed | Documented behavior (matches 2.0.0); note in CHANGELOG. Admin action: `touch install/install.lock` or delete `install/`. |
| R3 | Test files hardcode `vendor/adodb/adodb-php/adodb.inc.php` (2.0.0 layout) | Adapt to `lib/adodb5/adodb.inc.php`; verify `database.class.php` bootstraps in CLI context on 1.9.20. |
| R4 | `write_config_db` `var_export` output changes the look of generated `config_db.inc.php` (e.g. `'mysql'` still single-quoted, but multi-line values change) | Cosmetic only; still valid PHP. No upgrade script depends on parsing the generated file format (installer only writes it). |
| R5 | `checkConfiguration()` 503 also affects API consumers hitting `index.php` while `install/` is present without lock | Same as R2; expected security behavior. |
| R6 | Branch already has 83 modified/untracked files | Stage only the backport files; commit per §4.3. |

## 7. Out of scope

- Any AdminLTE4/UI commits from the 2.0.0 branch.
- `caching_sha2_password` migration on 1.9.20 (see R1).
- Hardening of other installer input fields (e.g. `tl_loginname` host part)
  beyond what the source branch changed — keep parity with
  `2.0.0-20261222-VC-CVD-03013`.
