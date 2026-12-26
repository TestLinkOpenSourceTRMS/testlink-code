<?php
/**
 * TestLink OAuth sample configuration: Microsoft
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.microsoft.inc.php');
 *
 * Replace all placeholders with your Microsoft identity application settings.
 * Register the redirect_uri value exactly with Microsoft.
 * The icon is derived from oauth_name (microsoft.png).
 */
$tlCfg->OAuthServers['microsoft'] = array();
$tlCfg->OAuthServers['microsoft']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['microsoft']['oauth_enabled'] = true;
$tlCfg->OAuthServers['microsoft']['oauth_name'] = 'microsoft';
$tlCfg->OAuthServers['microsoft']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['microsoft']['oauth_client_secret'] = 'CLIENT_SECRET';

$tlCfg->OAuthServers['microsoft']['oauth_url'] =
  'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
$tlCfg->OAuthServers['microsoft']['token_url'] =
  'https://login.microsoftonline.com/common/oauth2/v2.0/token';
$tlCfg->OAuthServers['microsoft']['oauth_profile'] =
  'https://graph.microsoft.com/v1.0/me';
$tlCfg->OAuthServers['microsoft']['oauth_scope'] = 'openid profile email User.Read';
$tlCfg->OAuthServers['microsoft']['oauth_grant_type'] = 'authorization_code';
$tlCfg->OAuthServers['microsoft']['oauth_force_single'] = true;

// Optional email domain whitelist (leave empty to allow all domains).
// $tlCfg->OAuthServers['microsoft']['oauth_domain'] = 'example.com';
