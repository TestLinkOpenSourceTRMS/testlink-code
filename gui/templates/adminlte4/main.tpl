{*
TestLink Open Source Project - http://testlink.sourceforge.net/

AdminLTE 4 frame shell (Phase 3).

Rendered by index.php (and linkto.php) as the outermost document. It owns the
AdminLTE-style layout: a fixed header bar, a content area, and a footer. The
top bar (project/plan switchers, user, logout) and the main content remain in
iframes so the existing frame architecture (Decision D2) is preserved:

  - titlebar iframe  -> lib/general/navBar.php  (rendered by navBar.tpl)
  - mainframe iframe -> the requested page URL  (a full HTML document)

The sidebar itself is rendered inside the content pages (aside.tpl is included
by each leaf template), so it is restyled in those documents via the AdminLTE
theme CSS, not here.
*}
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{$gui->title|default:"TestLink"}</title>

  {* --- theme assets (all versioned paths, no CDN) ---*}
  {* AdminLTE 4 dist bundles Bootstrap 5.3.9 into adminlte.min.css*}
  <link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
  <link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
  {* shell layout (iframe sizing, header/content/footer, footer)*}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/frame.css?v=1">
  {* Phase 5.2: header height is configurable; size it from config here as a
  {* <style> block (not an inline attribute, to keep the template clean).
  {* The titlebar document matches this height in navBar.tpl; frame.css
  {* keeps the same 70px as a fallback. *}
  <style>
    .shell-header { height: {$gui->navbar_height|default:70}px; }
  </style>
</head>

<body class="layout-fixed" style="margin:0;overflow:hidden;">
  <div class="shell-wrapper">

    {* ---- top bar (its own document; navBar.php) ----*}
    <div class="shell-header">
      <iframe src="{$gui->titleframe}" id="titlebar" name="titlebar"
              class="shell-titlebar" style="display:block;"></iframe>
    </div>

    {* ---- main content (its own document; the requested page) ----*}
    <div class="shell-content">
      <iframe src="{$gui->mainframe}" id="mainframe" name="mainframe"
              class="shell-mainframe" style="display:block;"></iframe>
    </div>

    {* ---- footer ----*}
    <footer class="shell-footer app-footer">
      <strong>
        <a href="https://testlink.org" class="text-decoration-none">TestLink</a>
      </strong>
      &copy; 2000-2026, TestLink community.
      <div class="float-end d-none d-sm-inline">
        {$tlVersion|default:""} | AdminLTE 4 theme
      </div>
    </footer>

  </div>

  {* --- scripts: shell is same-origin with its iframes, so the small
       adminlte4-frame.js can reach into the mainframe to toggle the sidebar.
       jQuery stays (Decision D3); AdminLTE's own JS is vanilla. ---*}
  <script type="text/javascript" src="{$basehref}{$smarty.const.TL_JQUERY}"
          language="javascript"></script>
  <script src="{$basehref}third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js"></script>
  <script src="{$adminlteHomeURL}js/adminlte.min.js"></script>
  <script src="{$basehref}gui/javascript/adminlte4-frame.js?v=2"></script>
</body>
</html>
