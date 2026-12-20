# UI matrix: p19-verify

- captured: 2026-12-20T17:07:43.419Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| login | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| login | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| projectView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| projectView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| usersView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersAssign | F2 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| usersAssign | F2 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| eventviewer | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 4044 | non-deterministic |
| eventviewer | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 4044 | non-deterministic |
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
| tcSearch | F3 | 1440x900 | 200 | 1 | 0 | 0 |  | lib/testcases/tcSearch.php |  | 0 | 0 | 19 |  |
| tcSearch | F3 | 1000x800 | 200 | 1 | 0 | 0 |  | lib/testcases/tcSearch.php |  | 0 | 0 | 19 |  |
| metricsDash | F5 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 70 |  |
| metricsDash | F5 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 70 |  |
| planView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| planView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 32 |  |
| fullTextSearch | F3 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| fullTextSearch | F3 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| styleguide | F0 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 4 | 14 | 110 |  |
| styleguide | F0 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 4 | 14 | 110 |  |
| buildView | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| buildView | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 26 |  |
| planMilestones | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| planMilestones | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| platformsAssign | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| platformsAssign | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| testSpec_feat | F8 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 2 | 0 | 0 | 56 |  |
| testSpec_feat | F8 | 1000x800 | 200 | 2 | 0 | 0 |  |  | 2 | 0 | 0 | 56 |  |
| planAddTC_feat | F1 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 4 | 0 | 3 | 90 |  |
| planAddTC_feat | F1 | 1000x800 | 200 | 2 | 0 | 0 |  |  | 3 | 0 | 3 | 90 |  |
| executeTest_feat | F7 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 3 | 0 | 0 | 66 |  |
| executeTest_feat | F7 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 3 | 0 | 0 | 66 |  |
| showMetrics_feat | F5 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| showMetrics_feat | F5 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 34 |  |
| reqSpec_feat | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 2 | 0 | 2 | 45 |  |
| reqSpec_feat | F4 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 2 | 0 | 2 | 45 |  |
| assignExec_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 64 |  |
| assignExec_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 64 |  |
| planUpdateTC_feat | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  | 5 | 0 | 0 | 61 |  |
| planUpdateTC_feat | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  | 4 | 0 | 0 | 61 |  |
| planEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 51 |  |
| planEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 51 |  |
| buildEdit_create | F1 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| buildEdit_create | F1 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| projectEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| projectEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 54 |  |
| usersEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| usersEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| platformsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 41 |  |
| platformsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 41 |  |
| keywordsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| keywordsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| cfieldsEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| cfieldsEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 16 |  |
| userInfo | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| userInfo | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 23 |  |
| issueTrackerView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| issueTrackerView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| codeTrackerView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| codeTrackerView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| resultsGeneral | F5 | 1440x900 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 7 | UNRESOLVED (probe URL) |
| resultsGeneral | F5 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 7 |  |
| resultsBugs | F5 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| resultsBugs | F5 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| firstLogin | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 9 |  |
| firstLogin | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 9 |  |
| lostPassword | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 6 |  |
| lostPassword | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 6 |  |
| staticPage | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| staticPage | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| noaccesstofeature | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| noaccesstofeature | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| attachment404 | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 2 |  |
| attachment404 | F6 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 2 |  |
| attachmentdelete | F6 | 1440x900 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| attachmentdelete | F6 | 1000x800 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| attachmentupload | F6 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 6 |  |
| attachmentupload | F6 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 6 |  |
| issueTrackerEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 14 |  |
| issueTrackerEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 14 |  |
| codeTrackerEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 14 |  |
| codeTrackerEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 14 |  |
| rolesView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 19 |  |
| rolesView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 19 |  |
| rolesEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 2 | 82 |  |
| rolesEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 2 | 82 |  |
| reqSpecView | F4 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| reqSpecView | F4 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 43 |  |
| reqView | F4 | 1440x900 | 200 | 2 | 0 | 2 |  |  |  | 0 | 1 | 52 |  |
| reqView | F4 | 1000x800 | 200 | 2 | 0 | 2 |  |  |  | 0 | 1 | 52 |  |
| reqEdit_create | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 51 |  |
| reqEdit_create | F4 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 51 |  |
| reqCompareVersions | F4 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 28 |  |
| reqCompareVersions | F4 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 28 |  |
| execSetResults_exec | F7 | 1440x900 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| execSetResults_exec | F7 | 1000x800 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| execHistory_tc | F7 | 1440x900 | 200 | 0 | 0 | 0 |  | lib/execute/execHistory.php |  | 0 | 0 | 0 |  |
| execHistory_tc | F7 | 1000x800 | 200 | 0 | 0 | 0 |  | lib/execute/execHistory.php |  | 0 | 0 | 0 |  |
| execNotes_exec | F7 | 1440x900 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| execNotes_exec | F7 | 1000x800 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| editExecution_exec | F7 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 10 |  |
| editExecution_exec | F7 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 10 |  |
| bugAdd_exec | F7 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| bugAdd_exec | F7 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 0 |  |
| execExport_exec | F7 | 1440x900 | 200 | 0 | 0 | 0 | YES |  |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| execExport_exec | F7 | 1000x800 | 200 | 0 | 0 | 0 | YES | lib/execute/execExport.php |  | 0 | 0 | 0 | UNRESOLVED (probe URL) |
| tcViewer_view | F8 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 122 |  |
| tcViewer_view | F8 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 0 | 122 |  |
| tcEdit_edit | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 77 |  |
| tcEdit_edit | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 77 |  |
| tcCreate_create | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 76 |  |
| tcCreate_create | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 76 |  |
| tcCompareVersions_cmp | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| tcCompareVersions_cmp | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 13 |  |
| tcPrint_print | F8 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 2 |  |
| tcPrint_print | F8 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 2 |  |
| pluginView | F9 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| pluginView | F9 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 4, unclassed buttons = 30, inline styles = 6043

**Body fonts seen (frames):** Source Sans 3 14px x64, Helvetica Neue 14px x7, Times New Roman 16px x6, Source Sans 3 16px x2, Open Sans 14px x2, Arial 12px x1

## Overlapping controls (detail)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1332px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1792px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planAddTC_feat @1440x900 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1332px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- planAddTC_feat @1000x800 [lib/plan/planAddTCNavigator.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1792px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (176px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- executeTest_feat @1440x900 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#cbsetting_refresh_tree_on_action "on"  (91px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- executeTest_feat @1000x800 [lib/execute/execNavigator.php]: input.chosen-search-input  x  input#filter_assigned_user_include_unassigned "1"  (52px2)
- reqSpec_feat @1440x900 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input  (877px2)
- reqSpec_feat @1440x900 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input "TDOG-"  (2142px2)
- reqSpec_feat @1000x800 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input  (732px2)
- reqSpec_feat @1000x800 [requirements//reqSpecListTree.php]: input.chosen-search-input  x  input "TDOG-"  (2142px2)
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
