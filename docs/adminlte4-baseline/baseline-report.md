# AdminLTE 4 Migration - Phase 0 Baseline Report

Deliverable **0.2**: document the "as-is" behavior of the current
**Dashio / Bootstrap 3** UI. This is the reference every later phase is
compared against. A page or flow that already misbehaves here is a
**pre-existing defect** (out of scope for the theme migration) and must not
*regress further*; a page that is clean here must stay clean.

- **Captured:** 2026-12-07T11:35:49Z
- **Host:** `http://localhost/tl20-git/` (Apache 2.4, PHP 8.5.0, MySQL `localhost:3307` / db `testlink20`)
- **Account:** `admin` (full permission)
- **Browser:** Playwright headless Chromium **131.0.6778.33**
- **Theme under test:** Dashio (the only theme in this cycle until the `theme` flag is introduced in Phase 1)
- **Raw data:** `baseline-data.json` (per-page console errors, failed requests, frames, status) and `phperr-verify.json` (PHP-error verification). Screenshots are the `<name>.png` files in this folder.

## 1. What was captured

Log in, then screenshot **one representative page per functional area** of the
Section 7.1 smoke matrix (15 pages). This is the *visual first pass*; the full
68-flow checklist in `../adminlte4-smoke-checklist.md` is executed per phase,
not all at baseline (Phase 0.2 asks for the screenshot set + a known-issues
list, which is what this document is).

| # | Page | URL | HTTP | Screenshot | Notes |
|---|---|---|---|---|---|
| 1 | home | `/index.php?lang=en` | 200 | `home.png` | Landing shell: `titlebar` iframe (navBar) + `mainframe` iframe |
| 2 | projectView | `/lib/project/projectView.php?tproject_id=1` | 200 | `projectView.png` | Project-scoped shell page |
| 3 | usersView | `/lib/usermanagement/usersView.php` | 200 | `usersView.png` | 2 theme-icon 404s (see §3.2) |
| 4 | usersAssign | `/lib/usermanagement/usersAssign.php?featureType=testproject` | 200 | `usersAssign.png` | |
| 5 | eventviewer | `/lib/events/eventviewer.php` | 200 | `eventviewer.png` | 3 theme-icon 404s (see §3.2) |
| 6 | cfieldsView | `/lib/cfields/cfieldsView.php` | 200 | `cfieldsView.png` | |
| 7 | cfieldsAssign | `/lib/cfields/cfieldsTprojectAssign.php` | 200 | `cfieldsAssign.png` | |
| 8 | keywordsView | `/lib/keywords/keywordsView.php` | 200 | `keywordsView.png` | |
| 9 | platformsView | `/lib/platforms/platformsView.php` | 200 | `platformsView.png` | |
| 10 | reqOverview | `/lib/requirements/reqOverview.php` | 200 | `reqOverview.png` | |
| 11 | reqMonitor | `/lib/requirements/reqMonitorOverview.php` | 200 | `reqMonitor.png` | |
| 12 | tcSearch | `/lib/testcases/tcSearch.php?doAction=userInput` | 200 | `tcSearch.png` | |
| 13 | metricsDash | `/lib/results/metricsDashboard.php` | 200 | `metricsDash.png` | **PHP fatal** (see §3.1) |
| 14 | planView | `/lib/plan/planView.php` | 200 | `planView.png` | |
| 15 | fullTextSearch | `/lib/search/searchMgmt.php` | 200 | `fullTextSearch.png` | |

All 15 pages returned **HTTP 200** and rendered their Dashio chrome. The
login flow itself succeeded and redirected to `/index.php?caller=login&tproject_id=0`.
No page had an **uncaught** client-side JS error. The only defects found are
the two recorded below.

## 2. Environment & method

- Each page was loaded in a clean Playwright context as `admin`; the harness
  recorded: final URL, HTTP status, console errors, failed requests (with
  status), the iframe set, and the presence of a PHP error banner in the HTML.
- The "PHP error present" check in the live capture used a text heuristic on
  the rendered HTML. Because it over-matched (it tripped on locale strings like
  `<b>warning</b> => "Warning!!"` that are part of normal page output), it was
  **re-verified** by re-fetching each flagged page and inspecting the actual
  output. Results: the heuristic produced **6 false positives**; only **1** of
  the 7 flagged pages has a genuine PHP error. See §4.
- The browser's own network log (reliable) independently caught the asset
  404s. A separate re-fetch surfaced one more missing icon the live pass
  didn't load. The union is the 4-icon list in §3.2.

## 3. Known issues (as-is baseline)

These are **pre-existing defects**. They are recorded so that, after the
AdminLTE 4 migration, we can prove we did not introduce them and can decide
deliberately whether to fix them (they are not required by the theme migration
and touching them here would violate the "no user-visible change" Phase 0 rule).

### 3.1 [HIGH] Metrics Dashboard throws a PHP fatal error (PHP 8)

- **Page:** `metricsDash` → `/lib/results/metricsDashboard.php`
- **Symptom:** the page renders a fatal-error body instead of the dashboard:
  `Fatal error: Uncaught TypeError: array_keys(): Argument #1 ($array) must be of type array, null given in .../lib/results/metricsDashboard.php:167`.
- **Likely cause:** on this project there is **no test-plan / execution data**,
  so a query that is expected to return an array returns `null`; `array_keys()`
  is then called on it. (A data-dependent code path, not a markup/theme issue.)
- **Baseline status:** **FAIL (pre-existing).** The dashboard does not render
  with an empty project.
- **Migration treatment:** out of scope for the theme work. If it is fixed, do
  it as a separately-reviewed data-guard change (e.g. `array_keys((array)$x)`
  or a null-guard) and re-baseline this page.

### 3.2 [MEDIUM] 4 UI icons 404 under the Dashio theme

- **Affected pages (live capture):** `usersView` (2), `eventviewer` (3). The 4th
  icon was caught by the verification re-fetch.
- **Missing asset paths** (all return HTTP 404):
  - `gui/themes/dashio/images/edit-undo.png`
  - `gui/themes/dashio/images/reset_filter.png`
  - `gui/themes/dashio/images/question16_16.gif`
  - `gui/themes/dashio/images/upload_16_greyed.png`
- **Root cause (verified on disk):** `gui/themes/dashio/` contains
  `css/`, `img/`, `lib/`, `login.html` — it has **no `images/` directory at
  all**. `gui/themes/dashio/img/` holds only 30 login/profile background assets.
  The four icons exist in the *other* theme at `gui/themes/default/images/`
  (each was located there). Dashio pages reference the non-existent
  `gui/themes/dashio/images/...` path, so the browser 404s. This is a theme
  asset-packaging gap in Dashio, **not** a markup bug introduced by this repo.
- **Baseline status:** **FAIL (pre-existing)** — broken/missing icons in the
  users and events views.
- **Migration treatment:** when the AdminLTE 4 tree is built (Phases 2-4), the
  equivalent icons must be resolved to the new AdminLTE/Bootstrap-icons set.
  The grep inventory produced in task 2.3 must list these four so they reach
  zero before Phase 5 (Section 7.2: "No 404s for theme assets").

### Not defects (false positives from the live heuristic)

The live capture flagged 6 pages with `phpError=true` that are actually clean
on re-fetch: `projectView`, `cfieldsView`, `cfieldsAssign`, `keywordsView`,
`platformsView`, `planView`. The only thing present was locale text such as
`<b>warning</b> => "Warning!!"` in the page output, not a PHP error. Treat
these six as **clean** for baseline comparison.

## 4. Verification of the `[PHP-ERR]` flag

The `phpError` boolean in `baseline-data.json` comes from a loose text match on
the rendered HTML and is therefore **not authoritative**. To get a trustworthy
known-issues list, each of the 7 flagged pages was re-fetched and the output
inspected (`phperr-verify.json`). Outcome:

| Page | Live flag | Verified result | Evidence |
|---|---|---|---|
| metricsDash | true | **Genuine fatal** | `TypeError: array_keys() ... metricsDashboard.php:167` |
| projectView | true | clean | match was `upload_16_greyed.png` locale/icon string |
| cfieldsView | true | clean | match was `upload_16_greyed.png` string |
| cfieldsAssign | true | clean | match was `upload_16_greyed.png` string |
| keywordsView | true | clean | match was `upload_16_greyed.png` string |
| platformsView | true | clean | matches were `warning`/`Delete platform?` locale strings |
| planView | true | clean | matches were `warning`/`Inactivate` locale strings |

**Bottom line:** 1 real PHP error, 6 false positives. The authoritative
baseline defect set is **exactly the two items in §3**.

## 5. Baseline vs. post-migration comparison (fill per phase)

Per Section 7.2, each later phase must show **no new** JS errors and **no new**
asset 404s relative to this baseline. Record here.

| Area / page | Baseline (Dashio) | After migration | Verdict |
|---|---|---|---|
| Login | OK (redirects to index) | | |
| home (shell) | OK | | |
| usersView | 2 icon 404s | | (pre-existing; must not grow) |
| eventviewer | 3 icon 404s | | (pre-existing; must not grow) |
| metricsDash | **PHP fatal (empty data)** | | (pre-existing) |
| all other 11 pages | OK | | |

## 6. Phase 0 exit-criteria status

| Item | Status |
|---|---|
| 0.1 Branch isolated (`2.0.0-December-2026-AdminLTE4`), worktree clean, two untracked `config_db*` left untracked | **Done** |
| 0.2 Baseline screenshots + known-issues list | **Done** (this report + 15 PNGs + `baseline-data.json` + `phperr-verify.json`) |
| 0.3 Smoke checklist | **Done** (`../adminlte4-smoke-checklist.md`, 68 flows) |
| 0.4 Pinned versions | **Done** (`../adminlte4-pinned-versions.md`: AdminLTE 4.10.4, Bootstrap 5.3.9, jQuery 3.4.1 kept, Font Awesome 6.2.0) |
| Tag `adminlte4-phase-0` | Pending commit |
