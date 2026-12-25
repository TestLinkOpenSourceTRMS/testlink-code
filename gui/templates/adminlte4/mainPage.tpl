{*
TestLink Open Source Project - http://testlink.sourceforge.net/
@filesource mainPage.tpl

Main content page (AdminLTE 4) - Phase 3.

Rendered as a full document inside the "mainframe" iframe of the shell
(main.tpl). The sidebar (aside.tpl) is part of this document; the top bar
lives in the sibling "titlebar" iframe, so the sidebar width / collapse is
driven by adminlte4 testlink.css + the shell script (adminlte4-frame.js).

Layout:
  <body class="mainframe-body">
    {aside.tpl}  -> <aside class="app-sidebar">
    <div id="main-content"> ...page... </div>
    <footer class="app-footer"> ... </footer>
*}
{$cfg_section=$smarty.template|basename|replace:".tpl":"" }
{config_load file="input_dimensions.conf" section=$cfg_section}
{lang_get
  var='labels'
  s='tc_monthly_creation_rate_on_tproj,
     tc_monthly_creation_rate_on_tproj_hint'}


<!DOCTYPE html>
<html lang="en" {if $tlUiEnabled|default:false}class="tl-ui"{/if}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

  <link rel="icon" href="{$basehref}gui/themes/adminlte4/images/favicon.png">

  {* AdminLTE 4 dist (bundles Bootstrap 5.3.9) + FontAwesome 6*}
  <link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
  <link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
  {* AdminLTE chrome overrides (sidebar / top bar / workbench)*}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/testlink.css?v=2">
  <link rel="stylesheet" type="text/css" href="{$basehref}gui/themes/adminlte4/css/frame.css?v=1">

  {* Consistent UI layer (Phase 13): same kill switch as inc_head.tpl. *}
  {if $tlUiEnabled|default:false}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-ui.css?v=33">
  {/if}
</head>
<body class="mainframe-body" style="margin:0;overflow:hidden;background:#f4f6f9;">

  {include file="aside.tpl"}

  <div id="main-content" style="overflow-y:auto;height:100vh;">
    <div class="content-wrapper" style="min-height:100%;">
      <section class="content">
        <div class="container-fluid">
          <div class="row">
            <div class="col-lg-12">
              <!--CUSTOM CHART START -->
              <div class="card" style="margin-top:1rem;">
                <div class="card-header">
                  <h3 class="card-title">{$gui->tc_monthly_creation_rate_on_tproj|escape}</h3>
                  <small class="text-muted">{$labels.tc_monthly_creation_rate_on_tproj_hint|escape}</small>
                </div>
                <div class="card-body">
                  <div class="custom-bar-chart">
                    {$gui->dashboard->yAxis}
                    {$gui->dashboard->chart}
                  </div>
                </div>
              </div>
              <!--custom chart end-->
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>

  {* AdminLTE 4 vanilla JS + jQuery (Decision D3)*}
  <script type="text/javascript"
          src="{$basehref}{$smarty.const.TL_JQUERY}" language="javascript"></script>
  <script src="{$adminlteHomeURL}js/adminlte.min.js"></script>
  <script src="{$basehref}third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js"></script>

  {* Ported from the dashio theme (common-scripts.js): grow the bars from the
      inline % set by mainPageCommon.php and init the BS5 tooltips. Without
      this the bars keep height:0 from testlink.css and never appear. *}
  <script type="text/javascript">
    jQuery(function($) {
      if ($(".custom-bar-chart").length) {
        var growBars = function() {
          $(".custom-bar-chart .bar .value").each(function() {
            var $v = $(this);
            var h = $v.text().trim();
            if (h !== '' && !$v.data('tl-anim')) {
              $v.data('tl-anim', true).text('');
              $v.animate({ height: h }, 800);
            }
          });
        };
        window.setTimeout(growBars, 120);
        /* BS5 tooltips for the bar values (ported from dashio) */
        $(document).on('mouseenter', '.custom-bar-chart .bar .value', function() {
          try { bootstrap.Tooltip.getOrCreateInstance(this, { placement: 'top' }).show(); } catch (e) {}
        });
        $(document).on('mouseleave', '.custom-bar-chart .bar .value', function() {
          try { bootstrap.Tooltip.getOrCreateInstance(this).hide(); } catch (e) {}
        });
      }
    });
  </script>
</body>
</html>
