<?php
/**
 * TestLink OAuth sample configuration: GitHub
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.github.inc.php');
 *
 * Replace all placeholders with your GitHub OAuth application settings.
 * Register the redirect_uri value exactly with GitHub.
 * The icon is derived from oauth_name (github.png).
 */
$tlCfg->OAuthServers['github'] = array();
$tlCfg->OAuthServers['github']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['github']['oauth_enabled'] = true;
$tlCfg->OAuthServers['github']['oauth_name'] = 'github';
$tlCfg->OAuthServers['github']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['github']['oauth_client_secret'] = 'CLIENT_SECRET';

// Optional explicit scopes; the provider also requests user and user:email.
// $tlCfg->OAuthServers['github']['oauth_scope'] = 'read:user user:email';
