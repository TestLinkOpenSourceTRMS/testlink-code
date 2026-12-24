<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @filesource	resultsByTesterPerBuild.php
 * @package     TestLink
 * @author      Andreas Simon
 * @copyright   2010 - 2019 TestLink community
 *
 * Lists results and progress by tester per build.
 * 
 *
 */

require_once("../../config.inc.php");
require_once("common.php");
require_once('dttable.class.php');
$templateCfg = templateConfiguration();

testlinkInitPage($db);
list($args,$tproject_mgr,$tplan_mgr) = init_args($db);
$user = new tlUser($db);

$gui = init_gui($args);
$charset = config_get('charset');

// By default Only open builds are displayed
// we will check if we have open builds
$openBuildsQty = $tplan_mgr->getNumberOfBuilds($args->tplan_id,null,testplan::OPEN_BUILDS);

// not too wise duplicated code, but effective => Quick & Dirty
if( $openBuildsQty <= 0 && !$args->show_closed_builds)
{
	$gui->warning_message = lang_get('no_open_builds');
  $gui->tableSet = null;
	$smarty = new TLSmarty();
	$smarty->assign('gui',$gui);
	$smarty->display($templateCfg->template_dir . $templateCfg->default_template);
	exit();
}


$metricsMgr = new tlTestPlanMetrics($db);
$statusCfg = $metricsMgr->getStatusConfig();
$metrics = $metricsMgr->getStatusTotalsByBuildUAForRender($args->tplan_id,
                                                          array('processClosedBuilds' => $args->show_closed_builds));
$matrix = $metrics->info;

// Here need to work, because all queries consider ONLY ACTIVE STATUS
$option = $args->show_closed_builds ? null : testplan::GET_OPEN_BUILD;
$build_set = $metricsMgr->get_builds($args->tplan_id, testplan::GET_ACTIVE_BUILD, $option);
$names = $user->getNames($db);

// get the progress of the whole build based on executions of single users
$build_statistics = array();
foreach($matrix as $build_id => $build_execution_map) 
{
  $build_statistics[$build_id]['total'] = 0;
  $build_statistics[$build_id]['executed'] = 0;
  $build_statistics[$build_id]['total_time'] = 0;

  foreach ($build_execution_map as $user_id => $statistics) 
  {
    // total assigned test cases
    $build_statistics[$build_id]['total'] += $statistics['total'];
    
    // total executed testcases
    $executed = $statistics['total'] - $statistics['not_run']['count']; 
    $build_statistics[$build_id]['executed'] += $executed;

    $build_statistics[$build_id]['total_time'] += $statistics['total_time'];
  }

  // build progress
  $build_statistics[$build_id]['progress'] = round($build_statistics[$build_id]['executed'] / 
                                                   $build_statistics[$build_id]['total'] * 100,2);

  // We have to fill this if we want time at BUILD LEVEL
  $build_statistics[$build_id]['total_time'] = minutes2HHMMSS($build_statistics[$build_id]['total_time']);
}

// build the content of the table
$rows = array();

$lblx = array('progress_absolute' => lang_get('progress_absolute'),
              'total_time_hhmmss' => lang_get('total_time_hhmmss') );

foreach ($matrix as $build_id => $build_execution_map) 
{

  $first_row = $build_set[$build_id]['name'] . " - " . 
               $lblx['progress_absolute'] . " {$build_statistics[$build_id]['progress']}%" ." - " .
               $lblx['total_time_hhmmss'].  " {$build_statistics[$build_id]['total_time']}";

  foreach ($build_execution_map as $user_id => $statistics) 
  {
    $current_row = array();
    // group column (hidden): the text the old Ext group header showed,
    // "<build> - Progress X% - Total time (hh:mm:ss) hh:mm:ss". The browser group
    // renderer draws "Build: <this text> (N Items)" from it (see tl_datatable.js).
    $current_row[] = $first_row;
    // user login: the displayed text is carried by the action LABEL (so it is
    // rendered once, as a clickable text link); the display face is empty. The
    // action fires the assignment-overview popup (openAssignmentOverviewWindow,
    // testlink_library.js) - a window.open() call, so it is a tl-dt-action, not a
    // 'links' cell (those only allow http/https/relative URLs).
    $current_row[] = tlDataTable::cell('', $names[$user_id]['login'], $names[$user_id]['login'],
                                        null, null, null, null,
                                        array(array('id' => 'assignmentOverview',
                                                  'label' => $names[$user_id]['login'],
                                                  'title' => lang_get('open_assignment_overview'),
                                                  'args' => array('user_id' => $user_id,
                                                                   'build_id' => $build_id,
                                                                   'tplan_id' => $args->tplan_id))));
    // total count of testcases assigned to this user on this build
    $current_row[] = tlDataTable::cell($statistics['total'], (int)$statistics['total']);
    // count and percentage for each status (real numbers -> numeric sort + filter)
    foreach ($statusCfg as $status => $code) 
    {
      $current_row[] = tlDataTable::cell($statistics[$status]['count'], (int)$statistics[$status]['count']);
      $current_row[] = tlDataTable::cell($statistics[$status]['percentage'], (float)$statistics[$status]['percentage']);
    }
    $current_row[] = tlDataTable::cell($statistics['progress'], (float)$statistics['progress']);
    $current_row[] = minutes2HHMMSS($statistics['total_time']);
    $rows[] = $current_row;
  }
}

$columns = getTableHeader($statusCfg);
$table = new tlDataTable($columns, $rows, 'tl_table_results_by_tester_per_build');
// the user login is a clickable text link (rowActions) that opens the assignment popup
$table->addCustomBehaviour('userLink', array('render' => 'rowActions'));
$table->title = lang_get('results_by_tester_per_build');
$table->setGroupByColumnName(lang_get('build'));
// default sorting by progress, descending (the old Ext default direction)
$table->setSortByColumnName(lang_get('progress'));
$table->sortDirection = 'DESC';
//define toolbar
$table->showToolbar = true;
$table->toolbarExpandCollapseGroupsButton = true;
$table->toolbarShowAllColumnsButton = true;
$table->showGroupItemsCount = true;
$gui->tableSet = array($table);

// show warning message instead of table if table is empty
$gui->warning_message = (count($rows) > 0) ? '' : lang_get('no_testers_per_build');

$smarty = new TLSmarty();
$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);


/**
 * initialize user input
 * 
 * @param resource dbHandler
 * @return array $args array with user input information
 */
function init_args(&$dbHandler)
{
  $iParams = array("apikey" => array(tlInputParameter::STRING_N,32,64),
                   "tproject_id" => array(tlInputParameter::INT_N), 
	                 "tplan_id" => array(tlInputParameter::INT_N),
                   "format" => array(tlInputParameter::INT_N),
                   "show_closed_builds" => array(tlInputParameter::CB_BOOL),
                   "show_closed_builds_hidden" => array(tlInputParameter::CB_BOOL));

	$args = new stdClass();
	$pParams = R_PARAMS($iParams,$args);

  if ($args->tproject_id == 0 && $args->tplan_id >0) {
    $tplan = new testplan($dbHandler);
    $nn = $tplan->get_by_id($args->tplan_id);
    $args->tproject_id = $nn['testproject_id'];    
  }

  if( !is_null($args->apikey) )
  {
    $cerbero = new stdClass();
    $cerbero->args = new stdClass();
    $cerbero->args->tproject_id = $args->tproject_id;
    $cerbero->args->tplan_id = $args->tplan_id;

    if(strlen($args->apikey) == 32)
    {
      $cerbero->args->getAccessAttr = true;
      $cerbero->method = 'checkRights';
      $cerbero->redirect_target = "../../login.php?note=logout";
      setUpEnvForRemoteAccess($dbHandler,$args->apikey,$cerbero);
    }
    else
    {
      $args->addOpAccess = false;
      $cerbero->method = null;
      setUpEnvForAnonymousAccess($dbHandler,$args->apikey,$cerbero);
    }  
  }
  else
  {
    testlinkInitPage($dbHandler,false,false,"checkRights");  
  }

  $tproject_mgr = new testproject($dbHandler);
  $tplan_mgr = new testplan($dbHandler);
	if($args->tproject_id > 0) 
	{
		$args->tproject_info = $tproject_mgr->get_by_id($args->tproject_id);
		$args->tproject_name = $args->tproject_info['name'];
		$args->tproject_description = $args->tproject_info['notes'];
	}
	
	if ($args->tplan_id > 0) {
		$args->tplan_info = $tplan_mgr->get_by_id($args->tplan_id);
	}
	
 	$selection = false;
  if($args->show_closed_builds) 
  {
  	$selection = true;
  } 
  else if ($args->show_closed_builds_hidden) 
  {
  	$selection = false;
  } 
  else if (isset($_SESSION['reports_show_closed_builds'])) 
  {
  	$selection = $_SESSION['reports_show_closed_builds'];
  }
  $args->show_closed_builds = $_SESSION['reports_show_closed_builds'] = $selection;

	return array($args,$tproject_mgr,$tplan_mgr);
}


/**
 * initialize GUI
 * 
 * @param stdClass $argsObj reference to user input
 * @return stdClass $gui gui data
 */
function init_gui(&$argsObj) 
{
	$gui = new stdClass();
	
	$gui->pageTitle = lang_get('caption_results_by_tester_per_build');
	$gui->warning_msg = '';
	$gui->tproject_name = $argsObj->tproject_name;
	$gui->tplan_name = $argsObj->tplan_info['name'];
	$gui->show_closed_builds = $argsObj->show_closed_builds;
	return $gui;
}

/**
 * 
 * 
 */
function getTableHeader($statusCfg)
{
	// tlDataTable twin of the old tlExtTable columns. Same column ids as before so
	// the browser layout key is stable; the Ext-only 'sortType' keys become a
	// 'type' (int/float -> the browser sorts the numeric sort face, see guessType).
	// The group (Build) column is hidden (hideGroupedColumn) and carries the group
	// text. Unlike metricsDashboard the per-status COUNT columns are shown.
	$resultsCfg = config_get('results');
	$colCfg = array();
	$colCfg[] = array('title_key' => 'build', 'width' => 50, 'hidden' => true, 'filter' => false);
	$colCfg[] = array('title_key' => 'user', 'width' => 50, 
	                  'type' => 'userLink', 'filter' => 'string');
	$colCfg[] = array('title_key' => 'th_tc_assigned', 'width' => 50, 
	                  'type' => 'int', 'filter' => 'numeric');
	foreach ($statusCfg as $status => $code) 
	{
		$label = $resultsCfg['status_label'][$status];
		$colCfg[] = array('title_key' => $label, 'width' => 20, 
				              'type' => 'int', 'filter' => 'numeric');
		$colCfg[] = array('title' => lang_get($label).' '.lang_get('in_percent'),
					          'col_id' => 'id_'.$label.'_percent', 'width' => 30, 
					          'type' => 'float', 'filter' => 'numeric');
	}
	$colCfg[] = array('title_key' => 'progress', 'width' => 30, 
	                  'type' => 'float', 'filter' => 'numeric');
	$colCfg[] = array('title' => lang_get('total_time_hhmmss'), 'width' => 30, 
	                  'type' => 'text', 'filter' => 'string');
	return $colCfg;
}

/**
 *
 * ATTENTION:
 * because minutes can be a decimal (i.e 131.95) if I use standard operations i can get
 * wrong results
 *
 * 
 */
function minutes2HHMMSS($minutes) 
{
  // Attention:
  // $min2sec = $minutes * 60;
  // doing echo provide expected result, but when using to do more math op
  // result was wrong, 1 second loss.
  // Example with 131.95 as input
  // $min2sec = sprintf('%d',($minutes * 60));
  $min2sec = bcmul($minutes, 60);

  // From here number will not have decimal => will return to normal operators.
  // do not know perfomance impacts related to BC* functions
  $hh = floor($min2sec/3600);
  $mmss = ($min2sec%3600);

  $mm = floor($mmss/60); 
  $ss = $mmss%60;

  return sprintf('%02d:%02d:%02d', $hh, $mm, $ss);
}




/*
 * rights check function for testlinkInitPage()
 */
function checkRights(&$db,&$user,$context = null)
{
  if(is_null($context))
  {
    $context = new stdClass();
    $context->tproject_id = $context->tplan_id = null;
    $context->getAccessAttr = false; 
  }

  $check = $user->hasRight($db,'testplan_metrics',$context->tproject_id,$context->tplan_id,$context->getAccessAttr);
  return $check;
}
