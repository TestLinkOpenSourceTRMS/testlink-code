{* 
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * $Id: reqmanagesubs.tpl,v 1.9 2016/22/02
 *
 * Purpose: List requirements in a DataTables table, with the ability to subscribe or unsubscribe requirements.
 * 
 * @internal revisions
 *
 *}

{lang_get var="labels" 
          s='testproject_has_no_reqspec, testproject_has_no_requirements,
             all_versions_displayed, latest_version_displayed, 
             dont_show_all_versions_btn'}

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
<script>
(function() {
  function openAction(d) {
    var a = d.args || {};
    if (a.req_id === undefined || a.req_id === null) { return; }
    if (d.action === 'edit') {
      openLinkedReqVersionWindow(a.req_id, a.version_id);
      return;
    }
    if (d.action === 'monitor_on' || d.action === 'monitor_off') {
      // a real form in the page, so the CSRF output filter can add its tokens
      var form = document.getElementById('tl-monitor-form');
      form.action = 'lib/requirements/reqMonitorOverview.php?action=' +
                    (d.action === 'monitor_on' ? 'on' : 'off') +
                    '&tproject_id=' + form.getAttribute('data-tproject-id') +
                    '&req_id=' + encodeURIComponent(a.req_id);
      form.submit();
    }
  }
  document.addEventListener('tl-dt-action', function(e) { openAction(e.detail); });
})();
</script>
</head>

<body>
<h1 class="title">{$gui->pageTitle|escape}</h1>

<div class="workBack" style="overflow-y: auto;">

{foreach from=$gui->tableSet key=idx item=matrix}
{$tableID="table_$idx"}
  {$matrix->renderBodySection($tableID)}
{/foreach}

<br/>

<form method="post" id="tl-monitor-form" data-tproject-id="{$gui->tproject_id}"></form>

</div>

</body>

</html>