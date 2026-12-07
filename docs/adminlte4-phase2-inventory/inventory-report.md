# Phase 2 inventory: remaining Dashio-only asset references in `gui/templates/adminlte4/`

Generated: 2026-12-07T12:55:00.840Z

**Purpose:** Phase 2 copies the Dashio tree verbatim (minus the `dashio-template/`
vendor tree) so `theme='adminlte4'` renders identically. This inventory lists every
remaining Dashio-only reference inside the new tree. **This is the work queue for
Phases 3-4**: the chrome rebuild (Ph3) retires dcjqaccordion/nicescroll/data-widget and
the chrome asset block; Ph4 rewrites leaf-page asset blocks and BS3 markup per area.

## Summary

| Category | Lines | Files |
|---|---|---|
| dashioHome / dashioHomeURL Smarty vars | 42 | 6 |
| dashio-template/ vendor-tree paths | 0 | 0 |
| Bootstrap 3.x asset paths | 4 | 2 |
| jquery.dcjqaccordion (retired in Ph3) | 1 | 1 |
| jquery.nicescroll (retired in Ph3) | 1 | 1 |
| gritter notifications (BS5 toasts in Ph4) | 0 | 0 |
| data-widget= (AdminLTE-3 hook; -> data-lte-widget) | 0 | 0 |
| other "dashio" occurrences | 20 | 5 |
| **Total** | **68** | **8** |

Files scanned: 266. Files with at least one hit: 8.

Note: a line is counted once, under the first matching category (dashioHome* before
dashio-template before bootstrap-v3 ... before generic "dashio").

## Per-file detail

### `gui\templates\adminlte4\content.tpl` (13) — dashioOther:13

| Line | Category | Snippet |
|---|---|---|
| 5 | dashioOther | `<p class="centered"><a href="profile.html"><gui/templates/dashio/img/ src="gui/templates/dashio/img/ui-sam.jpg" class="gui/templates/dashio/img/-circle" width="` |
| 263 | dashioOther | `<img src="gui/templates/dashio/img/ui-danro.jpg" class="img-circle" width="65">` |
| 290 | dashioOther | `<p>Dashio is here! Take a look and enjoy this new Bootstrap Dashboard theme.</p>` |
| 301 | dashioOther | `<p><img src="gui/templates/dashio/img/ui-zac.jpg" class="img-circle" width="50"></p>` |
| 332 | dashioOther | `<img src="gui/templates/dashio/img/product.jpg" width="200" alt="">` |
| 344 | dashioOther | `<img src="gui/templates/dashio/img/friends/fr-06.jpg" class="img-circle" width="80">` |
| 477 | dashioOther | `<img class="img-circle" src="gui/templates/dashio/img/ui-divya.jpg" width="35px" height="35px" align="">` |
| 489 | dashioOther | `<img class="img-circle" src="gui/templates/dashio/img/ui-sherman.jpg" width="35px" height="35px" align="">` |
| 501 | dashioOther | `<img class="img-circle" src="gui/templates/dashio/img/ui-danro.jpg" width="35px" height="35px" align="">` |
| 513 | dashioOther | `<img class="img-circle" src="gui/templates/dashio/img/ui-zac.jpg" width="35px" height="35px" align="">` |
| 547 | dashioOther | `&copy; Copyrights <strong>Dashio</strong>. All Rights Reserved` |
| 553 | dashioOther | `Buy the pro version with working PHP/AJAX contact form: https://templatemag.com/dashio-bootstrap-admin-template/` |
| 556 | dashioOther | `Created with Dashio template by <a href="https://templatemag.com/">TemplateMag</a>` |

### `gui\templates\adminlte4\mainPage.tpl` (13) — dashioHomeVar:10  dashioOther:3

| Line | Category | Snippet |
|---|---|---|
| 21 | dashioHomeVar | `<link href="{$dashioHomeURL}img/favicon.png" rel="icon">` |
| 22 | dashioHomeVar | `<link href="{$dashioHomeURL}img/apple-touch-icon.png" rel="apple-touch-icon">` |
| 24 | dashioHomeVar | `<link href="{$dashioHomeURL}lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">` |
| 27 | dashioHomeVar | `<link href="{$dashioHomeURL}css/style.css" rel="stylesheet">` |
| 28 | dashioHomeVar | `<link href="{$dashioHomeURL}css/style-responsive.css" rel="stylesheet">` |
| 61 | dashioOther | `&copy; Copyrights <strong>Dashio</strong>. All Rights Reserved` |
| 67 | dashioOther | `Buy the pro version with working PHP/AJAX contact form: https://templatemag.com/dashio-bootstrap-admin-template/` |
| 70 | dashioOther | `Created with Dashio template by <a href="https://templatemag.com/">TemplateMag</a>` |
| 85 | dashioHomeVar | `<script src="{$dashioHomeURL}lib/bootstrap/js/bootstrap.min.js"></script>` |
| 86 | dashioHomeVar | `<script class="include" type="text/javascript" src="{$dashioHomeURL}lib/jquery.dcjqaccordion.2.7.js"></script>` |
| 88 | dashioHomeVar | `<script src="{$dashioHomeURL}lib/jquery.scrollTo.min.js"></script>` |
| 90 | dashioHomeVar | `<script src="{$dashioHomeURL}lib/jquery.nicescroll.js" type="text/javascript"></script>` |
| 93 | dashioHomeVar | `<script src="{$dashioHomeURL}lib/left-bar-scripts.js"></script>` |

### `gui\templates\adminlte4\main.tpl` (12) — dashioOther:1  dashioHomeVar:8  bootstrapV3:1  dcjqaccordion:1  nicescroll:1

| Line | Category | Snippet |
|---|---|---|
| 10 | dashioOther | `<title>TestLink based on Dashio Bootstrap Admin Template</title>` |
| 13 | dashioHomeVar | `<link href="{$dashioHome}img/favicon.png" rel="icon">` |
| 14 | dashioHomeVar | `<link href="{$dashioHome}img/apple-touch-icon.png"` |
| 17 | dashioHomeVar | `<link href="{$dashioHome}lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">` |
| 21 | dashioHomeVar | `<link rel="stylesheet" type="text/css" href="{$dashioHome}css/zabuto_calendar.css">` |
| 22 | dashioHomeVar | `<link rel="stylesheet" type="text/css" href="{$dashioHome}lib/gritter/css/jquery.gritter.css" />` |
| 23 | dashioHomeVar | `<link href="{$dashioHome}css/style.css" rel="stylesheet">` |
| 24 | dashioHomeVar | `<link href="{$dashioHome}css/style-responsive.css" rel="stylesheet">` |
| 44 | dashioHomeVar | `{$bs = "{$dashioHome}lib/"}` |
| 49 | bootstrapV3 | `<script src="{$bs}bootstrap/js/bootstrap.min.js"></script>` |
| 50 | dcjqaccordion | `<script class="include" type="text/javascript" src="{$bs}jquery.dcjqaccordion.2.7.js"></script>` |
| 52 | nicescroll | `<script src="{$bs}jquery.nicescroll.js" type="text/javascript"></script>` |

### `gui\templates\adminlte4\login\login-dashio.tpl` (11) — dashioHomeVar:9  dashioOther:2

| Line | Category | Snippet |
|---|---|---|
| 12 | dashioHomeVar | `<title>{$labels.login}{$dashioHome}</title>` |
| 15 | dashioHomeVar | `<link href="{$dashioHome}favicon.png" rel="icon">` |
| 16 | dashioHomeVar | `<link href="{$dashioHome}apple-touch-icon.png" rel="apple-touch-icon">` |
| 19 | dashioHomeVar | `<link href="{$dashioHome}lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">` |
| 24 | dashioHomeVar | `<link href="{$dashioHome}css/style.css" rel="stylesheet">` |
| 25 | dashioHomeVar | `<link href="{$dashioHome}css/style-responsive.css" rel="stylesheet">` |
| 28 | dashioOther | `Template Name: Dashio` |
| 29 | dashioOther | `Template URL: https://templatemag.com/dashio-bootstrap-admin-template/` |
| 110 | dashioHomeVar | `<script src="{$dashioHome}lib/jquery/jquery.min.js"></script>` |
| 111 | dashioHomeVar | `<script src="{$dashioHome}lib/bootstrap/js/bootstrap.min.js"></script>` |
| 115 | dashioHomeVar | `src="{$dashioHome}lib/jquery.backstretch.min.js"></script>` |

### `gui\templates\adminlte4\navBar.tpl` (7) — dashioHomeVar:7

| Line | Category | Snippet |
|---|---|---|
| 20 | dashioHomeVar | `<link href="{$dashioHome}lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">` |
| 25 | dashioHomeVar | `<link href="{$dashioHome}css/style.css" rel="stylesheet">` |
| 26 | dashioHomeVar | `<link href="{$dashioHome}css/style-responsive.css" rel="stylesheet">` |
| 114 | dashioHomeVar | `src="{$dashioHome}lib/bootstrap/js/bootstrap.min.js"></script>` |
| 115 | dashioHomeVar | `<script src="{$dashioHome}lib/jquery.nicescroll.js" type="text/javascript"></script>` |
| 116 | dashioHomeVar | `<script class="include" type="text/javascript" src="{$dashioHome}lib/jquery.dcjqaccordion.2.7.js"></script>` |
| 119 | dashioHomeVar | `<script src="{$dashioHome}lib/common-scripts.js"></script>` |

### `gui\templates\adminlte4\include\supportJS.inc.tpl` (5) — dashioHomeVar:5

| Line | Category | Snippet |
|---|---|---|
| 7 | dashioHomeVar | `<script src="{$dashioHome}lib/bootstrap/js/bootstrap.min.js"></script>` |
| 9 | dashioHomeVar | `src="{$dashioHome}lib/jquery.dcjqaccordion.2.7.js"></script>` |
| 10 | dashioHomeVar | `<script src="{$dashioHome}lib/jquery.scrollTo.min.js"></script>` |
| 11 | dashioHomeVar | `<script src="{$dashioHome}lib/jquery.nicescroll.js" type="text/javascript"></script>` |
| 13 | dashioHomeVar | `<script src="{$dashioHome}lib/left-bar-scripts.js"></script>` |

### `gui\templates\adminlte4\include\inc_head.tpl` (4) — dashioOther:1  dashioHomeVar:3

| Line | Category | Snippet |
|---|---|---|
| 24 | dashioOther | `{$css = str_replace('default','dashio',$css)}` |
| 99 | dashioHomeVar | `<link href="{$dashioHomeURL}lib/bootstrap/css/bootstrap.min.css" rel="stylesheet">` |
| 104 | dashioHomeVar | `<link href="{$dashioHomeURL}css/style.css" rel="stylesheet">` |
| 105 | dashioHomeVar | `<link href="{$dashioHomeURL}css/style-responsive.css" rel="stylesheet">` |

### `gui\templates\adminlte4\include\bootstrap.inc.tpl` (3) — bootstrapV3:3

| Line | Category | Snippet |
|---|---|---|
| 1 | bootstrapV3 | `{$bb = $basehref\|cat:"third_party/bootstrap/3.4.1"}` |
| 2 | bootstrapV3 | `<link rel="stylesheet" href="{$bb}/css/bootstrap.min.css" >` |
| 4 | bootstrapV3 | `<script src="{$bb}/js/bootstrap.min.js"></script>` |

## Suggested phase attribution

- **Phase 3 (chrome):** `main.tpl`, `navBar.tpl`, `aside.tpl`, `workbench.tpl`,
  `frmInner.tpl`, `login/`, plus the asset blocks in `include/` that the chrome loads
  (dcjqaccordion, nicescroll, scrollTo, gritter, bootstrap v3, dashioHome* vars).
- **Phase 4 (leaf pages):** every remaining `dashioHome*` / `dashio-template/` /
  `bootstrap.min.css` reference in page templates, per area, in user-frequency order.
