# UI matrix: p07-forced

- captured: 2026-12-19T14:17:55.742Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| login | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| login | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| projectView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| projectView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/project/projectView.php |  | 0 | 0 | 34 |  |
| usersView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersAssign | F2 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| usersAssign | F2 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| eventviewer | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 4045 | non-deterministic |
| eventviewer | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 4045 | non-deterministic |
| cfieldsView | F2 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| cfieldsView | F2 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| cfieldsAssign | F2 | 1440x900 | 200 | 0 | 0 | 1 |  |  |  | 0 | 0 | 18 |  |
| cfieldsAssign | F2 | 1000x800 | 200 | 0 | 0 | 1 |  |  |  | 0 | 0 | 18 |  |
| keywordsView | F2 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 20 |  |
| keywordsView | F2 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 20 |  |
| platformsView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 25 |  |
| platformsView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 25 |  |
| reqOverview | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 55 |  |
| reqOverview | F4 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 55 |  |
| reqMonitor | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| reqMonitor | F4 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| tcSearch | F3 | 1440x900 | 200 | 1 | 0 | 0 |  | lib/testcases/tcSearch.php |  | 0 | 0 | 25 |  |
| tcSearch | F3 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/testcases/tcSearch.php |  | 0 | 0 | 25 |  |
| metricsDash | F5 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 70 |  |
| metricsDash | F5 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 70 |  |
| planView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| planView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| fullTextSearch | F3 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| fullTextSearch | F3 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| styleguide | F0 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 4 | 14 | 103 |  |
| styleguide | F0 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 4 | 14 | 103 |  |
| buildView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| buildView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| planMilestones | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| planMilestones | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| platformsAssign | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| platformsAssign | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| testSpec_feat | F8 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 2 | 0 | 0 | 69 |  |
| testSpec_feat | F8 | 1000x800 | 200 | 2 | 0 | 0 |  | lib/testcases/listTestCases.php | 2 | 0 | 0 | 69 |  |
| planAddTC_feat | F1 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 4 | 0 | 3 | 98 |  |
| planAddTC_feat | F1 | 1000x800 | 200 | 2 | 0 | 0 |  | lib/plan/planAddTCNavigator.php | 3 | 0 | 3 | 98 |  |
| executeTest_feat | F7 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 3 | 0 | 0 | 75 |  |
| executeTest_feat | F7 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/execute/execNavigator.php | 3 | 0 | 0 | 75 |  |
| showMetrics_feat | F5 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| showMetrics_feat | F5 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| reqSpec_feat | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 2 | 0 | 2 | 50 |  |
| reqSpec_feat | F4 | 1000x800 | 200 | 1 | 0 | 0 |  | requirements//reqSpecListTree.php | 2 | 0 | 2 | 50 |  |
| assignExec_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 70 |  |
| assignExec_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 70 |  |
| planUpdateTC_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 67 |  |
| planUpdateTC_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 67 |  |
| planEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  | lib/plan/planEdit.php |  | 0 | 0 | 51 |  |
| planEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/plan/planEdit.php |  | 0 | 0 | 51 |  |
| buildEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| buildEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/plan/buildEdit.php |  | 0 | 0 | 54 |  |
| projectEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| projectEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| usersEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| usersEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| platformsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 41 |  |
| platformsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 41 |  |
| keywordsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| keywordsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| cfieldsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  | lib/cfields/cfieldsEdit.php |  | 0 | 0 | 16 |  |
| cfieldsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/cfields/cfieldsEdit.php |  | 0 | 0 | 16 |  |
| userInfo | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| userInfo | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| issueTrackerView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| issueTrackerView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| codeTrackerView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| codeTrackerView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| resultsGeneral | F5 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| resultsGeneral | F5 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 4, unclassed buttons = 20, inline styles = 5459

**Body fonts seen (frames):** Source Sans 3 14px x30, Source Sans 3 8.75px x22, Trebuchet MS 13px x1, Times New Roman 14px x1

## Overlapping controls (detail)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (934px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1474px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (166px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (958px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (166px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1474px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (166px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (93px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (166px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3878px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (93px2)
- reqSpec_feat @1440x900 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input  (1450px2)
- reqSpec_feat @1440x900 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input "TDOG-"  (2800px2)
- reqSpec_feat @1000x800 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input  (1450px2)
- reqSpec_feat @1000x800 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input "TDOG-"  (2800px2)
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
