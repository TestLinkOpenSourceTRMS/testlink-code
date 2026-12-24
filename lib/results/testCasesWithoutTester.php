<?php
/** 
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later. 
 *  
 * @filesource testCasesWithoutTester.php
 * 
 * For a test plan, list test cases that HAS NOT BEEN RUN AND HAS NO TESTER ASSIGNED
 *
 *
 */
require_once("../../config.inc.php");
require_once("common.php");
require_once('dttable.class.php');
testlinkInitPage($db,false,false,"checkRights");

$templateCfg = templateConfiguration();
$tplan_mgr = new testplan($db);
$args = init_args($tplan_mgr);
$gui = initializeGui($db,$args);

// create it here, in order to be able to get tlImages
$smarty = new TLSmarty();

$msg_key = 'no_linked_tcversions';
if($tplan_mgr->count_testcases($args->tplan_id) > 0)
{
  $platformCache = null;
  $msg_key = 'all_testcases_have_tester';
  $cfg = config_get('results');

  $metricsMgr = new tlTestPlanMetrics($db);
  $metrics = $metricsMgr->getNotRunWoTesterAssigned($args->tplan_id,null,null,
                                                    array('output' => 'array', 'ignoreBuild' => true));

  if(($gui->row_qty = count($metrics)) > 0)
  {
    $msg_key = '';
    $gui->pageTitle .= " - " . $gui->labels['match_count'] . ":" . $gui->row_qty;


    if ($args->show_platforms)
    {
      $platformCache = $tplan_mgr->getPlatforms($args->tplan_id,array('outputFormat' => 'mapAccessByID'));
    }
    
    // Collect all tcases id and get all test suite paths
    $prioCfg = config_get('priority');
    $prioLabelMap = array();
    foreach ($prioCfg['code_label'] as $ci => $lc) {
      $prioLabelMap[$ci] = lang_get($lc);
    }
    $targetSet = array();

    foreach ($metrics as &$item) 
    {
      $targetSet[] = $item['tcase_id'];
    }
    $tree_mgr = new tree($db);
    $path_info = $tree_mgr->get_full_path_verbose($targetSet);
    unset($tree_mgr);
    unset($targetSet);

    $data = array();
    foreach ($metrics as &$item)
    {
      $row = array();
      $row[] = join(" / ", $path_info[$item['tcase_id']]);
      
      $editActions = array(
        array('id' => 'history', 'title' => $gui->labels['execution_history'],
              'icon' => 'fa-solid fa-clock-rotate-left', 'args' => array('tc_id' => $item['tcase_id'])),
        array('id' => 'edit', 'title' => $gui->labels['design'],
              'icon' => 'fa-solid fa-pen-to-square', 'args' => array('tc_id' => $item['tcase_id']))
      );
      $row[] = tlDataTable::cell($item['full_external_id'] . ': ' . $item['name'],
                                sprintf("%010d", $item['external_id']), null, null, null, null, null, $editActions);
      
      if ($args->show_platforms)
      {
        $row[] = $platformCache[$item['platform_id']]['name'];
      }

      if($gui->options->testPriorityEnabled)
      {
        // THIS HAS TO BE REFACTORED, because we can no do lot of calls
        // because performance will be BAD
        $prioCode = $tplan_mgr->urgencyImportanceToPriorityLevel($item['urg_imp']);
        $row[] = tlDataTable::cell($prioLabelMap[$prioCode], null, $prioLabelMap[$prioCode], null, null, null, $prioCode);
      }
      
      $row[] = strip_tags($item['summary']);
      $data[] = $row;
    }

    $gui->tableSet[] = buildTable($data, $args->tproject_id, $args->show_platforms,
                                  $gui->options->testPriorityEnabled);
  }
}

$gui->warning_msg = lang_get($msg_key);
$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);


/**
 * 
 *
 */
function buildTable($data, $tproject_id, $show_platforms, $priorityMgmtEnabled) 
{
  $key2search = array('testsuite','testcase','platform','priority','summary');
  foreach($key2search as $key)
  {
    $labels[$key] = lang_get($key);
  }        
  $columns[] = array('title_key' => 'testsuite', 'width' => 20);
  
  $columns[] = array('title_key' => 'testcase', 'width' => 25, 'type' => 'actions');
  
  if ($show_platforms){
    $columns[] = array('title_key' => 'platform', 'width' => 10);
  }
  
  if ($priorityMgmtEnabled) {
    $columns[] = array('title_key' => 'priority', 'type' => 'priority', 'width' => 5,
                      'filter' => 'list',
                      'filterOptions' => array(lang_get('low_priority'),lang_get('medium_priority'),lang_get('high_priority')));
  }
  
  $columns[] = array('title_key' => 'summary', 'type' => 'text', 'width' => 40);
  
  $matrix = new tlDataTable($columns, $data, 'tl_table_tc_without_tester');
  
  $matrix->setGroupByColumnName($labels['testsuite']);
  $matrix->setSortByColumnName($labels['testcase']);
  $matrix->addCustomBehaviour('text', array('render' => 'columnWrap'));
  $matrix->addCustomBehaviour('actions', array('render' => 'rowActions'));
  
  if($priorityMgmtEnabled) 
  {
    $matrix->addCustomBehaviour('priority', array('render' => 'codeLabel', 'sort' => 'byLabelOrder'));
    $matrix->maps['prio_label'] = array(HIGH => 'high_priority', MEDIUM => 'medium_priority', LOW => 'low_priority');
    $matrix->maps['prio_order'] = array(LOW => 1, MEDIUM => 2, HIGH => 3);
    $matrix->setSortByColumnName($labels['priority']);
  }
  return $matrix;
}

/*
  function: 

  args :
  
  returns: 

*/
function init_args(&$tplan_mgr)
{
  list($args,$env) = initContext();
      
  $args->show_platforms = false;
  if ($args->tproject_id == 0 && $args->tplan_id >0) {
    $tplan = new testplan($tplan_mgr->db);
    $nn = $tplan->get_by_id($args->tplan_id);
    $args->tproject_id = $nn['testproject_id'];    
  }

  $args->tproject_name = 
    testproject::getName($tplan_mgr->db,$args->tproject_id);
  
  if($args->tplan_id > 0) {
    $tplan_info = $tplan_mgr->get_by_id($args->tplan_id);
    $args->tplan_name = $tplan_info['name'];  
    $args->show_platforms = $tplan_mgr->hasLinkedPlatforms($args->tplan_id);
  }
 
  return $args;
}

/**
 *
 */
function initializeGui(&$dbHandler,&$argsObj)
{
  $gui = new stdClass();
  $gui->pageTitle = lang_get('caption_testCasesWithoutTester');
  $gui->warning_msg = '';
  $gui->tplan_name = $argsObj->tplan_name;
  
  $mgr = new testproject($dbHandler);
  $dummy = $mgr->get_by_id($argsObj->tproject_id);

  $gui->tproject_name = $argsObj->tproject_name = $dummy['name'];
  
  $gui->options = new stdClass();
  $gui->options->testPriorityEnabled = $dummy['opt']->testPriorityEnabled;
  $gui->labels = init_labels(array('design' => null, 'execution' => null, 'execution_history' => null,
                                    'match_count' => null));

  $gui->tableSet = null;
  return $gui;
}




function checkRights(&$db,&$user)
{
  return $user->hasRight($db,'testplan_metrics');
}