{* 
TestLink Open Source Project - http://testlink.sourceforge.net/ 
$Id: testPlanWithCF.tpl,v 1.5 2010/09/21 13:44:32 mx-julian Exp $

Purpose: For a test plan, list test cases with Custom Fields at Execution
*}
{$cfg_section=$smarty.template|basename|replace:".tpl":"" }
{config_load file="input_dimensions.conf" section=$cfg_section}

{lang_get var="labels" 
          s='no_uncovered_testcases,testproject_has_no_reqspec,
             testproject_has_no_requirements,no_linked_tplan_cf,generated_by_TestLink_on,
             test_case,build,th_owner,date,status,info_testPlanWithCF'}
{include file="inc_head.tpl" openHead="yes"}
{foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
  {if $smarty.foreach.initializer.first}
    {$matrix->renderCommonGlobals()}
    {if $matrix instanceof tlDataTable}
        {include file="inc_dt_table.tpl"}
    {/if}
  {/if}
  {$matrix->renderHeadSection()}
{/foreach}
<script>
(function() {
  function openAction(d) {
    var a = d.args || {};
    if (a.tc_id === undefined || a.tc_id === null) { return; }
    if (d.action === 'edit') {
      openTCEditWindow(a.tc_id);
    }
  }
  document.addEventListener('tl-dt-action', function(e) { openAction(e.detail); });
})();
</script>
</head>
<body>
<h1 class="{#TITLE_CLASS#}">{$gui->pageTitle|escape}</h1>
<div class="workBack" style="overflow-y: auto;">

{if $gui->warning_msg == ''}
    {include file="inc_result_tproject_tplan.tpl" 
         arg_tproject_name=$gui->tproject_name arg_tplan_name=$gui->tplan_name}	
    {foreach from=$gui->tableSet key=idx item=matrix}
       {$tableID="table_$idx"}
       {$matrix->renderBodySection($tableID)}
    {/foreach}
    <br />
    <p class="italic">{$labels.info_testPlanWithCF}</p>
    <br />
    {$labels.generated_by_TestLink_on} {$smarty.now|date_format:$gsmarty_timestamp_format}
{else}
    <br />
    <div class="user_feedback">
    {$gui->warning_msg}
    </div>
{/if} 
</div>
</body>
</html>