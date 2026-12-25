{* 
TestLink Open Source Project - http://testlink.sourceforge.net/

show Test Results and Metrics
@filesource	resultsTC.tpl

@internal revisions
*}

{lang_get var="labels"
          s="title,date,printed_by,title_test_suite_name,platform,builds,
             title_test_case_title,version,generated_by_TestLink_on, priority,
             info_resultsTC_report,elapsed_seconds,export_as_spreadsheet,
             send_spreadsheet_by_email"}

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

{* Phase 3 C4: the matrix is now a tlDataTable. The history / edit / exec
   popups that used to be javascript: links in the Ext cells are real
   tl-dt-action buttons; this handler opens the same windows (testlink_library.js). *}
<script type="text/javascript">
document.addEventListener('tl-dt-action', function (e) {
  var d = e.detail, a = d.args || {};
  if (d.action === 'execHistory') {
    openExecHistoryWindow(a.tcase_id, {$gui->tplan_id}, {$gui->tproject_id});
  } else if (d.action === 'tcEdit') {
    openTCEditWindow(a.tcase_id, undefined, {$gui->tproject_id});
  } else if (d.action === 'openExec') {
    openExecutionWindow(a.tc_id, a.tcversion_id, a.build_id, a.tplan_id, a.platform_id);
  }
});
</script>

</head>
<body>

{if $gui->printDate == ''}
{* +++++++++++++++++++++++++++ *}
{* Form to launch Excel Export / Mail *}
{* Phase 2 fix: both icons POST via fetch() (JS below). The page never
   navigates and the icons stay visible. Excel downloads the spreadsheet;
   Mail sends it by e-mail and reports success/failure. *}
<form name="resultsTC" id="resultsTC" METHOD="POST"
      action="lib/results/resultsTC.php?format=3&do_action=result&tplan_id={$gui->tplan_id}&tproject_id={$gui->tproject_id}&buildListForExcel={$gui->buildListForExcel}">

  {if $gui->apikey != ''}
  <input type="hidden" name="apikey" id="apikey" value="{$gui->apikey}">
  {/if}

<h1 class="title">{$gui->title|escape}
</h1>

  &nbsp;&nbsp;
  <input type="image" name="exportSpreadSheet" id="exportSpreadSheet"
         src="{$tlImages.export_excel}" title="{$labels.export_as_spreadsheet}">

  <input type="image" name="sendSpreadSheetByMail" id="sendSpreadSheetByMail"
         src="{$tlImages.email}" title="{$labels.send_spreadsheet_by_email}">
</form>

{else}{* print data to excel *}
<table style="font-size: larger;font-weight: bold;">
	<tr><td>{$labels.title}</td><td>{$gui->title|escape}</td><tr>
	<tr><td>{$labels.date}</td><td>{$gui->printDate|escape}</td><tr>
	<tr><td>{$labels.printed_by}</td><td>{$user|escape}</td><tr>
</table>
{/if}

<div class="workBack">
{include file="inc_result_tproject_tplan.tpl" 
         arg_tproject_name=$gui->tproject_name arg_tplan_name=$gui->tplan_name arg_build_set=$gui->filterFeedback}	

{foreach from=$gui->tableSet key=idx item=matrix}
  {$tableID="table_$idx"}
  {if $idx != 0}
  <h2>{$labels.platform}: {$gui->platforms[$idx]|escape}</h2>
  {/if}
  {$matrix->renderBodySection()}
{/foreach}

<br />
<p class="italic">{$labels.info_resultsTC_report}</p>
<br />

{$labels.generated_by_TestLink_on} {$smarty.now|date_format:$gsmarty_timestamp_format}
<p>{$labels.elapsed_seconds} {$gui->elapsed_time}</p>
</div>

<!-- Excel / Mail action handler (fetch-based; shared include) -->
{include file="results/include/spreadsheetMailAction.inc.tpl"
         formId="resultsTC" downloadFname="resultsTC_export.xls"}

</body>
</html>