<?php
/**
 * TestLink OAuth sample configuration: Azure AD
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.azuread.inc.php');
 *
 * Replace all placeholders with your Azure AD application settings.
 * Register the redirect_uri value exactly with Azure AD.
 * The icon is derived from oauth_name (azuread.png).
 */
$tlCfg->OAuthServers['azuread'] = array();
$tlCfg->OAuthServers['azuread']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['azuread']['oauth_enabled'] = true;
$tlCfg->OAuthServers['azuread']['oauth_name'] = 'azuread';
$tlCfg->OAuthServers['azuread']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['azuread']['oauth_client_secret'] = 'CLIENT_SECRET';

$azureADBaseURL = 'https://login.microsoftonline.com/YOUR_TENANT_ID';
$tlCfg->OAuthServers['azuread']['oauth_url'] =
  $azureADBaseURL . '/oauth2/v2.0/authorize';
$tlCfg->OAuthServers['azuread']['token_url'] =
  $azureADBaseURL . '/oauth2/v2.0/token';
$tlCfg->OAuthServers['azuread']['oauth_profile'] =
  'https://graph.microsoft.com/v1.0/me';
$tlCfg->OAuthServers['azuread']['oauth_scope'] =
  'openid profile email User.Read';
$tlCfg->OAuthServers['azuread']['oauth_grant_type'] = 'authorization_code';

// Optional email domain whitelist (leave empty to allow all domains).
$tlCfg->OAuthServers['azuread']['oauth_domain'] = 'YOUR_DOMAIN';
