<?php
/** 
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * IMPORTANT NOTICE:
 * Only test cases that HAVE TESTER ASSIGNED will be considered.
 *
 * @filesource  resultsByStatus.php
 * @package     TestLink
 * @copyright   2007-2019, TestLink community 
 * @link        http://www.testlink.org
 *
 * 
 */
require('../../config.inc.php');
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;




require_once('common.php');
require_once('displayMgr.php');
require_once('spreadsheetMail.php');
require_once('users.inc.php');
require_once('dttable.class.php');
require_once('exec.inc.php'); // used for bug string lookup

// IMPORTANT NOTICE/WARNING about XLS generation
// Seams that \n are not liked 
// http://stackoverflow.com/questions/5960242/how-to-make-new-lines-in-a-cell-using-phpexcel
//

$tplCfg = templateConfiguration();

testlinkInitPage($db); 
list($args,$gui) = initScript($db);


/**
 *
 */
function initScript(&$dbH) {
  $args = init_args($dbH);
  $gui = initializeGui($dbH,$args);

  return array($args,$gui);
}


$statusCode = $args->statusCode;

$tcase_mgr = new testcase($db);



$its = &$gui->its;
$labels = &$gui->labels;

$testCaseCfg = config_get('testcase_cfg');
$metrics = getMetrics($db,$args,$gui);

$cfOnExec = $cfSet = null;

if (!is_null($metrics) and count($metrics) > 0) {
  $userAccessKey = $gui->userAccessKey;
  $notesAccessKey = $gui->notesAccessKey;

  $urlSafeString = array();  
  $urlSafeString['tprojectPrefix'] = urlencode($gui->tproject_info['prefix']);
  $urlSafeString['basehref'] = str_replace(" ", "%20", $args->basehref);  
    
  $out = array();
  $users = getUsersForHtmlOptions($db);
  $pathCache = $topCache = $levelCache = null;
  $nameCache = initNameCache($gui);

  $isHtml = ($args->format == FORMAT_HTML);
  $odx = 0;

  if( $args->type != $statusCode['not_run'] ) {
    // get Custom fields definition to understand columns to be added
    $cfSet = $tcase_mgr->cfield_mgr->get_linked_cfields_at_execution($args->tproject_id,true,'testcase');
    $execSet = array_keys($metrics);


    // go for Custom fields values of all executions on ONE SHOT!
    $cfOnExec = $tcase_mgr->cfield_mgr->get_linked_cfields_at_execution($args->tproject_id,true,'testcase',null,$execSet);
  }


  foreach($metrics as $execID => &$exec) {  
    // ---------------------------------------------------------------------
    // do some decode work, using caches
    if (!isset($pathCache[$exec['tcase_id']])) {
      $dummy = $tcase_mgr->getPathLayered(array($exec['tcase_id']));  
      $pathCache[$exec['tcase_id']] = $dummy[$exec['tsuite_id']]['value'];
      $levelCache[$exec['tcase_id']] = $dummy[$exec['tsuite_id']]['level'];
      $ky = current(array_keys($dummy)); 
      $topCache[$exec['tcase_id']] = $ky;
    }
    
   
    // -------------------------------------------------------------------------
    // IMPORTANT NOTICE:
    // When test case has been runned, version must be get from
    // executions.tcversion_number 
    //
    // Column ORDER IS CRITIC                       
    // suiteName
    // testTitle   CCA-15708: RSRSR-150
    // testVersion   1

    // @20191128 
    // We will adde test version summary ONLY if OUTPUT is
    // Spreadsheet 
    
    // platformName XXXX  <<< ONlY is platforms have been used on 
    //                        Test plan under analisys
    //
    // buildName   2.0  <<< At least when platforms ARE NOT USED, 
    //                  <<< BY DEFAULT build is not displayed as 
    //                      column but used to group results.
    // testerName   yyyyyy
    // localizedTS   2012-04-25 12:14:55   <<<< ONLY if executed
    // notes   [empty string]  (execution notes)
    // bugString   [empty string]        <<<< ONLY if executed 
    //  
    $out[$odx]['suiteName'] =  $pathCache[$exec['tcase_id']];

    // -------------------------------------------------------------------------
    $zipper = '';
    switch ($args->format) {
      case FORMAT_HTML:
        // Plain title text; history/exec/edit become row actions
        // (tl-dt-action) and external_id is the sort face (no HTML comment).
        $out[$odx]['testTitle'] = '';
        $zipper = '';
      break;

      case FORMAT_XLS:
        $out[$odx]['testTitle'] = '';
      break;

      default:
        $out[$odx]['testTitle'] = '<a href="' . $urlSafeString['basehref'] . 
                                  'linkto.php?tprojectPrefix=' . 
                                  $urlSafeString['tprojectPrefix'] . '&item=testcase&id=' . 
                                  urlencode($exec['full_external_id']) .'">';
        $zipper = '</a>';
      break;

    }

    // See IMPORTANT NOTICE/WARNING about XLS generation
    $out[$odx]['testTitle'] .= $exec['full_external_id'] . ':' . 
                               $exec['name'] .$zipper;

    if ($isHtml) {
      $tcActions = array();
      if ($args->addOpAccess) {
        $tcActions = array(
          array('id' => 'history', 'title' => $labels['execution_history'],
                'icon' => 'fa-solid fa-clock-rotate-left',
                'args' => array('tc_id' => $exec['tcase_id'])),
          array('id' => 'exec', 'title' => $labels['execution'],
                'icon' => 'fa-solid fa-play',
                'args' => array('tc_id' => $exec['tcase_id'],
                                'tcversion_id' => $exec['tcversion_id'],
                                'build_id' => $exec['build_id'],
                                'tplan_id' => $args->tplan_id,
                                'platform_id' => $exec['platform_id'])),
          array('id' => 'edit', 'title' => $labels['design'],
                'icon' => 'fa-solid fa-pen-to-square',
                'args' => array('tc_id' => $exec['tcase_id']))
        );
      }
      $out[$odx]['testTitle'] = tlDataTable::cell($out[$odx]['testTitle'],
        sprintf("%010d", $exec['external_id']), null, null, null, null, null,
        count($tcActions) ? $tcActions : null);
    }

    $out[$odx]['testVersion'] =  $exec['tcversion_number'];
    
    switch ($args->format) {
      case FORMAT_XLS:
        $out[$odx]['summary'] =  $exec['summary'];
      break;

      case FORMAT_HTML:
      default:
      break; 
    }

    // Insert order on out is CRITIC, because order is used on buildMatrix
    if($gui->show_platforms) {
      $pName = $nameCache['platform'][$exec['platform_id']];
      $out[$odx]['platformName'] = $isHtml ? htmlspecialchars_decode($pName, ENT_QUOTES) : $pName;
    }

    $bName = $nameCache['build'][$exec['build_id']];
    $out[$odx]['buildName'] = $isHtml ? htmlspecialchars_decode($bName, ENT_QUOTES) : $bName;

    // ------------------------------------------------------------------------
    // verbose user (plain text for HTML cells: tlDataTable escapes it)
    if( $args->type == $statusCode['not_run'] )
    {
      natsort($exec[$userAccessKey]);
      $zux = array();
      foreach ($exec[$userAccessKey] as $vux) 
      {
        if(isset($users,$vux))
        {
           $zux[] = $isHtml ? $users[$vux] : htmlspecialchars($users[$vux]);
        }
        else
        {
          // user id has been disable/deleted
          $zux[] = sprintf($labels['deleted_user'],$vux);
        }
      }
      $out[$odx]['testerName'] = implode(',',$zux);
    }  
    else
    {  
      if($exec[$userAccessKey] == 0 )
      {
        $out[$odx]['testerName'] = $labels['nobody'];
      }
      else
      {
        if(isset($users,$exec[$userAccessKey]))
        {
           $out[$odx]['testerName'] = $isHtml
             ? $users[$exec[$userAccessKey]]
             : htmlspecialchars($users[$exec[$userAccessKey]]);
        }
        else
        {
          // user id has been disable/deleted
          $out[$odx]['testerName'] = sprintf($labels['deleted_user'],$exec[$userAccessKey]);
        }
      }
    }
    if(!$isHtml) {
      $out[$odx]['testerName'] = htmlspecialchars($out[$odx]['testerName']);
    }
    
    // -------------------------------------------------------------------------
    if( $args->type != $statusCode['not_run'] )
    {
      $out[$odx]['localizedTS'] = $exec['execution_ts'];
    }
    $notesText = strip_tags($exec[$notesAccessKey]);
    $out[$odx]['notes'] = $isHtml ? html_entity_decode($notesText, ENT_QUOTES, 'UTF-8') : $notesText;

    if( $args->type != $statusCode['not_run'] )
    {
      if(!is_null($cfSet))
      {
        // Need to document how important is value of second index on  
        // $out[$odx][SECOND INDEX] 
        foreach($cfSet as $cfID => $cfValue)
        {
          if(isset($cfOnExec[$execID][$cfID]) && !is_null($cfOnExec[$execID][$cfID]))
          {  
            $cfHtml = $tcase_mgr->cfield_mgr->string_custom_field_value($cfOnExec[$execID][$cfID],null);
            $out[$odx][$cfID] = $isHtml
              ? html_entity_decode(strip_tags($cfHtml), ENT_QUOTES, 'UTF-8')
              : $cfHtml;
          }  
          else
          {
            $out[$odx][$cfID] = '';
          }  
        }  
      }  

      // ------------------------------------------------------------------------
      // Bug processing. 
      // Remember that bugs are linked to executions NOT test case.
      // When using Platforms a Test Case can have multiple executions
      // (N on each platform).
      // ------------------------------------------------------------------------
      $bugString = '';
      $bugLinks = array();
      if($gui->bugInterfaceOn && $exec['status'] != $statusCode['not_run']) 
      {
        $bugSet = get_bugs_for_exec($db, $its, $exec['executions_id'],array('id','summary'));
        if (count($bugSet) == 0) 
        {
          $gui->without_bugs_counter += 1;
        }

        switch($args->format)
        {
          case FORMAT_XLS:
            // See IMPORTANT NOTICE/WARNING about XLS generation
            foreach($bugSet as $bug) 
            {
              $bugString .= $bug['id'] . ':' . $bug['summary'] . "\r";
            }
          break;  

          case FORMAT_HTML:
            $bugCell = buildStatusBugCell($bugSet);
            $bugString = $bugCell['text'];
            $bugLinks = $bugCell['links'];
          break;

          default:
            foreach($bugSet as $bug) 
            {
              $bugString .= $bug['link_to_bts'] . '<br/>';
            }
          break;
        }
        unset($bugSet);    
      }
      $out[$odx]['bugString'] = ($isHtml && count($bugLinks))
        ? tlDataTable::cell($bugString, null, null, null, null, null, null, null, $bugLinks)
        : $bugString;
    }
    $odx++;
  }
  $gui->dataSet = $out;
  unset($out);
} else {
  $gui->warning_msg = getWarning($args->type,$statusCode);
}  

switch ($args->format) {
  case FORMAT_XLS:
    createSpreadsheet($gui,$args,$args->getSpreadsheetBy,$cfSet);
  break;  

  default:
    $tableOpt = array('status_not_run' => ($args->type == $statusCode['not_run']),
                      'bugInterfaceOn' => $gui->bugInterfaceOn,
                      'format' => $args->format,
                      'show_platforms' => $gui->show_platforms);

    $gui->tableSet[] = buildMatrix($gui->dataSet, $args, $gui->platformSet,
                                   $tableOpt, $cfSet);
  break;
} 

$smarty = new TLSmarty();
$smarty->assign('gui', $gui );
displayReport($tplCfg->template_dir . $tplCfg->default_template, 
              $smarty, $args->format, $gui->mailCfg);


/**
 * 
 *
 */
function init_args(&$dbHandler)
{
  $iParams = array("apikey" => array(tlInputParameter::STRING_N,32,64),
                   "tproject_id" => array(tlInputParameter::INT_N), 
                   "tplan_id" => array(tlInputParameter::INT_N),
                   "format" => array(tlInputParameter::INT_N),
                   "type" => array(tlInputParameter::STRING_N,0,1));

  $args = new stdClass();
  R_PARAMS($iParams,$args);

  $args->getSpreadsheetBy = isset($_REQUEST['sendSpreadSheetByMail_x']) ? 'email' : null;
  if( is_null($args->getSpreadsheetBy) ) {
    $args->getSpreadsheetBy = isset($_REQUEST['exportSpreadSheet_x']) ? 'download' : null;
  }  

  $args->addOpAccess = true;
  if( !is_null($args->apikey) ) {
    $cerbero = new stdClass();
    $cerbero->args = new stdClass();
    $cerbero->args->tproject_id = $args->tproject_id;
    $cerbero->args->tplan_id = $args->tplan_id;
    
    if(strlen($args->apikey) == 32) {
      $cerbero->args->getAccessAttr = true;
      $cerbero->method = 'checkRights';
      $cerbero->redirect_target = "../../login.php?note=logout";
      setUpEnvForRemoteAccess($dbHandler,$args->apikey,$cerbero);
    } else {
      $args->addOpAccess = false;
      $cerbero->method = null;
      setUpEnvForAnonymousAccess($dbHandler,$args->apikey,$cerbero);
    }  
  } else {
    testlinkInitPage($dbHandler,true,false,"checkRights");  
  }
  

  $rCfg = config_get('results');
  $args->statusCode = $rCfg['status_code'];

  $args->user = $_SESSION['currentUser'];
  $args->basehref = $_SESSION['basehref'];
  return $args;
}

/**
 * initializeGui
 *
 */
function initializeGui(&$dbh,&$argsObj)
{
  $tplanMgr = new testplan($dbh);
  $tprojectMgr = new testproject($dbh);

  list($add2args,$guiObj) = initUserEnv($dbh,$argsObj);

  $guiObj->labels = init_labels(
    array('deleted_user' => null, 'design' => null, 
          'execution' => null,'nobody' => null,
          'execution_history' => null,
          'info_only_with_tester_assignment'  => null,
          'th_bugs_not_linked' => null,
          'info_notrun_tc_report' => null,
          'info_xls_report_results_by_status' => null));

  $guiObj->report_context = $guiObj->labels['info_only_with_tester_assignment'];
  $guiObj->info_xls_report = 
    $guiObj->labels['info_xls_report_results_by_status'];
  
  $guiObj->info_msg = '';
  $guiObj->bugs_msg = '';

  $guiObj->tplan_info = $tplanMgr->get_by_id($argsObj->tplan_id);
  $guiObj->tproject_info = $tprojectMgr->get_by_id($argsObj->tproject_id);
  $guiObj->tplan_name = $guiObj->tplan_info['name'];
  $guiObj->tproject_name = $guiObj->tproject_info['name'];


  $guiObj->format = $argsObj->format; 
  $guiObj->tproject_id = $argsObj->tproject_id; 
  $guiObj->tplan_id = $argsObj->tplan_id; 
  $guiObj->apikey = $argsObj->apikey;

  // Count for the Failed Issues whose bugs have to be raised/not linked. 
  $guiObj->without_bugs_counter = 0; 
  $guiObj->dataSet = null;
  $guiObj->title = null;
  $guiObj->type = $argsObj->type;
  $guiObj->warning_msg = '';


  // Implementation based on convention, will use only keys starting with 'list_tc_'
  // see reports.cfg.php
  $reportCfg = config_get('reports_list');

  $lbl_th_bugs_not_linked = lang_get('th_bugs_not_linked');
  $needle = 'list_tc_';
  $nl = strlen($needle);
  foreach( $reportCfg as $key => $val )
  {
    $checkIt = false;
    if( $checkIt = (strpos($key,$needle) !== FALSE) )
    {
      // now get the verbose status
      // list_tc_[verbose_status], example list_tc_not_run
      $verbose_status = substr($key, $nl);

      // if( $verbose_status != 'not_run' || $verbose_status != 'passed' )
      $guiObj->bugs_msg = $lbl_th_bugs_not_linked;
      if( isset($reportCfg[$key]['misc']) )
      {
        if( isset($reportCfg[$key]['misc']['bugs_not_linked']) &&  
            $reportCfg[$key]['misc']['bugs_not_linked'] == false ) 
        {
          $guiObj->bugs_msg = '';
        }  
      }  
    }

    if( $checkIt )
    {  
      if($argsObj->type == $argsObj->statusCode[$verbose_status])
      {
        $guiObj->title = lang_get('list_of_' . $verbose_status);
        break;
      }  
    }
  }    

  if(is_null($guiObj->title))
  {
    tlog('wrong value of GET type');
    exit();
  }

 
  // needed to decode
  $getOpt = array('outputFormat' => 'map');
  $guiObj->platformSet = $tplanMgr->getPlatforms($argsObj->tplan_id,$getOpt);
  if( !($guiObj->show_platforms = !is_null($guiObj->platformSet)) )
  {
    $guiObj->platformSet = array('');
  }

  $guiObj->buildSet = $tplanMgr->get_builds_for_html_options($argsObj->tplan_id);


  $guiObj->its = null;
  $info = $tprojectMgr->get_by_id($argsObj->tproject_id);
  $guiObj->bugInterfaceOn = $info['issue_tracker_enabled'];
  if($info['issue_tracker_enabled'])
  {
    $it_mgr = new tlIssueTracker($dbh);
    $guiObj->its = $it_mgr->getInterfaceObject($argsObj->tproject_id);
    unset($it_mgr);
  }  

  $guiObj->mailCfg = buildMailCfg($guiObj);

  return $guiObj;    

}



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


/**
 * 
 *
 */
function buildMailCfg(&$guiObj)
{
  $labels = array('testplan' => lang_get('testplan'), 'testproject' => lang_get('testproject'));
  $cfg = new stdClass();
  $cfg->cc = ''; 
  $cfg->subject = $guiObj->title . ' : ' . $labels['testproject'] . ' : ' . $guiObj->tproject_name . 
                  ' : ' . $labels['testplan'] . ' : ' . $guiObj->tplan_name;
                   
  return $cfg;
}

/**
 * Builds ext-js rich table to display matrix results
 *
 * @param map dataSet: data to be displayed on matrix
 *
 * return tlDataTable
 *
 */
function buildMatrix($dataSet, &$args, $platforms, $options = array(), $customFieldColumns = null)
{
  $default_options = array('bugInterfaceOn' => false,'show_platforms' => false,
                           'status_not_run' => false,'format' => FORMAT_HTML);
  $options = array_merge($default_options, $options);

  $l18n = init_labels(array('assigned_to' => null,'platform' => null, 'th_date' => null,
                            'th_build' => null));

  $isHtml = ($options['format'] == FORMAT_HTML);
  $columns = array();
  $columns[] = array('title_key' => 'title_test_suite_name', 'width' => 80, 'type' => 'text');
  $columns[] = array('title_key' => 'title_test_case_title', 'width' => 80,
                     'type' => $isHtml ? 'actions' : 'text');
  $columns[] = array('title_key' => 'version', 'width' => 30);
  if ($options['show_platforms'])
  {
    $columns[] = array('title_key' => 'platform', 'width' => 60, 'filter' => 'list', 'filterOptions' => $platforms);
  }
  if( $options['status_not_run'] )
  {
    $columns[] = array('title_key' => 'th_build', 'width' => 35);
    $columns[] = array('title_key' => 'assigned_to', 'width' => 60);
    $columns[] = array('title_key' => 'summary', 'width' => 150, 'type' => 'text');
  }
  else
  {
    $columns[] = array('title_key' => 'th_build', 'width' => 35);
    $columns[] = array('title_key' => 'th_run_by', 'width' => 60);
    $columns[] = array('title_key' => 'th_date', 'width' => 60);
    $columns[] = array('title_key' => 'title_execution_notes', 'width' => 150, 'type' => 'text');

    // 20130325
    if(!is_null($customFieldColumns))
    {
      foreach($customFieldColumns as $id => $def)
      {
        $columns[] = array('title' => $def['label'], 'width' => 60);
      }  
    }  

    if ($options['bugInterfaceOn'])
    {
      $columns[] = array('title_key' => 'th_bugs_id_summary', 'type' => $isHtml ? 'links' : 'text');
    }
  }


  if ($isHtml)
  {
    // IMPORTANT DEVELOPMENT NOTICE
    // columns and dataSet are deeply related this means that inside
    // dataSet order has to be identical that on columns or table will be a disaster
    //
    $matrix = new tlDataTable($columns, $dataSet, 'tl_table_results_by_status');
    
    // not run report: sort by assigned to
    // failed, blocked report: sort by platform (if enabled) else sort by date
    $sort_name = 0;
    if ($options['status_not_run']) 
    {
      $sort_name = $l18n['assigned_to'];
    } 
    else 
    {
      $sort_name = $options['show_platforms'] ? $l18n['platform'] : $l18n['th_date'];
    }
    
    $matrix->setSortByColumnName($sort_name);
    $matrix->setGroupByColumnName($l18n['th_build']);
    $matrix->addCustomBehaviour('actions', array('render' => 'rowActions'));
    $matrix->addCustomBehaviour('links', array('render' => 'links'));
    $matrix->addCustomBehaviour('text', array('render' => 'columnWrap'));
    
    //define table toolbar
    $matrix->showToolbar = true;
    $matrix->toolbarExpandCollapseGroupsButton = true;
    $matrix->toolbarShowAllColumnsButton = true;
  }
  else
  {
    require_once('tlHTMLTable.class.php');
    $matrix = new tlHTMLTable($columns, $dataSet, 'tl_table_results_by_status');
  }
  return $matrix;
}


/**
 * Build the Bugs cell faces from the tracker interface HTML links.
 * Plain text is used for display/sort/filter; anchors become safe links
 * ({href, text, title}) for the 'links' renderer (never raw HTML in a cell).
 *
 * @param array $bugSet rows returned by get_bugs_for_exec()
 * @return array array('text' => string, 'links' => array)
 */
function buildStatusBugCell($bugSet)
{
  $links = array();
  $texts = array();
  foreach ((array)$bugSet as $bug)
  {
    $html = (is_array($bug) && isset($bug['link_to_bts'])) ? $bug['link_to_bts'] : $bug;
    $parsed = parseStatusBugHtml($html);
    if ($parsed['text'] !== '') { $texts[] = $parsed['text']; }
    foreach ($parsed['links'] as $link) { $links[] = $link; }
  }
  return array('text' => implode(' | ', $texts), 'links' => $links);
}

function parseStatusBugHtml($html)
{
  $html = trim((string)$html);
  $out = array('text' => '', 'links' => array());
  if ($html === '') { return $out; }

  $old = libxml_use_internal_errors(true);
  $dom = new DOMDocument();
  $loaded = $dom->loadHTML('<meta http-equiv="Content-Type" content="text/html; charset=utf-8">' .
                           '<div id="tl-bug-cell">' . $html . '</div>');
  libxml_clear_errors();
  libxml_use_internal_errors($old);

  $root = $loaded ? $dom->getElementById('tl-bug-cell') : null;
  if (!$root) {
    $out['text'] = trim(preg_replace('/\s+/', ' ', strip_tags($html)));
    return $out;
  }

  $out['text'] = trim(preg_replace('/\s+/', ' ', $root->textContent));
  foreach ($root->getElementsByTagName('a') as $a) {
    $href = trim($a->getAttribute('href'));
    if ($href === '') { continue; }
    $parts = parse_url($href);
    $scheme = isset($parts['scheme']) ? strtolower($parts['scheme']) : '';
    if ($scheme !== '' && $scheme !== 'http' && $scheme !== 'https') { continue; }
    $label = trim(preg_replace('/\s+/', ' ', $a->textContent));
    if ($label === '') { $label = $href; }
    $link = array('href' => $href, 'text' => $label);
    $title = trim($a->getAttribute('title'));
    if ($title !== '') { $link['title'] = $title; }
    $out['links'][] = $link;
  }
  return $out;
}


/**
 *
 */
function initNameCache($guiObj)
{
  $safeItems = array('build' => null, 'platform' => null);

  foreach($guiObj->buildSet as $id => $name)
  {
    $safeItems['build'][$id] = htmlspecialchars($name);  
  }

  if($guiObj->show_platforms)
  {
    foreach($guiObj->platformSet as $id => $name)
    {
      $safeItems['platform'][$id] = htmlspecialchars($name);  
    }
  }  
  
  return $safeItems;
}

/**
 *
 */
function getWarning($targetStatus,$statusCfg)
{
  $msg = ''; 
  $key2check = array('not_run','failed','blocked');
  foreach($key2check as $statusVerbose)
  {
    if( $targetStatus == $statusCfg[$statusVerbose] )
    {         
      $msg = lang_get('no_' . $statusVerbose . '_with_tester');
      break;
    }
  }
  return $msg;
} 

/**
 *
 */
function createSpreadsheet($gui,$args,$media,$customFieldColumns=null)
{
  $lbl = initLblSpreadsheet();
  $cellRange = range('A','Z');
  $style = initStyleSpreadsheet();

  $objPHPExcel = new Spreadsheet();
  $lines2write = xlsStepOne($objPHPExcel,$style,$lbl,$gui);

  // Step 2
  // data is organized with following columns$dataHeader[]
  // Test suite
  // Test case
  // Version
  // Test case summary
  // [Platform]
  // Build
  // Tester
  // Date 
  // Execution notes
  // [Custom Field ENABLED ON EXEC 1]
  // [Custom Field ENABLED ON EXEC 1]
  // [Custom Field ENABLED ON EXEC 1]
  // [bugString]   only if bugtracking integration exists for this test project

  // This is HOW gui->dataSet is organized
  // THIS IS CRITIC ??
  //
  // suiteName   Issue Tracker Management
  // testTitle   PTRJ-76:Create issue tracker - no conflict
  // testVersion   1
  // bla,bla,bla,....
  // [platformName]
  // buildName   1.0
  // testerName  admin
  // localizedTS   2013-03-28 20:15:06
  // notes   [empty string]
  // bugString   [empty string]  

  //
  $dataHeader = 
    array($lbl['title_test_suite_name'],$lbl['title_test_case_title'],
          $lbl['version'],$lbl['summary']);

  if( $showPlatforms = ( property_exists($gui,'platformSet') && !is_null($gui->platformSet) && 
                         !isset($gui->platformSet[0])) ) {
    $dataHeader[] = $lbl['platform'];
  }

  $dataHeader[] = $lbl['build'];

  if ($gui->notRunReport) {
    $dataHeader[] = $lbl['assigned_to'];
    $dataHeader[] = $lbl['summary'];
  } else {
    $dataHeader[] = $lbl['th_run_by'];
    $dataHeader[] = $lbl['th_date'];
    $dataHeader[] = $lbl['title_execution_notes'];
  }


  if(!is_null($customFieldColumns)) {
    foreach($customFieldColumns as $id => $def) {
      $dataHeader[] = $def['label'];
    }  
  }  

  // ATTENTION logic regarding NOT RUN IS MISSING
  // For not run this column and also columns regarding CF on exec are not displayed
  if( $gui->bugInterfaceOn && !$gui->notRunReport) {
    $dataHeader[] = $lbl['th_bugs_id_summary'];
  }  

  $startingRow = count($lines2write) + 2; // MAGIC
  $cellArea = "A{$startingRow}:";
  foreach($dataHeader as $zdx => $field) {
    $cellID = $cellRange[$zdx] . $startingRow; 
    $objPHPExcel->setActiveSheetIndex(0)->setCellValue($cellID, $field);
    $cellAreaEnd = $cellRange[$zdx];
  }
  $cellArea .= "{$cellAreaEnd}{$startingRow}";
  $objPHPExcel->getActiveSheet()->getStyle($cellArea)
              ->applyFromArray($style['DataHeader']);  

  // Now process data  
  $startingRow++;
  if( is_null($gui->dataSet) ) {
    // Zero executions for the selected status: nothing to write. Answer the
    // GUI with a readable message instead of a count(null) TypeError (PHP8).
    // Note: spreadsheetMailJsonResponse() reads $op->status_ok / $op->msg
    // (object props), so this must be a stdClass, not an array.
    $op = new stdClass();
    $op->status_ok = false;
    $op->msg = lang_get('no_spreadsheet_data');
    spreadsheetMailJsonResponse($op);
    exit();
  }
  $qta_loops = count($gui->dataSet);
  for ($idx = 0; $idx < $qta_loops; $idx++) {
    $line2write = $gui->dataSet[$idx];
    $colCounter = 0; 
    foreach($gui->dataSet[$idx] as $ldx => $field) {
      if( $ldx != 'bugString' || ($ldx == 'bugString' && $gui->bugInterfaceOn) )
      {  
        $cellID = $cellRange[$colCounter] . $startingRow; 
        $objPHPExcel->setActiveSheetIndex(0)->setCellValue($cellID, html_entity_decode($field) );
        $colCounter++;
      }
      
      // May be same processing can be applied to execution otes
      if(($ldx == 'bugString' && $gui->bugInterfaceOn)) {
        // To manage new line
        // http://stackoverflow.com/questions/5960242/how-to-make-new-lines-in-a-cell-using-phpexcel
        // http://stackoverflow.com/questions/6054444/how-to-set-auto-height-in-phpexcel
        $objPHPExcel->setActiveSheetIndex(0)->getStyle($cellID)->getAlignment()->setWrapText(true);  
      }  
    }
    $cellEnd = $cellRange[$colCounter-1] . $startingRow;
    $startingRow++;
  }
  
  // Final step
  $objPHPExcel->setActiveSheetIndex(0);
  
  $xlsType = 'Xls';                               
  $objWriter = IOFactory::createWriter($objPHPExcel, $xlsType);
  
  $tmpfname = tempnam(config_get('temp_dir'),"resultsByStatus.tmp");
  $objWriter->save($tmpfname);

  if($args->getSpreadsheetBy == 'email') {
    spreadsheetMailSendAndRespond($gui, $args, $tmpfname, 'resultsByStatus_');
  } else {
    downloadXls($tmpfname,$xlsType,$gui,'resultsByStatus_');
  } 
}


/**
 *
 */
function getMetrics(&$dbh,&$args,&$gui)
{
  $resultsCfg = config_get('results');
  $statusCode = $resultsCfg['status_code'];
  $metricsMgr = new tlTestPlanMetrics($dbh);

  if( $args->type == $statusCode['not_run'] ) {
    $opt = array('output' => 'array');
    if ($args->format == FORMAT_XLS) {
      $opt['add2fields'] = 'TCV.summary';
    }

    $met = $metricsMgr->getNotRunWithTesterAssigned($args->tplan_id,null,$opt);
 
    $gui->notRunReport = true;
    $gui->info_msg = $gui->labels['info_notrun_tc_report'];
    $gui->notesAccessKey = 'summary';
    $gui->userAccessKey = 'user_id';
  } else {
    $opt = array('output' => 'mapByExecID', 
                 'getOnlyAssigned' => true);
    if ($args->format == FORMAT_XLS) {
      $opt['add2fields'] = 'TCV.summary';
    }

    $met = $metricsMgr->getExecutionsByStatus($args->tplan_id,$args->type,null,$opt);

    $gui->notRunReport = false;
    $gui->info_msg = lang_get('info_' . $resultsCfg['code_status'][$args->type] .'_tc_report');
    
    $gui->notesAccessKey = 'execution_notes';
    $gui->userAccessKey='tester_id';
  } 

  return $met; 
}

/**
 *
 */
function initLblSpreadsheet()
{
  $lbl = init_labels(array('title_test_suite_name' => null,'platform' => null,'build' => null,'th_bugs_id_summary' => null,
                           'title_test_case_title' => null,'version'  => null,
                           'testproject' => null,'generated_by_TestLink_on' => null,'testplan' => null,
                           'title_execution_notes' => null, 'th_date' => null, 'th_run_by' => null,
                           'assigned_to' => null,'summary' => null));
  return $lbl;  
}

/**
 *
 */
function initStyleSpreadsheet()
{
  $sty = array();
  $sty['ReportContext'] = array('font' => array('bold' => true));
  $sty['DataHeader'] = array('font' => array('bold' => true),
                           'borders' => array('outline' => array('borderStyle' => Border::BORDER_MEDIUM),
                                              'vertical' => array('borderStyle' => Border::BORDER_THIN)),
                           'fill' => array('fillType' => Fill::FILL_SOLID,
                                           'startColor' => array( 'argb' => 'FF9999FF'))
                           );

  return $sty;
}

/**
 *
 */
function xlsStepOne($oj,$style,$lbl,$gui)
{

  $dummy = '';
  $lines2write = array(array($gui->title,''),
                       array($lbl['testproject'],$gui->tproject_name),
                       array($lbl['testplan'],$gui->tplan_name),
                       array($lbl['generated_by_TestLink_on'],
                             localize_dateOrTimeStamp(null,$dummy,'timestamp_format',time())),
                       array($gui->report_context,''));

  $cellArea = "A1:"; 
  foreach($lines2write as $zdx => $fields)
  {
    $cdx = $zdx+1;
    $oj->setActiveSheetIndex(0)->setCellValue("A{$cdx}", current($fields))
       ->setCellValue("B{$cdx}", end($fields));
  }
  $cellArea .= "A{$cdx}";
  $oj->getActiveSheet()->getStyle($cellArea)
     ->applyFromArray($style['ReportContext']); 

  return $lines2write;
}

