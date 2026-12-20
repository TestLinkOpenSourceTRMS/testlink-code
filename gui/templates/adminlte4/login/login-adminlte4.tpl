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
{include file='login/inc_auth_head.tpl' pageTitle=$labels.login}

{* login.php() normalizes the background into $gui->loginBgName (a bare file
   name) only when the configured algorithm is a real image file; otherwise it
   is empty. Build the web-relative URL only in the valid case so the card
   falls back to its background color (avoids a directory 404/403 request). *}
{$loginBgName = $gui->loginBgName}
<body class="login-page">
  <div class="login-card card">
    {include file='login/inc_auth_card_header.tpl'}

    {* Background: only set when login.php validated a real file name; the
       inline URL (variables placed adjacent) matches the original approach.
       Otherwise the card falls back to its background color. *}
    <div class="card-body"{if $loginBgName neq ''} style="background-image:url('{$basehref}gui/templates/dashio/dashio-template/img/login-background/{$loginBgName}');"{/if}>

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
                <a class="btn btn-warning"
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

  {include file='login/inc_auth_footer.tpl'}
</body>
</html>
