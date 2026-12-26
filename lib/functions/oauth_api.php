<?php
/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/ 
 * This script is distributed under the GNU General Public License 2 or later. 
 *
 * @filesource  oauth_api.php
 *
 * OAUTH API (authentication)
 *
 */

/**
 * Return supported OAuth provider identifiers.
 *
 * @return array
 */
function oauth_supported_providers()
{
  return array('azuread', 'github', 'gitlab', 'google', 'keycloak', 'microsoft');
}

/**
 * Normalize an OAuth provider identifier from configuration or input.
 *
 * @param array|string $oauthCfg
 * @return string lowercase provider name, or empty string when invalid
 */
function oauth_provider_name($oauthCfg)
{
  if (is_array($oauthCfg)) {
    $name = isset($oauthCfg['oauth_name']) ? $oauthCfg['oauth_name'] : '';
  } else {
    $name = $oauthCfg;
  }

  $name = strtolower(trim((string)$name));
  return preg_match('/^[a-z0-9_-]+$/', $name) ? $name : '';
}

/**
 * Create the OAuth authorization link used by the login screen.
 *
 * @param array $oauthCfg
 * @return string
 */
function oauth_link($oauthCfg)
{
  $name = oauth_provider_name($oauthCfg);
  if ($name === '' || !in_array($name, oauth_supported_providers(), true)) {
    return '';
  }

  return 'lib/functions/oauth_providers/OAuth2Call.php?oauth2=' . rawurlencode($name);
}

/**
 * Find OAuth provider configuration by name.
 *
 * @param string $provider
 * @param bool $onlyEnabled reject disabled providers when true
 * @return array|null
 */
function getOAuthProviderCfg($provider, $onlyEnabled = true)
{
  $provider = trim((string)$provider);
  if ($provider === '') {
    return null;
  }

  $providers = config_get('OAuthServers');
  if (!is_array($providers)) {
    return null;
  }

  foreach ($providers as $providerCfg) {
    if (!is_array($providerCfg)) {
      continue;
    }

    $name = isset($providerCfg['oauth_name']) ? trim((string)$providerCfg['oauth_name']) : '';
    if ($name !== '' && strcasecmp($provider, $name) === 0) {
      if ($onlyEnabled && empty($providerCfg['oauth_enabled'])) {
        return null;
      }
      return $providerCfg;
    }
  }

  return null;
}

/**
 * Normalize configured redirect URI, upgrading HTTP to HTTPS on HTTPS requests.
 *
 * @param array $oauthCfg
 * @return string
 */
function oauth_redirect_uri($oauthCfg)
{
  $uri = isset($oauthCfg['redirect_uri']) ? trim((string)$oauthCfg['redirect_uri']) : '';
  $isHttps = !empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off';
  if ($isHttps) {
    $uri = str_replace('http://', 'https://', $uri);
  }
  return $uri;
}

/**
 * Build a one-time OAuth state value with the provider as a prefix.
 *
 * The prefix lets login.php identify the provider when a provider does not
 * allow a query string in its registered redirect URI.
 *
 * @param string $provider
 * @return string
 */
function oauth_build_state($provider)
{
  $provider = oauth_provider_name($provider);
  if ($provider === '') {
    return '';
  }

  return $provider . '$$$' . bin2hex(random_bytes(32));
}

/**
 * Validate the callback state against the state stored in the session.
 *
 * @param string $state
 * @param string $provider
 * @return bool
 */
function oauth_validate_state($state, $provider)
{
  $provider = oauth_provider_name($provider);
  if ($provider === '' || !is_string($state) || $state === '') {
    return false;
  }

  if (!isset($_SESSION['oauth2state']) || !is_string($_SESSION['oauth2state'])
      || $_SESSION['oauth2state'] === '') {
    return false;
  }

  if (!hash_equals($_SESSION['oauth2state'], $state)) {
    return false;
  }

  $parts = explode('$$$', $state, 2);
  if (count($parts) !== 2 || oauth_provider_name($parts[0]) !== $provider) {
    return false;
  }

  return true;
}

/**
 * Remove stored OAuth state after validation or failure.
 */
function oauth_state_clear()
{
  if (isset($_SESSION['oauth2state'])) {
    unset($_SESSION['oauth2state']);
  }
}

/**
 * Check an email address against an optional allowed domain.
 *
 * @param string $email
 * @param string $allowedDomain
 * @return bool
 */
function oauth_email_domain_allowed($email, $allowedDomain)
{
  $allowedDomain = trim((string)$allowedDomain);
  if ($allowedDomain === '') {
    return true;
  }

  $email = trim((string)$email);
  $atPos = strrpos($email, '@');
  if ($atPos === false) {
    return false;
  }

  return strcasecmp(substr($email, $atPos + 1), $allowedDomain) === 0;
}

/**
 * Execute an HTTP request used by non-League OAuth providers.
 *
 * @param string $url
 * @param string $method GET or POST
 * @param array $headers
 * @param string|null $postFields
 * @return array
 */
function oauth_http_request($url, $method = 'GET', $headers = array(), $postFields = null)
{
  $ret = array('ok' => false, 'http_code' => 0, 'body' => '', 'error' => '');
  $url = trim((string)$url);
  if ($url === '') {
    $ret['error'] = 'missing url';
    return $ret;
  }

  $ch = curl_init();
  if ($ch === false) {
    $ret['error'] = 'curl init failed';
    return $ret;
  }

  curl_setopt($ch, CURLOPT_URL, $url);
  curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
  curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
  curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 2);
  curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 10);
  curl_setopt($ch, CURLOPT_TIMEOUT, 30);

  if (!empty($headers)) {
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
  }

  if (strtoupper($method) === 'POST') {
    curl_setopt($ch, CURLOPT_POST, true);
    if (!is_null($postFields)) {
      curl_setopt($ch, CURLOPT_POSTFIELDS, $postFields);
    }
  }

  $body = curl_exec($ch);
  $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);

  if ($body === false) {
    $ret['error'] = curl_error($ch);
  } else {
    $ret['body'] = $body;
    $ret['http_code'] = $httpCode;
    $ret['ok'] = ($httpCode >= 200 && $httpCode < 300);
  }

  // PHP 8.5 deprecates curl_close(); the handle is released automatically.
  return $ret;
}

/**
 * Create a successful OAuth token result object.
 *
 * @return stdClass
 */
function oauth_result_ok()
{
  $result = new stdClass();
  $result->status = array('status' => tl::OK, 'msg' => null);
  return $result;
}

/**
 * Create an error OAuth token result object.
 *
 * @param string $msg
 * @return stdClass
 */
function oauth_result_error($msg)
{
  $result = new stdClass();
  $result->status = array('status' => tl::ERROR, 'msg' => $msg);
  return $result;
}
