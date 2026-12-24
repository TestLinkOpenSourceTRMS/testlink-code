{* 
TestLink Open Source Project - http://testlink.sourceforge.net/

Purpose: report REQ coverage 
Author : Martin Havlat 

@filesource resultsReqs.tpl


*}
{lang_get var='labels'
          s='title_result_req_testplan, show_only_finished_reqs, caption_nav_settings,
             generated_by_TestLink_on, info_resultsReqs, platform, status, btn_apply,build,
             info_resultsReqsProgress, title_resultsReqsProgress, title_resultsReqs'}

{include file="inc_head.tpl" openHead="yes"}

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

{$total_reqs=$gui->total_reqs}

<script>
(function() {
  // progress bar widths (the ui-lint guardrail forbids inline style attributes)
  document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.progress-bar[data-pct]').forEach(function(bar) {
      bar.style.width = bar.getAttribute('data-pct') + '%';
    });
  });
  document.addEventListener('tl-dt-action', function(e) {
    var d = e.detail, a = d.args || {};
    if (d.action === 'edit') {
      openLinkedReqWindow(a.req_id);
    } else if (d.action === 'history') {
      openExecHistoryWindow(a.tc_id);
    } else if (d.action === 'design') {
      openTCEditWindow(a.tc_id);
    } else if (d.action === 'exec') {
      openExecutionWindow(a.tc_id, a.tcversion_id, a.build_id, a.tplan_id, a.platform_id);
    }
  });
})();
</script>

</head>

<body>
<h1 class="title">{$gui->pageTitle|escape}</h1>
<div class="workBack" style="overflow-y: auto;">
{include file="inc_result_tproject_tplan.tpl" 
         arg_tproject_name=$gui->tproject_name arg_tplan_name=$gui->tplan_name}
<br /><p>
<br />
<p><form method="post">
<table>
  {if $gui->platforms}
  <tr>
    <td>
    {$labels.platform}
    </td>
    <td>
    <select name="platform"> {* onchange="this.form.submit()"> *}
    {html_options options=$gui->platforms
                  selected=$gui->selected_platform}
    </select>
    </td>
  </tr>
  {/if}

  {if $gui->builds}
  <tr>
    <td>
    {$labels.build}
    </td>
    <td>
    <select name="build"> {*  onchange="this.form.submit()"> *}
    {html_options options=$gui->builds
                  selected=$gui->selected_build}
    </select>
    </td>
  </tr>
  {/if}

  <tr>
    <td>{$labels.status}</td>
    <td> <select id="states_to_show" name="states_to_show[]"  multiple="multiple" size="4" >
         {html_options options=$gui->states_to_show->items  selected=$gui->states_to_show->selected}
         </select>
    </td>
  </tr>
  <tr>
    <td>
      <input type="submit" name="send_states_to_show"  value="{$labels.btn_apply}" />       
    </td>
  </tr>
</table>
</form></p><br/>

{if $gui->warning_msg == ''}

  <h2>{$labels.title_resultsReqsProgress}</h2>
  <br />

  {* only show a progress bar if at least 1 requirement has this status *}
  {foreach from=$gui->summary key=key item=metric}
    {if $metric.count != 0}
      {$pct=($metric.count * 100 / $total_reqs)|string_format:"%.1f"}
      <div class="col-md-5 mb-2" id="{$key}">
        <div>{$metric.label|escape}: {$metric.count} of {$total_reqs}</div>
        <div class="progress" role="progressbar" aria-label="{$metric.label|escape}"
             aria-valuenow="{$pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-bar" data-pct="{$pct}"></div>
        </div>
      </div>
    {/if}
  {/foreach}

  <br />
    <p class="italic">{$labels.info_resultsReqsProgress}</p>
  <br />
  
  <h2>{$labels.title_resultsReqs}</h2>
  <br />
  {foreach from=$gui->tableSet key=idx item=matrix}
    {$tableID="table_$idx"}
    {$matrix->renderBodySection($tableID)}
  {/foreach}
  
  <br />
    <p class="italic">{$labels.info_resultsReqs}</p>
  <br />

  {$labels.generated_by_TestLink_on} {$smarty.now|date_format:$gsmarty_timestamp_format}
{else}
  <div class="user_feedback">
    {$gui->warning_msg}
    </div>
{/if}

</div>

</body>

</html>