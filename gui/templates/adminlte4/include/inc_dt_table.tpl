{*
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_dt_table.tpl
Purpose: loads everything a tlDataTable needs (DataTables vendored files, TLDataTable JS + CSS) and
         sets the localized toolbar texts. It is the DataTables twin of inc_ext_table.tpl, but tiny:
         the table logic lives in gui/javascript/tl_datatable.js, the data comes from the PHP class
         tlDataTable (lib/functions/dttable.class.php) through renderHeadSection().
         Guarded: safe to include more than once.

Usage (same loop as with Ext tables):
  {foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
    {if $smarty.foreach.initializer.first}
      {$matrix->renderCommonGlobals()}
      {if $matrix instanceof tlDataTable}{include file="inc_dt_table.tpl"}{/if}
    {/if}
    {$matrix->renderHeadSection()}
  {/foreach}
  ... and in the body:  {$matrix->renderBodySection()}

Needs jQuery already loaded (inc_head.tpl does it) and Font Awesome 6 (toolbar icons).
*}
{if guard_header_smarty('inc_dt_table.tpl')}
  {lang_get var="dtl" s="expand_collapse_groups,show_all_columns,show_all_columns_tooltip,default_state,
                         button_refresh,btn_reset_filters,multisort,dt_columns,dt_filter,dt_no_match,
                         dt_item,dt_items,dt_multisort_tip,show_eventdetails"}

  {* vendored DataTables 1.13.11 (BS5) + extensions; no selector => no automatic init *}
  {include file="DataTables.inc.tpl" DataTablesSelector='' DataTablesLengthMenu=''}

  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-datatable.css?v=2">
  <script type="text/javascript" src="{$basehref}gui/javascript/tl_datatable.js?v=2"></script>
  <script type="text/javascript">
  TLDataTable.setLabels({ldelim}
    expandCollapseGroups: '{$dtl.expand_collapse_groups|escape:"javascript"}',
    showAllColumns: '{$dtl.show_all_columns|escape:"javascript"}',
    showAllColumnsTip: '{$dtl.show_all_columns_tooltip|escape:"javascript"}',
    defaultState: '{$dtl.default_state|escape:"javascript"}',
    refresh: '{$dtl.button_refresh|escape:"javascript"}',
    resetFilters: '{$dtl.btn_reset_filters|escape:"javascript"}',
    multisort: '{$dtl.multisort|escape:"javascript"}',
    multisortTip: '{$dtl.dt_multisort_tip|escape:"javascript"}',
    colvis: '{$dtl.dt_columns|escape:"javascript"}',
    filter: '{$dtl.dt_filter|escape:"javascript"}',
    noMatch: '{$dtl.dt_no_match|escape:"javascript"}',
    item: '{$dtl.dt_item|escape:"javascript"}',
    items: '{$dtl.dt_items|escape:"javascript"}',
    showDetails: '{$dtl.show_eventdetails|escape:"javascript"}'
  {rdelim});
  </script>
{/if}
