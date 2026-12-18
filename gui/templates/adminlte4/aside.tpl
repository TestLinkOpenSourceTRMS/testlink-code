{*
TestLink Open Source Project - http://testlink.sourceforge.net/
Left side menu (AdminLTE 4) - Phase 3.

This template is included inside the content-page documents (mainframe), where
the sidebar is part of the page (e.g. mainPage.tpl, workbench.tpl and ~30 leaf
views). All the menu visibility / grants / activeMenu logic is unchanged from
the Dashio version; only the markup is the AdminLTE 4 nav-sidebar (nav-item,
nav-link, nav-icon, nav-treeview).

The expand/collapse of the whole sidebar is driven from the top bar via the
shell script (parent.tl4Shell.toggleSidebar()), which toggles the
.sidebar-collapse class on .app-sidebar; adminlte4 testlink.css handles the
layout shift. Sub-menus expand/collapse via the AdminLTE 4 treeview: each parent link
carries data-lte-toggle="treeview" and adminlte.min.js (loaded on every document
that renders this aside) handles the click (adds .menu-open, slides the
.nav-treeview).
*}
{$whoami = $smarty.template}
{include file="./labels/labels.$whoami"}

{* Apply the saved open/closed state of the sidebar BEFORE the first paint
   (no flash). The hamburger in the top bar flips the same state through
   parent.tl4Shell.toggleSidebar() (gui/javascript/adminlte4-frame.js). *}
{literal}
<script>
  (function () {
    try {
      if (window.localStorage.getItem('tl4-sidebar-collapsed') === '1') {
        document.documentElement.classList.add('tl4-sb-collapsed');
      }
    } catch (e) {
      if (window.console) { console.warn('[tl4] cannot read the sidebar state', e); }
    }
  })();
</script>
{/literal}

<aside class="app-sidebar bg-body-secondary shadow" data-bs-theme="dark">
  <div class="sidebar-brand">
    <a class="brand-link" href="{$gui->userInfo}">
      <img class="brand-image opacity-75 shadow" src="{$gui->logo}" alt="TestLink">
      <span class="brand-text fw-light">{$gui->whoami}</span>
    </a>
  </div>
  <div class="sidebar-wrapper">
    <nav aria-label="Main navigation">
      <ul class="nav sidebar-menu flex-column" id="nav-accordion">
        {if $gui->showMenu != null}

          {if $gui->showMenu.dashboard == true}
          <li class="nav-item">
            <a class="nav-link {$gui->activeMenu.dashboard}" href="../project/projectView.php">
              <i class="nav-icon fas fa-gauge-high"></i>
              <p>Dashboard</p>
            </a>
          </li>
          {/if}

          {if $gui->showMenu.search == true}
          <li class="nav-item {if $gui->activeMenu.search == "active"}menu-open{/if}">
            <a id="a_search" class="nav-link {$gui->activeMenu.search}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-search"></i>
              <p>{$labels.search} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              <li class="nav-item">
                <a id="quick_search" class="nav-link"
                   href="{$gui->uri->tcSearch}">{$labels.quick_search}</a>
              </li>
              <li class="nav-item">
                <a id="href_search_tc" class="nav-link"
                   href="{$gui->uri->tcSearch}">{$labels.href_search_tc}</a>
              </li>
              <li class="nav-item">
                <a id="advanced_search" class="nav-link"
                   href="{$gui->uri->fullTextSearch}">{$labels.advanced_search}</a>
              </li>
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.system == true}
          <li class="nav-item {if $gui->activeMenu.system == "active"}menu-open{/if}">
            <a id="system" class="nav-link {$gui->activeMenu.system}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-desktop"></i>
              <p>{$labels.system} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              {if $gui->grants->event_viewer == "yes"}
                <li class="nav-item">
                  <a id="events" class="nav-link"
                     href="{$gui->uri->events}">{$labels.event_viewer}</a>
                </li>
              {/if}
              {if $gui->grants->user_mgmt == "yes"}
                <li class="nav-item">
                  <a id="userMgmt" class="nav-link"
                     href="{$gui->uri->userMgmt}">{$labels.title_user_mgmt}</a>
                </li>
              {/if}
              {if $gui->grants->cfield_management == "yes"}
                <li class="nav-item">
                  <a id="cfieldsView" class="nav-link"
                     href="{$gui->uri->cfieldsView}">{$labels.href_cfields_management}</a>
                </li>
              {/if}
              {if $gui->access.issuetracker == 'yes'}
                <li class="nav-item">
                  <a id="issueTrackerView" class="nav-link"
                     href="{$gui->uri->issueTrackerView}">{$labels.href_issuetracker_management}</a>
                </li>
              {/if}
              {if $gui->access.codetracker == 'yes'}
                <li class="nav-item">
                  <a id="codeTrackerView" class="nav-link"
                     href="{$gui->uri->codeTrackerView}">{$labels.href_codetracker_management}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.projects == true}
          <li class="nav-item {if $gui->activeMenu.projects == "active"}menu-open{/if}">
            <a id="projects" class="nav-link {$gui->activeMenu.projects}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-flask"></i>
              <p>{$labels.projects} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              {if $gui->grants->project_edit == "yes"}
                <li class="nav-item">
                  <a id="projectView" class="nav-link"
                     href="{$gui->uri->projectView}">{$labels.href_tproject_management}</a>
                </li>
              {/if}
              {if $gui->grants->tproject_user_role_assignment == "yes"}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->usersAssign}">{$labels.href_assign_user_roles}</a>
                </li>
              {/if}
              {if $gui->grants->cfield_management == "yes"}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->cfAssignment}">{$labels.href_cfields_tproject_assign}</a>
                </li>
              {/if}
              {if $gui->grants->keywords_view == "yes"}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->keywordsView}">{$labels.href_keywords_manage}</a>
                </li>
              {/if}
              {if $gui->access.platform == 'yes'}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->platformsView}">{$labels.href_platform_management}</a>
                </li>
              {/if}
              {if $gui->countPlans > 0}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->metrics_dashboard}">{$labels.href_metrics_dashboard}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.requirements_design == true}
          <li class="nav-item {if $gui->activeMenu.requirements_design == "active"}menu-open{/if}">
            <a class="nav-link {$gui->activeMenu.requirements_design}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-prescription-bottle"></i>
              <p>{$labels.requirements_design} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->reqSpecMgmt}">
                {$labels.href_req_spec}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->reqOverView}">{$labels.href_req_overview}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->printReqSpec}">{$labels.href_print_req}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->searchReq}">{$labels.href_search_req}</a>
              </li>
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->searchReqSpec}">{$labels.href_search_req_spec}</a>
              </li>
              {if $gui->grants->req_tcase_link_management == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->assignReq}">{$labels.href_req_assign}</a>
                </li>
              {/if}
              {if $gui->grants->monitor_req == "yes"}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->reqMonOverView}">{$labels.href_req_monitor_overview}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.tests_design == true}
          <li class="nav-item {if $gui->activeMenu.tests_design == "active"}menu-open{/if}">
            <a class="nav-link {$gui->activeMenu.tests_design}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-drafting-compass"></i>
              <p>{$labels.tests_design} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              <li class="nav-item">
                <a class="nav-link" href="{$gui->uri->testSpec}">
                {if $gui->grants->modify_tc eq "yes"}
                  {lang_get s='href_edit_tc'}
                {else}
                  {lang_get s='href_browse_tc'}
                {/if}</a>
              </li>
              {if $gui->grants->view_tc == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->tcSearch}">{$labels.href_search_tc}</a>
                </li>
              {/if}
              {if $gui->hasKeywords &&
                  $gui->grants->keyword_assignment == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->keywordsAssign}">{$labels.href_keywords_assign}</a>
                </li>
              {/if}
              {if $gui->grants->modify_tc == 'yes'}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->tcCreatedUser}">{$labels.link_report_test_cases_created_per_user}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.plans == true}
          <li class="nav-item {if $gui->activeMenu.plans == "active"}menu-open{/if}">
            <a class="nav-link {$gui->activeMenu.plans}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-swatchbook"></i>
              <p>{$labels.title_test_plan_mgmt} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              {if $gui->grants->mgt_testplan_create == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->planView}">
                  {$labels.href_plan_management}</a>
                </li>
              {/if}
              {if $gui->uri->buildView != null
                  && $gui->grants->testplan_create_build == "yes"
                  && $gui->countPlans > 0}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->buildView}">{$labels.href_build_new}</a>
                </li>
              {/if}
              {if $gui->uri->planAddTC != null}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->planAddTC}">{$labels.href_add_remove_test_cases}</a>
                </li>
              {/if}
              {if $gui->uri->platformAssign != null
                  && $gui->grants->testplan_add_remove_platforms == "yes"
                  && $gui->countPlans > 0}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->platformAssign}">{$labels.href_platform_assign}</a>
                </li>
              {/if}
              {if $gui->uri->setTestUrgency != null
                  && $gui->grants->testplan_set_urgent_testcases == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->setTestUrgency}">{$labels.href_plan_assign_urgency}</a>
                </li>
              {/if}
              {if $gui->uri->planUpdateTC != null
                  && $gui->grants->testplan_update_linked_testcase_versions == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->planUpdateTC}">{$labels.href_update_tplan}</a>
                </li>
              {/if}
              {if $gui->uri->showNewestTCV != null
                  && $gui->grants->testplan_show_testcases_newest_versions == "yes"}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->showNewestTCV}">{$labels.href_newest_tcversions}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.execution == true}
          <li class="nav-item {if $gui->activeMenu.execution == "active"}menu-open{/if}">
            <a class="nav-link {$gui->activeMenu.execution}" href="javascript:;" data-lte-toggle="treeview">
              <i class="nav-icon fas fa-gamepad"></i>
              <p>{$labels.testcase_execution} <i class="nav-arrow fas fa-chevron-right"></i></p>
            </a>
            <ul class="nav nav-treeview">
              {if $gui->grants->testplan_execute == "yes"}
                {$lbx = $labels.href_execute_test}
              {/if}
              {if $gui->grants->exec_ro_access == "yes"}
                {$lbx = $labels.href_exec_ro_access}
              {/if}
              {if $gui->uri->executeTest != null}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->executeTest}">{$lbx}</a>
                </li>
              {/if}
              {if $gui->uri->assignTCVExecution != null}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->assignTCVExecution}">{$labels.href_tc_exec_assignment}</a>
                </li>
              {/if}
              {if $gui->uri->testcase_assignments != null
                  && $gui->grants->exec_testcases_assigned_to_me == "yes"}
                <li class="nav-item">
                  <a class="nav-link"
                     href="{$gui->uri->testcase_assignments}">{$labels.href_my_testcase_assignments}</a>
                </li>
              {/if}
              {if $gui->uri->milestonesView != null
                  && $gui->grants->testplan_milestone_overview == "yes"
                  && $gui->countPlans > 0}
                <li class="nav-item">
                  <a class="nav-link" href="{$gui->uri->milestonesView}">{$labels.href_plan_mstones}</a>
                </li>
              {/if}
            </ul>
          </li>
          {/if}

          {if $gui->showMenu.reports == true}
          <li class="nav-item">
            <a class="nav-link {$gui->activeMenu.reports}"
               href="{$gui->uri->showMetrics}">
              <i class="nav-icon fas fa-chart-line"></i>
              <p>{$labels.reports}</p>
            </a>
          </li>
          {/if}

        {/if}
      </ul>
    </nav>
  </div>
</aside>
