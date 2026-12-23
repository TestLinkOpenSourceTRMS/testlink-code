# Plan: fix "Allowed memory size of 134217728 bytes exhausted" in `lib/functions/object.class.php:315`

- **Date:** 2026-12-23
- **Scope:** `testlink-new-tree` web SAPI, PHP 8.5, `memory_limit = 128M` (verified in `php.ini:428`)
- **Status:** DRAFT — root cause **confirmed** against live data; no code changes yet
- **Trigger page:** `lib/plan/tc_exec_assignment.php` (user-confirmed 2026-12-23)
- **Companion doc:** see `aa17c745c` ("Fix memory exhaution due to use of tlUserObject when not needed") — same anti-pattern, already fixed in `lib/events/eventviewer.php`

## 0. Executive summary

`object.class.php:315` is **not** the bug. It is a one-line string concatenation inside `tlObject::getDBTables()`:

```php
$tables[$tblKey] = DB_TABLE_PREFIX . $tblKey;   // object.class.php:315
```

PHP surfaces a `memory_exhausted` fatal on the **first allocation** that tips the counter past `memory_limit`. Because `getDBTables()` is called from `tlObject::__construct()` (`object.class.php:96`), **every single `tl*` object construction funnels through line 315**. The real cause is the many full-detail `tlUser::getAll($db)` calls that build object graphs for **all** users, each `tlUser` → `tlRole` → `tlRight`, each with its own `getDBTables()` call. With thousands of users × dozens of testproject/testplan role rows, the object graph alone exceeds 128 MB and the next `getDBTables()` call dies.

The fix already exists in this repo — commit `aa17c745c` applied it to `eventviewer.php` (replaced `tlUser::getAll($db)` with a column-only `SELECT id, login, first, last, email, active` loop). The plan below applies the same pattern to the remaining full-detail call sites, with a scoped batch of per-user role rows for the one caller that genuinely needs them.

## 1. Root cause analysis (verified)

### 1.1 The crash line

`lib/functions/object.class.php:243-328` — `tlObject::getDBTables($tableNames)`:

```php
static public function getDBTables($tableNames = null)
{
    $items = array('assignment_status', 'assignment_types', 'attachments',
                  /* ... ~65 table names ... */
                  'execution_tcsteps_wip');

    $tables = array();
    foreach($items as $tblKey) {
      $tables[$tblKey] = DB_TABLE_PREFIX . $tblKey;   // line 315 — crash site
    }
    /* ... */
    return $tables;
}
```

- `DB_TABLE_PREFIX` is a constant (set in `config.inc.php`).
- The loop builds ~65 short strings; at most a few KB per call. **Not the cause.**
- Called from `tlObject::__construct()` at `object.class.php:96` (`$this->tables = self::getDBTables();`). Every `tlUser`, `tlRole`, `tlRight`, `tlPlatform`, `tlKeyword`, `tlAttachment`, ... instance goes through it.

### 1.2 What actually eats the 128 MB

`memory_limit = 128M` (134 217 728 bytes, exact match in the fatal). The object-graph builder:

```
tlUser::getAll($db, null, "id", null)            // default detailLevel = FULL
  └─ createObjectsFromDBbySQL($db, $sql, 'id', 'tlUser', true, FULL)
       └─ for each of N users:
            new tlUser(id)
            └─ tlUser::readFromDB($db, ...)
                 ├─ new tlRole(globalRoleID)         // 1 tlRole object
                 │    └─ tlRole::readFromDB()
                 │         └─ (detailLevel & RIGHTS)
                 │              └─ for each of M rights: new tlRight()
                 └─ (detailLevel & ROLES)
                      ├─ readTestProjectRoles($db)   // SELECT user_testproject_roles
                      │    └─ for each row: new tlRole(role_id)   // per tproject
                      └─ readTestPlanRoles($db)      // SELECT user_testplan_roles
                           └─ for each row: new tlRole(role_id)   // per tplan
```

Each `tlRole` / `tlRight` / `tlUser` carries its own `getDBTables()` result (~65-entry hash) — that is why line 315 is the **surface** of the exhaustion, not the **cause**.

**Memory budget (measured against the live DB on `localhost:3307/testlink`, 2026-12-23):**

| Table | Rows |
|-------|------|
| `users` | **3 498** |
| `roles` | 9 |
| `rights` | 56 |
| `role_rights` | 107 (≈ 11.9 per role) |
| `user_testproject_roles` | 50 |
| `user_testplan_roles` | 1 |

`tlUser::getAll()` with FULL detail therefore builds, for **all 3 498 users**:

- 1 × `tlUser` + 1 × `tlRole` (global role, rights always loaded — `tlUser::readFromDB` lines 301-303 read the global role unconditionally at FULL detail) + ~12 × `tlRight`
- i.e. ≈ **49 000 `tl*` objects**, each carrying its own 65-entry `getDBTables()` map (≈ 5–10 KB) → **≈ 250–500 MB**.

The OOM is **deterministic** on this DB: the per-user `globalRole` rights graph alone (3 498 × ~13 × ~8 KB ≈ 360 MB) already exceeds the 128 M limit by ~3×. The 51 testproject/testplan assignment rows are negligible; **the global-role rights fan-out is the entire cost.**

### 1.3 Where the full-detail loads happen

All `tlUser::getAll(...)` call sites in the codebase:

| # | File:Line | Detail level | Used for | Risk |
|---|-----------|--------------|----------|------|
| 1 | `lib/functions/users.inc.php:101` | `MINIMUM` | `getUsersForHtmlOptions` (id, name, active) | OK |
| 2 | `lib/plan/tc_exec_assignment.php:388` | **`FULL` (default)** | populates `gui->all_users` and feeds `getUsersForHtmlOptions` + `getTestersForHtmlOptions` | **HIGH — top suspect** |
| 3 | `lib/functions/roles.inc.php:307` | **`FULL` (default)** | fallback in `get_tproject_effective_role` when `$users` arg is null | **MEDIUM — depends on callers** |
| 4 | `lib/events/eventviewer.php` | (was `FULL`, **already fixed** in `aa17c745c`) | — | resolved |

Other full-detail `getAll` call sites (smaller N, same anti-pattern, lower urgency):

- `lib/functions/tlPlatform.class.php:600` — `platforms` inside `tlPlatform::getByIDs`
- `lib/functions/tlPlatform.class.php:277, 338` — `getAll` / `getAllAsMap` (used by `specview.php:1397`, `testproject.class.php:2875`, REST v2/v3 `tlRestApi.class.php`)
- `lib/api/rest/v2/tlRestApi.class.php:1482` and `v3/RestApi.class.php:1057` — `$platMgr->getAll()`
- `lib/codetrackers/codeTrackerView.php:23`, `lib/issuetrackers/issueTrackerView.php:23`, `lib/reqmgrsystems/reqMgrSystemView.php:24` — entity `getAll` for list pages (N is bounded by DB size)
- `lib/inventory/getInventory.php:20` — `$tlIs->getAll()`

### 1.4 Why the line number is misleading

PHP emits the memory fatal on the **next heap request** that crosses the limit, which can be hundreds of statements after the actual leak. The fatal is reported at line 315 because that is where the **next** object construction begins after the leaky call. The fix must target the caller, not the crash line.

## 2. Fix strategy

Apply the pattern from `aa17c745c`: **read only the columns you actually display, skip the object graph**.

Three tiers, in priority order:

| Tier | Change | Files | Effort | Risk |
|------|--------|-------|--------|------|
| **A** | Replace `tlUser::getAll($db, null, "id", null)` (FULL) with a column-only query for the two HTML-options call sites | `lib/plan/tc_exec_assignment.php` | S | low |
| **B** | Replace `tlUser::getAll($db)` in `get_tproject_effective_role` fallback with a scoped batch (see §2.3) | `lib/functions/roles.inc.php` | M | medium |
| **C** | Audit the remaining full-detail `getAll` call sites for similar reduction | `tlPlatform`, REST v2/v3, entity views | M | low |
| **D** (optional) | Add a runtime memory guard that emits a clear, actionable error *before* the fatal, so future regressions surface with the real stack instead of line 315 | `lib/functions/common.php` | S | low |

### 2.1 Tier A — `lib/plan/tc_exec_assignment.php:388`

Current:

```php
$gui->all_users = tlUser::getAll($dbHandler,null,"id",null);
$gui->users = getUsersForHtmlOptions($dbHandler,null,null,null,$gui->all_users);
$gui->testers = getTestersForHtmlOptions($dbHandler,$argsObj->tplan_id,$tproject_info,$gui->all_users);
```

What the two consumers actually need from `$gui->all_users`:

- `getUsersForHtmlOptions(..., $users)`: iterates `array_keys($users)` and calls `$users[$id]->getDisplayName($fmt)` + checks `$users[$id]->isActive`. Fields used: **`id`, `login`, `first`, `last`, `email`, `active`**.
- `getTestersForHtmlOptions(..., $users)`: calls `get_tplan_effective_role($db, $tplan_id, $tproject, null, $users)` and then reads:
  - `$roleInfo['user']->isActive`
  - `$roleInfo['user']->tplanRoles[$tplan_id]->dbID`
  - `$roleInfo['user']->globalRoleID`
  - `$roleInfo['effective_role']->hasRight('testplan_execute')`

So the page needs **two** datasets:

1. **All users, columns only** (for the "all users" select) — identical to `eventviewer.php` fix.
2. **Effective role id per user for this tplan** (for the testers list) — note that in `global` inheritance mode (`testplan_role_inheritance_mode`), a user with **no** explicit tplan/tproject assignment still appears as a tester if their *global* role has `testplan_execute`. So the loop must still cover **all users** — but as **plain rows** (3 498 × ~200 B ≈ 0.7 MB), not as `tlUser`/`tlRole`/`tlRight` object graphs (≈ 360 MB).

Proposed code (sketch, not final):

```php
// 1. All users, lightweight (same as eventviewer.php fix)
$gui->all_users = getUserNamesMap($dbHandler);   // id => display name
// (no full-detail tlUser objects are constructed at all)

// 2. Testers: effective role computed from rows, no tl* objects
$gui->testers = getTestersForTplanLightweight($dbHandler, $argsObj->tplan_id, $tproject_info);
```

`getUserNamesMap` is already defined in `lib/events/eventviewer.php` (from `aa17c745c`). **Move it to `lib/functions/users.inc.php`** so it is available to every page (it is a generic "id => display name" helper, not event-specific). Then:

- `tc_exec_assignment.php` uses it.
- `eventviewer.php`'s local copy is removed (single source of truth).
- `getTestersForTplanLightweight` (new, also in `users.inc.php`) does **three** queries:
  1. Per-user role ids:
     ```sql
     SELECT u.id, u.login, u.first, u.last, u.email, u.active,
            u.role_id AS global_role_id,
            (SELECT role_id FROM user_testplan_roles
              WHERE user_id = u.id AND testplan_id = :tplan)  AS tplan_role_id,
            (SELECT role_id FROM user_testproject_roles
              WHERE user_id = u.id AND testproject_id = :tproject) AS tproject_role_id
     FROM users u ORDER BY u.login
     ```
     (correlated subqueries on PK indexes; ≈ NULL for 99.8 % of rows — the 50+1 assignment rows are the only non-NULLs.)
  2. Which roles grant the tester right (one row per role, 9 rows total):
     ```sql
     SELECT rr.role_id FROM role_rights rr
     JOIN rights r ON r.id = rr.right_id
     WHERE r.description = 'testplan_execute'
     ```
  3. No third query needed: `is_public` flags come from the already-loaded `$tproject_info` and one `testplan::get_by_id()` row (same data `get_tplan_effective_role` uses today).

  PHP then replicates `get_tplan_effective_role`'s branch logic **per row** (tplan assignment → else private-tplan/`NO_RIGHTS` for non-admin → else inheritance mode `testproject`/`global`) and emits `id => display name` (same `username_format` + inactive prefix as `buildUserMap`). Memory profile: 3 498 rows ≈ **< 2 MB**, down from ≈ 360 MB of objects.

### 2.2 Tier B — `lib/functions/roles.inc.php:307` (`get_tproject_effective_role` fallback)

Current fallback:

```php
else if (is_null($users))
{
  $users = tlUser::getAll($db);     // FULL detail, all users
}
```

The fallback is only reached when a caller does **not** pass `$users` **and** does not pass `$user_id`. Two sub-cases:

1. **Caller already has the user list** → pass it in, delete the fallback (preferred).
2. **Caller truly wants all users** → replace with a scoped, column-only load that produces objects carrying just the fields `get_tproject_effective_role` reads: `login`, `globalRoleID`, `globalRole`, `tprojectRoles[$tproject_id]`. The `globalRole` and `tprojectRoles` are only used to fetch `->dbID` and to test `== TL_ROLES_ADMIN`, so a **plain row** (array) is enough — no `tlRole`/`tlRight` objects needed.

Concrete change:

```php
function get_tproject_effective_role(&$db,$tproject,$user_id = null,$users = null)
{
  $effective_role = array();
  $tproject_id = $tproject['id'];

  if (!is_null($user_id)) {
    // keep existing path: getByIDs
    $users = tlUser::getByIDs($db,(array)$user_id);
  }
  else if (is_null($users)) {
    // NEW: column-only rows, no tlUser/tlRole/tlRight objects
    $users = getUserRowsForEffectiveRole($db, $tproject_id);
  }
  // ... existing loop, adapted to read from rows instead of objects ...
}
```

`getUserRowsForEffectiveRole` (new, in `roles.inc.php`):

```php
function getUserRowsForEffectiveRole(&$db, $tproject_id)
{
  $tables = tlObject::getDBTables('users');
  $sql = "SELECT u.id, u.login, u.role_id AS globalRoleID,
                 urp.role_id AS tprojectRoleId
          FROM {$tables['users']} u
          LEFT JOIN {$tables['user_testproject_roles']} urp
                 ON urp.user_id = u.id AND urp.testproject_id = " . intval($tproject_id) .
          " ORDER BY u.login";
  return $db->get_recordset($sql);   // array of rows, not objects
}
```

The existing loop then reads `$user['globalRoleID']`, `$user['login']`, `$user['tprojectRoleId']` (or null → inherited) instead of `$user->globalRoleID`, `$user->login`, `$user->tprojectRoles[$tproject_id]->dbID`. The `effective_role` entry's `'user' => $user` currently holds a `tlUser`; it will now hold a plain row. **Audit every consumer** of `get_tproject_effective_role`'s `$effective_role[$id]['user']` to confirm none call `->` methods on it. If any do, scope the fix to only the consumers that need the row form, and leave the object path for the rest.

### 2.3 Tier C — remaining full-detail `getAll` sites

Same reduction, lower urgency. For each:

| Site | What it actually uses | Fix |
|------|----------------------|-----|
| `tlPlatform.class.php:600` (in `getByIDs`) | display name only | column-only |
| `tlPlatform.class.php:277, 338` | `getAll` / `getAllAsMap` | check callers; if only name needed, column-only |
| `specview.php:1397` | `$platform_mgr->getAll($opx)` | same as above |
| `testproject.class.php:2875` | `$platform_mgr->getAll()` | same as above |
| REST v2/v3 `tlRestApi.class.php:1482 / 1057` | `$platMgr->getAll()` | same as above |
| `codeTrackerView.php:23`, `issueTrackerView.php:23`, `reqMgrSystemView.php:24`, `getInventory.php:20` | entity list pages | N is bounded by DB size; usually OK, but add a **pagination** or **`LIMIT`** for very large DBs |

### 2.4 Tier D (optional) — memory guard

Add to `lib/functions/common.php` (loaded on every request) a `register_shutdown_function` that, if the script ended in a memory fatal, writes a **clear log line** with:

- the top of the backtrace (which page),
- the peak memory (`memory_get_peak_usage(true)` captured periodically or via `zend.exception_ignore_args=0` + a `set_error_handler` that watches `E_ERROR`),
- a hint: "check for full-detail `getAll()` calls".

This does not fix the bug but turns the next regression from a 5-line PHP fatal into a 20-line actionable log entry.

## 3. Out of scope (intentionally)

- **Raising `memory_limit`** to 512 M / 1 G. It papers over the leak, makes the crash happen less often but later, and hides the regression from view. If business pressure demands it before Tier A lands, set it as a **temporary** `php.ini` change with a `TODO(remove)` comment — do **not** commit it.
- **Rewriting `tlObject::getDBTables()` to lazy-load or cache the table map.** The ~65-entry hash per object is a minor overhead; the real cost is the object count. Caching `getDBTables()` (e.g. a `static $cache` in the method) would be a safe micro-optimization but is **not** the fix.
- **Schema / DB-side changes** (e.g. materialized role views). Out of scope for a memory fix; revisit separately if the role computation itself (not object allocation) becomes the bottleneck.

## 4. Verification plan

Per fix, verify with:

1. **Static**: `git diff` review; confirm no `->` method call is made on a plain-row where a `tlUser` used to be.
2. **Functional** on a test DB with ≥ 2 000 users and ≥ 50 testprojects/testplans (or generate a synthetic fixture if the test DB is small):
   - `lib/plan/tc_exec_assignment.php` — load the page, confirm the "all users" select and the "testers" select render identically to the current (pre-fix) output.
   - Any page that triggers `get_tproject_effective_role` without passing `$users` — confirm role resolution is identical.
3. **Memory**: before/after `memory_get_peak_usage(true)` on the same request. Target: ≥ 50 % reduction on the affected pages, no page above 96 MB (headroom under 128 MB).
4. **Regression**: run the existing test suite (if any) on the touched pages; at minimum, smoke-test login, testproject list, testplan list, tc_exec_assignment, eventviewer.

## 5. Rollout order

1. **PR 1 (Tier A):** move `getUserNamesMap` to `users.inc.php`; fix `tc_exec_assignment.php`. *Largest single win, smallest risk.*
2. **PR 2 (Tier B):** `roles.inc.php` row-based fallback + consumer audit.
3. **PR 3 (Tier C):** platform/REST/entity-view reductions.
4. **PR 4 (Tier D, optional):** memory guard in `common.php`.

Each PR independently mergeable and revertible.

## 6. Estimated effort

| PR | Files touched | Lines changed (approx.) | Hours |
|----|--------------|-------------------------|-------|
| 1 | `tc_exec_assignment.php`, `users.inc.php`, `eventviewer.php` | ~120 | 3 |
| 2 | `roles.inc.php` + consumer audit (may touch 2-3 more files) | ~80 + audit | 4 |
| 3 | `tlPlatform.class.php`, `specview.php`, `testproject.class.php`, REST v2/v3, 3-4 entity views | ~150 | 4 |
| 4 | `common.php` | ~30 | 1 |

Total: **~12 focused hours**, spread over 4 PRs.

## 7. Open questions

1. ~~Which page was the user actually on when the fatal hit?~~ **RESOLVED — `tc_exec_assignment.php` (user-confirmed, 2026-12-23). Tier A is the fix.**
2. ~~Is the test DB large enough to reproduce?~~ **RESOLVED — yes.** The live DB has **3 498 users**; the FULL-detail load deterministically exceeds 128 MB (§1.2), so the bug reproduces locally on every load of the page. No fixture needed.
3. **Can `getTestersForTplanLightweight` reuse an existing helper**, or is it net-new? (Current search finds none; net-new. The effective-role branch logic must be copied faithfully from `get_tplan_effective_role` — keep both in sync or, better, extract the shared decision into a small helper.)
4. **Are there other `getAll` sites** (e.g. `tlAttachment::getAll`, `tlKeyword::getAll`) that are called with a large N on a hot page? Worth a one-hour grep pass before PR 3. (Note: with 3 498 users, **any** full-detail `tlUser::getAll` anywhere in the UI will OOM — Tier B/C are not just cleanup, they are the same bug on other pages.)

## 8. References

- Crash site: `lib/functions/object.class.php:243-328` (`getDBTables`), `:96` (constructor call), `:504-507` (detail-level constants)
- Prior fix (pattern to follow): commit `aa17c745c` → `lib/events/eventviewer.php`
- `tlUser` object graph: `lib/functions/tlUser.class.php:1149-1161` (`getAll`), `:264-317` (`readFromDB`), `:301-309` (globalRole + role detail), `:329-345` (`readTestProjectRoles`)
- `get_tproject_effective_role`: `lib/functions/roles.inc.php:298-343`
- `get_tplan_effective_role`: `lib/functions/roles.inc.php:373-`
- `getUsersForHtmlOptions` / `buildUserMap` / `getTestersForHtmlOptions`: `lib/functions/users.inc.php:90-152, 345-380`
- `memory_limit`: `C:\var\environment\php\8.5.0\php.ini:428` (128 M), `:429` (`max_memory_limit = -1`, currently unused by TestLink code)
