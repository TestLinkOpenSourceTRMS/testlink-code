{* TestLink Open Source Project - http://testlink.sourceforge.net/ *}
{* @filesource frmInner.tpl *}
{* Purpose: smarty template - inner frame for workarea (AdminLTE 4) - Phase 3.

Two-pane frame: treeframe (left navigator) + workframe (right content).
Rendered by lib/general/frmWorkArea.php, linkto.php and ltx.php as the
"mainframe" of the shell (main.tpl).

Phase 3 scope (chrome only): this frame document loads the AdminLTE 4 chrome
CSS + the adminlte4 frame.css (which positions .treeframe / .workframe in a
flex row) instead of the old default frame.css. The two panes themselves render
Dashio-styled leaf pages (they load inc_head.tpl / bootstrap.inc.tpl), which is
expected mid-migration - the leaf content is restyled per page in Phase 4.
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
    	<title>TestLink Inner Frame</title>

    	{* leaf-pane base styling (Dashio testlink.css; the panes render their
           own content) - imported first so the AdminLTE chrome below wins*}
    	<style media="all" type="text/css">@import "{$css}";</style>

    	{* AdminLTE 4 chrome CSS + adminlte4 frame.css (positions the two panes)*}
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
    </head>
    <body class="workbench-body" style="margin:0;overflow:hidden;background:#f4f6f9;">
      <div class="workbench-frames">
        <iframe src="{$treeframe}" name="treeframe" class="treeframe"></iframe>
        <iframe src="{$workframe}" name="workframe" class="workframe"></iframe>
      </div>
    </body>
</html>
