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
    {if $matrix instanceof tlExtTable}
        {include file="inc_ext_js.tpl" bResetEXTCss=1}
        {include file="inc_ext_table.tpl"}
    {/if}
  {/if}
  {$matrix->renderHeadSection()}
{/foreach}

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

<!-- Excel / Mail action handler (Phase 2: fetch-based, page stays put, icons stay visible) -->
<script type="text/javascript">
// <!--
{literal}
/* resultsTC.tpl - export & mail action.
   Both icons POST this form with fetch(). The backend tells the two icons
   apart by the presence of the clicked image button's coordinate fields
   ('sendSpreadSheetByMail_x' for mail, 'exportSpreadSheet_x' for export),
   so buildFormData() appends them explicitly for whichever icon was clicked.
   - Excel: the response IS the .xls file -> saved via a temporary <a download>.
   - Mail:  the response is JSON {ok,msg}  -> shown to the user.
   The main window never navigates and the icons are never hidden, so the
   matrix stays visible after every action. */
(function () {
  var form    = document.getElementById('resultsTC');
  var exportB = document.getElementById('exportSpreadSheet');
  var mailB   = document.getElementById('sendSpreadSheetByMail');
  if (!form) { return; }

  // Copy the form fields, then append the coordinate fields for the icon
  // that was clicked, so the server selects the right action.
  function buildFormData(iconName) {
    var fd = new FormData(form);
    fd.append(iconName + '_x', '0');
    fd.append(iconName + '_y', '0');
    return fd;
  }

  // Save a fetched spreadsheet response, keeping the server filename when
  // it is present in Content-Disposition.
  function downloadBlob(res, blob) {
    var cd = res.headers.get('Content-Disposition');
    var fname = 'resultsTC_export.xls';
    if (cd) {
      var m = cd.match(/filename="?([^";]+)"?/i);
      if (m && m[1]) { fname = m[1]; }
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  // Excel -> download (response is the spreadsheet file)
  if (exportB) {
    exportB.addEventListener('click', function (e) {
      e.preventDefault();
      fetch(form.action, { method: 'POST', body: buildFormData('exportSpreadSheet'),
                           credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) { throw new Error('HTTP ' + res.status); }
          return res.blob().then(function (blob) { downloadBlob(res, blob); });
        })
        .catch(function (err) { alert('Spreadsheet export failed: ' + err.message); });
    });
  }

  // Mail -> send (response is JSON feedback)
  if (mailB) {
    mailB.addEventListener('click', function (e) {
      e.preventDefault();
      fetch(form.action, { method: 'POST', body: buildFormData('sendSpreadSheetByMail'),
                           credentials: 'same-origin' })
        .then(function (res) {
          if (!res.ok) { throw new Error('HTTP ' + res.status); }
          return res.json();
        })
        .then(function (data) {
          if (data && data.ok) {
            alert('Spreadsheet sent by mail: ' + (data.msg || 'ok'));
          } else {
            alert((data && data.msg) ? data.msg : 'Mail could not be sent.');
          }
        })
        .catch(function (err) { alert('Mail action failed: ' + err.message); });
    });
  }
})();
{/literal}
// -->
</script>

</body>
</html>