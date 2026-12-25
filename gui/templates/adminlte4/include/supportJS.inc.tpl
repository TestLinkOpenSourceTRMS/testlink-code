{*
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * @filesource  supportJS.inc.tpl
 *
 * AdminLTE 4 variant: loads the AdminLTE 4 core JS, which drives the
 * sidebar sub-menus (native treeview, triggered by data-lte-toggle="treeview"
 * in aside.tpl). The legacy Dashio dcjqaccordion left-bar scripts are NOT
 * loaded here: they target the old Dashio markup (dcjq-*, sub-menu, #sidebar)
 * and would fight the AdminLTE treeview over the same #nav-accordion.
 *
 * The Bootstrap 3.4.1 bundle is kept: DataTables (Bootstrap 3 flavour) and
 * other legacy components still expect it on leaf pages (Phase 4 scope).
 *}

<script src="{$basehref}third_party/bootstrap/3.4.1/js/bootstrap.min.js"></script>
<script src="{$adminlteHomeURL}js/adminlte.min.js"></script>

