{*
TestLink Open Source Project - http://testlink.sourceforge.net/
@filesoruce buildEdit.tpl

Purpose: smarty template - Add new build and show existing

*}
{$cfg_section=$smarty.template|basename|replace:".tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

{$managerURL="lib/plan/buildEdit.php"}
{$cancelAction="lib/plan/buildView.php?tplan_id={$gui->tplan_id}"}

{lang_get var="labels"
          s="warning,warning_empty_build_name,enter_build,enter_build_notes,active,
             open,builds_description,cancel,release_date,closure_date,closed_on_date,
             copy_tester_assignments, assignment_source_build,show_event_history,
             show_calender,clear_date,with_exec_status"}

{include file="inc_head.tpl" openHead="yes" jsValidate="yes" editorType=$gui->editorType}
{include file="inc_ext_js.tpl" bResetEXTCss=1}
{include file="inc_datepicker.tpl"}
{include file="inc_del_onclick.tpl"}

<script type="text/javascript">
var alert_box_title = "{$labels.warning|escape:'javascript'}";
var warning_empty_build_name = "{$labels.warning_empty_build_name|escape:'javascript'}";

function validateForm(f)
{
  if (isWhitespace(f.build_name.value)) 
  {
      alert_message(alert_box_title,warning_empty_build_name);
      selectField(f, 'build_name');
      return false;
  }
  return true;
}
</script>
</head>


<body onload="showOrHideElement('closure_date',{$gui->is_open})">
{include file="aside.tpl"}  
<div id="main-content">

<h1 class="{#TITLE_CLASS#}">{$gui->main_descr|escape}</h1>

<div class="workBack">
{include file="inc_update.tpl" user_feedback=$gui->user_feedback 
         result=$sqlResult item="build"}

<div> 
  <h2>{$gui->operation_descr|escape}
    {if $gui->mgt_view_events eq "yes" && $gui->build_id > 0}
        <img style="margin-left:5px;" class="clickable" 
             src="{$smarty.const.TL_THEME_IMG_DIR}/question.gif" onclick="showEventHistoryFor('{$gui->build_id}','builds')" 
             alt="{$labels.show_event_history}" title="{$labels.show_event_history}"/>
    {/if}
  </h2>
  <form method="post" id="create_build" name="create_build" 
        action="{$managerURL}" onSubmit="javascript:return validateForm(this);">
        <input type="hidden" name="tplan_id" id="tplan_id" value="{$gui->tplan_id}">
  <table class="common" style="width:80%">
    <tr>
      <th style="background:none;">{$labels.enter_build}</th>
      <td><input type="text" name="build_name" id="build_name" 
                 maxlength="{#BUILD_NAME_MAXLEN#}" 
                 value="{$gui->build_name|escape}" size="{#BUILD_NAME_SIZE#}" required />
                {include file="error_icon.tpl" field="build_name"}
      </td>
    </tr>
    <tr><th style="background:none;">{$labels.enter_build_notes}</th>
      <td>{$gui->notes}</td>
    </tr>

    {if $gui->cfields != ''}
      {foreach key=accessKey item=cf from=$gui->cfields}
      <tr>
        <th style="background:none;">{$cf.label}</th>
        <td>{$cf.input}</td>
      </tr>
      {/foreach}
    {/if}


    <tr><th style="background:none;">{$labels.active}</th>
        <td><input type="checkbox"  name="is_active" id="is_active"  
                   {if $gui->is_active eq 1} checked {/if} />
        </td>
    </tr>

    <tr>
        <th style="background:none;">{$labels.open}</th>
        <td><input type="checkbox"  name="is_open" id="is_open"  
                   {if $gui->is_open eq 1} checked {/if} 
                   onclick="showOrHideElement('closure_date',this.checked)"/>
            <span id="closure_date" style="display:none;">{$labels.closed_on_date}: {localize_date d=$gui->closed_on_date}</span>
            <input type="hidden" name="closed_on_date" value={$gui->closed_on_date}>
        </td>
    </tr>

    <tr>
        <th style="background:none;">{$labels.release_date}</th>
        <td>
                <input class="tl-datepicker" type="text" 
                       name="release_date" id="release_date" 
               value="{$gui->release_date}" />
        <i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="{$labels.show_calender}" onclick="tlToggleDatepicker(document.getElementById('release_date'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
        <i class="fas fa-times-circle tl-ico-clear" role="button" tabindex="0" title="{$labels.clear_date}" onclick="tlClearDatepicker(document.getElementById('release_date'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
        </td>
    </tr>



  {* show this only if we create a new build and there are other builds to copy from *}
  {if !$gui->build_id && $gui->source_build.build_count}
    <tr>
      <th style="background:none;">{$labels.copy_tester_assignments}</th>
      <td>
        <input type="checkbox"  name="copy_tester_assignments" id="copy_tester_assignments"
               {if $gui->copy_tester_assignments} checked {/if} 
               onclick="showOrHideElement('source_build_selection',!this.checked);
                        showOrHideElement('exec_status',!this.checked)"
        />       
      </td>
    </tr>
  
    <tr id="source_build_selection" 
        {if !$gui->copy_tester_assignments} style="display:none;" {/if} >
      <th style="background:none;">{$labels.assignment_source_build}</th>
      <td>
          <select name="source_build_id">
          {html_options options=$gui->source_build.items selected=$gui->source_build.selected}
          </select>
      </td>
    </tr>

    <tr id="exec_status" 
        {if !$gui->copy_tester_assignments} style="display:none;" {/if} >
      <th style="background:none;">{$labels.with_exec_status}</th>
      <td>
          <select name="exec_status_filter[]" id="exec_status_filter" 
                  multiple="multiple">
          {html_options options=$gui->exec_status_filter.items 
                        selected=$gui->exec_status_filter.selected}
          </select>
      </td>
    </tr>
  
  {/if}
    
  </table>
  <p>{$labels.builds_description}</p>
  <div class="groupBtn">  

    <input type="hidden" name="do_action" value="{$gui->buttonCfg->name}" />
    <input type="hidden" name="build_id" value="{$gui->build_id}" />
    
    <input class="{#BUTTON_CLASS#}" type="submit"
           name="{$gui->buttonCfg->name}" id="{$gui->buttonCfg->name}"
           value="{$gui->buttonCfg->value|escape}"
           onclick="do_action.value='{$gui->buttonCfg->name}'"/>
    <input class="{#BUTTON_CLASS#}" type="button" 
           name="go_back" id="go_back" value="{$labels.cancel}" 
           onclick="javascript: location.href=fRoot+'{$cancelAction}';"/>

  </div>
  </form>
</div>
</div>
</div>
{include file="supportJS.inc.tpl"}
</body>
</html>