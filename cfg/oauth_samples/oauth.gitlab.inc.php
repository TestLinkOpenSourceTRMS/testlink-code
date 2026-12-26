<?php
/**
 * TestLink OAuth sample configuration: GitLab
 *
 * Copy this file to cfg/ and include it from custom_config.inc.php:
 *   require_once(__DIR__ . '/cfg/oauth.gitlab.inc.php');
 *
 * Replace all placeholders with your GitLab OAuth application settings.
 * Register the redirect_uri value exactly with GitLab.
 * The icon is derived from oauth_name (gitlab.png).
 */
$tlCfg->OAuthServers['gitlab'] = array();
$tlCfg->OAuthServers['gitlab']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';

$tlCfg->OAuthServers['gitlab']['oauth_enabled'] = true;
$tlCfg->OAuthServers['gitlab']['oauth_name'] = 'gitlab';
$tlCfg->OAuthServers['gitlab']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['gitlab']['oauth_client_secret'] = 'CLIENT_SECRET';

// Optional explicit scopes. The provider default is api.
// Set read_user for the minimum profile access.
// $tlCfg->OAuthServers['gitlab']['oauth_scope'] = 'read_user';
