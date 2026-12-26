<?php
/**
 * TestLink OAuth sample configuration: Keycloak
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.keycloak.inc.php');
 *
 * Replace all placeholders with your Keycloak server, realm, and client settings.
 * Register the redirect_uri value exactly with Keycloak.
 * The icon is derived from oauth_name (keycloak.png).
 */
$tlCfg->OAuthServers['keycloak'] = array();
$tlCfg->OAuthServers['keycloak']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['keycloak']['oauth_enabled'] = true;
$tlCfg->OAuthServers['keycloak']['oauth_name'] = 'keycloak';
$tlCfg->OAuthServers['keycloak']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['keycloak']['oauth_client_secret'] = 'CLIENT_SECRET';

$keycloakBaseURL = 'https://YOUR_KEYCLOAK_SERVER/realms/YOUR_REALM';
$tlCfg->OAuthServers['keycloak']['oauth_url'] =
  $keycloakBaseURL . '/protocol/openid-connect/auth';
$tlCfg->OAuthServers['keycloak']['token_url'] =
  $keycloakBaseURL . '/protocol/openid-connect/token';
$tlCfg->OAuthServers['keycloak']['oauth_profile'] =
  $keycloakBaseURL . '/protocol/openid-connect/userinfo';
$tlCfg->OAuthServers['keycloak']['oauth_scope'] = 'openid profile email';
$tlCfg->OAuthServers['keycloak']['oauth_grant_type'] = 'authorization_code';

// Optional email domain whitelist (leave empty to allow all domains).
// $tlCfg->OAuthServers['keycloak']['oauth_domain'] = 'example.com';
