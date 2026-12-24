<?php
/** 
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 *
 * @filesource  tcAssignedToUser.php
 * @author Francisco Mancardi - francisco.mancardi@gmail.com
 * 
 */
require_once("../../config.inc.php");
require_once("common.php");
require_once("dttable.class.php");

testlinkInitPage($db);
$templateCfg = templateConfiguration();

$smarty = new TLSmarty();

$args = init_args($db);
$gui = initializeGui($db,$args);
$statusGui = getStatusGuiCfg();


// Get all test cases assigned to user without filtering by execution status
$opt = array('mode' => 'full_path');
$filters = initFilters($args);
$tplan_param = ($args->tplan_id) ? array($args->tplan_id) : testcase::ALL_TESTPLANS;

$tcase_mgr = new testcase($db);
$gui->resultSet = $tcase_mgr->get_assigned_to_user(
  $args->user_id, $args->tproject_id,
  $tplan_param, $opt, $filters);

$doIt = !is_null($gui->resultSet);

$tables = tlObjectWithDB::getDBTables(array('nodes_hierarchy','executions','tcversions'));

if($args->result != '' && $args->tcvx > 0)
{

  // get version number
  $sql =  " SELECT TCV.version FROM  {$tables['tcversions']} TCV WHERE TCV.id = " . $args->tcvx;
  $xx = $db->get_recordset($sql);
  $version_number = $xx[0]['version'];

  $sql = " INSERT INTO {$tables['executions']} ".
         " (status,tester_id,execution_ts,tcversion_id,tcversion_number,testplan_id,platform_id,build_id)".
         " VALUES ('{$args->result}', {$args->executedBy}, " . $db->db_now() . "," .
         "         {$args->tcvx}, {$version_number}, {$args->tpx}, {$args->pxi},{$args->bxi})";

  $db->exec_query($sql);
}  


if( $doIt )
{   
  $execCfg = config_get('exec_cfg');

  // has logged user right to execute test cases on this test plan?
  $hasExecRight = 
    $_SESSION['currentUser']->hasRight($db,'testplan_execute',null,$args->tplan_id);

  $tables = tlObjectWithDB::getDBTables(array('nodes_hierarchy'));
  $tplanSet=array_keys($gui->resultSet);
  $sql="SELECT name,id FROM {$tables['nodes_hierarchy']} " .
       "WHERE id IN (" . implode(',',$tplanSet) . ")";
  $gui->tplanNames = $db->fetchRowsIntoMap($sql,'id');
  $optColumns = array('user' => $args->show_user_column, 'priority' => $gui->priority_enabled);

  $whoiam = $args->show_all_users ? 'tcAssignedToUser': 'tcAssignedToMe';

  foreach ($gui->resultSet as $tplan_id => $tcase_set) 
  {
    list($columns,$sortByColumn,$show_platforms) = getColumnsDefinition($db,$tplan_id,$optColumns);
    
    $rows = array();

    foreach ($tcase_set as $tcase_platform) 
    {

      foreach ($tcase_platform as $tcase) 
      {
      	$current_row = array();
      	$tcase_id = $tcase['testcase_id'];
      	$tcversion_id = $tcase['tcversion_id'];
      	
      	if ($args->show_user_column) 
      	{
          $current_row[] = ($tcase['user_id'] > 0 && isset($args->userSet[$tcase['user_id']]))
                           ? $args->userSet[$tcase['user_id']]['login'] : '';
      	}
      
      	$current_row[] = $tcase['build_name'];
      	$current_row[] = $tcase['tcase_full_path'];

        // The old history/edit/exec icons were javascript: links inside the cell.
        // They are now safe row actions (tl-dt-action); the quick exec icons set
        // the hidden form fields and submit the table form (same POST as before).
        $canExec = $hasExecRight == 'yes';
        if($execCfg->exec_mode->tester == 'assigned_to_me')
        {
          $canExec = $canExec && ($tcase['user_id'] == $_SESSION['userID']);
        }  

        $actions = array();
        if($canExec)
        {  
          $quickIcons = array('passed' => 'fa-solid fa-circle-check',
                              'failed' => 'fa-solid fa-circle-xmark',
                              'blocked' => 'fa-solid fa-ban');
          foreach($quickIcons as $quickKey => $quickIcon)
          {
            $actions[] = array('id' => 'quick_exec', 'title' => $gui->l18n['quick_' . $quickKey],
                               'icon' => $quickIcon,
                               'args' => array('tplan_id' => $tplan_id,
                                               'platform_id' => $tcase['platform_id'],
                                               'build_id' => $tcase['build_id'],
                                               'tcversion_id' => $tcversion_id,
                                               'result' => $statusGui->status_code[$quickKey]));
          }
          $actions[] = array('id' => 'exec', 'title' => $gui->l18n['execution'],
                             'icon' => 'fa-solid fa-play',
                             'args' => array('tc_id' => $tcase_id,
                                             'tcversion_id' => $tcversion_id,
                                             'build_id' => $tcase['build_id'],
                                             'tplan_id' => $tcase['testplan_id'],
                                             'platform_id' => $tcase['platform_id'],
                                             'whoiam' => $whoiam));
        }
        $actions[] = array('id' => 'history', 'title' => $gui->l18n['execution_history'],
                           'icon' => 'fa-solid fa-clock-rotate-left',
                           'args' => array('tc_id' => $tcase_id));
        $actions[] = array('id' => 'edit', 'title' => $gui->l18n['design'],
                           'icon' => 'fa-solid fa-pen-to-square',
                           'args' => array('tc_id' => $tcase_id));

        $tcaseName = $tcase['prefix'] . $gui->glueChar . 
                     $tcase['tc_external_id'] . " : " . $tcase['name'] .
                     sprintf($gui->l18n['tcversion_indicator'],$tcase['version']);
        $current_row[] = tlDataTable::cell($tcaseName, sprintf("%010d", $tcase['tc_external_id']),
                                           null, null, null, null, null, $actions);

        if ($show_platforms) {
          $current_row[] = $tcase['platform_name'];
        }
        
        if ($gui->priority_enabled) {
          $level = priority_to_level($tcase['priority']);
          $current_row[] = tlDataTable::cell($gui->priority[$level], null, $gui->priority[$level],
                                             null, null, null, $level);
        }
        
        $leOptions = array('getSteps' => 0);
        $lexec = $tcase_mgr->get_last_execution($tcase_id, $tcversion_id, $tplan_id,$tcase['build_id'],$tcase['platform_id'],
                                                $leOptions);
        $status = $lexec[$tcversion_id]['status'];
        if (!$status) {
          $status = $statusGui->status_code['not_run'];
        }
        $statusDef = $statusGui->definition[$status];
        $current_row[] = tlDataTable::cell($statusDef['text'], null, $statusDef['text'], null, null,
                                           array('value' => $statusDef['value'],
                                                 'cssClass' => $statusDef['cssClass']));

        if ($args->show_user_column) 
        {
            $current_row[] = (string)$lexec[$tcversion_id]['tester_login'];
        }


                    
        // need to check if we are using the right timestamp                      
        $current_row[] = $tcase['creation_ts'] . 
                         " (" . get_date_diff($tcase['creation_ts']) . ")";
        
        $rows[] = $current_row;
			}
		}
		
		/* different table id for different reports:
		 * - Assignment Overview if $args->show_all_users is set
		 * - Test Cases assigned to user if $args->build_id > 0
		 * - Test Cases assigned to me else
		 */
		$table_id = "tl_table_tc_assigned_to_me_for_tplan_";
		if($args->show_all_users) {
			$table_id = "tl_table_tc_assignment_overview_for_tplan_";
		}
		if($args->build_id) {
			$table_id = "tl_table_tc_assigned_to_user_for_tplan_";
		}
		
		// add test plan id to table id
		$table_id .= $tplan_id;
		
		$matrix = new tlDataTable($columns, $rows, $table_id);
		$matrix->title = $gui->l18n['testplan'] . ": " . $gui->tplanNames[$tplan_id]['name'];
		
		// default grouping by first column, which is user for overview, build otherwise
		$matrix->setGroupByColumnName(lang_get($columns[0]['title_key']));
		
		// define toolbar
		$matrix->showToolbar = true;
		$matrix->toolbarExpandCollapseGroupsButton = true;
		$matrix->toolbarShowAllColumnsButton = true;
		$matrix->allowMultiSort = true;
		
		$matrix->setSortByColumnName($sortByColumn);
		$matrix->sortDirection = 'DESC';

		// row actions, status and priority renderers/sorters (G1)
		$matrix->addCustomBehaviour('actions', array('render' => 'rowActions'));
		$matrix->addCustomBehaviour('status', array('render' => 'status', 'sort' => 'byCodeOrder'));
		$matrix->addCustomBehaviour('priority', array('render' => 'codeLabel', 'sort' => 'byLabelOrder'));

		$resultsCfg = config_get('results');
		$statusLabels = array();
		foreach($resultsCfg['status_label'] as $verboseStatus => $labelKey) {
			if (isset($resultsCfg['status_code'][$verboseStatus])) {
				$statusLabels[$resultsCfg['status_code'][$verboseStatus]] = $labelKey;
			}
		}
		$statusOrder = array();
		foreach(array_keys($resultsCfg['status_label_for_exec_ui']) as $order => $verboseStatus) {
			if (isset($resultsCfg['status_code'][$verboseStatus])) {
				$statusOrder[$resultsCfg['status_code'][$verboseStatus]] = $order;
			}
		}
		$matrix->maps['status_label'] = $statusLabels;
		$matrix->maps['status_order'] = $statusOrder;
		$matrix->maps['prio_label'] = array(HIGH => 'high_priority',
		                                    MEDIUM => 'medium_priority',
		                                    LOW => 'low_priority');
		$matrix->maps['prio_order'] = array(LOW => 1, MEDIUM => 2, HIGH => 3);

		$gui->tableSet[$tplan_id] = $matrix;
	}
}

$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);


/**
 * Replacement for the smarty helper function to get that functionality outside of templates.
 * Returns difference between a given date and the current time in days.
 * @author Andreas Simon
 * @param $date
 */
function get_date_diff($date) 
{
	$date = (is_string($date)) ? strtotime($date) : $date;
	$i = 1/60/60/24;
	return floor((time() - $date) * $i);
}


/**
 *
 */
function init_args(&$dbHandler)
{
  $_REQUEST = strings_stripSlashes($_REQUEST);
  list($args,$env) = initContext();

  if ($args->tproject_id == 0 && $args->tplan_id >0) {
    $tplan = new testplan($dbHandler);
    $nn = $tplan->get_by_id($args->tplan_id);
    $args->tproject_id = $nn['testproject_id'];    
  }

  if( $args->tproject_id == 0) {
    throw new Exception(__FILE__ . ' Can not work without Test project ID => Aborting');
  }
  $args->tproject_name = testproject::getName($dbHandler,$args->tproject_id);

  $args->user_id = isset($_REQUEST['user_id']) ? intval($_REQUEST['user_id']) : 0;
  
  if ($args->user_id != 0){
    $args->user = new tlUser($args->user_id);
    $args->user->readFromDB($dbHandler); 
  } else {
    $args->user_id = isset($_SESSION['userID']) ? intval($_SESSION['userID']) : 0;
    if( $args->user_id == 0) {
      throw new Exception(__FILE__ . ' Can not work without User ID => Aborting');
    }
    $args->user = $_SESSION['currentUser'];
  }	

  $args->executedBy = $args->user_id;
  $args->user_name = $args->user->login;
  $args->userSet =  $args->user->getNames($dbHandler);                  

  $args->tplan_id = isset($_REQUEST['tplan_id']) ? intval($_REQUEST['tplan_id']) : 0;
  $args->build_id = isset($_REQUEST['build_id']) && is_numeric($_REQUEST['build_id']) ? intval($_REQUEST['build_id']) : 0;

  $args->show_inactive_tplans = isset($_REQUEST['show_inactive_tplans']) ? true : false;

  $args->show_all_users = false;
  if(isset($_REQUEST['show_all_users'])) {
    $args->show_all_users = (intval($_REQUEST['show_all_users']) == 1);
  }
  $args->show_user_column = $args->show_all_users; 


  $show_closed_builds = isset($_REQUEST['show_closed_builds']) ? true : false;
	$show_closed_builds_hidden = isset($_REQUEST['show_closed_builds_hidden']) ? true : false;
	if ($show_closed_builds) {
		$selection = true;
	} else if ($show_closed_builds_hidden) {
		$selection = false;
	} else if (isset($_SESSION['show_closed_builds'])) {
		$selection = intval($_SESSION['show_closed_builds']);
	} else {
		$selection = false;
	}
	$args->show_closed_builds = $_SESSION['show_closed_builds'] = $selection;

	if ($args->show_all_users) {
		$args->user_id = TL_USER_ANYBODY;
	}
	
  $args->show_inactive_and_closed = false;	
  if( isset($_REQUEST['show_inactive_and_closed']) ) {
    $args->show_inactive_and_closed = (intval($_REQUEST['show_inactive_and_closed']) != 0);
  }



  // quick & dirty execution
  $args->tpx = isset($_REQUEST['tpx']) ? intval($_REQUEST['tpx']) : 0;
  $dirtyHarry = array('pxi','bxi','tcvx');
  foreach($dirtyHarry as $tg) {
    $key = $tg . '_' . $args->tpx;
    $args->$tg = isset($_REQUEST[$key]) ? intval($_REQUEST[$key]) : 0;
  }  
	$args->result = isset($_REQUEST['result_' .  $args->tpx]) ? $_REQUEST['result_' .  $args->tpx][0] : '';

	return $args;
}


/**
 * get Columns definition for table to display
 *
 */
function getColumnsDefinition($dbHandler,$tplan_id,$optionalColumns)
{
  static $labels;
  static $tplan_mgr;
  if( is_null($labels) )
  {
    $tplan_mgr = new testplan($dbHandler);

    $lbl2get = array('build' => null,'testsuite' => null,'testcase' => null,'platform' => null,
                     'user' => null, 'priority' => null,'status' => null, 'version' => null, 
                     'low_priority' => null,'medium_priority' => null,'high_priority' => null,
                     'due_since' => null);
    $labels = init_labels($lbl2get);
  }

  $colDef = array();
  $sortByCol = $labels['testsuite'];
  
  // user column is only shown for assignment overview
  if ($optionalColumns['user']) 
  {
    $colDef[] = array('title_key' => 'user', 'width' => 80);
    $sortByCol = $labels['build'];
  }
  
  $colDef[] = array('title_key' => 'build', 'width' => 80);
  $colDef[] = array('title_key' => 'testsuite', 'width' => 130);
  $colDef[] = array('title_key' => 'testcase', 'width' => 130, 'type' => 'actions');

  $platforms = $tplan_mgr->getPlatforms($tplan_id,array('outputFormat' => 'map'));
  if( ($show_plat = !is_null($platforms)) )
  {
    $colDef[] = array('title_key' => 'platform', 'width' => 50, 'filter' => 'list', 'filterOptions' => $platforms);
  }
  
  if ($optionalColumns['priority']) 
  {
    $sortByCol = $labels['priority'];
    $colDef[] = array('title_key' => 'priority', 'width' => 50, 'type' => 'priority',
                      'filter' => 'list',
                      'filterOptions' => array($labels['low_priority'],$labels['medium_priority'],$labels['high_priority']));
  }
  
  $statusFilterOptions = array();
  $resultsCfg = config_get('results');
  foreach($resultsCfg['status_label_for_exec_ui'] as $verboseStatus => $labelKey) {
    if (isset($resultsCfg['status_code'][$verboseStatus])) {
      $statusFilterOptions[] = lang_get($labelKey);
    }
  }
  $colDef[] = array('title_key' => 'status', 'width' => 50, 'type' => 'status',
                    'filter' => 'list', 'filterOptions' => $statusFilterOptions);
  if($optionalColumns['user'])
  {
    $colDef[] = array('title_key' => 'tester', 'width' => 80);
  }  
  

  $colDef[] = array('title_key' => 'due_since', 'width' => 100);
  
  return array($colDef, $sortByCol, $show_plat);
}

/**
 *
 */
function initializeGui(&$dbHandler,$argsObj)
{
  list($add2args,$gui) = initUserEnv($dbHandler,$argsObj);

  $gui->priority_enabled = 
    $gui->tprojOpt->testPriorityEnabled ? true : false;


  $gui->tproject_name = $argsObj->tproject_name;

  // disable "show also closed builds" checkbox when a specific build is selected
  $gui->show_build_selector = ($argsObj->build_id == 0);
  $gui->show_closed_builds = $argsObj->show_closed_builds;

  $gui->glueChar = config_get('testcase_cfg')->glue_character;
  $gui->warning_msg = '';
  $gui->tableSet = null;
  $gui->l18n = init_labels(array('tcversion_indicator' => null,'goto_testspec' => null, 'version' => null, 
                                 'testplan' => null, 'assigned_tc_overview' => null,
                                 'testcases_assigned_to_user' => null,
                                 'quick_passed' => null, 'quick_failed' => null,'quick_blocked' => null,
                                 'low_priority' => null,'medium_priority' => null,'high_priority' => null,
                                 'design' => null, 'execution' => null, 'execution_history' => null));

  $gui->priority = array(LOW => $gui->l18n['low_priority'],MEDIUM => $gui->l18n['medium_priority'],
                         HIGH => $gui->l18n['high_priority']);

  if ($argsObj->show_all_users) 
  {
    $gui->pageTitle=sprintf($gui->l18n['assigned_tc_overview'], $gui->tproject_name);
  } 
  else 
  {
    $gui->pageTitle=sprintf($gui->l18n['testcases_assigned_to_user'],$gui->tproject_name, $argsObj->user_name);
  }

  $gui->user_id = $argsObj->user_id;
  $gui->tplan_id = $argsObj->tplan_id;

  $gui->directLink = $_SESSION['basehref'] . 
                     'ltx.php?item=xta2m&user_id=' . $gui->user_id .
                     '&tplan_id=' . $gui->tplan_id;

  return $gui;  
}


function initFilters($argsObj)
{
  $filters = array();
  
  $filters['tplan_status'] = $argsObj->show_inactive_tplans ? 'all' : 'active';
  $filters['build_status'] = $argsObj->show_closed_builds ? 'all' : 'open';
  
  if ($argsObj->build_id) 
  {
    $filters['build_id'] = $argsObj->build_id;
    
    // show assignments regardless of build and tplan status
    $filters['build_status'] = 'all';
    $filters['tplan_status'] = 'all';
  }
  return $filters;
}

function getStatusGuiCfg()
{
  $cfg = config_get('results');

  $ret = new stdClass();
  $ret->status_code = $cfg['status_code'];
  $ret->code_css = array();
  $ret->definition = array();
  
  foreach($cfg['code_status'] as $code => $status) 
  {
    if (isset($cfg['status_label'][$status])) 
    {
      $label = $cfg['status_label'][$status];
      $ret->code_css[$code] = array();
      $ret->code_css[$code]['translation'] = lang_get($label);
      $ret->code_css[$code]['css_class'] = $cfg['code_status'][$code] . '_text';
      $ret->definition[$code] = array("value" => $code,
                                      "text" => $ret->code_css[$code]['translation'],
                                      "cssClass" => $ret->code_css[$code]['css_class']);
    }
  }
  return $ret;
}


