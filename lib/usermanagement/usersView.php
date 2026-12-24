<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * Shows all users
 *
 * @package     TestLink
 * @author      Francisco Mancardi
 * @copyright   2012,2020 TestLink community 
 * @filesource  usersViewNew.php
 * @link        http://www.testlink.org/
 *
 * 
 */
require_once("../../config.inc.php");            
require_once('dttable.class.php');
require_once("users.inc.php");
testlinkInitPage($db,false,false,"checkRights");

$smarty = new TLSmarty();


list($args,$gui) = initEnv($db);

switch ($args->operation) {
	case 'disable':
		// user cannot disable => inactivate itself
		if ($args->user_id != $args->currentUserID) {
			$user = new tlUser($args->user_id);
			$gui->result = $user->readFromDB($db);
			if ($gui->result >= tl::OK) {
				$gui->result = $user->setActive($db,0);
				if ($gui->result >= tl::OK) {
					logAuditEvent(TLS("audit_user_disabled",$user->login),"DISABLE",$args->user_id,"users");
					$gui->user_feedback = sprintf(lang_get('user_disabled'),$user->login);
				}
			}
		}

		if ($gui->result != tl::OK) {
			$gui->user_feedback = lang_get('error_user_not_disabled');
    }
	break;
		
	default:
	break;
}

$gui->images = $smarty->getImages();
$gui->matrix = getAllUsersForGrid($db);
$gui->tableSet[] = buildMatrix($gui, $args, $args->currentUserID);

$tplCfg = templateConfiguration();
$smarty->assign('gui',$gui);
$smarty->display($tplCfg->tpl);


/**
 *
 */
function initEnv(&$dbHandler)
{
  $_REQUEST=strings_stripSlashes($_REQUEST);

  $iParams = array("operation" => 
                     array(tlInputParameter::STRING_N,0,50),
                   "user" => array(tlInputParameter::INT_N));
  
  $pParams = R_PARAMS($iParams);
  list($args,$env) = initContext();

  $args->operation = $pParams["operation"];
  $args->user_id = $pParams['user'];
  
  $args->currentUser = $_SESSION['currentUser'];
  $args->currentUserID = $_SESSION['currentUser']->dbID;
  $args->basehref =  $_SESSION['basehref'];
  

  list($add2args,$gui) = initUserEnv($dbHandler,$args);
  $gui->grants = getGrantsForUserMgmt($dbHandler,$args->currentUser);
  $gui->main_title = lang_get('title_user_mgmt');
  $gui->result = null;
  $gui->action = null;
  $gui->user_feedback = '';
  $gui->update_title_bar = 0;
  $gui->reload = 0;

  $gui->basehref = $args->basehref; 

  $gui->highlight = initialize_tabsmenu();
  $gui->highlight->view_users = 1;

  return array($args,$gui);
}

/*
  function: getRoleColourCfg
            using configuration parameter ($g_role_colour)
            creates a map with following structure:
            key: role name
            value: colour

            If name is not defined on $g_role_colour (this normally
            happens for user defined roles), will be added with '' as colour (means default colour).

  args: db: reference to db object

  returns: map

*/
function getRoleColourCfg(&$db)
{
  $role_colour = config_get('role_colour');
  $roles = tlRole::getAll($db,null,null,null,tlRole::TLOBJ_O_GET_DETAIL_MINIMUM);
  unset($roles[TL_ROLES_UNDEFINED]);
  foreach($roles as $roleObj)
  {
    if(!isset($role_colour[$roleObj->name]))
    {
      $role_colour[$roleObj->name] = '';
    }
  }
  return $role_colour;
}


function buildMatrix(&$guiObj,&$argsObj,$currentUserID)
{
  // Column order matters: it is the query order of getAllUsersForGrid(). The trailing
  // hidden columns are not visible but stay in the row data (the disable action needs
  // user_id / login / is_special; the per-row class needs role_id).
  $columns = array(array('title_key' => 'th_login', 'col_id' => 'handle', 'width' => 100, 'type' => 'links'),
                   array('title_key' => 'th_first_name', 'width' => 150),
                   array('title_key' => 'th_last_name', 'width' => 150),
                   array('title_key' => 'th_email', 'width' => 150),
                   array('title_key' => 'th_role', 'width' => 150),
                   array('title_key' => 'th_locale', 'width' => 150),
                   array('title_key' => 'th_active', 'type' => 'oneZeroImage', 'width' => 50),
                   array('title_key' => 'expiration_date', 'width' => 50),
                   array('title' => '', 'type' => 'disableUser', 'width' => 50,
                       'hideable' => false, 'filter' => false),
                   array('hidden' => true, 'title' => 'hidden_role_id', 'col_id' => 'role_id'),
                   array('hidden' => true, 'title' => 'hidden_user_id', 'col_id' => 'user_id'),
                   array('hidden' => true, 'title' => 'hidden_login', 'col_id' => 'login'),
                   array('hidden' => true, 'title' => 'hidden_is_special', 'col_id' => 'is_special'));

  $rows = array();
  foreach ($guiObj->matrix as $u)
  {
    // the login is a safe link to the edit screen (replaces the Ext <a> markup). The
    // whole login is the anchor text, so sorting by this column sorts by login.
    $login = tlDataTable::cell($u['login'], null, null, null, null, null, null, null,
                               array(array('href' => $argsObj->basehref .
                                           'lib/usermanagement/usersEdit.php?doAction=edit&' .
                                           'loginJustToFixSort=' . urlencode($u['login']) .
                                           '&user_id=' . $u['user_id'],
                                           'text' => $u['login'])));

    // the disable action is a real button (checkAction renderer), never a javascript:
    // URL. user_id / login / is_special travel in the args; the rights check stays in
    // PHP (operation='disable' above) and a user can never disable himself.
    // the disable icon: trash for a normal user, tongue for a demo-mode (special)
    // user - the same two icons the old Ext action column drew.
    $disableIcon = $u['is_special'] ? 'fa-solid fa-face-tongue' : 'fa-solid fa-trash';
    $disableTitle = $u['is_special'] ? lang_get('demo_special_user') : lang_get('alt_disable_user');
    $disable = tlDataTable::cell('', null, null, null, null, null, null,
                                 array(array('id' => 'disableUser',
                                             'icon' => $disableIcon,
                                             'cssClass' => ($u['is_special'] ? 'tl-dt-user-special' : 'tl-dt-user-normal'),
                                             'title' => $disableTitle,
                                             'args' => array('user_id' => $u['user_id'],
                                                             'login' => $u['login'],
                                                             'is_special' => $u['is_special'],
                                                             'can_self' => ($currentUserID != $u['user_id'] ? 1 : 0)))));

    $rows[] = array($login,
                    $u['first'],
                    $u['last'],
                    $u['email'],
                    $u['description'],
                    $u['locale'],
                    $u['active'],
                    $u['expiration_date'],
                    $disable,
                    $u['role_id'],
                    $u['user_id'],
                    $u['login'],
                    $u['is_special']);
  }

  $matrix = new tlDataTable($columns, $rows, 'tl_users_list');

  // color a row by its role (the old Ext getRowClass -> 'roleCode' . role_id).
  // $rowClass is called with the raw row (numeric cell order, see buildContent), so the
  // role id is addressed by column index - the hidden role column (col_id 'role_id').
  $roleIdx = null;
  foreach ($columns as $ci => $col) { if (($col['col_id'] ?? null) === 'role_id') { $roleIdx = $ci; break; } }
  $matrix->rowClass = function ($row) use ($roleIdx) {
    return 'roleCode' . (is_int($roleIdx) && isset($row[$roleIdx]) ? $row[$roleIdx] : '');
  };

  // the three custom column types: the th_active check image ('oneZeroImage'
  // renderer, reads maps.checked_img), the login edit link ('links') and the
  // disable icon button ('rowActions' -> 'tl-dt-action' event, handled in the tpl).
  $matrix->addCustomBehaviour('oneZeroImage', array('render' => 'oneZeroImage'));
  $matrix->addCustomBehaviour('links', array('render' => 'links'));
  $matrix->addCustomBehaviour('disableUser', array('render' => 'rowActions'));
  $matrix->maps['checked_img'] = $guiObj->images['checked'];

  $matrix->allowMultiSort = false;
  $matrix->sortDirection = 'DESC';
  $matrix->showToolbar = true;
  $matrix->toolbarShowAllColumnsButton = true;

  return $matrix;
}


/**
 * check function for tlInputParameter user_order_by
 *
 */
function checkUserOrderBy($input)
{
	$domain = array_flip(array('order_by_role','order_by_login'));
	
	$status_ok = isset($domain[$input]) ? true : false;
	return $status_ok;
}

/**
 *
 */
function getAllUsersForGrid(&$dbHandler)
{
  $tables = tlObject::getDBTables(array('users','roles'));
  
  // Column extraction order is CRITIC for correct behaviour of Ext-JS
  $sql = " SELECT '' AS handle,U.first,U.last,U.email,R.description," .
         " U.locale,U.active,U.expiration_date," .
         " /* this columns will not visible on GUI */ " .
         " '' AS place_holder,R.id AS role_id,U.id AS user_id,U.login, 0 AS is_special " . 
         " FROM {$tables['users']} U " .
         " JOIN {$tables['roles']} R ON U.role_id = R.id  ORDER BY U.login ";

  $users = $dbHandler->get_recordset($sql);

  // localize the expiration date (no htmlentities: tlDataTable escapes the cell
  // text in the browser, so the role description's '<' stays readable)
  $loop2do = count($users);
  $dummy = '';
  for($idx=0; $idx < $loop2do; $idx++)
  {

    // localize dates
    $ed = trim($users[$idx]['expiration_date']);
    if($ed != '')
    {
      $users[$idx]['expiration_date'] = 
        localize_dateOrTimeStamp(null,$dummy,'date_format',$ed);
    }  
  }  


  // Still need to understand why, but with MSSQL we use on ADODB 
  // fetch mode = ADODB_FETCH_BOTH, this generates numeric AND literal keys
  // on row maps => for each column on result set we get to elements on row map.
  // example 0,handle,1,first, and so on.
  // This drives crazy EXT-JS grid 
  if(!is_null($users) && $dbHandler->dbType == 'mssql')
  {
    $clean = array();
    foreach($users as $row)
    {
      $cr = array();
      $elem = array_keys($row);
      foreach($elem as $accessKey)
      {
        if(!is_numeric($accessKey))
        {
          $cr[$accessKey] = $row[$accessKey];
        }
      }
      $clean[] = $cr;
    }
    $users = $clean;
  }
 
	if( config_get('demoMode') )
	{
  	$loop2do = count($users);
	  $specialK = array_flip((array)config_get('demoSpecialUsers'));
  	for($idx=0; $idx < $loop2do; $idx++)
	  {
		  $users[$idx]['is_special'] = isset($specialK[$users[$idx]['login']]) ? 1 : 0;
	  }
  }

  return $users;
}



function checkRights(&$db,&$user)
{
	return $user->hasRight($db,'mgt_users');
}