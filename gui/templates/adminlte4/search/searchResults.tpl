{* 
TestLink Open Source Project - http://testlink.sourceforge.net/
searchResults.tpl
*}

{$cfg_section=$smarty.template|basename|replace:".inc.tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

{include file="inc_head.tpl" openHead='yes'}
{include file="inc_jsCheckboxes.tpl"}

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
  var d = e.detail || {}, a = d.args || {};
  switch (d.action) {
    case 'history':
      if (a.tc_id !== undefined && a.tc_id !== null) { openExecHistoryWindow(a.tc_id); }
      break;
    case 'edit_tc':
      if (a.tc_id !== undefined && a.tc_id !== null) { openTCEditWindow(a.tc_id, undefined, a.tproject_id); }
      break;
    case 'edit_ts':
      if (a.id !== undefined && a.id !== null) { openTSEditWindow(a.id); }
      break;
    case 'edit_rs':
      if (a.req_spec_id !== undefined && a.req_spec_id !== null) { openLinkedReqSpecWindow(a.req_spec_id); }
      break;
    case 'edit_req':
      if (a.req_id !== undefined && a.req_id !== null) { openLinkedReqWindow(a.req_id); }
      break;
  }
});
</script>
</head>

<body>
<h1 class="{#TITLE_CLASS#}">{$gui->pageTitle}</h1>
{include file="search/searchGUI.inc.tpl"}

{if $gui->doSearch}
  <div class="workBack">
  {if $gui->warning_msg == ''}
    {foreach from=$gui->tableSet key=idx item=matrix}
      {$tableID="table_$idx"}
      {$matrix->renderBodySection($tableID)}
    {/foreach}
    <br />
    {lang_get s='generated_by_TestLink_on'} {$smarty.now|date_format:$gsmarty_timestamp_format}
  {else}
    <div class="user_feedback">
    <br />
    {$gui->warning_msg}
    </div>
  {/if}
{/if}    
</div>
</body>
</html>