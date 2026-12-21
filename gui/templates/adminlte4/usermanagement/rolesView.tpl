{*
TestLink Open Source Project - http://testlink.sourceforge.net/
@filesource rolesView.tpl
Purpose: smarty template - View defined roles

*}
{$roleActionMgr="lib/usermanagement/rolesEdit.php"}
{$createRoleAction="$roleActionMgr?doAction=create"}
{$editRoleAction="$roleActionMgr?doAction=edit&roleid="}
{$duplicateRoleAction="$roleActionMgr?doAction=duplicate&roleid="}

{lang_get var="labels"
          s="btn_create,title_user_mgmt,title_roles,delete_role,caption_possible_affected_users,
             warning_users_will_be_reset,btn_confirm_delete,btn_cancel,no_roles,th_duplicate_role,
             th_roles,th_role_description,th_delete,alt_edit_role,alt_delete_role,N_A,duplicate_role"}

{$cfg_section=$smarty.template|replace:".tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

{lang_get s='warning_delete_role' var="warning_msg"}
{lang_get s='delete' var="del_msgbox_title"}

{include file="inc_head.tpl" openHead="yes" jsValidate="yes" enableTableSorting="yes"}
{* DP-4b: explicit ExtJS load (was pulled in transitively via inc_del_onclick.tpl) *}
{include file="inc_ext_js.tpl"}

{include file="inc_del_onclick.tpl"}
{include file="bootstrap.inc.tpl"}

<style>
.table-hover tr:hover td, .table-hover tr:hover th {
   background-color: #ffffff;
}
</style> 

{$ll = #pagination_length#}
{include file="DataTables.inc.tpl" DataTablesSelector="#item_view"
                                   DataTablesLengthMenu=$ll}
</head>

<body {$body_onload}>
<h1 class="{#TITLE_CLASS#}">{$gui->main_title}</h1>

{include file="usermanagement/menu.inc.tpl"}

{include file="inc_update.tpl" result=$sqlResult}

{$draw_create_btn="1"}
<div class="workBack">
{if $gui->affectedUsers neq null}
  {$draw_create_btn="0"}

  {* show user list of users having role he/she want to delete *}
  <h1 class="title">{$labels.delete_role} {$gui->roles[$gui->roleid]->name|escape}</h1>

    <table class="table" style="width:50%">
    <caption>{$labels.caption_possible_affected_users}</caption>
    {foreach from=$gui->affectedUsers item=user}
    <tr>
        <td>{$user->getDisplayName()|escape}</td>
    </tr>
    {/foreach}
    </table>
    <div class="legend_container">{$labels.warning_users_will_be_reset} => {$gui->roles[$gui->role_id_replacement]->name|escape}</div><br />
    <div class="groupBtn">
        <input type="submit" name="confirmed" value="{$labels.btn_confirm_delete}"
               onclick="location='lib/usermanagement/rolesView.php?doAction=confirmDelete&roleid={$gui->roleid}'"/>
        <input type="submit" value="{$labels.btn_cancel}"
               onclick="location='lib/usermanagement/rolesView.php'" />
    </div>
{else}
    {if $gui->roles eq ''}
        {$labels.no_roles}
    {else}
        {* data table *}
        <table id="item_view" class="{#item_view_table#}">
          <thead class="{#item_view_thead#}">
            <tr>
              <th width="30%">{$labels.th_roles}</th>
              <th>{$labels.th_role_description}</th>
              <th data-orderable="false"
                   class="icon_cell">{$labels.th_delete}</th>
              <th data-orderable="false"
                  class="icon_cell">{$labels.th_duplicate_role}</th>
            </tr>
          </thead>
          <tbody>  
            {foreach from=$gui->roles item=role}
            {if $role->dbID neq $smarty.const.TL_ROLES_INHERITED}
            <tr>
                <td>
                    <a href="{$editRoleAction}{$role->dbID}">
                        {$role->getDisplayName()|escape}
                        {if $gsmarty_gui->show_icon_edit}
                          <img title="{$labels.alt_edit_role}"
                               alt="{$labels.alt_edit_role}"
                               title="{$labels.alt_edit_role}"
                               src="{$smarty.const.TL_THEME_IMG_DIR}/icon_edit.png" />
                        {/if}
                    </a>
                </td>
				<td>{if $gui->editorType == 'none'}{$role->description|nl2br}{else}{$role->description|strip_tags|strip}{/if}</td>
                <td>
                    {if $role->dbID > $smarty.const.TL_LAST_SYSTEM_ROLE}
                       <img style="border:none;cursor: pointer;" title="{$labels.alt_delete_role}"
                            alt="{$labels.alt_delete_role}"
                            onclick="delete_confirmation({$role->dbID},'{$role->getDisplayName()|escape:'javascript'|escape}',
                                                         '{$del_msgbox_title}','{$warning_msg}');"
                            src="{$tlImages.delete}"/>
                    {/if}
                </td>

                <td>
          <a href="{$duplicateRoleAction}{$role->dbID}">
          <img style="border:none;cursor: pointer;" title="{$labels.duplicate_role}" alt="{$labels.duplicate_role}"
               src="{$tlImages.duplicate}"/>
          </a>
                </td>

            </tr>
            {/if}
            {/foreach}
          </tbody>  
        </table>
    {/if}
{/if}



{if $draw_create_btn}
  <div class="groupBtn">
    <form method="post" action="{$createRoleAction}" name="launch_create">
      <input class="{#BUTTON_CLASS#}" type="submit" 
             name="doCreate" id="doCreate"  
             value="{$labels.btn_create}" />
    </form>
  </div>
{/if}
</div>

{* Poor's man solution instead of on ready *}
<script type="text/javascript">
/* All this stuff is need for logic contained in inc_del_onclick.tpl */

// https://stackoverflow.com/questions/2435525/
//         best-practice-access-form-elements-by-html-id-or-name-attribute
// 
/*
var csrfid = document.getElementById("launch_create").elements["CSRFName"];
var csrftoken = document.getElementById("launch_create").elements["CSRFToken"];
var del_action=fRoot+'lib/usermanagement/rolesView.php?doAction=delete'+
               '&csrfid=' + csrfid.value + 
               '&csrftoken=' + csrftoken.value +
               '&roleid=';
alert(del_action)
alert('kok')
*/
var del_action=fRoot+'lib/usermanagement/rolesView.php?doAction=delete'+
               '&roleid=';
</script>

</body>