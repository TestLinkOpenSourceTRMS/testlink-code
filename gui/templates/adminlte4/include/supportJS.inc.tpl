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
 * Phase 7 follow-up: the Bootstrap 3.4.1 bundle that used to be loaded here
 * is retired with the Dashio tree. The AdminLTE 4 dist (adminlte.min.css / .js)
 * bundles Bootstrap 5; bootbox on leaf pages gets its $.fn.modal driver from
 * bootstrap.inc.tpl (BS5 bundle + gui/javascript/bs5-jquery-modal-shim.js).
 *}

<script src="{$adminlteHomeURL}js/adminlte.min.js"></script>

