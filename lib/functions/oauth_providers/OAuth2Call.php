<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  OAuth2Call.php
 *
 * Starts an OAuth2 authorization flow and redirects to the configured provider.
 */

$tlRoot = dirname(__DIR__, 3);
require_once($tlRoot . '/config.inc.php');
require_once($tlRoot . '/lib/functions/common.php');
require_once($tlRoot . '/lib/functions/oauth_api.php');
require_once($tlRoot . '/vendor/autoload.php');

/**
 * Stop the OAuth initiation flow with a generic error response.
 *
 * @param string $message
 * @param int $statusCode
 */
function oauth2call_fail($message, $statusCode = 400)
{
  http_response_code($statusCode);
  header('Content-Type: text/plain; charset=UTF-8');
  echo $message;
  exit;
}

$oauth2Requested = isset($_GET['oauth2']) && is_string($_GET['oauth2'])
  ? trim($_GET['oauth2']) : '';

$cfg = getOAuthProviderCfg($oauth2Requested, true);
if ($cfg === null) {
  oauth2call_fail('Invalid OAuth provider.');
}

$oauth2Name = oauth_provider_name($cfg);
if ($oauth2Name === '' || !in_array($oauth2Name, oauth_supported_providers(), true)) {
  oauth2call_fail('Invalid OAuth provider.');
}

$redirectUri = oauth_redirect_uri($cfg);
if ($redirectUri === '') {
  oauth2call_fail('OAuth provider is not configured correctly.', 500);
}

doSessionStart();

$state = oauth_build_state($oauth2Name);
if ($state === '') {
  oauth2call_fail('Unable to start OAuth authentication.', 500);
}
$_SESSION['oauth2state'] = $state;

$authUrl = '';
try {
  switch ($oauth2Name) {
    case 'gitlab':
    case 'github':
    case 'google':
      if (empty($cfg['oauth_client_id']) || empty($cfg['oauth_client_secret'])) {
        throw new RuntimeException('Missing OAuth client configuration.');
      }

      $providerCfg = array(
        'clientId' => $cfg['oauth_client_id'],
        'clientSecret' => $cfg['oauth_client_secret'],
        'redirectUri' => $redirectUri
      );
      $urlOpt = array('state' => $state);
      $configuredScopes = array();
      if (!empty($cfg['oauth_scope'])) {
        $configuredScopes = preg_split('/\s+/', trim((string)$cfg['oauth_scope']), -1, PREG_SPLIT_NO_EMPTY);
      }

      switch ($oauth2Name) {
        case 'gitlab':
          $provider = new \Omines\OAuth2\Client\Provider\Gitlab($providerCfg);
          if (!empty($configuredScopes)) {
            $urlOpt['scope'] = $configuredScopes;
          }
        break;

        case 'github':
          $provider = new \League\OAuth2\Client\Provider\Github($providerCfg);
          $urlOpt['scope'] = array_values(array_unique(array_merge(
            $configuredScopes, array('user', 'user:email')
          )));
        break;

        case 'google':
          $provider = new \League\OAuth2\Client\Provider\Google($providerCfg);
          if (!empty($configuredScopes)) {
            $urlOpt['scope'] = $configuredScopes;
          }
        break;
      }

      $authUrl = $provider->getAuthorizationUrl($urlOpt);
    break;

    case 'microsoft':
    case 'azuread':
    case 'keycloak':
      if (empty($cfg['oauth_url']) || empty($cfg['oauth_client_id']) || empty($cfg['oauth_scope'])) {
        throw new RuntimeException('Missing OAuth provider configuration.');
      }

      $oap = array(
        'state' => $state,
        'redirect_uri' => $redirectUri,
        'client_id' => $cfg['oauth_client_id'],
        'scope' => $cfg['oauth_scope'],
        'response_type' => 'code'
      );

      if ($oauth2Name === 'azuread') {
        if (!empty($cfg['oauth_domain'])) {
          $oap['domain_hint'] = $cfg['oauth_domain'];
        }
      } elseif ($oauth2Name === 'microsoft') {
        if (!empty($cfg['oauth_force_single'])) {
          $oap['prompt'] = 'consent';
        }
      }

      $baseUrl = trim((string)$cfg['oauth_url']);
      $separator = strpos($baseUrl, '?') === false ? '?' : '&';
      $authUrl = $baseUrl . $separator . http_build_query($oap);
    break;

    default:
      throw new RuntimeException('Unsupported OAuth provider.');
  }
} catch (\Throwable $e) {
  oauth_state_clear();
  oauth2call_fail('Unable to start OAuth authentication.', 500);
}

if ($authUrl === '') {
  oauth_state_clear();
  oauth2call_fail('Unable to start OAuth authentication.', 500);
}

header('Location: ' . $authUrl);
exit;
