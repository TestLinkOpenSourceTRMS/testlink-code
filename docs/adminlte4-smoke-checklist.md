# AdminLTE 4 Migration - Functional Smoke Checklist (Phase 0.3)

This is the **regression contract**. The same list is run at:
- **Baseline (Phase 0)** against the current (Bootstrap 3 / Dashio) UI.
- **After every phase** that touches the UI (Phases 2-7), against the migrated UI.

A flow that **passes at baseline must pass after each phase**. If a flow fails
at baseline it is recorded as a **pre-existing defect** (out of scope for the
migration) and must not regress further.

How to run: in a clean profile (or with a known test account, e.g. `admin` /
`admin`), perform each step. Record **Pass / Fail / N/A (pre-existing) / Blocked**
plus a one-line note. Compare baseline vs. current column in
`baseline-report.md`.

Legend: `[ ]` unchecked. Roles in parentheses indicate the minimum account type
that can perform the action.

---

## 1. Authentication & session
- [ ] 1.1 Open `/login.php` -> login form renders (user, password, captcha if
      enabled, language). `(any)`
- [ ] 1.2 Valid login (`admin`) redirects to the correct landing page
      (`/index.php` or the project/role default). `(admin)`
- [ ] 1.3 Invalid password is rejected with the existing error, no account
      lockout behavior change. `(any)`
- [ ] 1.4 Language selection / `&amp;lang=` param changes the UI language on the
      login page. `(any)`
- [ ] 1.5 Logout from the header user menu clears the session and returns to
      `/login.php`. `(admin)`
- [ ] 1.6 Accessing a protected page while logged out redirects to login and
      returns to the original page after login (redirect-back). `(admin)`

## 2. Global chrome (layout / navigation)
- [ ] 2.1 Main navigation sidebar renders all top-level items for the role.
      `(admin)`
- [ ] 2.2 Clicking each top-level menu item opens the submenu and navigates.
      `(admin)`
- [ ] 2.3 Header user dropdown (profile / settings / logout) works. `(admin)`
- [ ] 2.4 Breadcrumbs on inner pages reflect the current location. `(admin)`
- [ ] 2.5 Responsive: at narrow width the hamburger/sidebar toggle works.
      `(admin)`
- [ ] 2.6 "New" quick-action links (e.g. New Test Case, New Build, New
      Requirement) open the correct creation form. `(admin)`

## 3. Projects
- [ ] 3.1 `/manageproject.php` lists projects; active/inactive state shown.
      `(admin)`
- [ ] 3.2 Create a new project (name, version) -> appears in list. `(admin)`
- [ ] 3.3 Edit project; delete project (confirm) -> removed from list. `(admin)`
- [ ] 3.4 Change project visibility (public/private) and default role
      assignments. `(admin)`
- [ ] 3.5 Select project in the header project switcher -> subsequent pages are
      scoped to it. `(admin)`

## 4. Test Planning
- [ ] 4.1 Test Plan Overview (`testplanning.php` / `overview.php`) lists plans.
      `(admin)`
- [ ] 4.2 Create / edit / delete a test plan. `(admin)`
- [ ] 4.3 "Run Test Cases": pick a test case -> run form -> record a result
      (pass/fail/blocked/notrun) with notes. `(admin)`
- [ ] 4.4 Result is stored and shown on the test case "Results" tab. `(admin)`
- [ ] 4.5 "Assign Test Cases" to a plan/build works. `(admin)`
- [ ] 4.6 Test Plan "Edit / Reassign" and "Attach to Build" actions. `(admin)`
- [ ] 4.7 Test Plan "Statistics" tab renders charts. `(admin)`

## 5. Test Case Library
- [ ] 5.1 Test Case Library main page lists test cases with search + filters.
      `(admin)`
- [ ] 5.2 New Test Case (create with sections, custom fields) -> saved.
      `(admin)`
- [ ] 5.3 Edit test case; delete test case (confirm). `(admin)`
- [ ] 5.4 Test Case "Details" tab (description, steps, expected results).
      `(admin)`
- [ ] 5.5 Test Case "Requirements" / "Dependencies" tabs link correctly.
      `(admin)`
- [ ] 5.6 Test Case "Results" / "Revisions" / "Attachments" tabs. `(admin)`
- [ ] 5.7 Search test cases by keyword / custom field; pagination works.
      `(admin)`
- [ ] 5.8 Import / Export test cases (CSV/XML) - at minimum the form renders and
      export produces a file. `(admin)`

## 6. Requirements Management
- [ ] 6.1 Requirements main page lists requirements. `(admin)`
- [ ] 6.2 Create / edit / delete requirement. `(admin)`
- [ ] 6.3 Requirement "Details", "Test Coverage" tabs render. `(admin)`
- [ ] 6.4 Trace: requirement -> linked test cases; coverage status shown.
      `(admin)`
- [ ] 6.5 Requirements import / export forms render. `(admin)`

## 7. Builds & Releases
- [ ] 7.1 Build list renders with status. `(admin)`
- [ ] 7.2 Create / edit / delete a build (name, notes, status). `(admin)`
- [ ] 7.3 Attach/detach a build to/from a test plan; "Attach to Test Case" for
      runs. `(admin)`

## 8. Users & Access (admin)
- [ ] 8.1 User List page renders; filter by project/role. `(admin)`
- [ ] 8.2 Create user; edit user; disable user. `(admin)`
- [ ] 8.3 Assign project role (e.g. tester) to a user. `(admin)`
- [ ] 8.4 Groups: create group, assign users, assign roles. `(admin)`
- [ ] 8.5 Access Control (per-project permissions) page renders and saves.
      `(admin)`

## 9. Reporting / Statistics / Charts
- [ ] 9.1 "Test Plan Statistics" page renders all chart widgets. `(admin)`
- [ ] 9.2 "Build / Version Reports" render. `(admin)`
- [ ] 9.3 "Test Case Summary / Results" aggregated views render. `(admin)`
- [ ] 9.4 "Requirement Traceability / Coverage" report renders. `(admin)`
- [ ] 9.5 "User Activity / Audit" page renders. `(admin)`
- [ ] 9.6 Any chart that renders at baseline renders after migration (same data
      values where comparable). `(admin)`

## 10. Widgets / dashboards
- [ ] 10.1 Home / index page widgets render (counts, recent activity). `(admin)`
- [ ] 10.1b If a configurable dashboard (AdminLTE `widgets`/`dashboard.php`)
      exists, widgets render without JS error. `(admin)`

## 11. Forms, selects, editors (interactive widgets)
- [ ] 11.1 Every `<select class="...">` that relies on Chosen opens and filters.
      `(admin)`
- [ ] 11.2 Date pickers (create plan / build / test case) open and select a date.
      `(admin)`
- [ ] 11.3 Rich text editor (TinyMCE) opens and edits (where used, e.g. test
      case description / requirement). `(admin)`
- [ ] 11.4 File attachment upload + list + delete (test case / requirement).
      `(admin)`
- [ ] 11.5 Client-side validation (required fields) triggers and blocks submit.
      `(admin)`
- [ ] 11.6 Multi-select / tree controls (test case library tree, requirement
      tree) expand and select. `(admin)`

## 12. Tables & data grids
- [ ] 12.1 DataTables pages (test case library, users, requirements, builds)
      sort, filter, and paginate client-side. `(admin)`
- [ ] 12.2 Bulk-select checkboxes + bulk action (e.g. delete selected) works.
      `(admin)`
- [ ] 12.3 Row actions (edit / run / delete) fire the correct link/button.
      `(admin)`

## 13. Search & URLs
- [ ] 13.1 Global / page search returns results and navigates to detail.
      `(admin)`
- [ ] 13.2 Deep links (e.g. a test case detail URL, a build URL) resolve when
      opened directly. `(admin)`
- [ ] 13.3 `&amp;` in URLs / `lang=` params preserved through navigation.
      `(admin)`

## 14. Errors, console & assets (every page above)
- [ ] 14.1 No page emits a **new** uncaught JS error vs baseline (console).
      `(any)`
- [ ] 14.2 No 404 on CSS / JS / image/font assets for the rendered page. `(any)`
- [ ] 14.3 No PHP fatal / warning / notice surfaced to the browser that is new
      vs baseline (check server logs / page output). `(any)`

---

## Coverage summary (fill in at baseline)

| # | Area | Flows | Baseline result | Notes |
|---|---|---|---|---|
| 1 | Auth & session | 6 | | |
| 2 | Global chrome | 6 | | |
| 3 | Projects | 5 | | |
| 4 | Test planning | 7 | | |
| 5 | Test case library | 8 | | |
| 6 | Requirements | 5 | | |
| 7 | Builds | 3 | | |
| 8 | Users & access | 5 | | |
| 9 | Reports/charts | 6 | | |
| 10 | Widgets/dashboard | 2 | | |
| 11 | Forms/editors | 6 | | |
| 12 | Tables/grids | 3 | | |
| 13 | Search & URLs | 3 | | |
| 14 | Errors/console | 3 | | |
| | **Total** | **68** | | |

## 15. Event Viewer (DataTables) `(admin)`
- [ ] 15.1 `/lib/events/eventviewer.php` shows the filter form and a grouped table (Log level groups with "(N Items)"), no Ext, no console error.
- [ ] 15.2 Toolbar: Expand/Collapse Groups, Show all Columns, Reset to Default State, Refresh, Reset Filters, Columns.
- [ ] 15.3 Sort by clicking a header; Shift+click adds a second sort; groups stay together.
- [ ] 15.4 Type in the Description filter: only rows containing the text remain; Reset Filters restores all rows.
- [ ] 15.5 Click "+" on a row: "Event information" dialog with Log level, Timestamp, Source, Description, Session information; Close and Esc close it; it can be opened again.
- [ ] 15.6 Filter by Log level, User and dates + Apply: only matching events, form keeps the values. A range without events shows the "no events" message.
- [ ] 15.7 Clear Events (only with the right) deletes the selected levels and resets the filters. Do not run on data you need.
- [ ] 15.8 Reload: the layout (sort, hidden columns) is remembered; Reset to Default State restores the defaults.
