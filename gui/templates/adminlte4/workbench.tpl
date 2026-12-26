{* TestLink Open Source Project - http://testlink.sourceforge.net/ *}
{* @filesource workbench.tpl *}
{* Purpose: smarty template - workbench: adminLTE sidebar + inner workarea frames (AdminLTE 4) - Phase 3.

Sidebar (aside.tpl) + two-pane frame (treeframe + workframe).
Note: as of Phase 3 the active inner workbench is frmInner.tpl (rendered by
lib/general/frmWorkArea.php, linkto.php, ltx.php); this variant keeps the
aside in the same document as the two panes. It is restyled identically to
frmInner.tpl (AdminLTE 4 chrome CSS + adminlte4 frame.css flex layout).
*}
<!DOCTYPE html>
<html>
    <head>
    	<meta http-equiv="Content-Type" content="text/html; charset={$pageCharset}" />
    	<meta http-equiv="Content-language" content="en" />
    	<meta http-equiv="expires" content="-1" />
    	<meta http-equiv="pragma" content="no-cache" />
    	<meta name="generator" content="testlink" />
    	<meta name="author" content="Martin Havlat" />
    	<meta name="copyright" content="GNU" />
    	<meta name="robots" content="NOFOLLOW" />
    	<base href="{$basehref}" />
    	<title>TestLink Workbench</title>

    	{* leaf-pane base styling (Dashio testlink.css) - imported first so the
           AdminLTE chrome below wins*}
    	<style media="all" type="text/css">@import "{$css}";</style>

    	{* AdminLTE 4 chrome CSS + adminlte4 frame.css (positions sidebar + panes)*}
    	<link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
    	<link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
    	<link rel="stylesheet" type="text/css" href="{$basehref}gui/themes/adminlte4/css/testlink.css?v=2">
    	<link rel="stylesheet" type="text/css" href="{$basehref}gui/themes/adminlte4/css/frame.css?v=1">

    	<script type="text/javascript"
                src="{$basehref}{$smarty.const.TL_JQUERY}" language="javascript"></script>

    	{* Phase 6.1: Chosen -> Tom Select (see VENDOR.txt in the vendor dir) *}
    	<link rel="stylesheet" href="{$basehref}third_party/tom-select/2.7.0/tom-select.bootstrap5.min.css">
    	<script type="text/javascript" src="{$basehref}third_party/tom-select/2.7.0/tom-select.complete.min.js"></script>
    	<script type="text/javascript" src="{$basehref}gui/javascript/tl-tom-select.js?v=1"></script>
    	{include file="bootstrap.inc.tpl"}

    	{* AdminLTE 4 core JS: drives the sidebar sub-menu treeview (see aside.tpl) *}
    	<script src="{$adminlteHomeURL}js/adminlte.min.js"></script>

    </head>
    <body class="workbench-body" style="margin:0;overflow:hidden;background:#f4f6f9;">
      {include file="aside.tpl"}
      <div class="workbench-frames">
        <iframe src="{$treeframe}" name="treeframe" class="treeframe"></iframe>
        <iframe src="{$workframe}" name="workframe" class="workframe"></iframe>
      </div>
    </body>
</html>
