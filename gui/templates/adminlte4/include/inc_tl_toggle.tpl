{*
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_tl_toggle.tpl
Purpose: loads TLToggle (gui/javascript/tl_toggle.js): activate / deactivate icons that call
         lib/ajax/setItemState.php instead of submitting the form of the page.
         Guarded: safe to include from several templates of the same page.

Parameters:
  navbarUpdateMain  1 = the navbar reload adds updateMainPage=1 (test project page, as before)

Switches:
  define('TL_AJAX_TOGGLES', false);   in custom_config.inc.php
        -> the pages draw the old icons (form submit) again
  $tlCfg->gui->ajax_toggles->show_toast = false;   in custom_config.inc.php
        -> no toast message after a successful change (the icon still changes)
  $tlCfg->gui->ajax_toggles->toast_timeout_ms = 2500;

Pages test the switch with
  {$tlAjax = (!isset($smarty.const.TL_AJAX_TOGGLES) || $smarty.const.TL_AJAX_TOGGLES)}
*}
{if guard_header_smarty('inc_tl_toggle.tpl')}
  {lang_get var="tgl_labels" s='warning,ajax_tgl_err_net'}
  {$tglToast = true}
  {$tglToastMs = 2500}
  {if isset($tlCfg->gui->ajax_toggles)}
    {$tglToast = $tlCfg->gui->ajax_toggles->show_toast}
    {$tglToastMs = $tlCfg->gui->ajax_toggles->toast_timeout_ms}
  {/if}
  <script type="text/javascript" src="{$basehref}gui/javascript/tl_toggle.js"></script>
  <script type="text/javascript">
  TLToggle.init({ldelim}
    url: '{$basehref|escape:"javascript"}lib/ajax/setItemState.php',
    loginUrl: '{$basehref|escape:"javascript"}login.php?note=expired',
    tprojectId: {if isset($gui->tproject_id)}{$gui->tproject_id|intval}{else}0{/if},
    navbarUpdateMain: {if isset($navbarUpdateMain) && $navbarUpdateMain}true{else}false{/if},
    showToast: {if $tglToast}true{else}false{/if},
    toastMs: {$tglToastMs|intval},
    labels: {ldelim} error: '{$tgl_labels.warning|escape:"javascript"}', net: '{$tgl_labels.ajax_tgl_err_net|escape:"javascript"}' {rdelim}
  {rdelim});
  </script>
{/if}
