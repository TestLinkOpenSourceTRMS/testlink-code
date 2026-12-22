# Install Lock (`install.lock`) — Change Report

**Commit:** `d7ca64ebf` (Installer lock: refuse re-run when configured, require finished install to start app)
**Date:** 2026-12-22
**Status:** Implemented, tested (17/17 harness checks), documented in `README.md`

## Problem

After a successful installation, `config_db.inc.php` exists but the whole
`install/` directory is usually left on the web server (the README SECURITY
section only *suggests* deleting it). Two consequences:

1. Anyone who opens `install/index.php` can re-run the installer. The web
   installer only performs a **new installation**, which **drops all tables**
   and re-creates the schema: data loss on a running system.
2. There was no machine-readable signal that "this installation is finished",
   so the application could not tell a configured-but-uninstalled state from a
   fully installed one.

## Changes done

| File | Change |
|---|---|
| `install/installUtils.php` | New helpers (appended at end of file): `TL_INSTALL_LOCK_FILENAME` constant; `create_install_lock($install_dir)` writes `install/install.lock` with a timestamp (best effort, `0644`); `check_install_lock($install_dir)` is true only when `config_db.inc.php` **and** `install/install.lock` both exist; `exit_if_install_locked($install_dir, $caller)` prints a 403 "TestLink Installer - Locked" page and exits. File is a pure function file, safe to `require` first. |
| `install/installNewDB.php` | (a) Guard `exit_if_install_locked(dirname(__FILE__), ...)` right after `session_start()`, **before any database operation**. (b) `create_install_lock(dirname(__FILE__))` on the **success path only** — placed after the config-write result check; every failure path (15 `die()`/`close_html_and_exit()` points) exits before it, so a failed install never locks. (c) Pre-existing in this commit: `write_config_db()` now serializes every value with `var_export()` so any DB value (quotes, backslashes, unicode) is safe in the generated file. |
| `install/index.php` | Guard as first executable statement (after `require_once('installUtils.php')`). |
| `install/installIntro.php` | Same guard, before `session_start()` — covers the `installIntro.php?type=new` entry point. |
| `lib/functions/configCheck.php` | `checkConfiguration()` extended: after the existing "no `config_db.inc.php` → redirect to installer" check, it now refuses to start (HTTP 503) when `install/index.php` exists **without** `install/install.lock`. Applies to all app entry points that call it: `index.php`, `login.php`, `ltx.php`, `linkto.php`, `microsoftoauth.php`. |
| `README.md` | Install procedure step 3: documents lock creation, both protections, and "delete the whole `install/` directory after a successful installation". Upgrade & Migration section: documents the locked-installer page and that the web installer only does a table-dropping new installation. |

### State table (result of each check)

| `config_db.inc.php` | `install/` present | `install.lock` | Installer (`install/index.php` …) | App (`checkConfiguration()`) |
|---|---|---|---|---|
| – | – | – | — (not configured, runs) | Redirects to installer (baseline, unchanged) |
| yes | yes | **no** | **Runs** (admin must finish it) | **Refuses to start (503)** "Installation not finished" |
| yes | yes | **yes** | **Refuses (403)** "TestLink Installer - Locked" | Starts normally |
| yes | no | – | (not reachable) | Starts normally (README-recommended final state) |

### Lock file content (written by the installer)

```
TestLink installer finished on <W3C timestamp>
This file marks the installation as locked: the installer will not run again
and the application is allowed to start. Delete it to unlock the installer,
or delete the whole install/ directory.
```

## How it works

```
                         successful install
   installer ────────────────────────────────────► creates install/install.lock
       │                                            + config_db.inc.php
       │  (locked state: config_db.inc.php AND install.lock)
       ▼
   403 "TestLink Installer - Locked"  ◄── guard at top of index.php,
       (exit before any SQL)                  installIntro.php, installNewDB.php
                                             (delete install.lock to re-run;
                                              fresh DB only!)

   app start (index.php / login.php / ltx.php / linkto.php / microsoftoauth.php)
       │
       ▼
   checkConfiguration()
       │
       ├─ no config_db.inc.php            → redirect to ./install/index.php  (unchanged)
       ├─ config + install/ WITHOUT lock  → 503 "Installation not finished"
       │                                      (run installer to completion,
       │                                       delete install/, or create lock)
       └─ config + (no install/ OR lock)   → continue, app starts
```

The two checks are complementary and close the gap between them:

- **Before the app starts:** an admin who finished the DB install but deleted
  `config_db.inc.php`, or a half-configured install, is caught by the new
  503 check — the installer cannot be launched from the web while the app is
  supposed to be serving, because the app itself refuses to serve.
- **While the app runs:** a finished installation (config + lock) rejects the
  installer with 403 before any SQL executes, so an accidental
  `install/index.php` visit cannot drop tables.

### Why the lock requires *both* files

`config_db.inc.php` alone means "configured" — a re-install may still be
legitimate (e.g. fresh database, admin deleted the lock intentionally).
`install.lock` alone means "installer once ran successfully" but says nothing
about the current configuration. The combination unambiguously means
"configured **and** finished", which is the only state where re-running the
table-dropping installer is almost certainly a mistake.

### Why the lock is created only on the success path

`installNewDB.php` has 15 early-exit points (validation failures, connection
errors, SQL failures, config-write failure at line 554). The lock call sits
after the config-write success branch, so no failure can lock the
installation and strand the admin; a failed run simply leaves the system
unlocked and retryable.

## Open points / limitations

1. **Existing installations are affected on first start.** Any deployment
   where `install/` was left in place (and which predates this change, so no
   `install.lock` exists) will now show the 503 "Installation not finished"
   page until an administrator either deletes `install/` (recommended,
   already suggested by README SECURITY) or creates `install/install.lock`.
   This is intentional, but upgrade notes for existing users should mention it.
2. **Not a security boundary against a hostile admin.** The lock is a guard
   against *accidental* re-installation. Someone with write access to the web
   root can delete `install.lock` (or `install/` itself), or edit the PHP
   files. The real protection remains: delete `install/` entirely, and keep
   `config_db.inc.php` read-only as the README already suggests.
3. **No lock handling for the SQL-migration upgrade path.** Upgrades in this
   release are done with the migration SQL scripts in `install/sql/alter_tables/`
   per the README (the web installer offers no *Upgrade Database* option in
   2.0). Those runs never create or check the lock; the README upgrade section
   now warns that re-running the *web* installer drops all tables.
4. **Messages are English-only.** The 403 and 503 pages are hardcoded
   English HTML (no language pack), consistent with the rest of the
   installer, but not translated.
5. **Test harness is not committed.** `pw-work/test_install_lock.php` (17
   checks, runs each state in a subprocess) lives in the untracked
   `pw-work/` working directory. If permanent regression coverage is wanted,
   it should be adapted to the project's test setup and committed.
6. **Untracked scratch files left in the tree** (pre-existing, unrelated):
   `git-branch-dates.sh`, `lib/functions/_probe_adodb.php`,
   `pw-work/patch_install_lock.php`, `pw-work/patch_readme_lock.php`.
7. **`install.lock` is created with `@file_put_contents` (best effort).**
   If the web server user cannot write into `install/`, the installation
   succeeds but the lock is silently missing; the next app start then shows
   the 503 page, which guides the admin to create it manually. A warning on
   the success page (e.g. via `important_reminder()`) could be added if this
   proves frequent.

## Verification performed

- `php -l` clean on all 5 modified PHP files.
- Patch anchors asserted exactly-once before applying (no CRLF mismatches).
- Exit-path audit of `installNewDB.php`: all 15 failure exits precede the lock
  creation (success exit at line 583 is after it, as intended).
- 17-check subprocess harness (states A–H above plus repo-hygiene checks):
  **17 passed, 0 failed**. It also caught and led to the fix of a path bug in
  the app-side check (`../install` → `../../install`, since
  `configCheck.php` lives in `lib/functions/`).
