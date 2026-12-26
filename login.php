<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * Login page with configuratin checking and authorization
 *
 * @filesource  login.php
 * @package     TestLink
 * @author      Martin Havlat
 * @copyright   2006,2020 TestLink community 
 * @link        http://www.testlink.org
 * 
 **/

/**
 * Architecture Notes
 *
 * Cookie is used get the latest test project used by user. 
 *
 **/

require_once('config.inc.php');
require_once('common.php');
require_once('oauth_api.php');
require_once('doAuthorize.php');

require_once('configCheck.php');
checkConfiguration();

$templateCfg = templateConfiguration();
$doRenderLoginScreen = false;
$doAuthPostProcess = false;

doDBConnect($db, database::ONERROREXIT);
$args = init_args();
$gui = init_gui($db,$args);


// if these checks fail => we will redirect to login screen with some message
doBlockingChecks($db,$gui);

switch($args->action) 
{
  case 'doLogin':
  case 'ajaxlogin':
    doSessionStart(true);
     
    // When doing ajax login we need to skip control regarding session already open
    // that we use when doing normal login.
    // If we do not proceed this way we will enter an infinite loop
    $options = new stdClass();
    $options->doSessionExistsCheck = ($args->action =='doLogin');
    $op = doAuthorize($db,$args->login,$args->pwd,$options);
    $doAuthPostProcess = true;
    $gui->draw = true;
  break;

  case 'ajaxcheck':
    processAjaxCheck($db);
  break;


  case 'oauth':
    doSessionStart();
    $oauthError = '';
    $oauthCfg = null;
    $oauthName = $args->oauth_name;

    if (!is_string($oauthName) || $oauthName === '') {
      $oauthError = 'Invalid OAuth provider.';
    } else if ($args->oauth_code === null || $args->oauth_code === '') {
      $oauthError = 'OAuth authentication failed.';
    } else {
      $oauthCfg = getOAuthProviderCfg($oauthName, true);
      if ($oauthCfg === null) {
        $oauthError = 'Invalid OAuth provider.';
      }
    }

    if ($oauthError === '') {
      $stateOK = oauth_validate_state($args->oauth_state, $oauthName);
      oauth_state_clear();
      if (!$stateOK) {
        $oauthError = 'Invalid OAuth state. Please try again.';
      }
    } else {
      oauth_state_clear();
    }

    if ($oauthError === '') {
      $providerFile = __DIR__ . '/lib/functions/oauth_providers/' . $oauthName . '.php';
      if (!is_file($providerFile)) {
        $oauthError = 'Invalid OAuth provider.';
      } else {
        require_once($providerFile);
        if (!function_exists('oauth_get_token')) {
          $oauthError = 'OAuth authentication failed.';
        } else {
          $user_token = oauth_get_token($oauthCfg, $args->oauth_code);
          if (is_object($user_token)
              && isset($user_token->status['status'])
              && $user_token->status['status'] == tl::OK
              && isset($user_token->options)
              && is_object($user_token->options)
              && !empty($user_token->options->user)) {
            doSessionStart(true);
            if (!property_exists($user_token->options, 'doSessionExistsCheck')) {
              $user_token->options->doSessionExistsCheck = false;
            }
            $op = doAuthorize($db,$user_token->options->user,'oauth',$user_token->options);
            $doAuthPostProcess = true;
            $gui->draw = true;
          } else {
            $oauthError = (is_object($user_token)
              && isset($user_token->status['msg'])
              && is_string($user_token->status['msg'])
              && $user_token->status['msg'] !== '')
              ? $user_token->status['msg'] : 'OAuth authentication failed.';
          }
        }
      }
    }

    if ($oauthError !== '') {
      $gui->note = $oauthError;
      $gui->draw = true;
      $doRenderLoginScreen = true;
    }
  break;

  case 'loginform':
    $doRenderLoginScreen = true;
    $gui->draw = true;
    $op = null;

    // unfortunatelly we use $args->note in order to do some logic.
    if( ($args->note=trim($args->note)) == "" )
    {
      if( $gui->authCfg['SSO_enabled'] )
      {
        doSessionStart(true);
        $doAuthPostProcess = true;
        
        switch ($gui->authCfg['SSO_method']) 
        {
          case 'CLIENT_CERTIFICATE':
            $op = doSSOClientCertificate($db,$_SERVER,$gui->authCfg);
          break;
          
          case 'WEBSERVER_VAR':
            //DEBUGsyslogOnCloud('Trying to execute SSO using SAML');
            $op = doSSOWebServerVar($db,$gui->authCfg);
          break;
        }
      }
    }
  break;
}

if( $doAuthPostProcess ) 
{
  list($doRenderLoginScreen,$gui->note) = authorizePostProcessing($db,$args,$op);
}

if( $doRenderLoginScreen ) 
{
  renderLoginScreen($gui);
}

/**
 * 
 *
 */
function init_args()
{
  $pwdInputLen = config_get('loginPagePasswordMaxLenght');

  // 2010904 - eloff - Why is req and reqURI parameters to the login?
  $iParams = array("note" => array(tlInputParameter::STRING_N,0,255),
                   "tl_login" => array(tlInputParameter::STRING_N,0,100),
                   "tl_password" => array(tlInputParameter::STRING_N,0,$pwdInputLen),
                   "req" => array(tlInputParameter::STRING_N,0,4000),
                   "reqURI" => array(tlInputParameter::STRING_N,0,4000),
                   "action" => array(tlInputParameter::STRING_N,0, 10),
                   "destination" => array(tlInputParameter::STRING_N, 0, 255),
                   "loginform_token" => array(tlInputParameter::STRING_N, 0, 255),
                   "viewer" => array(tlInputParameter::STRING_N, 0, 3),
                   "oauth" => array(tlInputParameter::STRING_N,0,100),
                   "code" => array(tlInputParameter::STRING_N, 0, 4000),
                   "state" => array(tlInputParameter::STRING_N, 0, 100),
                  );
  $pParams = R_PARAMS($iParams);

  $args = new stdClass();
  $args->note = $pParams['note'];
  $args->login = $pParams['tl_login'];

  $args->pwd = $pParams['tl_password'];
  $args->ssodisable = getSSODisable();
  $args->reqURI = urlencode($pParams['req']);
  $args->preqURI = urlencode($pParams['reqURI']);
  $args->destination = urldecode($pParams['destination']);
  $args->loginform_token = urldecode($pParams['loginform_token']);

  $args->viewer = $pParams['viewer']; 
  $args->oauth_name = null;
  $args->oauth_code = null;
  $args->oauth_state = null;

  $oauthParam = trim((string)$pParams['oauth']);
  $oauthCode = trim((string)$pParams['code']);
  $oauthState = trim((string)$pParams['state']);
  $oauthStateProvider = '';
  if ($oauthState !== '' && strpos($oauthState, '$$$') !== false) {
    $stateParts = explode('$$$', $oauthState, 2);
    $oauthStateProvider = $stateParts[0];
  }

  $k2c = array('ajaxcheck' => 'do','ajaxlogin' => 'do');
  if (isset($k2c[$pParams['action']])) 
  {
    $args->action = $pParams['action'];
  } 
  else if (!is_null($args->login)) 
  {
    $args->action = 'doLogin';
  } 
  else if ($oauthParam !== '')
  {
    $args->action = 'oauth';
    $args->oauth_name = $oauthParam;
    $args->oauth_code = $oauthCode;
    $args->oauth_state = $oauthState;
  }
  else if ($oauthCode !== '' && $oauthStateProvider !== '')
  {
    $args->action = 'oauth';
    $args->oauth_name = $oauthStateProvider;
    $args->oauth_code = $oauthCode;
    $args->oauth_state = $oauthState;
  }
  else
  {
    $args->action = 'loginform';
  }

  if ($args->action === 'oauth') {
    $args->oauth_name = validateOauth($args->oauth_name);
  }
  return $args;
}

/**
 * Resolve and whitelist an OAuth provider against enabled configuration.
 *
 * @param string $name
 * @return string|null canonical lowercase provider name, or null when invalid
 */
function validateOauth($name)
{
  $name = trim((string)$name);
  if ($name === '') {
    return null;
  }

  $oauthCfg = getOAuthProviderCfg($name, true);
  if ($oauthCfg === null) {
    return null;
  }

  $canonical = oauth_provider_name($oauthCfg);
  if ($canonical === '' || !in_array($canonical, oauth_supported_providers(), true)) {
    return null;
  }

  return $canonical;
}

/**
 * 
 *
 */
function init_gui(&$db,$args)
{
  $gui = new stdClass();
  $gui->viewer = $args->viewer;

  $secCfg = config_get('config_check_warning_frequence');
  $gui->securityNotes = '';
  if( (strcmp($secCfg, 'ALWAYS') == 0) || 
      (strcmp($secCfg, 'ONCE_FOR_SESSION') == 0 && !isset($_SESSION['getSecurityNotesDone'])) )
  {
    $_SESSION['getSecurityNotesDone'] = 1;
    $gui->securityNotes = getSecurityNotes($db);
  }  

  $gui->authCfg = config_get('authentication');
  $gui->user_self_signup = config_get('user_self_signup');

  // Oauth buttons
  $oau = config_get('OAuthServers');
  $gui->oauth = array();
  if (is_array($oau)) {
    foreach ($oau as $oauth_prov) {
      if (!is_array($oauth_prov) || empty($oauth_prov['oauth_enabled'])) {
        continue;
      }
      $name = oauth_provider_name($oauth_prov);
      if ($name === '' || !in_array($name, oauth_supported_providers(), true)) {
        continue;
      }
      $link = oauth_link($oauth_prov);
      if ($link === '') {
        continue;
      }
      $gui->oauth[$name] = new stdClass();
      $gui->oauth[$name]->name = ucfirst($name);
      $gui->oauth[$name]->link = $link;
      $gui->oauth[$name]->icon = $name . '.png';
    }
  }

  $gui->external_password_mgmt = false;
  $domain = $gui->authCfg['domain'];
  $mm = $gui->authCfg['method'];
  if( isset($domain[$mm]) ) {
    $ac = $domain[$mm];
    $gui->external_password_mgmt = !$ac['allowPasswordManagement'];
  }  

  $gui->login_disabled = (('LDAP' == $gui->authCfg['method']) && !checkForLDAPExtension()) ? 1 : 0;

  switch($args->note) {
    case 'expired':
      if(!isset($_SESSION)) {
        session_start();
      }
      session_unset();
      session_destroy();
      $gui->note = lang_get('session_expired');
      $gui->reqURI = null;
    break;
        
    case 'first':
      $gui->note = lang_get('your_first_login');
      $gui->reqURI = null;
    break;
        
    case 'lost':
      $gui->note = lang_get('passwd_lost');
      $gui->reqURI = null;
    break;
        
    default:
      $gui->note = '';
    break;
  }

  $gui->ssodisable = 0;
  if(property_exists($args,'ssodisable')) {
    $gui->ssodisable = $args->ssodisable;
  }  

  $gui->reqURI = $args->reqURI ? $args->reqURI : $args->preqURI;
  $gui->destination = $args->destination;
  $gui->pwdInputMaxLenght = config_get('loginPagePasswordMaxLenght');
  

  return $gui;
}


/**
 * doBlockingChecks
 *
 * wrong Schema version will BLOCK ANY login action
 *
 * @param &$dbHandler DataBase Handler
 * @param &$guiObj some gui elements that will be used to give feedback
 *  
 */
function doBlockingChecks(&$dbHandler,&$guiObj)
{
  $op = checkSchemaVersion($dbHandler);
  if( $op['status'] < tl::OK ) 
  {
    // Houston we have a problem
    // This check to kill session was added to avoid following situation
    // TestLink 1.9.5 installed
    // Install TestLink 1.9.6 in another folder, pointing to same OLD DB
    // you logged in TL 1.9.5 => session is created
    // you try to login to 1.9.6, you get the Update DB Schema message but
    // anyway because a LIVE AND VALID session you are allowed to login => BAD
    if(isset($op['kill_session']) && $op['kill_session'])
    {
      session_unset();
      session_destroy();
    } 

    $guiObj->draw = false;
    $guiObj->note = $op['msg'];
    renderLoginScreen($guiObj);
    die();
  }
}


/**
 * renderLoginScreen
 * simple piece of code used to clean up code layout
 * 
 * @global  $g_tlLogger
 * @param stdClassObject $guiObj
 */
function renderLoginScreen($guiObj)
{
  global $g_tlLogger; 
  $templateCfg = templateConfiguration();
  $logPeriodToDelete = config_get('removeEventsOlderThan');
  $g_tlLogger->deleteEventsFor(null, strtotime("-{$logPeriodToDelete} days UTC"));
  
  $smarty = new TLSmarty();
  $algo = config_get('gui')->loginImageAlgorithm;
  $guiObj->loginBackgroundImg = $smarty->getLoginBackgroundImg($algo);
  // AdminLTE 4 migration (Phase 3): the adminlte4 login template only needs
  // the background file name (it rebuilds a web-relative URL). Compute it in
  // PHP because this Smarty build has no 'last' modifier.
  $loginBgName = basename(str_replace('\\', '/', trim((string)$guiObj->loginBackgroundImg)));
  // The configured algorithm may be a legacy Unsplash URL rather than a file;
  // basename would then yield a non-file string (e.g. "?water,rock") and the
  // web URL would 404. Use the image only when a matching file exists,
  // otherwise leave it empty (the card falls back to its background color).
  if ($loginBgName === '' || strpos($loginBgName, '?') !== false
      || strpos($loginBgName, '/') !== false
      || !is_file($smarty->dashioHome . 'images/login-background/' . $loginBgName)) {
    $loginBgName = '';
  }
  $guiObj->loginBgName = $loginBgName;
  $smarty->assign('gui', $guiObj);

  // $tpl = str_replace('.php','.tpl',basename($_SERVER['SCRIPT_NAME']));
  // $tpl = 'login/login-model-marcobiedermann.tpl';
  // Dashio is retired (Phase 7): the login template is the AdminLTE 4 auth
  // page (same form fields / POST target as the original).
  $tpl = '../adminlte4/login/login-adminlte4.tpl';
  $smarty->display($tpl);
}






/**
 * @param object $dbH DataBase Handle
 * @param stdClassObject $argsObj
 * @param hash $op
 */
function authorizePostProcessing($dbH,$argsObj,$op) {
  $note = null;
  $renderLoginScreen = false;
  if ($op['status'] == tl::OK) {
    // Login successful, redirect to destination
    logAuditEvent(TLS("audit_login_succeeded",$argsObj->login,
                  $_SERVER['REMOTE_ADDR']),"LOGIN",$_SESSION['currentUser']->dbID,"users");
    
    if ($argsObj->action == 'ajaxlogin') {
      echo json_encode(array('success' => true));
    } 
    else {
      // If destination param is set redirect to given page ...
      if (!empty($argsObj->destination) && 
          preg_match("/linkto.php/", $argsObj->destination)) {
        redirect($argsObj->destination);
      }
      else {
        // ... or show main page
        $_SESSION['viewer'] = $argsObj->viewer;
        $ad = $argsObj->ssodisable ? '&ssodisable=1' : '';
        $ad .= ($argsObj->preqURI ? "&reqURI=" . urlencode($argsObj->preqURI) :"");

        // Get memory from cookie
        $tproject_id = 0;
        $ckCfg = config_get('cookie');    
        $ckObj = new stdClass();
        $ckObj->name = $ckCfg->testProjectMemory . $_SESSION['userID'];
  
        if (isset($_COOKIE[$ckObj->name])) {
          $tproject_id = intval($_COOKIE[$ckObj->name]);
  
          // ATTENTION
          // we need to validate that test project already exists.
          $tables = tlObjectWithDB::getDBTables(array('testprojects'));
          $sql = "SELECT id FROM {$tables['testprojects']}
                  WHERE id = {$tproject_id}";
          $rs = (array)$dbH->get_recordset($sql);

          if (count($rs) == 0) {
            $tproject_id = 0;
          }
        }

        $rul = $_SESSION['basehref'] . 
                 "index.php?caller=login&tproject_id=" . 
                 intval($tproject_id) . $ad;

        redirect($rul);
      }
      exit(); // hmm seems is useless
    }
  }
  else {
    $note = '';
    if(!$argsObj->ssodisable) {
      $note = is_null($op['msg']) ? lang_get('bad_user_passwd') : $op['msg'];
    } 

    if($argsObj->action == 'ajaxlogin') {
      echo json_encode(array('success' => false,'reason' => $note));
    } else {
      $renderLoginScreen = true;
    }
  }
  
  return array($renderLoginScreen,$note);
}

/**
 * 
 *
 */
function processAjaxCheck(&$dbHandler) {
   // Send a json reply, include localized strings for use in js to display a login form.
   doSessionStart(true);
   echo json_encode(array('validSession' => checkSessionValid($dbHandler, false),
                        'username_label' => lang_get('login_name'),
                        'password_label' => lang_get('password'),
                        'login_label' => lang_get('btn_login'),
                        'bad_user_passwd' => lang_get('bad_user_passwd'),
                          'timeout_info' => lang_get('timeout_info')));

}