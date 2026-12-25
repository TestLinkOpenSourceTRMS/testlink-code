{* Phase 7 follow-up: Bootstrap 3.4.1 (retired with the Dashio tree) is no
   longer loaded here. AdminLTE 4's dist CSS (adminlte.min.css, already loaded
   by inc_head.tpl before this include) bundles the Bootstrap 5 stylesheet, so
   form controls keep their look. The only JS driver bootbox 6.0.4 needs is
   $.fn.modal: the shim bridges it onto the Bootstrap 5.3.9 bundle the shell
   loads (main.tpl / navBar.tpl), so leaf pages that fire bootbox.alert /
   bootbox.confirm keep working without the BS3 bundle. *}
<script src="{$basehref}third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js"></script>
<script src="{$basehref}gui/javascript/bs5-jquery-modal-shim.js"></script>
