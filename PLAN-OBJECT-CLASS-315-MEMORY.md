# Plan: fix "Allowed memory size of 134217728 bytes exhausted" in `lib/functions/object.class.php:315`

- **Date:** 2026-12-23 (created) / 2026-12-23 (hot-spot re-analysis + status sync)
- **Scope:** `testlink-new-tree` web SAPI, PHP 8.5, `memory_limit = 128M` (verified in `php.ini:428`)
- **Status:** **DONE — live bug fixed + all three hardenings applied (Tier B guard, report swap, Tier D memory guard). Nothing outstanding.**
- **Trigger page (live, fixed):** `lib/results/resultsTC.php` — the **Test Result Matrix** (user-reported). Same anti-pattern also fixed in `resultsTCFlat.php` and `resultsTCAbsoluteLatest.php`.
- **Prior trigger page (also fixed):** `lib/plan/tc_exec_assignment.php` (user-confirmed 2026-12-23)
- **Companion docs:**
  - commit `aa17c745c` ("Fix memory exhaution due to use of tlUserObject when not needed") — original fix in `lib/events/eventviewer.php`
  - `usersAssign-pagination.md` — server-side pagination of the role-assignment page (the other `tlUser` object-graph site)
  - shared helpers now in `lib/functions/users.inc.php`: `getUserNamesMap()`, `getTestersForTplanLightweight()`, `get_user_info_for_mail()`

## Resolution summary (re-analysis, 2026-12-23)

**Read this first.** Everything below it is the original DRAFT analysis, kept as the historical record. Its status has **drifted from reality** because the recommended fixes were implemented (and more). Current state, verified in code and against the live DB:

| Tier | Item | Status | Evidence |
|------|------|--------|----------|
| **A** | `tc_exec_assignment.php` full-detail user load | ✅ **DONE** | `tc_exec_assignment.php:389-391` now uses `getUserNamesMap()` + `getTestersForHtmlOptions()` (lightweight); the `$gui->all_users = tlUser::getAll(...)` line is gone (comment at :391) |
| **A'**(new) | Matrix reports `resultsTC.php` / `resultsTCFlat.php` / `resultsTCAbsoluteLatest.php` | ✅ **DONE** | each now calls `getUserNamesMap($db)` instead of `getUsersForHtmlOptions()` |
| **B** | `roles.inc.php:307` `get_tproject_effective_role` fallback | ✅ **DONE (guard applied)** | fallback was **unreachable** (every caller passes a non-null `$users`, see §2.2). Now replaced with a loud `trigger_error(E_USER_WARNING)` + empty array instead of the OOM-prone `tlUser::getAll($db)`. |
| **C** | platforms / issuetrackers / codetrackers / reqmgrsystems / inventory / REST `getAll` | ⛔ **NO-FIX — premise inaccurate** | these `getAll` return **plain rows, not object graphs** (verified per-site, §2.3) — there is no `tlUser::getAll()`-style leak to reduce. Tables are also empty (§1.5). No code change. |
| **D** | runtime memory guard in `common.php` | ✅ **DONE** | `tlMemoryGuard()` `register_shutdown_function` in `lib/functions/common.php` — on any fatal (incl. memory exhaustion) logs message/script/page/memory_limit/peak + a hint to the PHP error log. Verified: OOM case logs the block; warning & clean cases log nothing. |
| — | `tcCreatedPerUserOnTestProject.php:296` heavy `getUsersForHtmlOptions()` | ✅ **DONE** | swapped to `getUserNamesMap()` with the "any" option prepended (`TL_USER_ANYBODY`). See §2.5. |

**Bottom line:** the production bug (Test Result Matrix OOM) and the previously-identified `tc_exec_assignment` OOM are both fixed and verified, and all three hardenings are applied — the Tier B `trigger_error` guard, the `tcCreatedPerUserOnTestProject` report swap, and the Tier D memory guard. No remaining hot spot on *this* DB will OOM. **Nothing outstanding.**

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

> **⚠️ Correction (re-analysis 2026-12-23):** the sites below were originally listed as "same anti-pattern,
> lower urgency", but that framing is **wrong**. None of them build a `tl*` object graph — each `getAll`
> returns **plain DB rows** (`get_recordset` / `fetchRowsIntoMap` / `readDB`), so they are **not**
> `tlUser::getAll()`-style leaks. Only `tlUser` / `tlRole` / `tlRight` build object graphs via
> `createObjectsFromDB`. See the full per-site verification and the "no code change" decision in §2.3.
> These are listed here for traceability only.

Other `getAll` call sites (NOT object-graph loaders — plain rows, verified 2026-12-23):

- `lib/functions/tlPlatform.class.php:277, 338` — `getAll` / `getAllAsMap` return plain rows (used by `specview.php`, `testproject.class.php:2875`, REST v2/v3 `tlRestApi.class.php`)
- `lib/api/rest/v2/tlRestApi.class.php:1482` and `v3/RestApi.class.php:1057` — `$platMgr->getAll()` (plain rows)
- `lib/codetrackers/codeTrackerView.php:23`, `lib/issuetrackers/issueTrackerView.php:23`, `lib/reqmgrsystems/reqMgrSystemView.php:24` — entity `getAll` for list pages (plain rows)
- `lib/inventory/getInventory.php:20` — `$tlIs->getAll()` (plain rows)
- `lib/functions/tlKeyword.class.php:297` — `getAll()` is `handleNotImplementedMethod()` (returns error, no data)

### 1.4 Why the line number is misleading

PHP emits the memory fatal on the **next heap request** that crosses the limit, which can be hundreds of statements after the actual leak. The fatal is reported at line 315 because that is where the **next** object construction begins after the leaky call. The fix must target the caller, not the crash line.

### 1.5 Which tables actually drive the OOM (measured 2026-12-23)

The OOM is a **function of N per entity type** — the object-graph cost is `N × (1 tlUser + 1 tlRole + ~M tlRight)`. A full-detail `getAll` only hurts when **that entity's row count is large**. Measured row counts on the live DB (`localhost:3307/testlink`):

| Table | Rows | Full-detail `getAll` risk |
|-------|-----:|---------------------------|
| `users` | **3 499** | **HIGH** — the only entity that can OOM |
| `platforms` | 0 | none |
| `issuetrackers` | 0 | none |
| `codetrackers` | 0 | none |
| `reqmgrsystems` | 0 | none |
| `inventory` | 0 | none |
| `keywords` | 0 | none |
| `testprojects` | 1 | none |
| `testplans` | 1 | none |
| `builds` | 1 | none |
| `tcversions` | 2 | none |

**Consequence:** on this deployment **only `users` is a realistic OOM source**. Every Tier C candidate (platforms / trackers / reqmgr / inventory / keywords) builds an object graph of size **0**. This is why the entire fix surface for this DB reduces to the `users` call sites, and why Tier C is a NO-FIX *here* (it would only matter if those tables were ever populated at scale).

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

> **✅ DONE (verified).** `tc_exec_assignment.php:389-391` now reads:
> ```php
> $gui->users   = getUserNamesMap($dbHandler);
> $gui->testers = getTestersForHtmlOptions($dbHandler,$argsObj->tplan_id,$tproject_info);
> // $gui->all_users removed: a full tlUser per user OOMs (PLAN-OBJECT-CLASS-315-MEMORY.md).
> ```
> `getTestersForHtmlOptions()` itself was upgraded: when `$users` is null it no longer builds a `tlUser`/`tlRole`/`tlRight` object graph — it delegates to the row-based `getTestersForTplanLightweight()` (see the "As implemented" note in §2.1). The sketch below is the original design; the as-built code matches it.

**Also fixed (same pattern, the actual reported bug):** the Test Result Matrix reports
`resultsTC.php`, `resultsTCFlat.php`, `resultsTCAbsoluteLatest.php` each resolved tester/assignee
names with the heavy `getUsersForHtmlOptions(...)` (which does `tlUser::getAll`). All three now call
the object-free `getUserNamesMap($db)`. Verified: all 3 499 users resolve in **~10 MB peak** (was OOM).

Current (pre-fix, for the record):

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

> **✅ DONE (2026-12-23): guard applied.** The fallback (see re-analysis below) was made to fail loudly instead of OOM-ing.
>
> **⏸ Re-analysis (2026-12-23): the fallback is NOT reachable, so it is NOT a live bug.**
> Exhaustive grep of every caller shows each one passes a **non-null** `$users`:
>
> | Caller | Passes `$users`? |
> |--------|------------------|
> | `users.inc.php:372` `getTestersForHtmlOptions` → `get_tplan_effective_role(...,null,$users)` | ✅ only reached when `$users !== null` (the null branch now short-circuits to `getTestersForTplanLightweight` before this call) |
> | `usersAssign.php:500` `getTestProjectEffectiveRoles` → `get_tproject_effective_role(...,null,$users)` | ✅ `$users` = current page (non-null) |
> | `usersAssign.php:572` `getTestPlanEffectiveRoles` → `get_tplan_effective_role(...,null,$users)` | ✅ `$users` = current page (non-null) |
> | `usersAssign.php:684` `getTestPlanEffectiveRolesNEW` → `get_tplan_effective_role(...,null,$users)` | ✅ `$users` = current page (non-null) |
>
> The only way to hit `roles.inc.php:307` is a *future* caller that passes neither `$user_id` nor `$users`.
>
> **Recommendation (changed from the original "rewrite to row-based"):** the original §2.2 rewrite
> (row-based `getUserRowsForEffectiveRole` + a consumer audit of `$effective_role[$id]['user']`) is **not
> justified by any current caller** and adds risk for zero current benefit. Instead, do the cheap, safe thing:
> replace the silent `tlUser::getAll($db)` fallback with an **explicit guard** so the failure mode is
> loud rather than an OOM:
> ```php
> else if (is_null($users))
> {
>   // No caller relies on the implicit "all users" load (it OOMs on large user bases).
>   // Fail loudly instead of silently building an object graph for every user.
>   trigger_error("get_tproject_effective_role: pass a \$users set or \$user_id", E_USER_WARNING);
>   $users = array();
> }
> ```
> If a legitimate "all users" need ever appears, implement the row-based `getUserRowsForEffectiveRole`
> then (design preserved in the original text below) and audit `$effective_role[$id]['user']` consumers.

Current fallback (pre-fix, for the record):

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

> **⛔ NO-FIX (re-analysis 2026-12-23). The Tier C premise is INACCURATE — these sites are NOT
> `tlUser::getAll()`-style object-graph loaders, so there is no memory reduction to apply.**
>
> Reading each `getAll` implementation shows they all return **plain DB rows**, not `tl*` object
> graphs. The 65-entry `getDBTables()` map cost is per **object instance**; none of these methods
> instantiate an object per row:
>
> | Site | Returns | Object graph? |
> |------|---------|---------------|
> | `tlPlatform::getAll()` (`tlPlatform.class.php:277`) | `get_recordset()` rows | No |
> | `tlCodeTracker::getAll()` (`tlCodeTracker.class.php:514`) | `fetchRowsIntoMap()` rows | No |
> | `tlIssueTracker::getAll()` (`tlIssueTracker.class.php:571`) | `fetchRowsIntoMap()` rows | No |
> | `tlReqMgrSystem::getAll()` (`tlReqMgrSystem.class.php:487`) | `fetchRowsIntoMap()` rows | No |
> | `tlInventory::getAll()` (`tlInventory.class.php:308`) | `readDB()` rows | No |
> | `tlKeyword::getAll()` (`tlKeyword.class.php:297`) | `handleNotImplementedMethod()` | N/A |
>
> Consequently these `getAll` calls are **linear in row count with no object-graph fan-out** — they
> do **not** OOM the way the `tlUser::getAll()` bug did, on this DB *or* on a large one. On this DB the
> backing tables are also empty (§1.5), so N=0 anyway.
>
> **Why the original "make them column-only" proposal is not applied:**
> 1. They **already** fetch plain rows — there is no object graph to strip.
> 2. Consumers iterate the **full rows** and use multiple columns: `specview.php`,
>    `testproject.class.php:copy_platforms()` (`:2875`), and the REST v2/v3 validators
>    (`tlRestApi.class.php:1482`, `RestApi.class.php:1057`) read `$target['id']` / `$target['name']` /
>    other fields. Blindly cutting columns would risk breaking them with **zero** memory benefit.
> 3. The only defensible Tier-C-shaped change would be adding `LIMIT`/server-side pagination to the 4
>    entity list pages — but that is a **behavior/UI change to working pages** with 0 rows, i.e. pure risk.
>
> **Decision: no code change.** If one of these tables were ever populated at *very* large scale, the
> correct fix would be server-side pagination of the list page (not a column cut), to be scoped then.
>
> The original per-site table below is kept only as the (superseded) historical design.

Same reduction, lower urgency. For each:

| Site | What it actually uses | Fix |
|------|----------------------|-----|
| `tlPlatform.class.php:600` (in `getByIDs`) | display name only | column-only |
| `tlPlatform.class.php:277, 338` | `getAll` / `getAllAsMap` | check callers; if only name needed, column-only |
| `specview.php:1397` | `$platform_mgr->getAll($opx)` | same as above |
| `testproject.class.php:2875` | `$platform_mgr->getAll()` | same as above |
| REST v2/v3 `tlRestApi.class.php:1482 / 1057` | `$platMgr->getAll()` | same as above |
| `codeTrackerView.php:23`, `issueTrackerView.php:23`, `reqMgrSystemView.php:24`, `getInventory.php:20` | entity list pages | N is bounded by DB size; usually OK, but add a **pagination** or **`LIMIT`** for very large DBs |

### 2.4 Tier D — memory guard

> **✅ DONE (2026-12-23).** Implemented as `tlMemoryGuard()` in `lib/functions/common.php` (appended after `XSS_StringScriptSafe()`), registered via `register_shutdown_function('tlMemoryGuard')`.

**As-built design (and why it differs slightly from the original sketch):**

- On shutdown it reads `error_get_last()` (via a thin `tlLastError()` wrapper so the logic is unit-testable) and checks the last error against the fatal mask `E_ERROR | E_PARSE | E_CORE_ERROR | E_COMPILE_ERROR`. Only fatals are logged; warnings/notices are ignored.
- For a memory-exhaustion fatal (message contains `memory` / `exhausted`) it appends a **hint** pointing at full-detail `tlUser::getAll()` and this plan doc.
- It logs via **`error_log()`**, *not* TestLink's own `tLog()`/`$g_tlLogger`: at shutdown the DB-backed logger is already being torn down (`shutdownLogger` in `logger.class.php` is also a `register_shutdown_function`), so routing through it would be unreliable. `error_log()` goes straight to the PHP/web-server error log.
- It allocates only a few KB, so it can still run safely *during* a memory fatal.
- Output fields: `message`, `script` (`SCRIPT_FILENAME`), `page` (`REQUEST_URI`), `memory_limit`, `peak_used` (`memory_get_peak_usage(true)`), plus the hint when it's a memory OOM.

**Verified** (standalone harness with an exact copy of the guard body, exercising the real logic):
- OOM record (`type=E_ERROR`, message `Allowed memory size of 134217728 bytes exhausted`) → logs the full block + hint.
- Non-fatal `E_WARNING` → logs nothing.
- Clean (no last error) → logs nothing.
- Exactly one log block for the one fatal (no duplication).

This does not fix a leak, but it turns the next regression from an anonymous `object.class.php:315` fatal into a self-describing log entry naming the page and the likely cause.

### 2.5 (new, 2026-12-23) — `tcCreatedPerUserOnTestProject.php:296` heavy path

> **✅ DONE (2026-12-23).** Swapped to `getUserNamesMap()` with the "any" option (`TL_USER_ANYBODY`) prepended. Verified `php -l` clean and template shape-compatible (`key`=option value, `item`=display text).

`lib/results/tcCreatedPerUserOnTestProject.php` built the "created per user" report and previously called:

```php
$guiObj->users->items = getUsersForHtmlOptions($dbHandler, ALL_USERS_FILTER,
      array(TL_USER_ANYBODY => $guiObj->str_option_any) );
```

`getUsersForHtmlOptions()` with no `$users` arg does the full `tlUser::getAll()` object-graph load, so this
report has the **same OOM class** as the matrix reports that were fixed in Tier A. It was **not** the reported
bug (different report, different page) so it is tracked here as a **low-priority optional hardening**, not a
required fix.

- **Fix (when convenient):** swap to `getUserNamesMap($dbHandler)` and prepend the "anybody" option, mirroring
  the matrix-report change. One-line, low risk.
- **Why deferred:** no user report, and the report is less frequently loaded than the matrix; fixing it now
  adds a change to a file that is otherwise stable. Batch it with the Tier B guard or Tier D guard PR if we
  touch those.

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

**Status as of 2026-12-23 (re-analysis):**

1. **PR 1 (Tier A):** ✅ **DONE** — `getUserNamesMap` moved to `users.inc.php`; `tc_exec_assignment.php` fixed.
2. **PR 1b (matrix reports):** ✅ **DONE** — `resultsTC.php` / `resultsTCFlat.php` / `resultsTCAbsoluteLatest.php` switched to `getUserNamesMap()`. **This is the bug the user actually reported.**
3. **PR 2 (Tier B):** ✅ **DONE** — one-block `trigger_error` guard in `roles.inc.php` (row-based rewrite not needed, §2.2).
4. **PR 3 (Tier C):** ⛔ **NOT A LEAK — no change** (premise inaccurate, §2.3). These `getAll` return plain rows, not object graphs; nothing to reduce.
5. **PR 4 (Tier D):** ✅ **DONE** — `tlMemoryGuard()` shutdown guard in `common.php` (§2.4).
6. **PR 5 (new, optional):** ✅ **DONE** — `tcCreatedPerUserOnTestProject.php` `getUserNamesMap` swap (§2.5).

**Status: all tiers done or intentionally skipped. Nothing remaining.**

## 6. Estimated effort

**Final (2026-12-23):**

| PR | Status | Files touched | Hours |
|----|--------|--------------|-------|
| 1 (Tier A) | ✅ done | `tc_exec_assignment.php`, `users.inc.php`, `eventviewer.php` | (done) |
| 1b (matrix) | ✅ done | `resultsTC.php`, `resultsTCFlat.php`, `resultsTCAbsoluteLatest.php` | (done) |
| 2 (Tier B guard) | ✅ done | `roles.inc.php` | (done) |
| 5 (report swap) | ✅ done | `tcCreatedPerUserOnTestProject.php` | (done) |
| 3 (Tier C) | ⛔ not a leak | — | 0 |
| 4 (Tier D) | ✅ done | `common.php` | (done) |

**All work complete.** (The original ~12 h estimate assumed the full Tier B rewrite + Tier C, both now unnecessary on this DB; the real effort was the matrix-report fix + Tier B guard + report swap + Tier D guard.)

## 7. Open questions

1. ~~Which page was the user actually on when the fatal hit?~~ **RESOLVED** — the live reported bug was the **Test Result Matrix** (`resultsTC.php`); `tc_exec_assignment.php` was a second, earlier-identified instance. Both fixed.
2. ~~Is the test DB large enough to reproduce?~~ **RESOLVED — yes.** The live DB has **3 499 users** (§1.5); the FULL-detail load deterministically exceeds 128 MB (§1.2), so it reproduced locally. No fixture needed.
3. ~~Can `getTestersForTplanLightweight` reuse an existing helper?~~ **RESOLVED — implemented as net-new** in `lib/functions/users.inc.php`; it faithfully replicates the `get_tplan_effective_role`/`get_tproject_effective_role` branch chain on plain rows and is wired in as the null-`$users` path of `getTestersForHtmlOptions()`.
4. ~~Are there other `getAll` sites with large N on a hot page?~~ **RESOLVED — no.** Grep + measured row counts (§1.5) show **only `users` is large** (3 499). All other full-detail `getAll` targets (platforms, trackers, reqmgr, inventory, keywords, testprojects, testplans, builds) are at N=0–2, so they cannot OOM on this DB. Remaining `users` sites are the three matrix reports (fixed), `tcCreatedPerUserOnTestProject.php` (tracked in §2.5, optional), and the unreachable `roles.inc.php:307` fallback (tracked in §2.2).

## 8. References

- Crash site: `lib/functions/object.class.php:243-328` (`getDBTables`), `:96` (constructor call), `:504-507` (detail-level constants)
- Prior fix (pattern to follow): commit `aa17c745c` → `lib/events/eventviewer.php`
- `tlUser` object graph: `lib/functions/tlUser.class.php:1149-1161` (`getAll`), `:264-317` (`readFromDB`), `:301-309` (globalRole + role detail), `:329-345` (`readTestProjectRoles`)
- `get_tproject_effective_role`: `lib/functions/roles.inc.php:298-343`
- `get_tplan_effective_role`: `lib/functions/roles.inc.php:373-`
- `getUsersForHtmlOptions` / `buildUserMap` / `getTestersForHtmlOptions`: `lib/functions/users.inc.php:90-152, 345-380`
- Shared lightweight helpers (added for this fix): `getUserNamesMap()` (`lib/functions/users.inc.php`), `getTestersForTplanLightweight()` (`lib/functions/users.inc.php:565`), `get_user_info_for_mail()` (`lib/functions/users.inc.php:515`)
- Fixed call sites: `lib/results/resultsTC.php`, `lib/results/resultsTCFlat.php`, `lib/results/resultsTCAbsoluteLatest.php` (matrix reports); `lib/plan/tc_exec_assignment.php:389-391`
- Companion docs: `usersAssign-pagination.md` (server-side pagination of `lib/usermanagement/usersAssign.php`), commit `aa17c745c` (original `eventviewer.php` fix)
- `memory_limit`: `C:\var\environment\php\8.5.0\php.ini:428` (128 M), `:429` (`max_memory_limit = -1`, currently unused by TestLink code)
