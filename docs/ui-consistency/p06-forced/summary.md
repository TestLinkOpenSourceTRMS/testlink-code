# UI matrix: p06-forced

- captured: 2026-12-19T13:20:03.598Z  |  browser: chromium 159.0.8154.6  |  base: http://192.168.100.34/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| platformsView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 25 |  |
| platformsView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 25 |  |
| planView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| planView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| assignExec_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 70 |  |
| assignExec_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 70 |  |
| usersEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| usersEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 0, inline styles = 193

**Body fonts seen (frames):** Source Sans 3 14px x5, Source Sans 3 8.75px x4

## Overlapping controls (detail)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- assignExec_feat @1440x900 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- assignExec_feat @1000x800 [lib/plan/planTCNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
