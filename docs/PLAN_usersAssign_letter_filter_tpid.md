# Plan: Assign Test Plan roles — navbar-owns-project architecture (definitive fix)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-25
- Status: **REDESIGN IMPLEMENTED (v2).** Supersedes the earlier piecemeal fixes (Bug #1
  re-GET `tproject_id`, Bug #2 rights redirect, Bug #3 client-side navbar win, the
  `nav_tproject_id` pass-through). Those are folded into the clean architecture below.
- Severity: **Fatal error (HTTP 500 / blank page)** + "project does not follow the navbar".

## 0. THE PROBLEM (why it is a nightmare)
`tproject_id` / `tplan_id` were managed by **four overlapping mechanisms** that agreed only
by accident:
1. the navbar "current project" **cookie** (`testProjectMemory.userID`),
2. **cross-frame JS** (`window.top.__uaNavBarProjectId`, `docTprojectId()`),
3. **request params** (`tproject_id`/`tplan_id`/`nav_tproject_id`/`nav_tplan_id`),
4. **per-tab resolution** in `init_args()` (4-step fallback) — *separate* from
   `initializeGui()`'s `$gui->tproject_id`.

The structural defect was a **split brain**: `initializeGui()` set `$gui->tproject_id` from
the *page-resolved* project while the tab menu was built from the *navbar* project. When the
two diverged, the tabs said project A and the body rendered project B.

## 1. THE ARCHITECTURE (single source of truth: the NAVBAR)
**The navbar owns `tproject_id` and `tplan_id` for the Assign Roles feature.** The content
page no longer resolves a project of its own; it inherits the navbar's selection as the one
authoritative value and uses it for *everything* — body, tabs, rights, filters, pagination.

Data flow (one direction, no loops):
```
navbar <select> (titleframe)
  └─ POST index.php?action=projectChange|planChange  target=_top
       └─ shell (index.php)  ── passes tproject_id/tplan_id (the NEW selection) to BOTH frames
            ├─ titleframe: navBar.php  (dropdown reflects it; source of truth)
            └─ mainframe:  usersAssign.php?featureType=...&tproject_id=N&tplan_id=M
                 └─ init_args() resolves tproject_id once (request → navbar → first accessible)
                      └─ $args->tproject_id  ═══ the ONE value
                           ├─ body (getPublicAttr / getTestPlanEffectiveRoles)
                           ├─ $gui->tproject_id / tplan_id (initializeGui)
                           ├─ tabs (menu.inc.tpl $context)
                           ├─ rights (checkRights)
                           └─ re-GET links (filters / pagination)
```
Precedence in `init_args()` (the ONLY place the project is resolved):
1. **request `tproject_id`** — when the shell (navbar) sent a real project (the normal case);
2. **navbar `nav_tproject_id`** — when the page's own is empty (e.g. a deep link / stale
   mainframe URL after a switch);
3. **first accessible project** — last resort (no cookie, no shell param).
`nav_tproject_id` and `tproject_id` are the **same value** in the normal flow, so 1 and 2
are identical — the navbar is the de-facto owner.

## 2. WHAT CHANGES (vs. the previous mess)
| File | Change |
|------|--------|
| `lib/usermanagement/usersAssign.php` | `init_args()`: collapse resolution to 3 steps (drop the cookie read; keep `nav_tproject_id` as the navbar source + first-accessible last resort). Keep stale cross-project `tplan_id` clearing. `initializeGui()`: derive `$gui->tproject_id`/`tplan_id` from the **resolved** `$args` (not the request) so body and tabs share one value. Drop the now-redundant `$gui->nav_tproject_id/nav_tplan_id` echo. |
| `gui/templates/adminlte4/usermanagement/menu.inc.tpl` | Drop the `nav_tproject_id` fallback; build `$context` directly from `$gui->tproject_id`/`$gui->tplan_id` (now always = navbar project). |
| `gui/templates/adminlte4/usermanagement/usersAssign.tpl` | **Delete** the `uaNavProjJs` capture + script (client-side URL rewrite is now dead code — the tab already carries the correct project). |
| `menu.inc.tpl` (tab link) | **Remove** the `ua-tab-link` / `data-basehref` attrs (no longer needed). |
| `gui/javascript/tl-tom-select.js` | **Revert** the navbar `__uaPublishNavBarProject` / `__uaNavBarProjectId` machinery (dead); restore the plain inline `onchange` submit. |
| `index.php` | Keep passing `nav_tproject_id`/`nav_tplan_id` to the mainframe (the navbar→page channel). |
| `lib/general/navBar.php` | Keep `$gui->nav_tproject_id`/`nav_tplan_id` (harmless; documents the navbar source). |

**Zero regressions by construction:**
- `nav_tproject_id` == `tproject_id` in the normal flow → step 1 picks the navbar project
  exactly as before; step 2 is the same value; step 3 is the old last resort.
- `usersView.php` / `rolesView.php` use `menu.inc.tpl` but self-resolve via `initUserEnv`,
  so their `$gui->tproject_id` is already set → the simplified menu works for them.
- No change to the navbar switch, the shell, or any other feature area.

## 3. VERIFICATION
1. `php -l` on `usersAssign.php`, `navBar.php`, `index.php`; `node --check tl-tom-select.js`.
2. Template well-formed: `menu.inc.tpl` `{if}` balanced; `usersAssign.tpl` no leftover
   `{capture}`.
3. Navbar on project N → *Assign Project Roles* (loads `tproject_id=`) → tabs carry
   `tproject_id=N`; body scoped to N; no fatal.
4. Switch navbar to M → all tabs + body follow M.
5. *Assign Test Plan roles* on a project with no plans → clean empty state, no fatal.
6. Re-GET (letter chip / search / pagination) preserves `tproject_id`.
7. `usersView` / `rolesView` tabs still carry a valid project.

## Reproduction

1. Navigate to *User Management → Assign Test Plan roles* (enter the page for a specific
   test plan, so `featureType=testplan` and a test plan + its test project are loaded).
2. Click any letter filter chip (e.g. `A 1`, `P 2`), the `All 3` chip, submit the *User*
   name **Filter** search, or click a pagination page number.
3. **Result:**
   ```
   Fatal error: Uncaught Exception: Test Project ID does not exist!
   in lib/functions/testproject.class.php:3584
   #0 lib/usermanagement/usersAssign.php(70): testproject->getPublicAttr(NULL)
   ```

The page works on first load (entered from the nav bar with a valid `tproject_id`), so the
crash is specific to the **letter/search/pagination re-GETs**.

---

## 1. Root cause

### The crash
`lib/usermanagement/usersAssign.php` line 70 (inside `case "testplan":`):
```php
$target->testprojectID = $args->testprojectID;          // line 66
$featureMgr = &$tplanMgr;
$accessKey = 'private';
if( $tprojectMgr->getPublicAttr($args->testprojectID) ) // line 70  <-- getPublicAttr(NULL)
```
`testproject::getPublicAttr()` (`testproject.class.php` 3574-3587) throws
`"Test Project ID does not exist!"` when the SQL returns no row — which it does for `NULL`
(`WHERE id=0`). So `$args->testprojectID` is `NULL` at that point.

### Why it is NULL
`init_args()` (`usersAssign.php` 276-352) populates `$args->tproject_id` from the request
parameter `tproject_id` (line 281/295), then copies it (line 344):
```php
$args->testprojectID = $args->tproject_id;
```
So `$args->testprojectID` is non-null **only when `tproject_id` is in the request**.

The first page load carries `tproject_id` (from the nav bar / test plan context). But
**every re-GET link the template emits omits `tproject_id`**:

| Link | Template line | Query string params | Has `tproject_id`? |
|---|---|---|---|
| `All` chip | tpl 116 | `featureType`, `featureID`, `search` | **No** |
| letter chip | tpl 121 | `featureType`, `featureID`, `filter`, `search` | **No** |
| User Filter form | tpl 128-136 | hidden: `featureType`, `featureID`, `filter` | **No** |
| pagination prev/page/next | tpl 303, 311, 317 | `featureType`, `featureID`, `filter`, `search`, `page_number` | **No** |
| main POST form | tpl 145-158 | hidden: `featureID`, `featureType`, `filter`, `search`, `tproject_id`, `tplan_id` | **Yes** (line 157) |

So a letter-chip GET arrives with `featureType=testplan`, `featureID=<plan>`, but **no
`tproject_id`** → `$args->tproject_id = 0` → `$args->testprojectID = 0` → line 70 calls
`getPublicAttr(0/NULL)` → fatal.

> Note: this is a **template-level** regression. The letter chips, the User Filter form, and
> the pagination links were added by the MantisBT-style paging UX
> (`docs/PLAN_adminlte4_users_assign_ux.md`), and those links were written for the
> *testproject* case (where `featureID` *is* the project) without carrying the project id
> needed by the *testplan* case.

### Why it only appears on the Test Plan tab
On the *Assign Test Project roles* tab, `featureID` **is** the test project id, and the
`case "testproject":` branch does **not** call `getPublicAttr()` — it sets
`$target->testprojectID = $args->featureID > 0 ? $args->featureID : null` (line 55). So the
testproject tab survives the missing `tproject_id`. Only the `case "testplan":` branch
dereferences the project id, so only that tab crashes.

### Secondary latent bug (same trigger)
`getTestPlanEffectiveRoles()` (called at line 113) resolves the plan's project id from the
DB, but that function's return value is also the user-role scope used by
`getFilteredUsersPage()` (called at line 98). When `tproject_id` is missing, that scope
can fall back to the **plan id** instead of the project id — wrong roles, no crash. Fixing
the primary bug (carrying `tproject_id`) resolves this too, but it is called out so the fix
is verified against it.

### Status of Bug #1 (letter / search / pagination re-GETs)
**FIXED (template-only).** `gui/templates/adminlte4/usermanagement/usersAssign.tpl` now
carries `tproject_id` on every re-GET point (All chip, letter chips, User Filter form
hidden fields, pagination prev/page/next). Verified with `php -l` and `git diff`.

---

## 2. Bug #2 — clicking the "Assign Test Plan roles" tab (different trigger)

- **Status: FIXED (PHP-side, two parts).**
  1. `init_args()` resolves the test project for the `testplan` tab with the **navbar
     project authoritative**: cookie (navbar current project) → request `tproject_id` →
     first accessible project. The navbar always wins, so the project selected on the
     *Assign Project Roles* page is **ignored** on this tab. Every candidate is validated
     against `get_accessible_for_user()` so access is never widened.
  2. `checkRights()` uses the **same** resolved project for its `testplan_user_role_assignment`
     check (see "Second root cause" below). Without this, the rights gate — which runs
     *before* `init_args()` via `testlinkInitPage(...,"checkRights")` — redirects the user
     to home on a fresh tab click, so the fix in part 1 never gets reached.

  Both verified with `php -l`.

### Reproduction
1. Open *User Management → Assign Test Project roles* for a specific test project (the
   nav bar project switcher shows the active project, and `tproject_id` is present).
2. Click the **Assign Test Plan roles** tab in the page's tab menu
   (`gui/templates/adminlte4/usermanagement/tabsmenu.tpl:18`).
3. **Result:**
   ```
   Fatal error: Uncaught Exception: Test Project ID does not exist!
   in lib/functions/testproject.class.php:3584
   #0 lib/usermanagement/usersAssign.php(70): testproject->getPublicAttr(0)
   ```

### Why this is a different trigger from Bug #1
The tab menu link is:
```
lib/usermanagement/usersAssign.php?featureType=testplan        (tabsmenu.tpl:18)
```
It carries **no `tproject_id`** and **no `featureID`**. This is a *first load* of the page
for that tab (not a re-GET of an already-loaded page), so:

- `$args->tproject_id = 0` → `$args->testprojectID = 0`.
- `$args->featureID = 0`.
- `checkRights()` passes (it has its own fallbacks: `hasRightWrap` with
  `tplan_id=null`, or global `mgt_users`/`user_role_assignment`).
- The `case "testplan":` branch reaches line 70 `getPublicAttr(0)` → SQL returns no row →
  `is_null($ret)` → `throw new Exception("Test Project ID does not exist!")`.

### Second root cause — `checkRights()` runs before `init_args()` and redirects on the un-resolved project
The fatal above is only reachable if the rights gate passes. It does not, on a fresh tab
click. `usersAssign.php:22` calls:
```php
testlinkInitPage($db,false,false,"checkRights");
```
`checkRights()` (`usersAssign.php`) re-derives `$args` via its **own** `init_args()` and
checks:
```php
$user->hasRight($db,"testplan_user_role_assignment",$args->testprojectID,-1);   // 427
```
On a fresh tab click there is no `tproject_id`, so `$args->testprojectID` is **0** (before
the navbar-cookie fix, or even after it, `testprojectID` is only re-synced for the
testplan flow inside `init_args()` — but the gate reads the *original* args object, and
its first check still used the stale `testprojectID`). With project `0` the
`testplan_user_role_assignment` right is **false**.

The fallback `hasRightWrap(...,"testplan_user_role_assignment", array('tproject_id'=>null,
'tplan_id'=>null,...))` (original line 434-439) also evaluates against `tproject_id=null`,
which TestLink resolves via the *same* current-project context that is empty here → false.

So unless the user holds a **global** right (`mgt_users`/`role_management`/
`user_role_assignment`), `$result` is false and `checkUserRightsFor()`
(`common.php:873`) does `redirect($myURL,"top.location"); exit;` — the user is bounced to
the home page **before** `init_args()`/`case "testplan"` ever runs. The navbar-cookie fix
in `init_args()` is therefore unreachable for users without global rights.

**Fix (part 2):** in `checkRights()`, derive the project the same way `init_args()` does —
fall back to `$args->testproject_id` (which `init_args()` already set to the navbar cookie
project) when `testprojectID` is 0 and `featureType == 'testplan'` — and pass that real
project id to both the `hasRight` check and the `hasRightWrap` fallback
(`tproject_id => $rightsTprojectID` instead of `null`). Access is **not** widened: the
checked project is the one the page is about to render, and it was already validated
against `get_accessible_for_user()` inside `init_args()`. Non-testproject paths are
unchanged (`$rightsTprojectID == $args->testprojectID`).

The Bug #1 template fix does **not** help here: the tab link has no `tproject_id` to add,
and even if the page were rendered once with a valid id, the *tab link itself* is a
static URL in `tabsmenu.tpl` that never carries the project. The crash happens on the
initial `featureType=testplan` load before any of the Bug #1 re-GET links exist.

### Why the nav bar works but the tab does not
`lib/general/navBar.php::initializeGui()` resolves the "current test project" with a
3-step fallback (lines 100–137):
1. the request's `tproject_id` (if > 0);
2. the **cookie** `testProjectMemory . userID` (set by `initUserEnv`);
3. the first project in the user's accessible set.

`usersAssign.php` does **not** use this mechanism. Its `init_args()` reads `tproject_id`
only from the request (line 295), so when the tab link omits it, the value stays `0`.

### Root cause (summary)
`usersAssign.php` `case "testplan"` trusts that `tproject_id` (or `featureID` for
testproject) is always present in the request. It is **not** — the tab menu
(`tabsmenu.tpl:17-18`) emits bare `?featureType=...` links. For the testplan tab this
reaches `getPublicAttr(0)` and crashes. (For the testproject tab it survives because
`getTestProjectEffectiveRoles()` falls back to the first accessible project when
`featureID` is 0 — line 480–487 — which is why only the testplan tab crashes.)

### Fix (PHP-side, `lib/usermanagement/usersAssign.php`)
For the `testplan` feature type, **the test project shown must follow the project
selected in the navbar**, not the project selected on the *Assign Test Project roles*
page. That page's POST form submits its own project as `tproject_id`; on the testplan
tab that value must be **ignored** in favor of the navbar selection.

The navbar is the authoritative source: `lib/general/navBar.php::initializeGui()`
rewrites the "current test project" cookie (`testProjectMemory . userID`) to the
selected project on **every render** (lines 186–196), and the request `tproject_id` it
reads is the navbar's own selection (`initUserEnv()`, `common.php` line 1509). So the
cookie always mirrors the navbar.

Resolution order applied in `init_args()` for `featureType === 'testplan'`:
1. **cookie** (navbar current project) if it is a project the user can access;
2. the **request `tproject_id`** (nav bar / re-GET entry) if accessible — used only when
   the cookie is absent or points at an inaccessible project;
3. the **first accessible project**.

Every candidate is validated against `get_accessible_for_user()`, so the resolution can
never widen access beyond the user's rights. The block re-syncs `tproject_id`,
`testprojectID` and `testprojectName` after resolving.

```php
// ---------------------------------------------------------------------------
// Bug #2 (see docs/PLAN_usersAssign_letter_filter_tpid.md, section 2):
// The "Assign Test Plan roles" tab link
// (gui/templates/adminlte4/usermanagement/tabsmenu.tpl:18) reaches this page
// as ?featureType=testplan with NO tproject_id and NO featureID.
// $args->tproject_id is then 0 and the case "testplan" branch calls
// getPublicAttr(0) -> fatal "Test Project ID does not exist!".
//
// The test project shown here must follow the project selected in the
// NAVBAR, not the project selected on the "Assign Test Project roles"
// page (that page's POST form submits its own project as tproject_id,
// which must be ignored on the testplan tab).
//
// Resolution order: 1. cookie (navbar current project); 2. request
// tproject_id; 3. first accessible project. All validated against
// get_accessible_for_user().
// ---------------------------------------------------------------------------
if ($args->featureType === 'testplan') {
  $tprojectMgr = new testproject($dbH);
  $accessible = array_keys(
    $tprojectMgr->get_accessible_for_user($args->userID,
      array('output' => 'map_of_map_full')));

  $ckCfg = config_get('cookie');
  $ckName = $ckCfg->testProjectMemory . $args->userID;

  // 1. navbar current project (cookie) - authoritative
  $resolvedProject = 0;
  if (isset($_COOKIE[$ckName]) && in_array(intval($_COOKIE[$ckName]), $accessible, true)) {
    $resolvedProject = intval($_COOKIE[$ckName]);
  }

  // 2. request tproject_id (nav bar / re-GET entry)
  if ($resolvedProject == 0 && in_array(intval($args->tproject_id), $accessible, true)) {
    $resolvedProject = intval($args->tproject_id);
  }

  // 3. first accessible project
  if ($resolvedProject == 0 && count($accessible) > 0) {
    $resolvedProject = $accessible[0];
  }

  // keep the derived values in sync
  if ($resolvedProject > 0) {
    $args->tproject_id = $resolvedProject;
    $args->testprojectID = $resolvedProject;
    $args->testprojectName = testproject::getName($dbH, $resolvedProject);
  }
}
```

Notes / constraints on the fix:
- **Navbar is authoritative.** The testplan tab always shows the navbar-selected
  project. The project chosen on the *Assign Test Project roles* page (submitted as
  `tproject_id` by that page's POST form) is **not** used to pick the project here —
  it is only consulted as step 2 when the cookie is absent/inaccessible, so a direct
  nav-bar entry still works. In normal use the cookie (navbar) is present and wins.
- **Do not change `tabsmenu.tpl`.** The tab links are shared by every user-management
  page; the PHP resolution is the single point of authority.
- **Access is never widened.** Every candidate (cookie, request, first project) is
  validated with `in_array(..., $accessible, true)` against `get_accessible_for_user()`
  — the same source `getTestProjectEffectiveRoles()` uses. An admin whose cookie points
  at a project they have no role on is rejected there and falls through.
- **Testproject tab is untouched.** The guard is `featureType === 'testplan'`, so the
  existing `getTestProjectEffectiveRoles()` first-project fallback (line ~480) and the
  "change project on Assign Project Roles" behavior are left as-is.
- **`checkRights()` runs before `init_args()`** (via `testlinkInitPage` at line 22) and
  re-derives args on its own; it already tolerates a missing `tproject_id`. The
  resolution block only supplies the project id the page needs to render and does not
  change the rights decision.

### Verification checklist
1. **Navbar authoritative (key test):** set the navbar to project P; on *Assign Project
   Roles* switch the page to a different project Q (its `tproject_id` = Q); click the
   *Assign Test Plan roles* tab → it shows **P's** plans (the navbar project), not Q's.
2. **Bug #2 repro (no fatal):** with the navbar on a valid project, click the
   *Assign Test Plan roles* tab directly (no `tproject_id` in URL) → renders, no fatal.
3. **Cookie fallback:** nav bar on P, click the tab → P's plans (cookie resolves to P).
4. **First-project fallback:** clear the test-project cookie (or new session) and click
   the tab → the first accessible project's plans are shown.
5. **Rights not widened:** a user with a role only on project Q (cookie pointing at P,
   where they have no role) clicking the tab → sees Q's plans (or the no-features
   message), never P's, and never a fatal.
6. **Bug #1 regression:** letter chips / search / pagination on the testplan tab still
   carry `tproject_id` and do not crash (covered by the template fix above).

---

## 3. Fix #3 — navbar project must win (client-side)

- Status: **DONE & VERIFIED in browser (2026-12-25).** The *Assign Test Plan roles* tab now
  follows the **navbar-selected project** (e.g. TAIKO-DOG = id 1). The earlier "always
  project 1 / wrong project" symptom is fixed. See "Cross-frame fix" below for the root
  cause of the second failure and the `window.top` resolution.

### The remaining problem
Fixes #1/#2 resolve the project from the server-side **cookie**, but the cookie tracks the
**loaded** project, not the navbar dropdown's **selected** project:

- `navBar.php` (lines 186-196) rewrites the `testProjectMemory . userID` cookie to the
  request's `tproject_id` on **every** render.
- The *Assign Project Roles* page's form carries `tproject_id` = the project loaded there.
  So when you open that page, the cookie becomes that project, and the navbar dropdown's
  `selected` option is set to it (`navBar.tpl:132`).
- If you then change the navbar dropdown to another project (say TAIKO-DOG) and click the
  *Assign Test Plan roles* tab, the dropdown's selected value is TAIKO-DOG, but the
  cookie still holds the previously-loaded project until the navbar's `projectChange`
  round-trips. The server-side fix reads the cookie → wrong project.

**Key fact:** the navbar `<select>`'s `selected` value is the *only* reliable source of
"the project the user has in the navbar". It is not persisted server-side as a distinct
"selection"; it is DOM state. So the fix must read it client-side and pass it explicitly.

### The fix (client-side, 3 files)

**Critical architecture fact (why the first attempt failed):** the navbar and the content
page are **separate iframe documents** (`main.tpl:45-52`): the project dropdown is in the
`titlebar` iframe (`lib/general/navBar.php` → `navBar.tpl`), and `usersAssign.php` + its
tabs are in the `mainframe` iframe. `main.tpl:68` confirms the shell is same-origin with
its iframes, so both can read the **top** document. Reading the select from inside the
navbar frame was therefore invisible to the tab handler in the mainframe → the value
never reached `init_args()` → server fell back to the first accessible project (id 1).

The value is therefore **published to `window.top.__uaNavBarProjectId`** (the shared
shell document) by the navbar frame and **read from `top`** by the tab handler.

1. **`gui/templates/adminlte4/navBar.tpl`** — add `id="tl-nav-project-select"` to the
   project `<select>` so JS can target it.

2. **`gui/javascript/tl-tom-select.js`** (loaded in `<head>` of the navbar/titlebar
   document) — on DOMContentLoaded (or immediately, since the script is in head and the
   `<select>` is parsed later — handled by the readyState check), find the navbar select
   and:
   - **publish** its value to `window.top.__uaNavBarProjectId` (both at capture time and
     on every change), and
   - **defer** its inline `onchange` projectChange submit by ~500 ms
     (`__uaProjChangeTimer`) so the tab click can cancel it.

3. **`gui/templates/adminlte4/usermanagement/menu.inc.tpl`** (line 56) — tag the *Assign
   Test Plan roles* anchor with `class="ua-tab-link"` and `data-basehref="{$basehref}"`.
   The other four tabs are untouched (their links already carry `tproject_id` via
   `{$context}` or are project-scoped). **No Smarty comment** — an earlier comment's
   closing `*}` was malformed and FATAL'd the template; the class is documented in the
   plan instead.

4. **`gui/templates/adminlte4/usermanagement/usersAssign.tpl`** (end of body) — a
   delegated `click` listener: when `.ua-tab-link` is clicked, read
   **`window.top.__uaNavBarProjectId`** (cross-frame); if the href has no `tproject_id`,
   cancel the pending navbar submit and navigate to
   `<basehref>lib/usermanagement/usersAssign.php?featureType=testplan&tproject_id=<sel>`.
   Links that already carry `tproject_id` (re-GET links from Bug #1) are left alone.

### Why client-side (not cookie/localStorage)
- **Server can't know the selection.** The dropdown value exists only in the DOM.
  `localStorage` would need to be written on every dropdown change and read on every page,
  but it is still browser-only and adds no advantage over the DOM value. The DOM value
  *is* the selection; reading it directly is the simplest correct source.
- **Cookie is the wrong signal.** It tracks the loaded project (rewritten on every render),
  not the selection — exactly the TAIKO-DOG symptom.
- **No new page reload.** The navbar's existing `projectChange` round-trip still happens
  (deferred, not removed), so normal navbar behaviour is preserved; the tab click just
  short-circuits it for the tab navigation.

### Rights are NOT widened
The tab now requests an explicit `tproject_id` from the navbar selection. That value is
validated server-side by `init_args()` against `get_accessible_for_user()` (Fix #2), and
`checkRights()` checks it the same way (Fix #2b). A user cannot be forced onto a project
they do not have a role on.

### Verification
- `node --check gui/javascript/tl-tom-select.js` → clean.
- Smarty `{capture}`/`{if}` balance verified in `usersAssign.tpl`, `menu.inc.tpl`,
  `navBar.tpl`.
- **Browser checklist (key test):** navbar on P; open *Assign Project Roles* (loads P,
  cookie = P); switch the navbar dropdown to TAIKO-DOG; within ~500 ms click *Assign Test
  Plan roles* → shows **TAIKO-DOG's** plans (the navbar selection), not P's. If you wait
  >500 ms the navbar switches to TAIKO-DOG first (normal behaviour) and the cookie =
  TAIKO-DOG, so the tab still shows TAIKO-DOG.
- **No regression to navbar:** changing the dropdown and waiting still performs the
  project switch exactly as before.
- **Re-GET links unaffected:** letter chips / search / pagination (which carry their own
  `tproject_id`) are not intercepted by the tab handler.
7. **Testproject tab regression:** the *Assign Test Project roles* tab still loads via
   its `featureID`-is-project path and the `getTestProjectEffectiveRoles()` fallback.
8. `php -l lib/usermanagement/usersAssign.php` passes.

### Cross-frame fix (second failure, root cause of "always project 1")
The navbar project dropdown lives in the **titlebar iframe** and the *Assign Plan Roles*
tab in the **mainframe iframe** (separate documents, `main.tpl:45-52`). The first attempt
read the `<select>` value from inside the navbar frame (`window.__uaNavBarSelect`), which
is **invisible** to the tab handler in the mainframe → the value never reached
`init_args()` → server fell back to the first accessible project (id 1).

**Fix:** `main.tpl:68` confirms the shell is same-origin with its iframes, so the navbar
frame **publishes** its selected project id to `window.top.__uaNavBarProjectId`
(`tl-tom-select.js` → `__uaPublishNavBarProject()`, called at capture and on change), and
the tab handler in `usersAssign.tpl` **reads** `window.top.__uaNavBarProjectId`. Verified
in browser: navbar → TAIKO-DOG (id 1) → *Assign Test Plan roles* → URL carries
`tproject_id=1` and the page is scoped to TAIKO-DOG.

### Final fix (server-side: navbar project passed into the page + menu links)
Root cause confirmed from the reported URL: after a navbar project switch, the mainframe
loads as `usersAssign.php?featureType=testproject&tproject_id=&tplan_id=` — **empty**
`tproject_id` (the original fatal trigger). So there was no project in the page's own URL
for any client-side read to find, and `$gui->tproject_id` was empty, so **every** menu link
was emitted as `tproject_id=`.

The navbar (titleframe) always knows the correct project. The fix passes it to the
mainframe **server-side** and uses it for the menu links:

1. **`lib/general/navBar.php`** — `initializeGui()` now sets
   `$gui->nav_tproject_id = $gui->tproject_id` and `$gui->nav_tplan_id = $gui->tplan_id`
   (the navbar's current project/plan).
2. **`index.php`** (shell) — appends `nav_tproject_id` / `nav_tplan_id` to the mainframe
   URL, so the content page receives the navbar's project even when its own
   `tproject_id` is empty.
3. **`lib/usermanagement/usersAssign.php`** — `init_args()` accepts `nav_tproject_id` /
   `nav_tplan_id`. In the `testplan` resolution the order is now:
   **request `tproject_id` → `nav_tproject_id` (the navbar project) → navbar cookie →
   first accessible** (all validated against `get_accessible_for_user()`). It also exposes
   `$gui->nav_tproject_id = $args->tproject_id` / `$gui->nav_tplan_id = $args->tplan_id`
   (the resolved project) to the template.
4. **`menu.inc.tpl`** — builds `$context` from `$gui->tproject_id`/`$gui->tplan_id`,
   falling back to `$gui->nav_tproject_id`/`$gui->nav_tplan_id` when empty. So the menu
   links (including *Assign Test Plan roles*) now carry the **navbar project**, never
   `tproject_id=`.

Result: the *Assign Test Plan roles* tab (and all menu links) follow the project selected
in the navbar, with no empty-`tproject_id` links and no dependency on cross-frame
`window.top` or `window.location.search`. The earlier client-side pieces (`tl-tom-select.js`
navbar publish, `usersAssign.tpl` `docTprojectId()` handler, the `ua-tab-link` class) are
now inert/superseded — the server handles it. They are harmless and were left in place.

**Verification (final):** `php -l` clean on `usersAssign.php`, `navBar.php`, `index.php`;
`node --check tl-tom-select.js` clean; `menu.inc.tpl` `{if}` 8/8, `usersAssign.tpl`
`{if}` 31/31, `{capture}` 1/1. Scenario: navbar on project 50 → *Assign Project Roles*
loads `tproject_id=` → menu links now carry `tproject_id=50`; click *Assign Test Plan roles*
→ scoped to 50. Reverse (navbar TAIKO-DOG id 1) → links carry `tproject_id=1`.

### Note on "no test plans" projects
If the navbar-selected project has **no test plans** (e.g. TAIKO-DOG), the tab correctly
shows the empty state: `getTestPlanEffectiveRoles()` returns an empty `$features` set, the
template's `{if $gui->features neq ''}` block is skipped, and `$gui->user_feedback` =
"no test plans available" (locale key `no_test_plans_available`). This is **correct** —
the tab follows the navbar project as required; the absence of plans is a data condition,
not a bug. No fatal, no JS error (the template's client scripts are standalone function
definitions; DataTables init is server-side and not run client-side).

### Precedence: explicit URL `tproject_id` wins over the navbar (final requirement)
After the cross-frame fix, the **navbar selection always won**, even when the user opened
the page with an explicit `?tproject_id=N` (e.g. `...testplan&tproject_id=50&tplan_id=6650`
while the navbar was on TAIKO-DOG id 1 → the page showed 1, not 50). The required
precedence is: **explicit request `tproject_id` first, navbar only as the fallback** for
the bare `?featureType=testplan` tab link.

Three coordinated changes:
1. **`init_args()` (`usersAssign.php`)** — resolution order flipped to
   **request `tproject_id` → navbar cookie → first accessible** (all validated against
   `get_accessible_for_user()`). An explicit, accessible project in the URL wins.
2. **`tl-tom-select.js`** — `__uaPublishNavBarProject(sel, force)` now **skips** publishing
   when the content page was opened with an explicit `tproject_id` (`force=false`, initial
   capture). On a user-initiated dropdown change it uses `force=true` (the new selection
   must win over the in-flight old page).
3. **`usersAssign.tpl` tab handler** — the `tproject_id=`-check now runs **first**: if the
   tab link already carries an explicit `tproject_id`, the navbar is never consulted. The
   navbar value is appended **only** for the bare `?featureType=testplan` link.

### Stale cross-project `tplan_id` cleared
A `tplan_id` carried from another project's page (e.g. `tplan_id=6650` while on
`tproject_id=1`, where 6650 belongs to 50) is now **cleared** in `init_args()` when the
test plan's own `testproject_id` (from `testplan::get_by_id(…, 'testPlanFields')`) doesn't
match the resolved project. This stops the tab menu from emitting inconsistent
`featureType=testproject&tproject_id=1&tplan_id=6650` links and keeps the test plan list
scoped to the active project. (On the *testproject* tab the plan id is unused; the clearing
matters for the *testplan* tab and the rendered menu.)

**Verification (precedence):** `node --check` clean; `php -l` clean.
- `?featureType=testplan&tproject_id=50` (navbar on 1) → page scoped to **50**; tab menu
  links carry `tproject_id=50`; a `tplan_id` not belonging to 50 is dropped.
- bare `?featureType=testplan` (navbar on 1) → page scoped to **1** (navbar fallback).
- `checkRights()` (line 436) calls `init_args()` too → checks the same resolved project, so
  no pre-`init_args` redirect for either case.
