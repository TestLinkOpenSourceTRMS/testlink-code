<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  github.php
 *
 * Github OAUTH API (authentication)
 */

require_once __DIR__ . '/../../../vendor/autoload.php';
require_once __DIR__ . '/../oauth_api.php';

/**
 * Retrieve the GitHub user profile using the authorization code.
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
    $provider = new \League\OAuth2\Client\Provider\Github(array(
      'clientId' => $authCfg['oauth_client_id'],
      'clientSecret' => $authCfg['oauth_client_secret'],
      'redirectUri' => $redirectUri
    ));

    $token = $provider->getAccessToken('authorization_code', array('code' => $code));
    $user = $provider->getResourceOwner($token);

    $email = trim((string)$user->getEmail());

    // Prefer the primary verified email from the dedicated emails endpoint.
    try {
      $request = $provider->getAuthenticatedRequest(
        'GET', $provider->apiDomain . '/user/emails', $token
      );
      $emails = $provider->getParsedResponse($request);
      if (is_array($emails)) {
        $primaryEmail = '';
        $verifiedEmail = '';
        foreach ($emails as $item) {
          if (!is_array($item) || empty($item['email'])) {
            continue;
          }
          $candidate = trim((string)$item['email']);
          if ($candidate === '') {
            continue;
          }
          if (!empty($item['primary']) && !empty($item['verified'])) {
            $primaryEmail = $candidate;
            break;
          }
          if (!empty($item['primary']) && $primaryEmail === '') {
            $primaryEmail = $candidate;
          }
          if (!empty($item['verified']) && $verifiedEmail === '') {
            $verifiedEmail = $candidate;
          }
        }

        if ($primaryEmail !== '') {
          $email = $primaryEmail;
        } elseif ($verifiedEmail !== '' && $email === '') {
          $email = $verifiedEmail;
        }
      }
    } catch (\Throwable $emailError) {
      // Fall back to the resource owner email if available.
    }

    if ($email === '') {
      return oauth_result_error('OAuth provider did not return an email address.');
    }

    $fullName = trim((string)$user->getName());
    if ($fullName === '') {
      $fullName = trim((string)$user->getNickname());
    }

    $result = oauth_result_ok();
    $result->options = new stdClass();
    $result->options->givenName = $fullName;
    $result->options->familyName = $fullName;
    $result->options->user = $email;
    $result->options->email = $email;
    $result->options->login = $email;
    $result->options->auth = 'oauth';
    return $result;
  } catch (\Throwable $e) {
    return oauth_result_error('Unable to authenticate with GitHub.');
  }
}
