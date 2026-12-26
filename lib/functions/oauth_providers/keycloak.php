<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  keycloak.php
 *
 * Keycloak OAUTH API (authentication)
 */

require_once __DIR__ . '/../../../vendor/autoload.php';
require_once __DIR__ . '/../oauth_api.php';

/**
 * Retrieve the Keycloak user profile using the authorization code.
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
    if (!is_array($tokenInfo) || empty($tokenInfo['access_token'])) {
      return oauth_result_error('An error occurred during getting token.');
    }

    $profileResponse = oauth_http_request(
      $authCfg['oauth_profile'],
      'GET',
      array('Accept: application/json', 'Authorization: Bearer ' . $tokenInfo['access_token'])
    );
    if (!$profileResponse['ok']) {
      return oauth_result_error('Unable to retrieve user profile.');
    }

    $userInfo = json_decode($profileResponse['body'], true);
    if (!is_array($userInfo)) {
      return oauth_result_error('Unable to retrieve user profile.');
    }

    $email = '';
    foreach (array('email', 'mail') as $key) {
      if (!empty($userInfo[$key])) {
        $email = trim((string)$userInfo[$key]);
        break;
      }
    }
    if ($email === '') {
      return oauth_result_error('OAuth provider did not return an email address.');
    }

    $allowedDomain = isset($authCfg['oauth_domain']) ? $authCfg['oauth_domain'] : '';
    if (!oauth_email_domain_allowed($email, $allowedDomain)) {
      return oauth_result_error('OAuth user email domain is not allowed.');
    }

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
    if ($givenName === '' && $familyName === '' && !empty($userInfo['name'])) {
      $fullName = trim((string)$userInfo['name']);
      $givenName = $fullName;
      $familyName = $fullName;
    }

    $login = '';
    if (!empty($userInfo['preferred_username'])) {
      $login = trim((string)$userInfo['preferred_username']);
    }
    if ($login === '') {
      $login = $email;
    }

    $result = oauth_result_ok();
    $result->options = new stdClass();
    $result->options->givenName = $givenName;
    $result->options->familyName = $familyName;
    $result->options->user = $email;
    $result->options->email = $email;
    $result->options->login = $login;
    $result->options->auth = 'oauth';
    return $result;
  } catch (Throwable $e) {
    return oauth_result_error('Unable to authenticate with Keycloak.');
  }
}
