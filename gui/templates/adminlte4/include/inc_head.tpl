{*
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_head.tpl
Purpose: smarty template - HTML Common Header

Critic Smarty Global Variables expected

editorType: used to understand if code for tinymce need to be loaded 

*}
<!DOCTYPE html>
<head>
	<meta http-equiv="Content-Type" content="text/html; charset={$pageCharset}" />
	<meta http-equiv="Content-language" content="en" />
	<meta http-equiv="expires" content="-1" />
	<meta http-equiv="pragma" content="no-cache" />
	<meta name="author" content="TestLink" />
	<meta name="copyright" content="GNU" />
	<meta name="robots" content="NOFOLLOW" />
	<base href="{$basehref}"/>
	<title>{$pageTitle|default:"TestLink"}</title>
	<link rel="icon" href="{$basehref}{$smarty.const.TL_THEME_IMG_DIR}favicon.ico" type="image/x-icon" />

	{* 4.0a: $css already points at gui/themes/adminlte4/css/testlink.css (theme-aware in tlsmarty) *}
{* ----- load CSS ----------------------------------------------- *} 
	{* AdminLTE 4 dist (bundles Bootstrap 5) + FontAwesome 6, loaded before the
	   theme testlink.css so the app/chrome/overrides win on overlap. *}
	<link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
	<link href="{$fontawesomeHomeURL}/css/all.min.css" rel="stylesheet" />
	<style media="all" type="text/css">@import "{$css}";</style>

	{if $use_custom_css}
	<style media="all" type="text/css">@import "{$custom_css}";</style>
	{/if}

	{* Consistent UI layer (Phase 19: the default for every page that includes this head).
	   The only switch is the global flag $tlCfg->gui->tl_ui_enabled. *}
	{if $tlUiEnabled|default:false}
	<link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-ui.css?v=34">
	<script type="text/javascript">document.documentElement.classList.add('tl-ui');</script>
	{/if}
	
	{if $testproject_coloring eq 'background'}
  	<style type="text/css"> body {ldelim}background: {$testprojectColor};{rdelim}</style>
	{/if}
  
	<style media="print" type="text/css">@import "{$basehref}{$smarty.const.TL_PRINT_CSS}";</style>

{* ----- load javascripts libraries --------------------------- *} 
	<script type="text/javascript" src="{$basehref}gui/javascript/testlink_library.js" language="javascript"></script>
	<script type="text/javascript" src="{$basehref}gui/javascript/test_automation.js" language="javascript"></script>
	
	{if $jsValidate == "yes"} 
	<script type="text/javascript" src="{$basehref}gui/javascript/validate.js" language="javascript"></script>
    {include file="inc_jsCfieldsValidation.tpl"}
	{/if}
   
	{if $editorType == 'tinymce'}
    <script type="text/javascript" language="javascript"
    	src="{$basehref}third_party/tinymce/jscripts/tiny_mce/tiny_mce.js"></script>
    {include file="inc_tinymce_init.tpl"}
	{/if}


  <link rel="stylesheet" href="{$basehref}third_party/tom-select/2.7.0/tom-select.bootstrap5.min.css">

	<script type="text/javascript" 
    src="{$basehref}{$smarty.const.TL_JQUERY}" language="javascript"></script>

	{* Phase 6.1 (2026-12-25): Chosen -> Tom Select. The helper wraps the raw *}
	{*   TomSelect constructor with TestLink's historical option names (width, *}
	{*   allow_single_deselect, search_contains, auto_submit) and the *}
	{*   TLTomSelect.update() refresh API. *}
	<script type="text/javascript" src="{$basehref}third_party/tom-select/2.7.0/tom-select.complete.min.js"></script>
	<script type="text/javascript" src="{$basehref}gui/javascript/tl-tom-select.js?v=1"></script>
 
  {$tproject_id = 0}
	{$tplan_id = 0}
	{if isset($gui) && property_exists($gui,'tproject_id')}
	  {$tproject_id = $gui->tproject_id}
	{/if}

	{if isset($gui) && property_exists($gui,'tplan_id')}
	  {$tplan_id = $gui->tplan_id}
	{/if}

	<script type="text/javascript" language="javascript">
	//<!--
  /* inc_head.tpl */
	var fRoot = '{$basehref}';
	var menuUrl = '{$menuUrl}';
	var args  = '{$args}';
	var additionalArgs  = '{$additionalArgs}';
	var printPreferences = '{$printPreferences}';
	var tproject_id = '{$tproject_id}';
	var tplan_id = '{$tplan_id}';
	
	// To solve problem diplaying help
	var SP_html_help_file  = '{$SP_html_help_file}';
	
	//attachment related JS-Stuff
	var attachmentDlg_refWindow = null;
	var attachmentDlg_refLocation = null;
	var attachmentDlg_bNoRefresh = false;
	
	// bug management (using logic similar to attachment)
	var bug_dialog = new bug_dialog();

	// for ext js
	var extjsLocation = '{$smarty.const.TL_EXTJS_RELATIVE_PATH}';
	
	//-->
	</script> 

  {* 4.0b: Dashio asset block removed - AdminLTE 4 dist + FA6 loaded above the theme css *}

{if $openHead == "no"} {* 'no' is default defined in config *}
</head>
{/if}

