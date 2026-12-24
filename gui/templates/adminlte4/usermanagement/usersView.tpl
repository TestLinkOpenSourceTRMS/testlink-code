{*
Testlink Open Source Project - http://testlink.sourceforge.net/

users overview
@filesource usersView.tpl
*}
{$cfg_section=$smarty.template|basename|replace:".tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

{include file="inc_head.tpl" openHead="yes"}
{include file="inc_del_onclick.tpl"}

{* Populate $labels BEFORE any head <script> that interpolates it: Smarty renders top-down,
   so a {lang_get var="labels"} that sits after </head> would leave {$labels.*} empty inside
   the disable-action handler below (blank dialog title/message). *} {lang_get var="labels"
          s="title_user_mgmt,th_login,title_user_mgmt,th_login,th_first_name,th_last_name,th_email,
             th_role,order_by_role_descr,order_by_role_dir,th_locale,th_active,th_api,th_delete,
             disable,alt_edit_user,Yes,No,alt_delete_user,no_permissions_for_action,btn_create,
             show_inactive_users,hide_inactive_users,alt_disable_user,order_by_login,btn_manage_user,
             order_by_login_dir,alt_active_user,demo_special_user,btn_export,warning_disable_user"}

<script type="text/javascript">
var del_action=fRoot+"lib/usermanagement/usersView.php?operation=disable&user=";
</script>

{foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
  {if $smarty.foreach.initializer.first}
    {$matrix->renderCommonGlobals()}
    {if $matrix instanceof tlDataTable}
        {include file="inc_dt_table.tpl"}
    {/if}
  {/if}
  {$matrix->renderHeadSection()}
{/foreach}

<script type="text/javascript">
document.addEventListener('tl-dt-action', function (e) {
  var d = e.detail, a = d.args || {};
  if (d.action !== 'disableUser') { return; }
  // is_special travels as a string ("0"/"1"), and "0" is truthy in JS - test the value.
  if (String(a.is_special) === '1') {
    alert_message('Demo mode', '{$labels.demo_special_user|escape:"javascript"}');
  } else if (!a.can_self) {
    alert_message('{$labels.th_login|escape:"javascript"}', '{$labels.no_permissions_for_action|escape:"javascript"}');
  } else {
    delete_confirmation(a.user_id, a.login,
                        '{$labels.disable|escape:"javascript"}',
                        '{$labels.warning_disable_user|escape:"javascript"}');
  }
});
</script>

{* the disable icon (rowActions renderer). Normal user = a red trash; a demo-mode
   (special) user = a muted tongue, and clicking it only shows the demo warning. *}
<style type="text/css">
.tl-dt-user-normal { color: #dc3545; }
.tl-dt-user-special { color: #6c757d; }
.tl-dt-actions .tl-dt-action { text-decoration: none; }
</style>

{include file="bootstrap.inc.tpl"}
</head>

{$userActionMgr="lib/usermanagement/usersEdit.php"}
{$createUserAction="$userActionMgr?doAction=create"}
{$editUserAction="$userActionMgr?doAction=edit"}
{$exportUsersAction="lib/usermanagement/usersExport.php"}

<body>
{if $gui->grants->user_mgmt == "yes"}

  <h1 class="title">{$gui->main_title}</h1>
  {include file="usermanagement/menu.inc.tpl"}
  <div class="workBack">

    {include file="inc_update.tpl" result=$gui->result item="user" 
             action=$gui->action user_feedback=$gui->user_feedback}
             
    {foreach from=$gui->tableSet key=idx item=matrix}
      {$matrix->renderBodySection()}
    {/foreach}

    <div class="groupBtn">
      <span style="float:left;">  
        <form method="post" action="{$createUserAction}" name="launch_create">
          <input type="hidden" id="operation" name="operation" value="" />
          <input class="{#BUTTON_CLASS#}" type="submit" 
                 name="doCreate" id="doCreate" 
                 value="{$labels.btn_create}" />
        </form>
      </span>

      <span>
        <form method="post" action="{$exportUsersAction}" name="launch_export" style="inline;">
          <input class="{#BUTTON_CLASS#}" type="submit" 
                 id="export"  name="export" 
                 value="{$labels.btn_export}" style="margin-left: 3px;">
        </form>
      </span>

    </div>
    <div class="groupBtn">
        <form method="post" action="{$editUserAction}" name="manage_user" style="inline;">
          <input type="text" id="login"  name="login" size="{#LOGIN_SIZE#}" maxlength="{#LOGIN_MAXLEN#}"
                 placeholder="{$labels.th_login}" required> 
          <input class="{#BUTTON_CLASS#}" type="submit" 
                 id="manage_user"  name="manage_user" 
                 value="{$labels.btn_manage_user}" 
                 style="margin-left: 3px;">
        </form>
    </div>
  </div>
  
  {if $gui->update_title_bar == 1}
  <script type="text/javascript">
    if (window.parent !== window) { parent.titlebar.location.reload(); }
  </script>
  {/if}

  {if $gui->reload == 1}
  <script type="text/javascript">
    top.location.reload();
  </script>
  {/if}
{else}
  {$labels.no_permissions_for_action}<br />
  <a href="{$gui->basehref}" alt="Home">Home</a>
{/if}
</body>
</html>
