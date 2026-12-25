{* 
TestLink Open Source Project - http://testlink.sourceforge.net/ 

generate the list of TC that can be removed from a Test Plan 

@filesource tc_exec_assignment_flat.tpl
*}
{$cfg_section=$smarty.template|basename|replace:".tpl":"" }
{config_load file="input_dimensions.conf" section=$cfg_section}

{lang_get var="labels" 
  s="user_bulk_assignment,btn_do,check_uncheck_all_checkboxes,th_id,
     btn_update_selected_tc,show_tcase_spec,can_not_execute,
     send_mail_to_tester,platform,no_testcase_available,chosen_blank_option,
     exec_assign_no_testcase,warning,check_uncheck_children_checkboxes,
     th_test_case,version,assigned_to,assign_to,note_keyword_filter,priority,
     check_uncheck_all_tc,execution,design,execution_history,btn_apply_assign,
     btn_save_assign,btn_remove_assignments,remove,btn_send_link,btn_remove_all_users,user_bulk_action,no_user_selected"}

{include file="inc_head.tpl" openHead="yes"}
{include file="inc_jsCheckboxes.tpl"}
{* DP-4b: explicit ExtJS load (was pulled in transitively via inc_del_onclick.tpl) *}
{include file="inc_ext_js.tpl"}

{include file="inc_del_onclick.tpl"}

<script type="text/javascript">
// Escape all messages (string)
var check_msg="{$labels.exec_assign_no_testcase|escape:'javascript'}";
var check_user_msg="{$labels.no_user_selected|escape:'javascript'}";

var alert_box_title = "{$labels.warning|escape:'javascript'}";

function check_action_precondition(container_id,action)
{
	if(checkbox_count_checked(container_id) <= 0) {
		alert_message(alert_box_title,check_msg);
		return false;
	}
  
  var bulk_testers = jQuery("#bulk_tester_div").val();
  if (!bulk_testers || bulk_testers.length == 0 || bulk_testers == 0) {
    alert_message(alert_box_title,check_user_msg);
    return false;
  }

	return true;
}

/**
 * Uses Tom Select (replaces the legacy Chosen plugin).
 * Re-syncs each combo after its value is changed.
 */
function setComboIfCbx(oid,combo_id_prefix,oid4value)
{
  var f=document.getElementById(oid);
  var all_inputs = f.getElementsByTagName('input');
  var input_element;
  var check_id='';
  var apieces='';
  var combo_id_suffix='';
  var cb_id= new Array();
  var jdx=0;
  var idx=0;
  var cv;  

  // Build an array with the html select ids
  //  
  for(idx = 0; idx < all_inputs.length; idx++)
  {
    input_element=all_inputs[idx];    
    if(input_element.type == "checkbox" &&  
       input_element.checked  && !input_element.disabled)
    {
      check_id=input_element.id;
      
      // Consider the id a list with '_' as element separator
      apieces=check_id.split("_");
      
      // apieces.length-2 => test case id
      // apieces.length-1 => platform id
      combo_id_suffix=apieces[apieces.length-2] + '_' + apieces[apieces.length-1];
      cb_id[jdx]=combo_id_prefix + combo_id_suffix;
      jdx++;
    } 
  }

  // To avoid issues with $  
  jQuery.noConflict();

  // now set the combos
  for(idx = 0; idx < cb_id.length; idx++)
  {
    value_to_assign = String(jQuery('#' + oid4value).val()); 

    if(value_to_assign == 0)
    {
      jQuery('#' + cb_id[idx]).val(value_to_assign);
    }  
    else
    {
      cv = value_to_assign.split(",");
      var zx = cv.indexOf(0);
      if(zx != -1) 
      {
        cv.splice(zx, 1);
      }
      jQuery('#' + cb_id[idx]).val(cv);
    }  
    TLTomSelect.update('#' + cb_id[idx]);  // re-sync Tom Select after value change
  }
}
</script>

</head>
{* prefix for checkbox name ADD*}   
{$add_cb="achecked_tc"}

<body class="tl-assign-exec">
<form id='tc_exec_assignment' name='tc_exec_assignment' method='post'>

  {* ------------------------------------------------------------------- *}
  {* Toolbar. It used to be a fixed 200px box (#header-wrap, position:fixed)
     that its own content overflowed, so the last row of buttons covered the
     table header. It is now a normal block; its rows wrap when the window is
     narrow, so the height always fits. All ids / names / onclick code are
     unchanged. Styles: testlink.css, block "Assign Test Case Execution". *}
  <div class="tl-assign-toolbar workBack">
	<h1 class="{#TITLE_CLASS#}">{$gui->main_descr|escape}</h1>
  {if $gui->has_tc}
    {include file="inc_update.tpl" result=$sqlResult refresh="yes"}

    {* row 1: platform + check/uncheck all *}
    <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
      {if $gui->usePlatforms}
      <select id="select_platform" class="form-select form-select-sm w-auto">
        {html_options options=$gui->bulk_platforms}
      </select>
      {else}
      <input type="hidden" id="select_platform" value="0">
      {/if}
      <button class="{#BUTTON_CLASS#}"
              id="checkPlatform" name="checkPlatform"
              onclick="cs_all_checkbox_in_div_with_platform('tc_exec_assignment_cb', '{$add_cb}',
              jQuery('#select_platform').val()); return false">{$labels.check_uncheck_all_tc}</button>
    </div>

    {* row 2: bulk user actions *}
    <fieldset class="tl-bulk border rounded p-2 mb-3">
      <legend class="fs-6 fw-semibold float-none w-auto px-2 mb-1">
        <img src="{$tlImages.user_group}" alt="" title="{$labels.user_bulk_assignment}">
        {$labels.user_bulk_action}
      </legend>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <div class="tl-bulk-select">
          <select class="chosen-bulk-select" multiple="multiple"
                  data-placeholder="{$labels.assign_to|escape}"
                  name="bulk_tester_div[]" id="bulk_tester_div" >
            {html_options options=$gui->testers}
          </select>
        </div>
        <input type='button' class="{#BUTTON_CLASS#}"
               name='bulk_user_assignment'
               id='bulk_user_assignment'
               onclick='if(check_action_precondition("tc_exec_assignment","default"))
                        setComboIfCbx("tc_exec_assignment_cb","tester_for_tcid_",
                                      "bulk_tester_div")'
               value="{$labels.btn_apply_assign}" />
        <input class="{#BUTTON_CLASS#}" type="submit"
               name="doActionButton" id="doActionButton"
               value="{$labels.btn_save_assign}" />
        <input type="hidden" name="doAction" id="doAction" value='std' />

        <input class="btn btn-outline-danger" type='button'
               name='bulk_user_remove' id='bulk_user_remove'
               onclick='if(check_action_precondition("tc_exec_assignment","default"))
                        { doAction.value="doBulkUserRemove"; tc_exec_assignment.submit(); }'
               value="{$labels.btn_remove_assignments}" />

        <div class="form-check form-check-inline mb-0 ms-2">
          <input class="form-check-input" type="checkbox"
                 name="send_mail" id="send_mail" {$gui->send_mail_checked} />
          <label class="form-check-label" for="send_mail">
            <img src="{$tlImages.email}" alt=""> {$labels.send_mail_to_tester}
          </label>
        </div>
      </div>
    </fieldset>

    {* row 3: remove all / send link *}
    <div class="d-flex flex-wrap align-items-center gap-2">
      <input class="btn btn-outline-danger" type="submit"
             name="doRemoveAll" id="doRemoveAll"
             value="{$labels.btn_remove_all_users}" />
      <input class="{#BUTTON_CLASS#}" type="button"
             name="linkByMail" id="linkByMail"
             onclick="doAction.value='linkByMail';tc_exec_assignment.submit();"
             value="{$labels.btn_send_link}" />

      <input type="hidden" name="targetFeatureBulk" id="targetFeatureBulk" value="0"/>
      <input type="hidden" name="targetUserBulk" id="targetUserBulk" value="0"/>
    </div>

  {else}
	  <div class="workBack">{$labels.no_testcase_available}</div>
  {/if}
	</div> <!-- tl-assign-toolbar -->

  {if $gui->has_tc}
   <div class="workBack" id="tc_exec_assignment_cb">
    <input type="hidden" name="targetFeature" id="targetFeature" value="0"/>
    <input type="hidden" name="targetUser" id="targetUser" value="0"/>

	  {$table_counter=0}
	  {foreach from=$gui->items item=ts key=idx name="div_drawing"}
	    {$ts_id=$ts.testsuite.id}
	    {$div_id="div_$ts_id"}
	    {if $ts_id != ''}
	      <div id="{$div_id}" style="margin-left:0px; border:1;">
        <br />
	      <h3 class="testlink fs-6 fw-semibold mt-3 mb-2">{$ts.testsuite.name|escape}</h3>

        {* used as memory for the check/uncheck all checkbox javascript logic *}
        <input type="hidden" name="add_value_{$ts_id}"  id="add_value_{$ts_id}"  value="0" />

    	  {if $ts.write_buttons eq 'yes'}
          {if $ts.testcase_qty gt 0}
	          {$table_counter=$table_counter+1}
            <table cellspacing="0" style="font-size:small;" id="the-table-{$table_counter}" class="table table-sm table-hover align-middle tableruler tl-assign-table">
            {* ---------------------------------------------------------------------------------------------------- *}
			      {* Heading *}
			      <thead>
			      <tr class="tl-assign-head">
			      	<th width="35px" align="center">
			          <img class="clickable" src="{$tlImages.toggle_all}"
			               onclick='cs_all_checkbox_in_div("{$div_id}","{$add_cb}_{$ts_id}_","add_value_{$ts_id}");'
                     title="{$labels.check_uncheck_all_checkboxes}" />
			      	</th>
              <th>{$labels.th_test_case}&nbsp;{$gsmarty_gui->role_separator_open}
              	{$labels.version}{$gsmarty_gui->role_separator_close}</th>
              	
              {if $gui->platforms != ''}
			      	  <th>{$labels.platform}</th>
              {/if}	
			      	{if $gui->tprojOpt->testPriorityEnabled}
			      	  <th align="center">{$labels.priority}</th>
			      	{/if}
              <th style="align:left;">&nbsp;&nbsp;{$labels.assigned_to}</th>
              <th style="align:center;">&nbsp;&nbsp;{$labels.assign_to}</th>
            </tr>
			      </thead>
            {* ---------------------------------------------------------------------------------------------------- *}
            <tbody>  
            {foreach from=$ts.testcases item=tcase}

              {* loop over platforms - ATTENTION al least platform_id=0 always exists *}
              {foreach from=$tcase.feature_id key=platform_id item=feature}
                {if $tcase.linked_version_id != 0}
                  {foreach from=$tcase.user_id[$platform_id] key=udx item=userItem name="testerSet"}
                    {$userID=0}
             	      {if isset($tcase.user_id[$platform_id][$udx])} 
                      {$userID=$tcase.user_id[$platform_id][$udx]} 
                    {/if} 

              	    <tr>
                    {if $smarty.foreach.testerSet.iteration == 1}
              	    	<td>
                      		<input type="checkbox" name='{$add_cb}[{$tcase.id}][{$platform_id}]' align="middle"
                    			                        id='{$add_cb}_{$ts_id}_{$tcase.id}_{$platform_id}' 
                      		                        value="{$tcase.linked_version_id}" />
                    			<input type="hidden" name="a_tcid[{$tcase.id}][{$platform_id}]" 
                    			                     value="{$tcase.linked_version_id}" />
                    			<input type="hidden" name="has_prev_assignment[{$tcase.id}][{$platform_id}]" 
                    			                     value="{$userID}" />
                    			<input type="hidden" name="feature_id[{$tcase.id}][{$platform_id}]" 
                    			                     value="{$tcase.feature_id[$platform_id]}" />
              	    	</td>
              	    	<td>
              	    		<img class="clickable" src="{$tlImages.history_small}"
              	    		     onclick="javascript:openExecHistoryWindow({$tcase.id});"
              	    		     title="{$labels.execution_history}" />
              	    		<img class="clickable" src="{$tlImages.exec_icon}"
              	    		     onclick="javascript:openExecutionWindow({$tcase.id},{$tcase.linked_version_id},{$gui->build_id},{$gui->tplan_id},{$platform_id});"
              	    		     title="{$labels.execution}" />
              	    		<img class="clickable" src="{$tlImages.edit}"
              	    		     onclick="javascript:openTCaseWindow({$tcase.id},{$tcase.linked_version_id});"
              	    		     title="{$labels.design}" />
              	    		{$gui->testCasePrefix|escape}{$tcase.external_id|escape}{$gsmarty_gui->title_separator_1}{$tcase.name|escape}
              	    		&nbsp;{$gsmarty_gui->role_separator_open} {$tcase.tcversions[$tcase.linked_version_id]}
              	    		{$gsmarty_gui->role_separator_close}
              	    	</td>

                      {if $gui->platforms != ''}
  			      	        <td>{$gui->platforms[$platform_id]|escape}</td>
                      {/if}	

              	    	{if $gui->tprojOpt->testPriorityEnabled}
              	    		<td align="center">
                        {if isset($gui->priority_labels[$tcase.priority])}{$gui->priority_labels[$tcase.priority]}{/if}</td>
              	    	{/if}
                      
                    {else}
                        <td>&nbsp;</td><td>&nbsp;</td>
                        {if $gui->platforms != ''}<td>&nbsp;</td>{/if} 
                        {if $gui->tprojOpt->testPriorityEnabled}<td>&nbsp;</td>{/if}
                    {/if} {* do it JUST ON first iteration *}

              	    	<td style="align:left;">
                        &nbsp;&nbsp;&nbsp;&nbsp;
              	    		{if $userID >0 && $gui->users[$userID] != ''}
                        <img class="clickable" src="{$tlImages.remove}"
                             onclick="doAction.value='doRemove';targetFeature.value={$tcase.feature_id[$platform_id]};targetUser.value={$userID};tc_exec_assignment.submit();"
                             title="{$labels.remove}" /> 
                          {$gui->users[$userID]|escape}
                          {if $gui->testers[$userID] == ''}{$labels.can_not_execute}{/if} {* user is a Tester? *}
                        {/if}                          
              	    	</td>
                      
                      {if $smarty.foreach.testerSet.iteration == 1}
                        <td align="center">
                      		  		<select class="chosen-select" multiple="multiple" 
                                        data-placeholder="{$labels.assign_to|escape}"
                                        name="tester_for_tcid[{$tcase.id}][{$platform_id}][]" 
                      		  		        id="tester_for_tcid_{$tcase.id}_{$platform_id}"
                      		  		        onchange='javascript: set_checkbox("{$add_cb}_{$ts_id}_{$tcase.id}_{$platform_id}",1)' >
                                 {html_options options=$gui->testers}
                      				  </select>
                        </td>
                      {else}
                        <td>&nbsp;</td>
                      {/if}

                    </tr>
                  {/foreach} {* $tcase.user_id[$platform_id] *}
                {/if} {* $tcase.linked_version_id != 0 *}		
              {/foreach}   
            {/foreach} {* {foreach from=$ts.testcases item=tcase} *}
            </tbody>
          </table>
          {/if}
      {/if} {* write buttons*}

      {if $gui->items_qty eq $smarty.foreach.div_drawing.iteration}
          {$next_level=0}
      {else}
          {$next_level=0}
      {/if}
    
    {/if} {* $ts_id != '' *}
    </div>
	{/foreach}
	</div>
 {/if}
  
</form>
<script>
document.addEventListener('DOMContentLoaded', function() {
  TLTomSelect.init(".chosen-select", { width: "100%", allow_single_deselect: true });
  TLTomSelect.init(".chosen-bulk-select", { width: "100%", allow_single_deselect: true });
});
</script>
</body>
</html>
