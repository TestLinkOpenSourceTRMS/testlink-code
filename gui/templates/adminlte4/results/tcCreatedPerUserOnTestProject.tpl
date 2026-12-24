{* 
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource tcCreatedPerUserOnTestProject.tpl
@since      1.9.6

Purpose: smarty template - Report of Test Cases created per tester
*}

{$cfg_section=$smarty.template|basename|replace:".tpl":"" }
{config_load file="input_dimensions.conf" section=$cfg_section}

{lang_get var='labels'  s='th_user,th_start_time,th_end_time,date,hour,submit_query,show_calender'}


{include file="inc_head.tpl" openHead='yes'}
                          
                          
{foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
  {$tableID="table_$idx"}
  {if $smarty.foreach.initializer.first}
    {$matrix->renderCommonGlobals()}
    {if $matrix instanceof tlDataTable}
        {include file="inc_dt_table.tpl"}
    {/if}
  {/if}
  {$matrix->renderHeadSection($tableID)}
{/foreach}
<script type="text/javascript">
document.addEventListener('tl-dt-action', function (e) {
  var d = e.detail || {}, a = d.args || {};
  if (a.tc_id === undefined || a.tc_id === null) { return; }
  if (d.action === 'edit') {
    openTCEditWindow(a.tc_id, a.tcversion_id, a.tplan_id);
  }
});
</script>
</head>

<body>
  <h1 class="{#TITLE_CLASS#}">{$gui->pageTitle}</h1>

  {include file="results/tcCreatedPerUserOnTestProjectGUI.inc.tpl"}

  {if $gui->searchDone}
    <div class="workBack">
    {if $gui->warning_msg == ''}
        {if $gui->resultSet}
          {foreach from=$gui->tableSet key=idx item=matrix}
            <p>
            {$tableID="table_$idx"}
            {$matrix->renderBodySection($tableID)}
            <br />
            </p>
          {/foreach}
          <br />
          {$gui->l18n.generated_by_TestLink_on} {$smarty.now|date_format:$gsmarty_timestamp_format}
        {else}
          {$gui->l18n.no_records_found}
        {/if}
    {else}
      <div class="user_feedback">
      {$gui->warning_msg}
      </div>
    {/if}   
    </div>
  {/if}
 </body>
</html>