<?php
/**
 * TestLink OAuth sample configuration: Google
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.google.inc.php');
 *
 * Replace all placeholders with your Google OAuth application settings.
 * Register the redirect_uri value exactly with Google.
 * The icon is derived from oauth_name (google.png).
 */
$tlCfg->OAuthServers['google'] = array();
$tlCfg->OAuthServers['google']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['google']['oauth_enabled'] = true;
$tlCfg->OAuthServers['google']['oauth_name'] = 'google';
$tlCfg->OAuthServers['google']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['google']['oauth_client_secret'] = 'CLIENT_SECRET';

// Optional email domain whitelist (leave empty to allow all domains).
// $tlCfg->OAuthServers['google']['oauth_domain'] = 'example.com';

// Optional explicit scopes; defaults are openid email profile.
// $tlCfg->OAuthServers['google']['oauth_scope'] = 'openid email profile';
