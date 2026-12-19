# UI matrix: p07-final

- captured: 2026-12-19T14:23:47.356Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| usersView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 3 | 0 | 59 |  |
| usersView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 3 | 0 | 59 |  |
| assignExec_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 70 |  |
| assignExec_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 70 |  |
| planUpdateTC_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 67 |  |
| planUpdateTC_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 67 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 3, unclassed buttons = 0, inline styles = 223

**Body fonts seen (frames):** Helvetica Neue 14px x3, Source Sans 3 16px x2, Source Sans 3 14px x2, Trebuchet MS 13px x2, Source Sans 3 13px x1

## Overlapping controls (detail)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- planUpdateTC_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- planUpdateTC_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planUpdateTC_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- planUpdateTC_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- planUpdateTC_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planUpdateTC_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
