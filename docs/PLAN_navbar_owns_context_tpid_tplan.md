# Plan: NAVBAR owns `tproject_id` / `tplan_id` — definitive context architecture
- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Status: **IMPLEMENTED (2026-12-26).** Branch `2.0.0-20261225-chosen-to-tom-select-migration`.
  Files changed: `lib/usermanagement/usersAssign.php` (new `resolveContext()`,
  both feature types, dropped `nav_*` reads), `index.php` (navbar-first shell
  default via `$gui->prjSet` + dropped the `nav_*` mainframe append),
  `gui/javascript/testlink_library.js` (`changeFeature()` echoes the context),
  `gui/templates/adminlte4/usermanagement/usersAssign.tpl` (ids on the two hidden
  fields + `tplan_id` on chips/pagination), `lib/general/navBar.php` (dropped the
  dead `nav_*` echo). All PHP lint clean; Smarty tags balanced; `node --check`
  clean. Browser verification per §7 is the remaining gate. Supersedes the
  per-page piecemeal fixes recorded
  in `docs/PLAN_usersAssign_letter_filter_tpid.md` (the `nav_tproject_id` channel,
  the cookie read, and the client-side `__uaNavBarProjectId` machinery, which is
  already reverted in `gui/javascript/tl-tom-select.js`).
- Scope: the `adminlte4` shell + the tab-menu page **User Management → Assign
  roles** (`lib/usermanagement/usersAssign.php`, `featureType=testproject|testplan`,
  tab strip: View Users / View roles / Assign Test Project roles / Assign Test Plan
  roles). Same template, same defects on both tabs.
- Invariant: **zero regressions.** Every change below is additive or a localised
  fix to a link that is *already wrong*; no behaviour that currently works is
  altered. See §6.

---

## 0. Why it is a nightmare (root cause, verified in code)

The whole UI is a **3-document shell** (`gui/templates/adminlte4/main.tpl`):

```
index.php  (top)  ->  renders main.tpl, holds two iframes:
  ├─ titlebar iframe  -> lib/general/navBar.php  (project / plan <select> switchers)
  └─ mainframe iframe -> the requested page (e.g. usersAssign.php)  [its own document]
```

The selected project / plan is **not** stored anywhere authoritative. It is
recomputed independently, from *different* inputs, in each document, by up to
**five** overlapping mechanisms:

| # | Mechanism | Where | Source it reads |
|---|-----------|-------|-----------------|
| M1 | Request `tproject_id` / `tplan_id` | every page (`init_args`), and the shell `index.php:111-114,149-173` | the page's own URL |
| M2 | `initUserEnv` first-accessible fallback (`common.php:1500-1502` `key($gui->prjSet)`) + plan setup (`:1531-1533`) | `navBar.php` **and** `index.php` **and** most pages | whichever request value survives, else first accessible |
| M3 | `testProjectMemory . userID` cookie (`navBar.php:115-137,194`) | navbar | the previously-loaded project |
| M4 | the shell's `nav_tproject_id` / `nav_tplan_id` channel (`index.php:180`, read by `usersAssign.php:282-283,388-390`) | shell → mainframe | the navbar value **at shell-render time** |
| M5 | ad-hoc cross-frame / client JS (the reverted `__uaNavBarProjectId`, the `window.top` resolution) | `tl-tom-select.js` (reverted), `navBar.tpl` | the DOM `<select>` |

The defect is a **split brain with a stale read**:

1. `index.php` renders the shell. `initGui()` (149-155) builds
   `titleframe = navBar.php?tproject_id={gui->tproject_id}&tplan_id=...` from the
   **request value** (M1/M2). So the navbar dropdown is seeded by the page's own
   URL, not by any persistent "current project".
2. The navbar (`navBar.php::initializeGui`, 100-137) re-resolves the project from
   its own request value, then the cookie (M3), then first-accessible (M2) and
   **rewrites the cookie** (`tlSetCookie`, `:194`).
3. When the user changes the project in the navbar dropdown, `navBar.tpl:126`
   posts `index.php?action=projectChange` (`target=_top`). `index.php` re-resolves
   (M1/M2), renders the shell **again**, and reloads **both** iframes with the new
   `tproject_id` — the navbar now shows the new project and the mainframe page is
   re-fetched.
4. **The trap:** the navbar's *displayed* value (M5, the only thing the user sees)
   and the shell's *request/cookie* value (M1/M3) are different things that only
   converge *after* a full round-trip. Any mainframe navigation that does not
   route back through `index.php` (a tab link, a filter chip, a re-GET, the
   feature `<select>`) loads the page **directly** in the mainframe with a stale
   or empty `tproject_id`, and each of M1-M4 then resolves it to a *different*
   value. That is the "it's not working": the tab page shows project X while the
   navbar shows project Y.

---

## 1. Target architecture — ONE source of truth: the NAVBAR

**Rule:** for the tab-menu feature, **only the NAVBAR may change
`tproject_id` / `tplan_id`.** Every content page and every in-page control
(read-only display, tab links, filter chips, search form, pagination, the feature
`<select>`, hidden POST fields) is a **pure consumer** of the navbar context: it
reads it once, resolves it exactly once, and never lets a URL param diverge from
it.

```
┌────────────────────────────────────────────────────────────────────────┐
│  NAVBAR (titlebar iframe) = SINGLE SOURCE OF TRUTH                      │
│    "current test project / test plan"                                  │
│    = the selected value of #tl-nav-project-select (+ the plan select)  │
│    Persisted for the session: the `testProjectMemory.<uid>` cookie      │
│    (already written by navBar.php:194). The plan is session-scoped.     │
│                                                                        │
│  └─ user changes project/plan (the ONLY mutating entry point)           │
│       POST index.php?action=projectChange | planChange   (target=_top) │
│         └─ shell index.php re-resolves and reloads BOTH iframes        │
│              ├─ navbar:   shows the new value (dropdown selected)       │
│              └─ mainframe: re-fetches the page carrying the new value   │
└────────────────────────────────────────────────────────────────────────┘
                                    │  the value flows DOWN into the mainframe
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  SHELL (index.php) = the only writer into a page URL.                  │
│    It stamps the navbar context onto BOTH frames and, critically,       │
│    onto the MAINFRAME URL as the page's own `tproject_id`/`tplan_id`.   │
│    It no longer needs a separate `nav_tproject_id` channel for the tab  │
│    feature.                                                             │
│                                                                        │
│  index.php?...&reqURI=<page>  ──►  index.php?tproject_id=N&reqURI=<page>│
└────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│  CONTENT PAGE (usersAssign.php) = READ-ONLY consumer.                   │
│    resolveContext()  runs ONCE in init_args():                          │
│       1. request tproject_id / tplan_id  (== the navbar value, stamped  │
│          by the shell or echoed back by the page's own links)          │
│       2. session testProjectMemory.<uid> cookie (the navbar's value)    │
│       3. first accessible project  (last resort)                        │
│    → $args->tproject_id / $args->tplan_id  (the ONE value)             │
│    validate ownership (plan must belong to project) + rights.          │
│                                                                        │
│    Everything downstream reads the ONE value:                          │
│      ├─ body            (initializeGui: $gui->tproject_id / tplan_id)   │
│      ├─ tab menu        (menu.inc.tpl $context)                         │
│      ├─ re-GET links     (filter chips / search / pagination)           │
│      ├─ feature <select> (changeFeature() echoes it back)               │
│      └─ hidden POST      (tproject_id / tplan_id)                       │
└────────────────────────────────────────────────────────────────────────┘
```

Properties that make it definitive:

- **Single writer.** Only the navbar POSTs a change. Nothing else can move the
  context, so there is nothing for a page to "fight" the navbar over.
- **Single reader / single resolution.** Each page resolves exactly once and the
  whole document (body + tabs + links + forms) is derived from that one value —
  no second `$gui->tproject_id` that diverges from the tabs.
- **No cross-frame JS.** We do **not** reach into the navbar DOM. The value
  travels over the wire (navbar → POST → shell → mainframe URL → page), so there
  is no `window.top` / `__uaNavBarProjectId` fragility (the cause of the reverted
  Fix #3).
---

## 2. What changes (per file)

### 2.1 `index.php` — the shell becomes the single URL writer
- Keep M2 resolution (`initUserEnv`), but make the shell default **navbar-first**:
  when the request has no `tproject_id`, prefer the `testProjectMemory.<uid>`
  cookie over `key(prjSet)`, so the shell's default is the navbar's persisted
  project, not the alphabetically-first accessible one. This is the only way a
  bare deep-link / F5 reproduces the navbar selection.
- `initGui()`: keep stamping the context onto the **mainframe** URL as the page's
  own `tproject_id` / `tplan_id` (already done at `index.php:172-173`). **Remove
  the now-redundant `nav_tproject_id` / `nav_tplan_id` append (line 180)** for the
  tab feature — the page no longer needs a second channel; its own params *are*
  the navbar value.
- The navbar value reaching the shell comes from `action=projectChange` (the
  navbar's own POST). No change to that round-trip; it is already correct.

### 2.2 `lib/general/navBar.php` — keep, and make it the *persistent* owner
- Keep writing the `testProjectMemory.<uid>` cookie (`:194`) on every render —
  this **is** the navbar's persistence and the shared source of truth.
- Keep the resolution order (request → cookie → first-accessible) — it already
  favours the request, which is the navbar's own selection on the round-trip.
- No client JS. `#tl-nav-project-select` `onchange="this.form.submit()"` stays.
  The reverted `tl-tom-select.js` interception stays reverted — do not re-add.

### 2.3 `lib/usermanagement/usersAssign.php` — one resolver, one value
Replace the current ad-hoc block (`init_args` 375-415: the `testplan`-only cookie
fallback, and the `nav_tproject_id` fallback at 388-390) with a small, **explicit**
resolver used for **both** feature types:

```php
// NEW helper in usersAssign.php (single place the context is resolved)
function resolveContext(&$dbH, $args) {
  $tprj = new testproject($dbH);
  $accessible = array_keys(
    $tprj->get_accessible_for_user($args->userID, ['output' => 'map_of_map_full']));

  // 1. request value (the navbar selection, stamped by the shell / echoed by links)
  $pid = 0;
  if (in_array(intval($args->tproject_id), $accessible, true)) { $pid = intval($args->tproject_id); }
  // 2. navbar session cookie (the navbar's persisted project)
  if ($pid == 0) {
    $ck = config_get('cookie');
    $name = $ck->testProjectMemory . $args->userID;
    if (isset($_COOKIE[$name]) && in_array(intval($_COOKIE[$name]), $accessible, true)) {
      $pid = intval($_COOKIE[$name]);
    }
  }
  // 3. first accessible (last resort)
  if ($pid == 0 && count($accessible) > 0) { $pid = $accessible[0]; }

  if ($pid > 0) {
    $args->tproject_id = $pid;
    $args->testprojectID = $pid;
    $args->testprojectName = testproject::getName($dbH, $pid);
    // validate the plan belongs to the resolved project (clear stale plan)
    if (intval($args->tplan_id) > 0) {
      $info = (new testplan($dbH))->get_by_id(intval($args->tplan_id),
        ['output' => 'testPlanFields', 'testPlanFields' => 'testproject_id']);
      if (is_null($info) || intval($info['testproject_id']) != $pid) {
        $args->tplan_id = 0; $args->testplanID = 0;
      }
    }
  }
  return $args;
}
```

- Call it once, **unconditionally** (both `testproject` and `testplan`), right
  after the params are read, in `init_args()`. Delete the current
  `if ($args->featureType === 'testplan') { … }` block (375-415).
- `initializeGui()` (832-833) keeps deriving `$gui->tproject_id / tplan_id` from the
  resolved `$args` (already does). **Remove** the `$args->nav_tproject_id /
  nav_tplan_id` reads (282-283, 301-302) once `index.php` no longer sends them.
- `checkRights()` (439-442) already reads the resolved value; keep it.

This is behaviour-preserving for the cases that work today (request value present
and accessible → step 1) and fixes the cases that break (empty/stale request →
steps 2/3 now give the navbar value instead of `key(prjSet)`/first-accessible).

### 2.4 `gui/templates/adminlte4/usermanagement/menu.inc.tpl` — already clean
It already builds `$context` from `$gui->tproject_id / tplan_id` (17-19), which are
the resolved values. **No change** — it is the model the other links should match.

### 2.5 `gui/templates/adminlte4/usermanagement/usersAssign.tpl` — close the leaks
The body is a pure consumer, but in-page navigations must not drop the context:

1. **Feature `<select>`** (`featureSel`, line 181 → `changeFeature`,
   `testlink_library.js:410-423`). `changeFeature()` navigates to
   `usersAssign.php?featureType=…&featureID=…` **with no `tproject_id`/`tplan_id`**,
   so selecting a different test plan silently falls back to
   `key(prjSet)`/first-accessible — it can land on a different project than the
   navbar. **Fix:** carry the context back (see §3).
2. **Filter chips / search / pagination** already carry `tproject_id`
   (`usersAssign.tpl:116,121,132-133,305,313,319`). **Keep**, and add
   `&tplan_id={$gui->tplan_id}` to the chips/pagination so the plan survives paging
   on the testplan tab (the search form already sends it at 133).
3. **The tab strip** switches *feature*, not project. Because the body and the
   tabs share the one resolved value, switching tabs never changes the project.
   **No per-tab project logic.**

---

## 3. The `changeFeature` fix (the concrete "it's not working" bug)

`gui/javascript/testlink_library.js` → `changeFeature` (410-423) currently drops
the context:

```js
function changeFeature(feature) {
  var tmp = document.getElementById('featureSel');
  var fID = tmp ? tmp.value : '';
  if (!fID) { return; }
  // NAVBAR-owns-context: echo the page's project/plan back (they are the
  // navbar values). Without this, changing the feature re-resolves the project
  // from scratch and can diverge from the navbar.
  var tpid = document.getElementById('ctx_tproject_id');
  var tid  = document.getElementById('ctx_tplan_id');
  var ctx  = (tpid ? '&tproject_id=' + tpid.value : '') +
             (tid  ? '&tplan_id=' + tid.value : '');
  location = fRoot + 'lib/usermanagement/usersAssign.php?featureType=' +
             feature + '&featureID=' + fID + ctx;
}
```

`usersAssign.tpl`: give the two hidden POST fields (159-160) ids so JS can read
them: `id="ctx_tproject_id"` / `id="ctx_tplan_id"`. Single-caller function
(verified: only `usersAssign.tpl` references `changeFeature`). For the `testplan`
feature the select's options are plans of *one* project — the resolved project —
so carrying it back never crosses projects. For `testproject` `tplan_id` is 0.

---

## 4. What is deliberately NOT changed (zero-regression guardrails)

- **No change to `initUserEnv`'s contract** for non-tab pages. The navbar-first
  tweak (2.1) only affects the *default* when the request has no `tproject_id`;
  pages that always carry one are untouched.
- **No cross-frame / client-side JS** for the value. The reverted
  `__uaNavBarProjectId` / `window.top` machinery is not re-introduced.
- **No change to rights.** The resolver validates every candidate against
  `get_accessible_for_user` (access can never widen). `checkRights` /
  `checkRightsForUpdate` / `doUpdate` are untouched.
- **No change to the plan-ownership rule.** A `tplan_id` that does not belong to
  the resolved project is cleared (existing behaviour, now applied uniformly).
- **The `testproject` feature keeps working as before** (request value present →
  step 1). Only the empty/stale path changes, and it changes *toward* the navbar.
- **Other usermanagement pages** (`usersView.php`, `rolesView.php`) use
  `menu.inc.tpl` but self-resolve via `initUserEnv`; out of scope, untouched.

## 5. The invariant, in one sentence

> For the tab-menu feature, `tproject_id`/`tplan_id` are **set only by the
> NAVBAR** (via `projectChange`/`planChange`), **carried to pages only by the
> SHELL** (mainframe URL) or the **session cookie**, and **resolved exactly once
> per page** — so the body, the tab strip, the re-GET links and the forms can
> never disagree about the project.

## 6. Why this is definitive (vs. the previous fixes)

| Previous approach | Why it kept breaking | This design |
|-------------------|----------------------|-------------|
| Per-tab `nav_tproject_id` fallback (`usersAssign.php:388-390`) | A second, parallel value that only matched the navbar at shell-render time; stale after any direct mainframe GET | One resolver, one value; the navbar value arrives as the page's own `tproject_id` (shell) or the cookie (direct GET) |
| Client-side `__uaNavBarProjectId` / `window.top` (reverted) | Depends on iframe timing, same-origin assumptions, and the DOM `<select>`; breaks on F5 / deep link / slow shell | Value travels over the wire; no cross-frame JS |
| `key(prjSet)` first-accessible default | Picks the alphabetically-first accessible project, which is often *not* the navbar's project → "always wrong" project after a tab click | Navbar-first: request → **cookie (navbar)** → first-accessible, so the default *is* the navbar's project |
| `changeFeature` dropping `tproject_id` | Selecting a feature re-resolved the project from scratch | `changeFeature` echoes the resolved context back |

## 7. Test plan (disposable projects; never on real data)

Setup: two projects A (id 1) and B (id 50); user has roles on both; A has plan
P1, B has plan P2.

1. Open *User Management → Assign Test Plan roles* with navbar on **A** → body and
   tabs show A/P1. ✓
2. In the navbar, switch project to **B** → page re-fetches, shows B/P2, navbar
   shows B. ✓
3. Click *Assign Test Project roles* tab (navbar on B) → shows **B** (not A, not
   first-accessible). ✓ *(the split-brain case.)*
4. Click *Assign Test Plan roles* tab (navbar on B) → shows **B/P2**. ✓
5. On the testplan tab, change the feature `<select>` to a different plan →
   stays on **B**. ✓ *(changeFeature fix.)*
6. Filter chip / search / pagination → stay on **B/P2** (tplan_id preserved). ✓
7. **F5 / direct mainframe GET** of the current tab (URL may have an empty or a
   plan-only `tproject_id`) → resolves to **B** via the navbar cookie. ✓
8. **Deep link** `usersAssign.php?featureType=testplan` opened in a fresh tab /
   after clearing shell state → resolves to the navbar cookie project **B**. ✓
9. **First-login fallback:** no cookie, no request value → first accessible
   project; navbar and page agree on it. ✓
10. **Rights:** user with no role on B cannot land on B (candidate rejected by
    `get_accessible_for_user`). ✓
11. **Regression:** *View Users* / *View roles* / Edit user tabs unchanged;
    `testproject` feature update still applies to the visible page only; console
    clean; no second backdrop; dark mode + print OK.

## 8. Files that change (minimal)

| File | Change | Risk |
|------|--------|------|
| `lib/usermanagement/usersAssign.php` | Replace the `testplan`-only block with `resolveContext()` (both types); drop `nav_tproject_id/nav_tplan_id` reads | Low — same order as today, now + cookie step, applied to both types |
| `gui/javascript/testlink_library.js` | `changeFeature()` echoes `ctx_tproject_id`/`ctx_tplan_id` | Low — single-caller function |
| `gui/templates/adminlte4/usermanagement/usersAssign.tpl` | id on the two hidden fields; add `tplan_id` to chips/pagination | Low — additive |
| `index.php` | navbar-first default in the shell; drop the `nav_*` append for the tab feature | Medium — shell default; gated by "request has no tproject_id" |
| `lib/general/navBar.php` | (optional) document it as the persistent owner; no logic change | None |

`navBar.tpl`, `menu.inc.tpl`, `aside.tpl`: **no change.**

## 9. Rollback

Each file change is independently revertable. If `changeFeature` needs to revert,
the feature `<select>` simply returns to today's behaviour (re-resolve from
scratch) — no crash. If `resolveContext` needs to revert, restore the current
`if (featureType === 'testplan')` block. No schema or migration dependency, so
rollback is a code revert only.




