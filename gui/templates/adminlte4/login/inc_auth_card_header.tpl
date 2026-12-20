{*
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource inc_auth_card_header.tpl
Teal brand header of the authentication card: TestLink logo and version, centered.
Shared by the login, sign up and lost password pages.
*}
<div class="login-logo card-header">
  <img src="{$tlCfg->theme_dir}images/{$tlCfg->logo_login}" alt="TestLink" class="img-fluid">
  <div class="login-version">{$tlVersion|escape}</div>
</div>
