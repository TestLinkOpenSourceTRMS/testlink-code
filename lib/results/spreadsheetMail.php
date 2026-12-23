<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * This script is distributed under the GNU General Public License 2 or later.
 *
 * Shared backend support for the "send spreadsheet by mail" icon on the
 * report pages that route the icon via the clicked button's
 * name_x/name_y coordinates ($args->getSpreadsheetBy == 'email'):
 * neverRunByPP, resultsByStatus (resultsTC has its own copy of this
 * block; keep in sync, see PLAN_spreadsheet_mail_icons_all_pages.md).
 *
 * These pages fetch()-POST the form and render the JSON answer back to the
 * user, so the mail branch must never exit silently and must always end
 * with a JSON status response.
 *
 * @filesource  spreadsheetMail.php
 * @package     TestLink
 * @copyright   2026, TestLink community
 * @link        http://www.testlink.org
 *
 *
 */

/**
 * Sends the generated spreadsheet as a mail attachment and answers the GUI
 * with a JSON status ({ok,msg}). Localized, readable feedback in every
 * outcome; never a silent no-op.
 *
 * @param object $gui   report gui object (needs ->mailCfg->subject)
 * @param object $args  report args (needs ->user, ->user->emailAddress)
 * @param string $tmpfname  path of the generated .xls temp file (unlinked)
 * @param string $prefix    attachment name prefix, e.g. 'neverRunByPP_'
 */
function spreadsheetMailSendAndRespond($gui, $args, $tmpfname, $prefix) {
  require_once('email_api.php');

  // Pre-checks so the user gets a readable, localized message instead of
  // a silent no-op (the old code called exit() with nothing shown).
  $smtpHost  = config_get('smtp_host');
  $toAddress = ( !is_null($args->user) && is_object($args->user) ) ? $args->user->emailAddress : '';

  $op = null;
  if( is_blank($smtpHost) || $smtpHost == '[smtp_host_not_configured]' )
  {
    $op = new stdClass();
    $op->status_ok = false;
    $op->msg = lang_get('stmp_host_unconfigured');
  }
  else if( is_blank($toAddress) )
  {
    $op = new stdClass();
    $op->status_ok = false;
    $op->msg = lang_get('error_sendreport_no_email_credentials');
  }
  else
  {
    $ema = new stdClass();
    $ema->from_address = config_get('from_email');
    $ema->to_address = $toAddress;
    $ema->subject = $gui->mailCfg->subject;
    $ema->message = $gui->mailCfg->subject;

    $dum = uniqid($prefix) . '.xls';
    $oops = array('attachment' =>
                  array('file' => $tmpfname, 'newname' => $dum),
                  'exit_on_error' => false, 'htmlFormat' => true);
    try {
      $op = email_send_wrapper($ema,$oops);
    } catch (Exception $e) {
      $op = new stdClass();
      $op->status_ok = false;
      $op->msg = lang_get('send_mail_ko') . $e->getMessage();
    }
  }

  if( !is_null($op) && $op->status_ok )
  {
    $op->msg = sprintf(lang_get('mail_sent_to'), $toAddress);
  }
  @unlink($tmpfname);
  // GUI expects JSON feedback; never exit silently.
  spreadsheetMailJsonResponse($op);
  exit();
}


/**
 * Sends the JSON status of the "send spreadsheet by mail" action back to
 * the GUI (see spreadsheetMailSendAndRespond()).
 */
if( !function_exists('spreadsheetMailJsonResponse') ) {
function spreadsheetMailJsonResponse(&$op) {
  while( ob_get_level() > 0 ) { ob_end_clean(); }
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode(array('ok' => ( !is_null($op) && $op->status_ok ),
                         'msg' => ( !is_null($op) ? (string)$op->msg : '' )));
}
}
