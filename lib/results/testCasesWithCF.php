<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @filesource	testCasesWithCF.php
 * @author Amit Khullar - amkhullar@gmail.com
 *
 * For a test plan, list test cases with Execution Custom Field Data
 *
 */
require_once("../../config.inc.php");
require_once("common.php");
require_once('dttable.class.php');
testlinkInitPage($db,false,false,"checkRights");

$smarty = new TLSmarty();
$imgSet = $smarty->getImages(); 

$templateCfg = templateConfiguration();
$charset = config_get('charset');
$labels = init_labels(array('design' => null, 'execution' => null, 'no_linked_tc_cf' => null,
                            'execution_history' => null));


$tcase_mgr = new testcase($db);
$args = init_args($db);
$gui = initializeGui($db,$args);

if ( $args->doIt ) {
  // Get executions with custom field values
  buildResultSet($db,$gui,$args->tproject_id,$args->tplan_id);

	// Create column headers
	$columns = getColumnsDefinition($args->showPlatforms,$gui->cfields,$args->platforms);

	// Extract the relevant data and build a matrix
	$matrixData = array();
	foreach ($gui->resultSet as $item) {
		$rowData = array();

		// Get test suite path
		$dummy = $tcase_mgr->getPathLayered(array($item['tcase_id']));
		$dummy = end($dummy);
		$rowData[] = $dummy['value'];

// Test case title is plain text; the history/exec/edit actions are cell actions
// (rowActions renderer -> tl-dt-action), and the external_id is the sort face.
$tcaseName = buildExternalIdString($gui->tcasePrefix, $item['tc_external_id']) . ' : ' . $item['tcase_name'];

$tcActions = array(
array('id' => 'history', 'title' => $labels['execution_history'],
      'icon' => 'fa-solid fa-clock-rotate-left', 'args' => array('tc_id' => $item['tcase_id'])),
array('id' => 'exec', 'title' => $labels['execution'],
      'icon' => 'fa-solid fa-play',
      'args' => array('tc_id' => $item['tcase_id'], 'tcversion_id' => $item['tcversion_id'],
                      'build_id' => $item['builds_id'], 'tplan_id' => $args->tplan_id,
                      'platform_id' => $item['platform_id'])),
array('id' => 'edit', 'title' => $labels['design'],
      'icon' => 'fa-solid fa-pen-to-square', 'args' => array('tc_id' => $item['tcase_id']))
);
$rowData[] = tlDataTable::cell($tcaseName, sprintf('%010d', $item['tc_external_id']), null, null, null, null, null, $tcActions);

		$rowData[] = $item['tcversion_number'];
		if ($args->showPlatforms) {
			$rowData[] = $item['platform_name'];
		}
		$rowData[] = $item['build_name'];
		$rowData[] = $item['tester'];

// sort by execution timestamp (the old HTML comment carried the sort key)
$dummy = null;
$rowData[] = tlDataTable::cell(localize_dateOrTimeStamp(null, $dummy, 'timestamp_format', $item['execution_ts']),
                                 $item['execution_ts']);

// Use the status cell face: display/filter = localized label, status = value + cssClass
$rowData[] = tlDataTable::cell($gui->status_code_labels[$item['exec_status']], null,
                                 $gui->status_code_labels[$item['exec_status']], null, null,
                                 array('value' => $item['exec_status'],
                                       'cssClass' => $gui->code_status[$item['exec_status']] . '_text'));
		
		$hasValue = false;
		
		$rowData[] = strip_tags($item['exec_notes']);
		
		if ($item['exec_notes']) {
			$hasValue = true;
		}
		
		foreach ($item['cfields'] as $cf_value) {
			$rowData[] = preg_replace('!\s+!', ' ', 
        htmlspecialchars($cf_value, ENT_QUOTES, $charset));
			if ($cf_value) {
				$hasValue = true;
			}
		}
		if ($hasValue) {
			$matrixData[] = $rowData;
		}
	}

	if (count($matrixData) > 0) {
		$table = new tlDataTable($columns, $matrixData, 'tl_table_tc_with_cf');
		$table->addCustomBehaviour('text', array('render' => 'columnWrap'));
$table->addCustomBehaviour('actions', array('render' => 'rowActions'));
$table->addCustomBehaviour('status', array('render' => 'status', 'sort' => 'byCodeOrder'));

		$table->setGroupByColumnName(lang_get('build'));
		$table->setSortByColumnName(lang_get('date'));
		$table->sortDirection = 'DESC';

		$table->showToolbar = true;
		$table->toolbarExpandCollapseGroupsButton = true;
		$table->toolbarShowAllColumnsButton = true;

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
				$statusOrder[$verboseStatus] = $order;
			}
		}
		$table->maps['status_label'] = $statusLabels;
		$table->maps['status_order'] = $statusOrder;
$gui->tableSet = array($table);
	} else {
		$gui->warning_msg = $labels['no_linked_tc_cf'];
	}
}

$smarty = new TLSmarty();
$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);

/**
 *
 *
 */
function init_args(&$dbHandler)
{
  $argsObj = new stdClass();
	list($argsObj,$env) = initContext();

  $argsObj->doIt = false;
  $argsObj->showPlatforms = false;
  $argsObj->tproject_name = 
    testproject::getName($dbHandler,$argsObj->tproject_id);

  $argsObj->tplan_name = '';
  if ($argsObj->tplan_id > 0) {
    $tplan_mgr = new testplan($dbHandler);
    $tplan_info = $tplan_mgr->get_by_id($argsObj->tplan_id);
    $argsObj->tplan_name = $tplan_info['name'];

		$argsObj->doIt = $tplan_mgr->count_testcases($argsObj->tplan_id) > 0;
		$argsObj->showPlatforms = $tplan_mgr->hasLinkedPlatforms($argsObj->tplan_id);
		$getOpt = array('outputFormat' => 'map');
		$argsObj->platforms = $tplan_mgr->getPlatforms($argsObj->tplan_id,$getOpt);
		unset($tplan_mgr);
  }

  return $argsObj;
}


/**
 *
 */
function initializeGui(&$dbHandler,&$argsObj)
{
	list($add2args,$guiObj) = initUserEnv($dbHandler,$argsObj);

  $guiObj->pageTitle = lang_get('caption_testCasesWithCF');
	$guiObj->warning_msg = $guiObj->tcasePrefix = '';
	$guiObj->path_info = $guiObj->resultSet = $guiObj->tableSet = null;
	
	$guiObj->tproject_name = $argsObj->tproject_name;
	$guiObj->tplan_name = $argsObj->tplan_name;
	$guiObj->tplan_id = $argsObj->tplan_id;

  $tprojMgr = new testproject($dbHandler);
  $guiObj->tcasePrefix = $tprojMgr->getTestCasePrefix($argsObj->tproject_id);
	unset($tprojMgr);

  // Get the mapping for the Verbose Status Description of Test Case Status
  $resultsCfg = config_get('results');
  $guiObj->code_status = $resultsCfg['code_status'];
  foreach ($guiObj->code_status as $code => $verbose) {
    if (isset($resultsCfg['status_label'][$verbose])) {
      $guiObj->status_code_labels[$code] = lang_get($resultsCfg['status_label'][$verbose]);
    }
  }
	return $guiObj; 
}


/**
 * 
 * 
 */
function buildResultSet(&$dbHandler,&$guiObj,$tproject_id,$tplan_id)
{
	
	$cfieldMgr = new cfield_mgr($dbHandler);

  // Get the custom fields linked/enabled on execution to a test project
  // This will be used on report to give name to header of columns 
  // that hold custom field value
  $guiObj->cfields = $cfieldMgr->get_linked_cfields_at_execution($tproject_id,1,'testcase',null,null,null,'name');
    
  // this way on caller can be used on array operations, without warnings
  $guiObj->cfields = (array)$guiObj->cfields;  
  if (count($guiObj->cfields) > 0) {
    foreach ($guiObj->cfields as $key => $values) {
    	$cf_place_holder['cfields'][$key]='';
    }
	}

  $cf_map = (array)$cfieldMgr->get_linked_cfields_at_execution($tproject_id,1,'testcase',null,null,$tplan_id,'exec_id');
     
  // need to transform in structure that allow easy display
  // Every row is an execution with exec data plus a column 
  // that contains following map:
  // 'cfields' => CFNAME1 => value
  //              CFNAME2 => value
  $guiObj->resultSet = array();
  $guiObj->row_qty = count($cf_map);
	if ($guiObj->row_qty >0) {
    foreach ($cf_map as $exec_id => $exec_info) {
      // Get common exec info and remove useless keys
      $guiObj->resultSet[$exec_id] = $exec_info[0];
      unset($guiObj->resultSet[$exec_id]['name']);
      unset($guiObj->resultSet[$exec_id]['label']);
      unset($guiObj->resultSet[$exec_id]['display_order']);
      unset($guiObj->resultSet[$exec_id]['id']);
      unset($guiObj->resultSet[$exec_id]['value']);

      // Collect custom fields values
      $guiObj->resultSet[$exec_id] += $cf_place_holder;
      foreach ($exec_info as $cfield_data) {
        $guiObj->resultSet[$exec_id]['cfields'][$cfield_data['name']] = $cfieldMgr->string_custom_field_value($cfield_data,null);
      }
    } 
  } else {
    $guiObj->warning_msg = lang_get('no_linked_tc_cf');
  } 
}


/**
 * get Columns definition for table to display
 *
 */
function getColumnsDefinition($showPlatforms,$customFields,$platforms)
{

	$colDef = array(array('title_key' => 'test_suite', 'width' => 80, 'type' => 'text'),
					array('title_key' => 'test_case', 'width' => 80, 'type' => 'actions'),
					array('title_key' => 'version', 'width' => 20));
		
	if ($showPlatforms)
	{
		$colDef[] = array('title_key' => 'platform', 'width' => 40, 'filter' => 'list', 'filterOptions' => $platforms);
	}
	array_push( $colDef,
				array('title_key' => 'build', 'width' => 35, 'hidden' => true),
				array('title_key' => 'th_owner', 'width' => 60),
				array('title_key' => 'date', 'width' => 60),
				array('title_key' => 'status', 'type' => 'status', 'width' => 30));
				
	$colDef[] = array('title_key' => 'title_execution_notes', 'type' => 'text');


	foreach ($customFields as $cfield)
	{
		// if custom field is time for computing execution time do not waste space
		// $cfield['id'] is used instead of $cfield['name'] to fix the issue regarding dot on CF name
		// 20130324 - need to understand if col_id is really needed
		//
		$dummy = array('title' => $cfield['label'], 'col_id' => 'id_cf_' . $cfield['id']);
		if($cfield['name'] == 'CF_EXEC_TIME') 
		{
			$dummy['width'] = 20;
		} 
		else
		{
			$dummy['type'] = 'text';
		}
		$colDef[] = $dummy;
	}

	return $colDef;
}


function checkRights(&$db,&$user)
{
	return $user->hasRight($db,'testplan_metrics');
}
?>