# UI matrix: p18-optin-preview

- captured: 2026-12-20T08:22:19.838Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| testSpec_feat | F8 | 1440x900 | 200 | 2 | 0 | 0 |  |  | 2 | 0 | 0 | 62 |  |
| testSpec_feat | F8 | 1000x800 | 200 | 2 | 0 | 0 |  |  | 2 | 0 | 0 | 62 |  |
| tcViewer_view | F8 | 1440x900 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 166 |  |
| tcViewer_view | F8 | 1000x800 | 200 | 2 | 0 | 0 |  |  |  | 0 | 2 | 166 |  |
| tcEdit_edit | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 81 |  |
| tcEdit_edit | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 81 |  |
| tcCreate_create | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 79 |  |
| tcCreate_create | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 79 |  |
| tcCompareVersions_cmp | F8 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 2 | 25 |  |
| tcCompareVersions_cmp | F8 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 2 | 25 |  |
| tcPrint_print | F8 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 2 |  |
| tcPrint_print | F8 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 2 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 4, inline styles = 442

**Body fonts seen (frames):** Source Sans 3 14px x7, Source Sans 3 16px x2, Helvetica Neue 14px x1, Arial 12px x1

## Overlapping controls (detail)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- testSpec_feat @1440x900 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1332px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input.chosen-search-input.default "Select Some Options"  (3044px2)
- testSpec_feat @1000x800 [lib/testcases/listTestCases.php]: input.chosen-search-input  x  input#doResetTree.btn.btn-primary "Reset Filters"  (1792px2)
