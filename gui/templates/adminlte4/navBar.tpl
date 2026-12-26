{*
TestLink Open Source Project - http://testlink.sourceforge.net/

Top bar (AdminLTE 4) - Phase 3.

This template is rendered by lib/general/navBar.php inside the "titlebar"
iframe of the shell (main.tpl). It is a standalone document, so it loads its
own assets. The project / plan switchers keep the exact same form logic as the
Dashio version (POST to index.php?action=projectChange / planChange, target=_top);
only the presentation is the AdminLTE 4 navbar.

The sidebar lives inside the content pages (mainframe), so the hamburger does
not use AdminLTE's same-document toggle; it bridges to the shell script:
parent.tl4Shell.toggleSidebar().
*}
{lang_get var="labels"
  s="title_events,event_viewer,home,testproject,title_specification,
     title_execute,testplan,title_edit_personal_data,th_tcid,
     link_logout,title_admin,search_testcase,title_results,
     title_user_mgmt,full_text_search,reload_main_view,toggle_navigation"}

{$cfg_section=$smarty.template|replace:".tpl":""}
{config_load file="input_dimensions.conf" section=$cfg_section}

<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>TestLink</title>

  {* This document is served from lib/general/navBar.php; the base tag keeps
     relative links (logout.php, index.php, form actions) resolving against
     the site root, same as inc_head.tpl in the Dashio tree. *}
  <base href="{$basehref}"/>

  {* AdminLTE 4 dist bundles Bootstrap 5.3.9 into adminlte.min.css*}
  <link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
  <link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
  <style>
    html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; }
    body { background: #343a40; }
    /* The titlebar iframe is exactly $tlCfg->navbar_height tall (frame.css
       .shell-header, sized inline by main.tpl; keep in sync).
       Fix the navbar to that height and drop the Bootstrap padding (16px) and
       the AdminLTE border (1px): together with the inner row they would make
       the document taller than the iframe and the bar would scroll. */
    .app-header.navbar { height: {$gui->navbar_height|default:70}px; min-height: 0; padding: 0; border-bottom: 0; box-shadow: none; }
    .app-header.navbar .container-fluid { height: 100%; min-height: 0; padding: 0 0.5rem 10px; flex-wrap: nowrap; }
    .app-header .brand-text { font-size: 1.15rem; }
    /* The switcher forms were inline (text-baseline aligned), which pushed the
       selects below the bar's centre line. Make them flex rows, centred. */
    .app-header .navbar-nav > .nav-item { display: flex; align-items: center; }
    .app-header .nav-item form { display: flex; align-items: center; margin: 0; }
    .app-header .form-select { min-width: 150px; max-width: 220px; vertical-align: middle; }
    .app-header .nav-link { padding: 0.35rem 0.55rem; }
    /* the hamburger is a <button> (keyboard + screen reader friendly): same look as the links */
    .app-header button.nav-link { border: 0; text-decoration: none; }
    .app-header .switcher-label {
      /* the bar uses bg-body (white); this theme-aware colour stays readable on it */
      color: var(--bs-secondary-color); font-size: 0.78rem; white-space: nowrap;
    }
    /* same problem for the user name link (was text-white on the white bar) */
    .app-header .nav-link.text-white { color: var(--bs-secondary-color) !important; }

    /* Responsive (Phase 5.2): the bar is always expanded (no breakpoint) and
       single-line (nowrap, fixed 70px iframe height), so at phone widths the
       two switchers + logout overflow and the trailing links are clipped.
       The switcher labels are decorative (each select is its own named
       control), so drop them below the md breakpoint; let the selects tighten
       to their min-width. The brand is already d-none d-md-block. Nothing
       wraps, so the 70px bar height and the no-scroll invariant are kept. */
    @media (max-width: 767.98px) {
      .app-header .switcher-label { display: none; }
      .app-header .form-select { min-width: 110px; }
    }
  </style>
</head>

<body>
  {*
  IMPORTANT DEVELOPMENT INFORMATION
  =================================
  The _top value of the target attribute specifies that the URL should open in
  the top browsing context (or current, if the current is already the top).*}
  {$topBrowsingContext = "_top"}

  <nav class="app-header navbar navbar-expand bg-body">
    <div class="container-fluid">

      {* ---- left: hamburger + reload + brand ----*}
      <ul class="navbar-nav">
        <li class="nav-item">
          <button type="button" class="nav-link btn btn-link" id="tl4-hamburger"
                  title="{$labels.toggle_navigation}"
                  aria-label="{$labels.toggle_navigation}"
                  aria-controls="nav-accordion" aria-expanded="true"
                  onclick="tl4ToggleSidebar(this);">
            <i class="fas fa-bars"></i>
          </button>
        </li>
        <li class="nav-item">
          <a class="nav-link"
             href="index.php?tproject_id={$gui->tproject_id}&tplan_id={$gui->tplan_id}"
             target="{$topBrowsingContext}"
             title="{$labels.reload_main_view}" aria-label="{$labels.reload_main_view}">
            <i class="fas fa-sync"></i>
          </a>
        </li>
        <li class="nav-item d-none d-md-block">
          <a class="nav-link brand-text"
             href="index.php?tproject_id={$gui->tproject_id}&tplan_id={$gui->tplan_id}"
             target="{$topBrowsingContext}" title="{$labels.reload_main_view}">
            <b>TEST<span>LINK</span></b>
          </a>
        </li>
      </ul>

      {* ---- right: project / plan switchers + user + logout ----*}
      <ul class="navbar-nav ms-auto align-items-center">

        {if $gui->testProjects != ""}
          <li class="nav-item">
            <form class="d-inline" name="projectForm"
                  target="{$topBrowsingContext}"
                  action="index.php?action=projectChange" method="post">
              <span class="switcher-label me-1">{$labels.testproject}</span>
              <select id="tl-nav-project-select" name="tproject_id" class="form-select form-select-sm"
                      onchange="this.form.submit();">
                {foreach key=item_id item=tproject_name from=$gui->testProjects}
                <option value="{$item_id}" title="{$tproject_name|escape}"
                  {if $item_id == $gui->tproject_id} selected="selected" {/if}>
                  {$tproject_name|truncate:#TESTPROJECT_TRUNCATE_SIZE#|escape}</option>
                {/foreach}
              </select>
            </form>
          </li>

          {* the place for test plans is always displayed*}
          {if $gui->testPlans != null}
            <li class="nav-item">
              <form class="d-inline" name="planForm"
                    target="{$topBrowsingContext}"
                    action="index.php?action=planChange" method="post">
                <span class="switcher-label me-1">{$labels.testplan}</span>
                <input type="hidden" name="tproject_id" value="{$gui->tproject_id}">
                <select name="tplan_id" class="form-select form-select-sm"
                        onchange="this.form.submit();">
                  {foreach key=idx item=tplan from=$gui->testPlans}
                    {$planID = $tplan['id']}
                    {$planName = $tplan['name']}
                    <option value="{$planID}" title="{$planName|escape}"
                      {if $planID == $gui->tplan_id} selected="selected" {/if}>
                      {$planName|escape}</option>
                  {/foreach}
                </select>
              </form>
            </li>
          {/if}
        {/if}

        <li class="nav-item d-none d-lg-block">
          <a class="nav-link text-white text-opacity-75" href="{$gui->userInfo|default:"#"}"
             target="{$topBrowsingContext}" title="{$labels.title_edit_personal_data}">
            <i class="fas fa-user me-1"></i>{$gui->whoami|default:""}
          </a>
        </li>

        <li class="nav-item">
          <a class="nav-link text-danger" href="{$gui->logout}" target="top">
            <i class="fas fa-sign-out-alt me-1"></i>{$labels.link_logout}
          </a>
        </li>

      </ul>
    </div>
  </nav>

  <script type="text/javascript"
          src="{$basehref}{$smarty.const.TL_JQUERY}" language="javascript"></script>
  <script src="{$basehref}third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js"></script>
  <script src="{$adminlteHomeURL}js/adminlte.min.js"></script>

  {* Hamburger: flips the sidebar through the shell script (main.tpl ->
     adminlte4-frame.js) and keeps aria-expanded in step with the new state. *}
  {literal}
  <script>
    function tl4ToggleSidebar(btn) {
      if (!parent || !parent.tl4Shell) {
        if (window.console) { console.warn('[tl4] shell script not ready: sidebar not toggled'); }
        return;
      }
      var collapsed = parent.tl4Shell.toggleSidebar();
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    }
    (function () {
      var btn = document.getElementById('tl4-hamburger');
      if (btn && parent && parent.tl4Shell) {
        btn.setAttribute('aria-expanded', parent.tl4Shell.isCollapsed() ? 'false' : 'true');
      }
    })();
  </script>
  {/literal}
</body>
</html>
