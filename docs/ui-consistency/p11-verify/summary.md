# UI matrix: p11-verify

- captured: 2026-12-19T19:23:45.847Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| planView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| planView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| buildView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| buildView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| planMilestones | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| planMilestones | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| planAddTC_feat | F1 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 4 | 0 | 3 | 90 |  |
| planAddTC_feat | F1 | 1000x800 | 200 | 2 | 0 | 0 |  |  | 3 | 0 | 3 | 90 |  |
| planEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  | lib/plan/planEdit.php |  | 0 | 0 | 51 |  |
| planEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/plan/planEdit.php |  | 0 | 0 | 51 |  |
| buildEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| buildEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 3, inline styles = 285

**Body fonts seen (frames):** Source Sans 3 14px x6, Source Sans 3 16px x2, Source Sans 3 13px x1, Helvetica Neue 14px x1, Trebuchet MS 13px x1

## Overlapping controls (detail)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1332px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1792px2)
