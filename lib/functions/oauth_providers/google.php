<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  google.php
 *
 * Google OAUTH API (authentication)
 */

require_once __DIR__ . '/../../../vendor/autoload.php';
require_once __DIR__ . '/../oauth_api.php';

/**
 * Retrieve the Google user profile using the authorization code.
 *
 * @param array $authCfg
 * @param string $code
 * @return stdClass
 */
function oauth_get_token($authCfg, $code)
{
  $redirectUri = oauth_redirect_uri($authCfg);
  $code = trim((string)$code);
  if ($redirectUri === '' || empty($authCfg['oauth_client_id'])
      || empty($authCfg['oauth_client_secret']) || $code === '') {
    return oauth_result_error('OAuth provider is not configured correctly.');
  }

  try {
    $provider = new \League\OAuth2\Client\Provider\Google(array(
      'clientId' => $authCfg['oauth_client_id'],
      'clientSecret' => $authCfg['oauth_client_secret'],
      'redirectUri' => $redirectUri
    ));

    $token = $provider->getAccessToken('authorization_code', array('code' => $code));
    $user = $provider->getResourceOwner($token);

    $email = trim((string)$user->getEmail());
    if ($email === '') {
      return oauth_result_error('OAuth provider did not return an email address.');
    }

    $allowedDomain = isset($authCfg['oauth_domain']) ? $authCfg['oauth_domain'] : '';
    if (!oauth_email_domain_allowed($email, $allowedDomain)) {
      return oauth_result_error('OAuth user email domain is not allowed.');
    }

    $result = oauth_result_ok();
    $result->options = new stdClass();
    $result->options->givenName = trim((string)$user->getFirstName());
    $result->options->familyName = trim((string)$user->getLastName());
    $result->options->user = $email;
    $result->options->email = $email;
    $result->options->login = $email;
    $result->options->auth = 'oauth';
    return $result;
  } catch (\Throwable $e) {
    return oauth_result_error('Unable to authenticate with Google.');
  }
}
