<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  azuread.php
 *
 * Azure OAUTH API (authentication)
 */

require_once __DIR__ . '/../../../vendor/autoload.php';
require_once __DIR__ . '/../oauth_api.php';

/**
 * Retrieve the Azure AD user profile using the authorization code.
 *
 * @param array $authCfg
 * @param string $code
 * @return stdClass
 */
function oauth_get_token($authCfg, $code)
{
  $redirectUri = oauth_redirect_uri($authCfg);
  $code = trim((string)$code);
  if ($redirectUri === '' || $code === '' || empty($authCfg['oauth_client_id'])
      || empty($authCfg['oauth_client_secret']) || empty($authCfg['token_url'])
      || empty($authCfg['oauth_profile'])) {
    return oauth_result_error('OAuth provider is not configured correctly.');
  }

  try {
    $oauthParams = array(
      'code' => $code,
      'grant_type' => !empty($authCfg['oauth_grant_type'])
        ? $authCfg['oauth_grant_type'] : 'authorization_code',
      'client_id' => $authCfg['oauth_client_id'],
      'client_secret' => $authCfg['oauth_client_secret'],
      'redirect_uri' => $redirectUri
    );
    if (!empty($authCfg['oauth_scope'])) {
      $oauthParams['scope'] = $authCfg['oauth_scope'];
    }

    $tokenResponse = oauth_http_request(
      $authCfg['token_url'],
      'POST',
      array('Accept: application/json'),
      http_build_query($oauthParams)
    );
    if (!$tokenResponse['ok']) {
      return oauth_result_error('An error occurred during getting token.');
    }

    $tokenInfo = json_decode($tokenResponse['body'], true);
    if (!is_array($tokenInfo) || empty($tokenInfo['access_token'])
        || empty($tokenInfo['id_token']) || !is_string($tokenInfo['id_token'])) {
      return oauth_result_error('An error occurred during getting token.');
    }

    $jwtParts = explode('.', $tokenInfo['id_token']);
    if (count($jwtParts) < 2) {
      return oauth_result_error('TestLink - User ID is empty');
    }
    $payload = $jwtParts[1];
    $remainder = strlen($payload) % 4;
    if ($remainder > 0) {
      $payload .= str_repeat('=', 4 - $remainder);
    }
    $decodedPayload = base64_decode(strtr($payload, '-_', '+/'), true);
    $jwtInfo = $decodedPayload === false ? null : json_decode($decodedPayload, true);
    if (!is_array($jwtInfo) || empty($jwtInfo['oid'])) {
      return oauth_result_error('TestLink - User ID is empty');
    }

    $profileResponse = oauth_http_request(
      $authCfg['oauth_profile'],
      'GET',
      array('Content-Type: application/json', 'Authorization: Bearer ' . $tokenInfo['access_token'])
    );
    if (!$profileResponse['ok']) {
      return oauth_result_error('Unable to retrieve user profile.');
    }

    $userInfo = json_decode($profileResponse['body'], true);
    if (!is_array($userInfo)) {
      return oauth_result_error('Unable to retrieve user profile.');
    }

    $email = '';
    foreach (array('email', 'mail', 'userPrincipalName') as $key) {
      if (!empty($userInfo[$key])) {
        $email = trim((string)$userInfo[$key]);
        break;
      }
    }
    if ($email === '') {
      return oauth_result_error('User ID is empty');
    }

    $allowedDomain = isset($authCfg['oauth_domain']) ? $authCfg['oauth_domain'] : '';
    if (!oauth_email_domain_allowed($email, $allowedDomain)) {
      return oauth_result_error('OAuth user email domain is not allowed.');
    }

    $result = oauth_result_ok();
    $result->options = new stdClass();
    $givenName = '';
    foreach (array('given_name', 'givenName') as $key) {
      if (!empty($userInfo[$key])) {
        $givenName = trim((string)$userInfo[$key]);
        break;
      }
    }
    $familyName = '';
    foreach (array('family_name', 'surname') as $key) {
      if (!empty($userInfo[$key])) {
        $familyName = trim((string)$userInfo[$key]);
        break;
      }
    }
    $result->options->givenName = $givenName;
    $result->options->familyName = $familyName;
    $result->options->user = $email;
    $result->options->email = $email;
    $result->options->login = $email;
    $result->options->auth = 'oauth';
    return $result;
  } catch (\Throwable $e) {
    return oauth_result_error('Unable to authenticate with Azure AD.');
  }
}
