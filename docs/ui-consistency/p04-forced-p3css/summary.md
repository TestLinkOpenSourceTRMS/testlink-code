# UI matrix: p04-forced-p3css

- captured: 2026-12-18T22:41:40.828Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| testSpec_feat | F8 | 1000x800 | 200 | 2 | 0 | 0 |  | lib/testcases/listTestCases.php | 2 | 0 | 0 | 69 |  |
| planAddTC_feat | F1 | 1000x800 | 200 | 2 | 0 | 0 |  | lib/plan/planAddTCNavigator.php | 3 | 0 | 3 | 98 |  |
| executeTest_feat | F7 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/execute/execNavigator.php | 3 | 0 | 0 | 75 |  |
| buildEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/plan/buildEdit.php |  | 0 | 0 | 54 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 3, inline styles = 323

**Body fonts seen (frames):** Source Sans 3 14px x8, Source Sans 3 8.75px x4, Trebuchet MS 13px x1

## Overlapping controls (detail)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1474px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (80px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1474px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (80px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (84px2)
