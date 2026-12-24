<?php
/**
 * 
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @package     TestLink
 * @author      Leon Jordans
 * @copyright   2016 TestLink community
 * @filesource  reqMonitorOverview.php
 * 
 *    
 */

require_once("../../config.inc.php");
require_once("common.php");
require_once('dttable.class.php');
require_once('requirements.inc.php');
testlinkInitPage($db,false,false,"checkRights");

$templateCfg = templateConfiguration();
$tproject_mgr = new testproject($db);
$req_mgr = new requirement_mgr($db);

$args = init_args($tproject_mgr);
$gui = initializeGui($args,$tproject_mgr);

$cfg = getCfg();

// manageUserSubscribtion($db,$args);
$smarty = new TLSmarty();

if(count($gui->reqIDSet) > 0) 
{
  $pathCache = null;

  // get type and status labels
  $lbl = getLabels($cfg->req);
  $reqSet = $req_mgr->getByIDBulkLatestVersionRevision($gui->reqIDSet,array('outputFormat' => 'mapOfArray'));

  if( $args->req_id > 0 )
  {
    $vk = array_flip(array('on','off'));
    if( isset($vk[$args->action]) )
    {
      $m2c = 'monitor' . ucfirst($args->action);
      $req_mgr->$m2c($args->req_id,$args->userID,$args->tproject_id);
    }  
  }  

  // array to gather table data row per row
  $rows = array();    
 
  $monitoredSet = $req_mgr->getMonitoredByUser($args->userID,$args->tproject_id);

  foreach($gui->reqIDSet as $id) 
  {
    $req = $reqSet[$id][0];
   
    // plain text: the browser escapes it
    $title = $req['req_doc_id'] . $cfg->glue_char . $req['title'];

    // reqspec-"path" to requirement
    if( !isset($pathCache[$req['srs_id']]) )
    {
      $path = $req_mgr->tree_mgr->get_path($req['srs_id']);
      foreach ($path as $key => $p) 
      {
        $path[$key] = $p['name'];
      }
      $pathCache[$req['srs_id']] = implode("/", $path);
    }         

    // get content for each row to display
    $result = array();
    $result[] = $pathCache[$req['srs_id']];
        
    // edit icon and monitor toggle are in-cell actions (see openAction in the template)
    $edit_action = array('id' => 'edit', 'title' => $lbl['mixed']['requirement'],
                         'icon' => 'fa-solid fa-pencil',
                         'args' => array('req_id' => $id, 'version_id' => $req['version_id']));
    $result[] = tlDataTable::cell($title, $title, null, null, null, null, null, array($edit_action));

    $result[] = tlDataTable::cell(localizeTimeStamp($req['creation_ts'],$cfg->datetime) . " ({$req['author']})",
                                  $req['creation_ts']);

    $isMonitored = isset($monitoredSet[$req['id']]);
    $toggle_action = array('id' => $isMonitored ? 'monitor_off' : 'monitor_on',
                           'title' => $lbl['mixed'][$isMonitored ? 'on2off' : 'off2on'],
                           'icon' => $isMonitored ? 'fa-solid fa-toggle-on' : 'fa-solid fa-toggle-off',
                           'args' => array('req_id' => $req['id']));
    $result[] = tlDataTable::cell('', $isMonitored ? 1 : 0, null, null, null, null, null, array($toggle_action));

    $rows[] = $result;
  }

   



  // -------------------------------------------------------------------------------------------------- 
  // Construction of the table starts here    
  if(($gui->row_qty = count($rows)) > 0 ) 
  {
       
    /**
     * get column header titles for the table
     * 
     * IMPORTANT: 
     * the order of following items in this array has to be
     * the same as row content above!!!
     * 
     * should be:
     * 1. path, 2. title, 3. created_on, 4. monitor
     */
    $columns = array();
    $columns[] = array('title_key' => 'req_spec_short', 'width' => 150);
    $columns[] = array('title_key' => 'title', 'width' => 150, 'type' => 'actions');
    $columns[] = array('title_key' => 'created_on', 'width' => 100);
    $columns[] = array('title_key' => 'monitor', 'width' => 100, 'type' => 'actions', 'filter' => 'none');

    // create table object, fill it with columns and row data and give it a title
    $matrix = new tlDataTable($columns, $rows, 'tl_table_req_overview');
    $matrix->title = $lbl['mixed']['requirements'];
        
    // group by Req Spec
    $matrix->setGroupByColumnName($lbl['mixed']['req_spec_short']);
        
    // No default sort: rows keep their order inside each Req Spec group
    // (the Ext table asked for a column that does not exist here).

    // define toolbar
    $matrix->showToolbar = true;
    $matrix->toolbarExpandCollapseGroupsButton = true;
    $matrix->toolbarShowAllColumnsButton = true;
    $matrix->toolbarRefreshButton = true;
    $matrix->showGroupItemsCount = true;
    
    $matrix->addCustomBehaviour('actions', array('render' => 'rowActions'));
    $gui->tableSet= array($matrix);
  }

} 


$smarty->assign('gui',$gui);
$smarty->display($templateCfg->template_dir . $templateCfg->default_template);


/**
 * initialize user input
 * 
 * @param resource &$tproject_mgr reference to testproject manager
 * @return array $args array with user input information
 */
function init_args(&$tproject_mgr)
{
  $args = new stdClass();

  $i2get = array("tproject_id" => array(tlInputParameter::INT_N),
                 "req_id" => array(tlInputParameter::INT_N),
                 "action" => array(tlInputParameter::STRING_N,2,3));

  $args = new stdClass();
  R_PARAMS($i2get,$args);

  if( $args->tproject_id <= 0 )
  {
    throw new Exception("Test project is mandatory", 1);
  } 
   
  $item = $tproject_mgr->get_by_id($args->tproject_id);
  $args->tproject_name = $item['name'];


  $args->req_id = intval($args->req_id);
  $args->userID = $_SESSION['currentUser']->dbID;
 
  return $args;
}


/**
 * initialize GUI
 * 
 * @param stdClass $argsObj reference to user input
 * @return stdClass $gui gui data
 */
function initializeGui(&$argsObj,&$tprojectMgr) 
{
  $gui = new stdClass();
  
  $gui->pageTitle = lang_get('caption_req_monitor_overview');
  $gui->tproject_name = $argsObj->tproject_name;
  $gui->tproject_id = intval($argsObj->tproject_id);
  $gui->tableSet = null;
  $gui->reqIDSet = $tprojectMgr->get_all_requirement_ids($argsObj->tproject_id);

  return $gui;
}


/**
 *
 */
function getCfg()
{
  $cfg = new stdClass();
  $cfg->glue_char = config_get('gui_title_separator_1');
  $cfg->charset = config_get('charset');
  $cfg->req = config_get('req_cfg');
  $cfg->date = config_get('date_format');
  $cfg->datetime = config_get('timestamp_format');

  return $cfg;
}


/**
 *
 */
function getLabels($reqCfg)
{
  $lbl = array();

  $l2get = array('no' => 'No', 'yes' => 'Yes', 
                 'not_aplicable' => null,'never' => null,
                 'req_spec_short' => null,'title' => null, 
                 'version' => null, 'th_coverage' => null,
                 'frozen' => null, 'type'=> null,
                 'status' => null,'th_relations' => null, 
                 'requirements' => null,'number_of_reqs' => null, 
                 'number_of_versions' => null, 
                 'requirement' => null, 'monitor' => null,
                 'version_revision_tag' => null, 
                 'week_short' => 'calendar_week_short',
                 'on2off' => 'on_turn_off', 'off2on' => 'off_turn_on');
  
  $lbl['mixed'] = init_labels($l2get); 
  $lbl['type'] = init_labels($reqCfg->type_labels);
  $lbl['status'] = init_labels($reqCfg->status_labels);

  return $lbl;
}
  
/*
 * rights check function for testlinkInitPage()
 */
function checkRights(&$db, &$user)
{
  return $user->hasRight($db,'mgt_view_req');
}

