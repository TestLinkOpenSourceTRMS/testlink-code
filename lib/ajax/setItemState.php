<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * @filesource  setItemState.php
 *
 * AJAX endpoint (template adminlte4): sets ONE state (0/1) of ONE item
 * (or of a list of test plans) without page submit.
 * Used by gui/javascript/tl_toggle.js. Plan: docs/PLAN_adminlte4_ajax_toggles.md
 *
 * Request (POST, header X-Requested-With: XMLHttpRequest):
 *   entity  testproject | testplan | build | platform
 *   attr    active | requirements (testproject)
 *           active | open (build)
 *           design | exec | open (platform)
 *   id      item id               (ids[] for several test plans)
 *   value   desired state 0 / 1   (NOT "toggle": the call is idempotent)
 *   CSRFName, CSRFToken  token of any form of the page (one use, a new one
 *                        is returned in every answer)
 *
 * Answer: always JSON
 *   {success:true, entity, attr, id, ids, value, message, refresh:[...], csrf:{name,token}}
 *   {success:false, code:session|csrf|rights|invalid|notfound|error, message, csrf:{...}}
 *
 * Every state change is done by the SAME manager method, with the SAME right,
 * that the old form-submit controllers use:
 *   testproject  projectEdit.php   right mgt_modify_product
 *   testplan     planEdit.php      right mgt_testplan_create
 *   build        buildEdit.php     right testplan_create_build
 *   platform     platformsEdit.php right platform_management
 * The method to call comes from the whitelist below, never from the request.
 */
require_once('../../config.inc.php');
require_once('common.php');

// session is checked below: a redirect to the login page is useless for AJAX
testlinkInitPage($db, false, true);

/**
 * Whitelist: entity => attr => value(0/1) => manager method + message key.
 */
$tlToggleMap = [
  'testproject' => [
    'active' => [1 => ['setActive', 'ajax_tgl_tproject_active_1'],
                 0 => ['setInactive', 'ajax_tgl_tproject_active_0']],
    'requirements' => [1 => ['enableRequirements', 'ajax_tgl_tproject_requirements_1'],
                       0 => ['disableRequirements', 'ajax_tgl_tproject_requirements_0']]
  ],
  'testplan' => [
    'active' => [1 => ['setActive', 'ajax_tgl_tplan_active_1'],
                 0 => ['setInactive', 'ajax_tgl_tplan_active_0']]
  ],
  'build' => [
    'active' => [1 => ['setActive', 'ajax_tgl_build_active_1'],
                 0 => ['setInactive', 'ajax_tgl_build_active_0']],
    'open' => [1 => ['setOpen', 'ajax_tgl_build_open_1'],
               0 => ['setClosed', 'ajax_tgl_build_open_0']]
  ],
  'platform' => [
    'design' => [1 => ['enableDesign', 'ajax_tgl_platform_design_1'],
                 0 => ['disableDesign', 'ajax_tgl_platform_design_0']],
    'exec' => [1 => ['enableExec', 'ajax_tgl_platform_exec_1'],
               0 => ['disableExec', 'ajax_tgl_platform_exec_0']],
    'open' => [1 => ['openForExec', 'ajax_tgl_platform_open_1'],
               0 => ['closeForExec', 'ajax_tgl_platform_open_0']]
  ]
];

$tlToggleHttp = ['session' => 401, 'csrf' => 403, 'rights' => 403,
                 'invalid' => 400, 'notfound' => 404, 'error' => 500];

/**
 * Sends the JSON answer and stops.
 */
function tlToggleReply($payload, $httpCode = 200, $withToken = true) {
  if ($withToken) {
    $payload['csrf'] = tlToggleNewToken();
  }
  if (!headers_sent()) {
    http_response_code($httpCode);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
  }
  echo json_encode($payload);
  exit();
}

function tlToggleFail($code, $langKey, $arg = null) {
  global $tlToggleHttp;
  $msg = lang_get($langKey);
  if (null !== $arg) {
    $msg = sprintf($msg, $arg);
  }
  tlToggleReply(['success' => false, 'code' => $code, 'message' => $msg],
                $tlToggleHttp[$code]);
}

/**
 * New one-use CSRF token (same store as lib/functions/csrf.php), or null when
 * the global CSRF filter is off.
 */
function tlToggleNewToken() {
  global $tlCfg;
  if (!tlToggleCsrfOn() || !isset($_SESSION['userID'])) {
    return null;
  }
  $name = 'CSRFGuard_' . mt_rand(0, mt_getrandmax());
  $token = csrfguard_generate_token($name);
  return ['name' => $name, 'token' => $token];
}

function tlToggleCsrfOn() {
  global $tlCfg;
  return (isset($tlCfg->csrf_filter_enabled)
          && $tlCfg->csrf_filter_enabled === TRUE
          && function_exists('csrfguard_generate_token'));
}

/**
 * Checks and CONSUMES the token sent by the page.
 * The name is checked against a pattern: it is used as a session key.
 */
function tlToggleCsrfValid() {
  if (!tlToggleCsrfOn()) {
    return true;
  }
  $name = isset($_POST['CSRFName']) ? trim((string)$_POST['CSRFName']) : '';
  $token = isset($_POST['CSRFToken']) ? trim((string)$_POST['CSRFToken']) : '';
  if (!preg_match('/^CSRFGuard_[0-9]+$/', $name) || $token === ''
      || !isset($_SESSION[$name]) || !is_string($_SESSION[$name])) {
    return false;
  }
  $ok = hash_equals($_SESSION[$name], $token);
  unset($_SESSION[$name]);
  return $ok;
}

/**
 * Right check with the same audit line as tlUser::checkGUISecurityClearance(),
 * but answering JSON instead of redirecting.
 */
function tlToggleRight(&$db, $user, $right, $tprojectID = 0, $tplanID = 0) {
  if ($tprojectID == 0 && $tplanID == 0) {
    // testproject: the old controller calls hasRight() without context
    $status = $user->hasRight($db, $right);
  } else {
    $status = $user->hasRight($db, $right, $tprojectID, $tplanID);
  }
  if (!$status) {
    logAuditEvent(TLS("audit_security_user_right_missing", $user->login,
                      basename(__FILE__), 'any'), 'any', $user->dbID, "users");
    tlToggleFail('rights', 'ajax_tgl_err_rights');
  }
}

// -------------------------------------------------------------------------
try {
  if (!isset($_SERVER['REQUEST_METHOD']) || $_SERVER['REQUEST_METHOD'] !== 'POST'
      || !isset($_SERVER['HTTP_X_REQUESTED_WITH'])
      || strtolower($_SERVER['HTTP_X_REQUESTED_WITH']) !== 'xmlhttprequest') {
    tlToggleFail('invalid', 'ajax_tgl_err_invalid');
  }

  if (!checkSessionValid($db, false)) {
    tlToggleFail('session', 'ajax_tgl_err_session');
  }
  $user = $_SESSION['currentUser'];

  if (!tlToggleCsrfValid()) {
    tlToggleFail('csrf', 'ajax_tgl_err_csrf');
  }

  // ---- input
  $entity = isset($_POST['entity']) ? (string)$_POST['entity'] : '';
  $attr = isset($_POST['attr']) ? (string)$_POST['attr'] : '';
  $value = (isset($_POST['value']) && (string)$_POST['value'] === '1') ? 1 : 0;
  if (!isset($_POST['value']) || !in_array((string)$_POST['value'], ['0', '1'], true)
      || !isset($tlToggleMap[$entity][$attr][$value])) {
    tlToggleFail('invalid', 'ajax_tgl_err_invalid');
  }
  list($method, $msgKey) = $tlToggleMap[$entity][$attr][$value];

  $idSet = [];
  if (isset($_POST['ids']) && is_array($_POST['ids'])) {
    $idSet = array_values(array_unique(array_filter(array_map('intval', $_POST['ids']),
                                       function ($v) { return $v > 0; })));
  } elseif (isset($_POST['id'])) {
    $idSet = [intval($_POST['id'])];
    if ($idSet[0] <= 0) {
      $idSet = [];
    }
  }
  if (count($idSet) == 0 || (count($idSet) > 1 && $entity !== 'testplan')) {
    tlToggleFail('invalid', 'ajax_tgl_err_invalid');
  }

  // ---- entity: existence, right, change
  $name = '';
  $refresh = [];
  switch ($entity) {
    case 'testproject':
      $id = $idSet[0];
      $name = (string)testproject::getName($db, $id);
      if ($name === '') {
        tlToggleFail('notfound', 'ajax_tgl_err_notfound');
      }
      tlToggleRight($db, $user, 'mgt_modify_product');
      $mgr = new testproject($db);
      $mgr->$method($id);
      $refresh = ['navbar', 'menu'];
    break;

    case 'testplan':
      $mgr = new testplan($db);
      $names = [];
      $checked = [];
      foreach ($idSet as $id) {
        $info = $mgr->get_by_id($id);
        if (null == $info || !isset($info['testproject_id'])) {
          tlToggleFail('notfound', 'ajax_tgl_err_notfound');
        }
        $names[] = $info['name'];
        $tp = intval($info['testproject_id']);
        if (!isset($checked[$tp])) {
          tlToggleRight($db, $user, 'mgt_testplan_create', $tp, 0);
          $checked[$tp] = true;
        }
      }
      $name = implode(', ', $names);
      $mgr->$method(count($idSet) > 1 ? $idSet : $idSet[0]);
      $refresh = ['navbar', 'menu'];
    break;

    case 'build':
      $id = $idSet[0];
      $bMgr = new build($db);
      $binfo = $bMgr->get_by_id($id);
      if (null == $binfo || !isset($binfo['testplan_id'])) {
        tlToggleFail('notfound', 'ajax_tgl_err_notfound');
      }
      $tplanID = intval($binfo['testplan_id']);
      $tplanMgr = new testplan($db);
      $pinfo = $tplanMgr->get_by_id($tplanID);
      if (null == $pinfo) {
        tlToggleFail('notfound', 'ajax_tgl_err_notfound');
      }
      tlToggleRight($db, $user, 'testplan_create_build',
                    intval($pinfo['testproject_id']), $tplanID);
      $name = $binfo['name'];
      $bMgr->$method($id);
    break;

    case 'platform':
      $id = $idSet[0];
      $tables = tlObject::getDBTables(['platforms']);
      $rs = $db->get_recordset("SELECT testproject_id, name FROM {$tables['platforms']} WHERE id=" . intval($id));
      if (null == $rs) {
        tlToggleFail('notfound', 'ajax_tgl_err_notfound');
      }
      $tprojectID = intval($rs[0]['testproject_id']);
      tlToggleRight($db, $user, 'platform_management', $tprojectID, 0);
      $name = $rs[0]['name'];
      $pMgr = new tlPlatform($db, $tprojectID);
      $pMgr->$method($id);
    break;
  }

  tlToggleReply(['success' => true,
                 'entity' => $entity,
                 'attr' => $attr,
                 'id' => $idSet[0],
                 'ids' => $idSet,
                 'value' => $value,
                 'message' => sprintf(lang_get($msgKey), $name),
                 'refresh' => $refresh]);
} catch (Throwable $e) {
  tLog('setItemState.php: ' . $e->getMessage(), 'ERROR');
  tlToggleFail('error', 'ajax_tgl_err_error');
}
