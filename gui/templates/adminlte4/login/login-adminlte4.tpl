{*
TestLink Open Source Project - http://testlink.sourceforge.net/

Login page (AdminLTE 4) - Phase 3.

Same form fields, same POST target and same conditional blocks as the Dashio
login template; only the presentation is the AdminLTE 4 auth-page (card on a
light background, teal brand header).

Note on the background: getLoginBackgroundImg() (tlsmarty.inc.php) resolves the
file with glob() against a filesystem path ($this->dashioHome . 'img/login-background').
When the configured algorithm is a real file, $gui->loginBgName is that file name;
login.php computes it and the card rebuilds a web-relative URL under the
existing dashio login-background asset folder. If the value is not a usable
file name (e.g. the legacy dead Unsplash algorithm string), the card falls back
to its light background color so the page never 404s on the background.

Language strings: the lang_get tag must run before the first labels tag renders
(the <title>), so it sits at the very top of the template - same as the Dashio
login template.
*}
{lang_get var='labels'
          s='login_name,password,btn_login,new_user_q,login,demo_usage,lost_password_q,oauth_login'}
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
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/testlink.css?v=1">
  {* Consistent UI layer (Phase 16): opt in while the global switch is on. The
     card keeps its own brand layout; this layer only aligns the form controls
     and buttons with the rest of the admin UI. *}
  {if $tlUiEnabled|default:false}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-ui.css?v=28">
  <script type="text/javascript">document.documentElement.classList.add('tl-ui');</script>
  {/if}
</head>

{* login.php() normalizes the background into $gui->loginBgName (a bare file
   name) only when the configured algorithm is a real image file; otherwise it
   is empty. Build the web-relative URL only in the valid case so the card
   falls back to its background color (avoids a directory 404/403 request). *}
{$loginBgName = $gui->loginBgName}
<body class="login-page" style="background-color:#eef1f4;">
  <div class="login-card card" style="position:relative;z-index:5;">
    {* Teal brand header: TestLink logo + version, centered (Dashio look) *}
    <div class="login-logo card-header" style="background-color:#4ECDC4;color:#fff;text-align:center;border-radius:0;">
      <img src="{$tlCfg->theme_dir}images/{$tlCfg->logo_login}"
           alt="TestLink" class="img-fluid" style="max-height:56px;max-width:100%;">
      <div style="font-size:1.1rem;font-weight:600;margin-top:6px;">{$tlVersion|escape}</div>
    </div>

    {* Background: only set when login.php validated a real file name; the
       inline URL (variables placed adjacent) matches the original approach.
       Otherwise the card falls back to its background color. *}
    <div class="card-body" style="{if $loginBgName neq ''}background-image:url('{$basehref}gui/templates/dashio/dashio-template/img/login-background/{$loginBgName}');{/if}background-size:cover;background-position:center;background-color:#eef1f4;">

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
                class="btn btn-primary w-100" type="submit">
                <i class="fas fa-sign-in-alt me-1"></i>{$labels.btn_login}
              </button>
            </div>
          </div>

          <hr>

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

  <div class="register-link-footer" style="position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:.85rem;color:#555;opacity:.9;z-index:5;">
    &copy; TestLink community
  </div>
</body>
</html>
