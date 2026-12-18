{*
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_tl_dialogs.tpl
Purpose: loads TLDialog (gui/javascript/tl_dialogs.js): native AdminLTE4 / Bootstrap 5 dialogs that
         replace Ext.Msg / Ext.MessageBox, and sets their localised button labels.
         Guarded: safe to include from several templates of the same page.
         Rollback switch: define('TL_NATIVE_DIALOGS', false); in custom_config.inc.php
         -> TLDialog forwards every call to Ext.Msg (Ext must then be loaded by the page).
*}
{if guard_header_smarty('inc_tl_dialogs.tpl')}
  {lang_get s='Yes' var="tld_yes"}
  {lang_get s='No' var="tld_no"}
  {lang_get s='btn_ok' var="tld_ok"}
  {lang_get s='btn_cancel' var="tld_cancel"}
  {lang_get s='btn_close' var="tld_close"}
  <script type="text/javascript" src="{$basehref}gui/javascript/tl_dialogs.js"></script>
  <script type="text/javascript">
  {if isset($smarty.const.TL_NATIVE_DIALOGS) && !$smarty.const.TL_NATIVE_DIALOGS}
  window.TL_NATIVE_DIALOGS = false;
  {/if}
  TLDialog.setLabels({ldelim}yes:'{$tld_yes|escape:"javascript"}', no:'{$tld_no|escape:"javascript"}', ok:'{$tld_ok|escape:"javascript"}', cancel:'{$tld_cancel|escape:"javascript"}', close:'{$tld_close|escape:"javascript"}'{rdelim});
  </script>
{/if}
