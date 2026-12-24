{* 
TestLink Open Source Project - http://testlink.sourceforge.net/
Purpose: show results for requirement specification search.
*}

{include file="inc_head.tpl" openHead='yes'}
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
  document.addEventListener('tl-dt-action', function(e) {
    var d = e.detail, a = d.args || {};
    if (d.action === 'edit') {
      openLinkedReqSpecWindow(a.req_spec_id);
    } else if (d.action === 'revision') {
      openReqSpecRevisionWindow(a.revision_id);
    }
  });
})();
</script>
</head>
<body>

<h1 class="title">{$gui->pageTitle}</h1>

<div class="workBack">
{if $gui->warning_msg == ''}
  {foreach from=$gui->tableSet key=idx item=matrix}
    {$tableID="table_$idx"}
    {$matrix->renderBodySection($tableID)}
  {/foreach}
  <br />
  <p class="italic">{lang_get s='info_search_req_spec'}</p>
  <br />
  {lang_get s='generated_by_TestLink_on'} {$smarty.now|date_format:$gsmarty_timestamp_format}
{else}
  <div class="user_feedback">
  <br />
  {$gui->warning_msg}
  </div>
{/if}   
</div>
</body>
</html>