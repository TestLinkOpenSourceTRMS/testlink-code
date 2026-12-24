<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @filesource	testPlanWithCF.php
 * @author Amit Khullar - amkhullar@gmail.com
 *
 * Scope test plan, analize ONLY CF that have 'Test Plan Design SCOPE'
 *
 */
require_once("../../config.inc.php");
require_once("common.php");
require_once('dttable.class.php');
testlinkInitPage($db,false,false,"checkRights");

$smarty = new TLSmarty();
$imgSet = $smarty->getImages();

$cfield_mgr = new cfield_mgr($db);
$templateCfg = templateConfiguration();
$tproject_mgr = new testproject($db);
$tplan_mgr = new testplan($db);
$tcase_mgr = new testcase($db);
$args = init_args($tplan_mgr);

$gui = new stdClass();
$gui->warning_msg = '';
$gui->path_info = null;
$gui->pageTitle = lang_get('caption_testPlanWithCF');
$gui->tproject_name = $args->tproject_name;
$gui->tplan_name = $args->tplan_name;
$gui->tcasePrefix = $tproject_mgr->getTestCasePrefix($args->tproject_id);
$gui->resultSet = $gui->tableSet = array();

$labels = init_labels(array('design' => null));
$testCaseSet = array();

if ($tplan_mgr->count_testcases($args->tplan_id) > 0) {
  $resultsCfg = config_get('results');
  $tcase_cfg = config_get('testcase_cfg');

  // ---------------------------------------------------------
  $gui->code_status = $resultsCfg['code_status'];

  // Get the custom fields linked/enabled on execution to a test project
  // This will be used on report to give name to header of columns 
  // that hold custom field value
  $gui->cfields = $cfield_mgr->get_linked_cfields_at_testplan_design(
    $args->tproject_id,1,'testcase',
    null,null,null,'name');
                                                                       
  if (!is_null($gui->cfields)) {
    foreach ($gui->cfields as $key => $values) {
      $cf_place_holder['cfields'][$key] = '';
    }
  }

  // Now get TPlan -> Test Cases with custom field values
  $cf_map = (array)$cfield_mgr->get_linked_cfields_at_testplan_design($args->tproject_id,1,'testcase',
      null,null,$args->tplan_id);

  $gui->row_qty = count($cf_map);
    
  // need to transform in structure that allow easy display
  // Every row is an execution with exec data plus a column that contains following map:
  // 'cfields' => CFNAME1 => value
  //              CFNAME2 => value
  $result = array();
  if ($gui->row_qty >0) {
      foreach($cf_map as $exec_id => $exec_info) {
        // Get common exec info and remove useless keys
        $result[$exec_id] = $exec_info[0];
        
        // Collect custom fields values
        $result[$exec_id] += $cf_place_holder;
        foreach ($exec_info as $cfield_data) {
          $result[$exec_id]['cfields'][$cfield_data['name']]=$cfield_data['value'];
        }
      }
      $gui->warning_msg = '';
      $gui->resultSet = $result;      
  } else {
		$gui->warning_msg = lang_get('no_linked_tplan_cf');
	}
}

$table = buildDataTable($gui,$tcase_mgr, $tplan_mgr, $args->tplan_id,$labels);

if (!is_null($table)) {
	$gui->tableSet[] = $table;
}
$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);

/**
 * 
 *
 */
function buildDataTable($gui,$tcase_mgr,$tplan_mgr, $tplan_id, $labels)
{
	
	$charset = config_get('charset');
	$title_sep = config_get('gui_title_separator_1');
	
	$table = null;
	if(count($gui->resultSet) > 0)  {
		$columns = array();
		$columns[] = array('title_key' => 'test_suite');
		$columns[] = array('title_key' => 'test_case', 'width' => 80, 'type' => 'actions');
		
		foreach ($gui->cfields as $cfield)
		{
			$dummy = array('title' => $cfield['label'], 'col_id' => 'id_cf_' . $cfield['name'], 'type' => 'text');
			$columns[] = $dummy;
		}
	
		// Extract the relevant data and build a matrix
		$matrixData = array();

		foreach ($gui->resultSet as $item) {
			$rowData = array();

			// Get test suite path
			$dummy = $tcase_mgr->getPathLayered(array($item['tcase_id']));
			$dummy = end($dummy);
			$rowData[] = tlDataTable::cell($dummy['value']);

			$name = buildExternalIdString($gui->tcasePrefix, $item['tc_external_id']) .
			                              $title_sep . $item['tcase_name'];

			// edit icon becomes an in-cell action (see openAction in the template)
			$edit_action = array('id' => 'edit', 'title' => $labels['design'],
			                     'icon' => 'fa-pencil',
			                     'args' => array('tc_id' => $item['tcase_id']));

			$rowData[] = tlDataTable::cell($name, $name, null, null, null, null, null, array($edit_action));
			$hasValue = false;
			foreach ($item['cfields'] as $cf_value)
			{
				$rowData[] = tlDataTable::cell(preg_replace('!\s+!', ' ', htmlentities($cf_value, ENT_QUOTES, $charset)));
				$hasValue = $cf_value ? true : false;
			}
			
			if ($hasValue) 
			{
				$matrixData[] = $rowData;
			}
		}
		
		$table = new tlDataTable($columns, $matrixData, 'tl_table_tplan_with_cf');

		$table->addCustomBehaviour('text', array('render' => 'columnWrap'));
		$table->addCustomBehaviour('actions', array('render' => 'rowActions'));
		
		$table->setGroupByColumnName(lang_get('test_suite'));
		$table->setSortByColumnName(lang_get('test_case'));
		$table->sortDirection = 'ASC';
		
		$table->showToolbar = true;
		$table->toolbarExpandCollapseGroupsButton = true;
		$table->toolbarShowAllColumnsButton = true;
	}
	return($table);
}

/*
 function:

 args :

 returns:

 */
function init_args(&$tplan_mgr)
{
	$iParams = array("format" => array(tlInputParameter::INT_N),
					         "tplan_id" => array(tlInputParameter::INT_N),
                   "tproject_id" => array(tlInputParameter::INT_N));

	$args = new stdClass();
	$pParams = R_PARAMS($iParams,$args);
	
  if ($args->tproject_id == 0 && $args->tplan_id >0) {
    $tplan = new testplan($tplan_mgr->db);
    $nn = $tplan->get_by_id($args->tplan_id);
    $args->tproject_id = $nn['testproject_id'];    
  }

  $args->tproject_name = 
    testproject::getName($tplan_mgr->db,$args->tproject_id);

  $args->tplan_name = '';
  if ($args->tplan_id > 0) {
    $tplan_info = $tplan_mgr->get_by_id($args->tplan_id);
    $args->tplan_name = $tplan_info['name'];
  }

  return $args;
}

function checkRights(&$db,&$user)
{
	return $user->hasRight($db,'testplan_metrics');
}
?>