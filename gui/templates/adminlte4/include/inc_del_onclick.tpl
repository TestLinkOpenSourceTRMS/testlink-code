{* 
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_del_onclick.tpl

*}

{* DP-4b: ExtJS is no longer pulled in here. Every page that needs Ext includes inc_ext_js.tpl itself (explicit include). TLDialog below is native and needs no ExtJS unless TL_NATIVE_DIALOGS is disabled. *}
{lang_get s='Yes' var="yes_b"}
{lang_get s='No' var="no_b"}
{$body_onload = "onload=\"init_yes_no_buttons('$yes_b','$no_b');\""}
{include file="inc_tl_dialogs.tpl"}
<script type="text/javascript">
{if isset($smarty.const.TL_NATIVE_DIALOGS) && !$smarty.const.TL_NATIVE_DIALOGS}
window.TL_NATIVE_DIALOGS = false;
{/if}
{* Only yes/no are assigned in this template (above). ok/cancel/close are set by inc_tl_dialogs.tpl (included above) from the tld_* language vars; referencing them here as {$ok_b} etc. wrote 3 E_WARNINGs per load and blanked those buttons. *}
TLDialog.setLabels({ldelim}yes:'{$yes_b|escape:"javascript"}', no:'{$no_b|escape:"javascript"}'{rdelim});
</script>
<script type="text/javascript">
/*
  function: delete_confirmation

  args: o_id: object id, id of object on with do_action() will be done.
              is not a DOM id, but an specific application id.
              IMPORTANT: defaultAction() is a function defined in this file

        o_name: name of object, used to to give user feedback.

        title: pop up title
                    
        msg: can contain a wildcard (%s), that will be replaced
             with o_name.     
  
  returns: 

*/
function delete_confirmation(o_id,o_name,title,msg,pFunction) {
	var safe_name = escapeHTML(o_name);
  var safe_title = title;
  var my_msg = msg.replace('%s',safe_name);
  if (!pFunction) {
		pFunction = defaultAction;
  }
  TLDialog.confirm(safe_title, my_msg,
			            function(btn, text)
			            { 
					         pFunction(btn,text,o_id);
			            });
}

/*
  function: 

  args:
  
  returns: 

*/
function init_yes_no_buttons(yes_btn,no_btn) {
  // keep Ext labels too when ExtJS is present: some pages still ship Ext boxes
  // (TL_NATIVE_DIALOGS=false fallback). Guarded since DP-4: pages that no longer
  // load ExtJS must not throw on body onload.
  TLDialog.setLabels({ldelim}yes: yes_btn, no: no_btn{rdelim});
  if (window.Ext && Ext.MessageBox && Ext.MessageBox.buttonText) {
    Ext.MessageBox.buttonText.yes=yes_btn;
    Ext.MessageBox.buttonText.no=no_btn;
  }
}

/*
  function: 

  args:
  
  returns: 

*/
function defaultAction(btn, text, o_id) { 
  // IMPORTANT:
  // del_action is defined in SMARTY TEMPLATE that is using this logic.
  //
	var my_action='';
  
  if( btn == 'yes' ) {
    my_action=del_action+o_id;
	  window.location=my_action;
	}
}					

/*
  function: 

  args:
  
  returns: 

*/
function alert_message(title,msg) {
  TLDialog.alert(escapeHTML(title), escapeHTML(msg));
}

/**
 * Displays an alert message. title and message must be escaped.
 */
function alert_message_html(title,msg){
  TLDialog.alert(title, msg);
}


/**
 *
 *
 */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

</script>