{*
TestLink Open Source Project - http://testlink.sourceforge.net/

Login page (AdminLTE 4) - Phase 3.

Same form fields, same POST target and same conditional blocks as the Dashio
login template; only the presentation is the AdminLTE 4 auth-page (card on a
background image).

Note on the background: getLoginBackgroundImg() (tlsmarty.inc.php) resolves the
file with glob() against a filesystem path ($this->dashioHome . 'img/login-background'),
so $gui->loginBackgroundImg is an ABSOLUTE SERVER PATH, not a browser URL. The
Dashio template passes it to jquery.backstretch (which also cannot load it in a
normal deployment). The AdminLTE 4 login does it properly: the file name is
extracted from the path and a web-relative URL is built under the existing
dashio login-background asset folder.
*}
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{$labels.login} | TestLink</title>

  {* AdminLTE 4 dist (bundles Bootstrap 5.3.9) + FontAwesome 6*}
  <link rel="stylesheet" href="{$adminlteHomeURL}css/adminlte.min.css">
  <link rel="stylesheet" href="{$fontawesomeHomeURL}/css/all.min.css">
  {* login page background sizing (see gui/themes/adminlte4/css/testlink.css)*}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/testlink.css">
</head>

{* getLoginBackgroundImg() returns an absolute server path; renderLoginScreen()
   (login.php) extracts the file name into $gui->loginBgName because this
   Smarty build has no 'last' modifier; the card points at the same asset
   folder via a web-relative URL *}
{$loginBgName = $gui->loginBgName}
<body class="login-page" style="background-color:#1a1d20;">
  <div class="login-card card" style="position:relative;z-index:5;">
    <div class="card-body" style="background-image:url('{$basehref}gui/templates/dashio/dashio-template/img/login-background/{$loginBgName}');background-size:cover;background-position:center;min-height:340px;">
      <div class="login-logo">
        <img src="{$tlCfg->theme_dir}images/{$tlCfg->logo_login}"
             alt="TestLink" class="img-fluid" style="max-height:64px;">
      </div>

      <h5 class="card-title m-auto">{$tlVersion|escape}</h5>

      <form class="login-form" name="login" id="login"
            action="login.php?viewer={$gui->viewer}" method="post">

        {if $gui->note != ''}
          <div class="alert alert-danger">
            {$gui->note}
          </div>
        {/if}

        {if $gui->draw}
          <input type="hidden" name="reqURI"
            value="{$gui->reqURI|escape:'url'}"/>
          <input type="hidden" name="destination"
            value="{$gui->destination|escape:'url'}"/>

          {if $gui->ssodisable}
            <input type="hidden" name="ssodisable" value="{$gui->ssodisable}"/>
          {/if}

          <div class="input-group mb-3">
            <input maxlength="{#LOGIN_MAXLEN#}" name="tl_login" id="tl_login"
              type="text" class="form-control" placeholder="{$labels.login_name}"
              required autofocus>
            <span class="input-group-text"><i class="fas fa-user"></i></span>
          </div>

          <div class="input-group mb-3">
            <input type="password" name="tl_password" id="tl_password"
              class="form-control" placeholder="{$labels.password}" required>
            <span class="input-group-text"><i class="fas fa-lock"></i></span>
          </div>

          <div class="row">
            <div class="col-12">
              <button name="tl_login_btn" id="tl_login_btn"
                class="btn btn-primary btn-block" type="submit">
                <i class="fas fa-sign-in-alt me-1"></i>{$labels.btn_login}
              </button>
            </div>
          </div>

          {foreach from=$gui->oauth item=oauth_item}
            <div class="mb-2 text-center">
              <a style="text-decoration: none;" href="{$oauth_item->link}">
                <img src="{$tlCfg->theme_dir}images/{$oauth_item->icon}"
                     style="height: 32px; vertical-align:middle;">
                <span style="padding: 5px;">{$labels.oauth_login}{$oauth_item->name}</span>
              </a>
            </div>
          {/foreach}

          {if $gui->user_self_signup}
            <div class="social-auth-links text-center">
              <a class="btn btn-outline-primary"
                 href="firstLogin.php?viewer=new" id="tl_sign_up">
                <i class="fas fa-user-plus me-1"></i>{$labels.new_user_q}
              </a>

              {* the configured authentication method don't allow
                 users to reset his/her password *}
              {if $gui->external_password_mgmt eq 0 && $tlCfg->demoMode eq 0}
                <a class="btn btn-outline-warning"
                   href="lostPassword.php?viewer=new" id="tl_lost_password">
                  <i class="fas fa-key me-1"></i>{$labels.lost_password_q}
                </a>
              {/if}
            </div>
          {/if}
        {/if}
      </form>
    </div>
  </div>

  <div class="register-link-footer" style="position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:.85rem;color:#fff;opacity:.8;z-index:5;">
    &copy; TestLink community
  </div>
</body>
</html>
