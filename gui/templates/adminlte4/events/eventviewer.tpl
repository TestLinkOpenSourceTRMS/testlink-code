{*
TestLink Open Source Project - http://testlink.sourceforge.net/
@filesource: eventviewer.tpl
Event Viewer
Table: tlDataTable (jQuery DataTables), see lib/functions/dttable.class.php and gui/javascript/tl_datatable.js
Event details: the "+" button of a row fires the 'tl-dt-detail' event; the HTML fragment comes from
               lib/events/eventinfo.php and is shown in a native <dialog>.
*}
{$cfg_section=$smarty.template|basename|replace:".tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

{lang_get var='labels'
          s='event_viewer,th_loglevel,th_timestamp,th_description,title_eventdetails,
             title_eventinfo,label_startdate,label_enddate,btn_apply,click_on_event_info,
             btn_clear_events,btn_clear_all_events,th_event_description,select_user,clear_tip,
             message_please_wait,btn_close,th_role_description,th_user,generated_by_TestLink_on,
             show_calender,clear_date,dt_load_error'}


{include file="inc_head.tpl" openHead="yes" jsValidate="yes"}
{include file="inc_datepicker.tpl"}
{include file="inc_tl_dialogs.tpl"}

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
var tlEv = {ldelim}
  wait: "{$labels.message_please_wait|escape:javascript}",
  close: "{$labels.btn_close|escape:javascript}",
  title: "{$labels.title_eventinfo|escape:javascript}",
  error: "{$labels.dt_load_error|escape:javascript}"
{rdelim};
{literal}
(function () {
  var dlg = null, body = null, busy = false;

  function build() {
    dlg = document.createElement('dialog');
    dlg.className = 'tl-ev-dialog';
    dlg.setAttribute('aria-labelledby', 'tl-ev-title');

    var head = document.createElement('div');
    head.className = 'tl-ev-head';
    var h = document.createElement('h5');
    h.id = 'tl-ev-title';
    h.textContent = tlEv.title;
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'btn btn-sm btn-outline-secondary';
    x.textContent = '\u00d7';
    x.setAttribute('aria-label', tlEv.close);
    x.onclick = function () { dlg.close(); };
    head.appendChild(h);
    head.appendChild(x);

    body = document.createElement('div');
    body.className = 'tl-ev-body';

    var foot = document.createElement('div');
    foot.className = 'tl-ev-foot';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-secondary';
    b.textContent = tlEv.close;
    b.onclick = function () { dlg.close(); };
    foot.appendChild(b);

    dlg.appendChild(head);
    dlg.appendChild(body);
    dlg.appendChild(foot);
    // click on the backdrop (outside the box) closes it
    dlg.addEventListener('mousedown', function (e) { if (e.target === dlg) { dlg.close(); } });
    document.body.appendChild(dlg);
  }

  function fail(wait) {
    if (wait) { wait.hide(); }
    busy = false;
    TLDialog.alert(tlEv.title, tlEv.error);
  }

  window.showEventDetails = function (id) {
    if (busy) { return; }
    busy = true;
    var wait = TLDialog.wait(tlEv.wait);
    fetch('lib/events/eventinfo.php', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'id=' + encodeURIComponent(id)
    }).then(function (r) {
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.text();
    }).then(function (html) {
      // the fragment always contains the event table; anything else (login page after a timeout) is an error
      if (html.indexOf('workBack') < 0) { throw new Error('unexpected answer'); }
      if (!dlg) { build(); }
      body.innerHTML = html;
      wait.hide();
      busy = false;
      if (!dlg.open) { dlg.showModal(); }
    }).catch(function () { fail(wait); });
  };

  document.addEventListener('tl-dt-detail', function (e) {
    if (e.detail && e.detail.id !== undefined && e.detail.id !== null) { window.showEventDetails(e.detail.id); }
  });
})();
{/literal}
</script>
<style type="text/css">
.tl-ev-filters { display:flex; flex-wrap:wrap; gap:1rem; align-items:flex-start; margin-bottom:1rem; }
.tl-ev-filters fieldset { border:1px solid var(--bs-border-color, #dee2e6); border-radius:.375rem; padding:.5rem .9rem .8rem; margin:0; }
.tl-ev-filters legend { float:none; width:auto; font-size:.9rem; font-weight:600; padding:0 .4rem; margin:0; }
.tl-ev-filters select[multiple] { min-width:14rem; }
.tl-ev-lbl { flex:0 0 6.5rem; margin:0; }
.tl-ev-row { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; margin-bottom:.5rem; }
.tl-ev-dialog { width:min(46rem, 92vw); max-height:85vh; padding:0; border:1px solid rgba(0,0,0,.2); border-radius:.5rem;
                box-shadow:0 .5rem 1.5rem rgba(0,0,0,.3); flex-direction:column; }
.tl-ev-dialog[open] { display:flex; }
.tl-ev-dialog::backdrop { background:rgba(0,0,0,.5); }
.tl-ev-head, .tl-ev-foot { display:flex; align-items:center; padding:.75rem 1rem; flex:0 0 auto; }
.tl-ev-head { justify-content:space-between; border-bottom:1px solid var(--bs-border-color, #dee2e6); }
.tl-ev-head h5 { margin:0; font-size:1.1rem; }
.tl-ev-foot { justify-content:flex-end; border-top:1px solid var(--bs-border-color, #dee2e6); }
.tl-ev-body { padding:1rem; overflow:auto; flex:1 1 auto; }
.tl-ev-body table.simple { width:100%; }
.tl-ev-body table.simple th { text-align:left; white-space:nowrap; padding:.25rem .75rem .25rem 0; vertical-align:top; }
.tl-ev-body table.simple td { padding:.25rem 0; word-break:break-word; }
</style>
{include file="bootstrap.inc.tpl"} 
</head>

<body {$body_onload}>
<h1 class="{#TITLE_CLASS#}">{$labels.event_viewer}</h1>
<div class="workBack">
		<form method="post" action="lib/events/eventviewer.php">
			<input type="hidden" name="object_id" value="{$gui->object_id}" />
			<input type="hidden" name="object_type" value="{$gui->object_type|escape}" />
			<input type="hidden" name="doAction" id="doAction" value="filter" />
			
			<div class="tl-ev-filters">
			<fieldset><legend>{$labels.th_loglevel}</legend>
				<select name="logLevel[]" size="5" multiple="multiple" class="form-select">
					{foreach from=$gui->logLevels item=desc key=value}
					{if in_array((string)$value,$gui->selectedLogLevels) neq false}
						<option selected="selected" value="{$value}">{$desc}</option>
					{else}
						<option value="{$value}">{$desc}</option>
					{/if}
					{/foreach}
				</select>
			</fieldset>

			<fieldset><legend>{$labels.select_user}</legend>
        <select name="testers[]" size="5" multiple="multiple" class="form-select">
        	{foreach from=$gui->testers item=userid key=row}
			      {if in_array((string)$row,$gui->selectedTesters) neq false}
        	    <option value="{$row}" selected="selected">{$gui->testers[$row]|escape}</option>
        	  {else}
        	    <option value="{$row}" >{$gui->testers[$row]|escape}</option>
        	  {/if}  
        	{/foreach}
        </select>
			</fieldset>

			<fieldset><legend>{$labels.th_timestamp}</legend>
			<div class="tl-ev-row">
			<label class="tl-ev-lbl" for="startDate">{$labels.label_startdate}:</label>
			<input class="tl-datepicker" type="text" name="startDate" id="startDate" value="{$gui->startDate}"  readonly/>
			<i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="{$labels.show_calender}" onclick="tlToggleDatepicker(document.getElementById('startDate'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
			<i class="fas fa-times-circle tl-ico-clear" role="button" tabindex="0" title="{$labels.clear_date}" onclick="tlClearDatepicker(document.getElementById('startDate'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
			</div>
			<div class="tl-ev-row">
			<label class="tl-ev-lbl" for="endDate">{$labels.label_enddate}:</label>
			<input class="tl-datepicker" type="text" 
			       name="endDate" id="endDate" 
			       value="{$gui->endDate}"  readonly/>
			<i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="{$labels.show_calender}" onclick="tlToggleDatepicker(document.getElementById('endDate'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
			<i class="fas fa-times-circle tl-ico-clear" role="button" tabindex="0" title="{$labels.clear_date}" onclick="tlClearDatepicker(document.getElementById('endDate'));" onkeydown="if (event.key === 'Enter' || event.key === ' ') (event.preventDefault(), this.click());"></i>
			</div>
			<div class="tl-ev-row">
			<input class="{#BUTTON_CLASS#}" type="submit" 
						 name="apply" id="apply"
			       value="{$labels.btn_apply}" 
			       onclick="doAction.value='filter'" />
			{if $gui->canDelete}
			  <input class="{#BUTTON_CLASS#}" type="submit"  
			         name="clear" id="clear"
			         value="{$labels.btn_clear_events}" 
			         onclick="doAction.value='clear'" />
				<i class="fa fa-question-circle" style="cursor:help" aria-hidden="true" title="{$labels.clear_tip|escape}"></i>
			{/if}
			</div>
			</fieldset>
			</div>
		</form>
				
		{if $gui->warning_msg == ''}
		    {foreach from=$gui->tableSet key=idx item=matrix}
		       {$matrix->renderBodySection()}
		    {/foreach}
		    <br />
		    <p class="italic">{$labels.click_on_event_info}</p>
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
