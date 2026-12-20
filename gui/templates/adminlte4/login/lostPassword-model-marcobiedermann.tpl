{*
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource lostPassword-model-marcobiedermann.tpl
Lost password page (AdminLTE 4): same card as the login page.
(The file name is historical: it was a codepen.io design, "marcobiedermann".)

Contract with lostPassword.php (do not change without changing the script):
  form action   lostPassword.php?viewer={$gui->viewer}   method post
  fields        login (text), reqURI and destination (hidden), submit named editUser
  $gui->note    the instruction on the first visit, the error text after a failed try
                (a successful reset redirects to login.php, so a page drawn again with a
                login filled in is always an error: that decides the alert colour)
*}
<!DOCTYPE html>
{config_load file="input_dimensions.conf" section="login"}
{lang_get var="labels"
          s="password_reset,login_name,btn_send,link_back_to_login"}
<html lang="en">
{include file='login/inc_auth_head.tpl' pageTitle=$labels.password_reset}
<body class="login-page">
  <div class="login-card card">
    {include file='login/inc_auth_card_header.tpl'}

    <div class="card-body">
      {if $gui->note != ''}
        <div class="alert {if $gui->login != ''}alert-danger{else}alert-info{/if}" role="alert">
          {$gui->note}
        </div>
      {/if}

      <form name="lostPassword" id="lostPassword" class="auth-form" method="post"
            action="lostPassword.php?viewer={$gui->viewer}">
        <input type="hidden" name="reqURI" value="{$gui->reqURI|escape:'url'}"/>
        <input type="hidden" name="destination" value="{$gui->destination|escape:'url'}"/>

        <div class="input-group mb-3">
          <input maxlength="{#LOGIN_MAXLEN#}" name="login" id="login" type="text"
                 class="form-control" placeholder="{$labels.login_name}"
                 value="{$gui->login|escape}" autocomplete="username" required autofocus>
          <label class="input-group-text" for="login"><i class="fas fa-user" aria-hidden="true"></i></label>
        </div>

        <button type="submit" name="editUser" id="editUser" value="{$labels.btn_send}"
                class="btn btn-primary w-100">
          <i class="fas fa-paper-plane me-1" aria-hidden="true"></i>{$labels.btn_send}
        </button>
      </form>

      <hr>
      <div class="auth-back">
        <a href="login.php?viewer={$gui->viewer}" id="tl_back_to_login">
          <i class="fas fa-arrow-left me-1" aria-hidden="true"></i>{$labels.link_back_to_login}
        </a>
      </div>
    </div>
  </div>

  {include file='login/inc_auth_footer.tpl'}
</body>
</html>
