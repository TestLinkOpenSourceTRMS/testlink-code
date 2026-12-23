{*
  TestLink Open Source Project - http://testlink.sourceforge.net/

  Shared fetch() handler for the Excel-export / send-by-mail icons on the
  report pages that route the clicked icon via the image button's
  coordinate fields (getSpreadsheetBy = 'email' | 'download').

  Both icons POST the surrounding form with fetch(); the page never
  navigates and the icons stay visible:
    - Excel: the response IS the .xls file  -> saved via <a download>.
    - Mail:  the response is JSON {ok,msg}  -> shown via the AdminLTE4
      dialog (TLDialog, loaded below; native alert() only as fallback).

  Requirements on the including template:
    * a form with the id given by formId, whose action points at the
      report backend (the form's fields are cloned by FormData, so hidden
      inputs such as apikey and multi-selects are sent as-is);
    * <input type="image"> buttons named/id'd "exportSpreadSheet" and
      "sendSpreadSheetByMail".

  Include with (paths are relative to the template root, gui/templates/<theme>):
    {include file="results/include/spreadsheetMailAction.inc.tpl"
             formId="<form id>" downloadFname="<fallback .xls name>"}

  (formId / downloadFname are plain identifiers: no quotes or special
  characters allowed.)

  @filesource	spreadsheetMailAction.inc.tpl
*}
{* AdminLTE4 dialogs (tl_dialogs.js + localised button labels; guarded) *} {include file="inc_tl_dialogs.tpl"}
{lang_get s='warning' var="sma_warning"}
{lang_get s='send_spreadsheet_by_email' var="sma_mail_title"}
<script type="text/javascript">
// <!--
var __smaFormId = "{$formId}";
var __smaFallbackFname = "{$downloadFname}";
var __smaWarning   = "{$sma_warning|escape:'javascript'}";
var __smaMailTitle = "{$sma_mail_title|escape:'javascript'}";
{literal}
/* spreadsheetMailAction.inc.tpl - export & mail action (shared).
   The backend tells the two icons apart by the presence of the clicked
   image button's coordinate fields ('sendSpreadSheetByMail_x' for mail,
   'exportSpreadSheet_x' for export), so buildFormData() appends them
   explicitly for whichever icon was clicked. */
(function () {
  var form    = document.getElementById(__smaFormId);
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

  // HTML-escape, like alert_message() in include/inc_del_onclick.tpl.
  function escHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/>/g, '&gt;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // AdminLTE4 dialog (TLDialog from tl_dialogs.js, loaded via
  // inc_tl_dialogs.tpl above). Native alert() only if TLDialog is absent.
  function smaAlert(title, msg) {
    if (window.TLDialog) {
      TLDialog.alert(escHtml(title), escHtml(msg));
    } else {
      alert(msg);
    }
  }

  // Save a fetched spreadsheet response, keeping the server filename when
  // it is present in Content-Disposition.
  function downloadBlob(res, blob) {
    var cd = res.headers.get('Content-Disposition');
    var fname = __smaFallbackFname;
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
        .catch(function (err) { smaAlert(__smaWarning, 'Spreadsheet export failed: ' + err.message); });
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
            smaAlert(__smaMailTitle, 'Spreadsheet sent by mail: ' + (data.msg || 'ok'));
          } else {
            smaAlert(__smaWarning, (data && data.msg) ? data.msg : 'Mail could not be sent.');
          }
        })
        .catch(function (err) { smaAlert(__smaWarning, 'Mail action failed: ' + err.message); });
    });
  }
})();
{/literal}
// -->
</script>
