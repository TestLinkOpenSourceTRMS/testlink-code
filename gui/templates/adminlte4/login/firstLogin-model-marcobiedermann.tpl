{*
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource firstLogin-model-marcobiedermann.tpl
Sign up page (AdminLTE 4): same card as the login page.
(The file name is historical: it was a codepen.io design, "marcobiedermann".)

Contract with firstLogin.php (do not change without changing the script):
  form action    firstLogin.php?viewer={$gui->viewer}   method post
  fields         login, password, password2, firstName, lastName, email, submit named doEditUser
  password fields   only when $gui->external_password_mgmt is 0
  $gui->message  always an error (passwords differ, weak password, database error);
                 the fields keep what the user typed, except the passwords
*}
<!DOCTYPE html>
{config_load file="input_dimensions.conf" section="login"}
{lang_get var="labels"
          s='login_name,password,password_again,first_name,last_name,e_mail,
             btn_add_user_data,link_back_to_login'}
<html lang="en">
{include file='login/inc_auth_head.tpl' pageTitle=$labels.btn_add_user_data}
<body class="login-page">
  <div class="login-card card">
    {include file='login/inc_auth_card_header.tpl'}

    <div class="card-body">
      {if $gui->message != ''}
        <div class="alert alert-danger" role="alert">
          {$gui->message}
        </div>
      {/if}

      <form name="signup" id="signup" class="auth-form" method="post"
            action="firstLogin.php?viewer={$gui->viewer}">

        <div class="input-group mb-3">
          <input maxlength="{#LOGIN_MAXLEN#}" name="login" id="login" type="text"
                 class="form-control" placeholder="{$labels.login_name}"
                 value="{$gui->login|escape}" autocomplete="username" required autofocus>
          <label class="input-group-text" for="login"><i class="fas fa-user" aria-hidden="true"></i></label>
        </div>

        {if $gui->external_password_mgmt eq 0}
        <div class="input-group mb-3">
          <input name="password" id="password" type="password" class="form-control"
                 placeholder="{$labels.password}" maxlength="{$gui->pwdInputMaxLength}"
                 autocomplete="new-password" required>
          <label class="input-group-text" for="password"><i class="fas fa-lock" aria-hidden="true"></i></label>
        </div>

        <div class="input-group mb-3">
          <input name="password2" id="password2" type="password" class="form-control"
                 placeholder="{$labels.password_again}" maxlength="{$gui->pwdInputMaxLength}"
                 autocomplete="new-password" required>
          <label class="input-group-text" for="password2"><i class="fas fa-lock" aria-hidden="true"></i></label>
        </div>
        {/if}

        <div class="input-group mb-3">
          <input maxlength="{#NAMES_SIZE#}" name="firstName" id="firstName" type="text"
                 class="form-control" placeholder="{$labels.first_name}"
                 value="{$gui->firstName|escape}" autocomplete="given-name" required>
          <label class="input-group-text" for="firstName"><i class="fas fa-id-card" aria-hidden="true"></i></label>
        </div>

        <div class="input-group mb-3">
          <input maxlength="{#NAMES_SIZE#}" name="lastName" id="lastName" type="text"
                 class="form-control" placeholder="{$labels.last_name}"
                 value="{$gui->lastName|escape}" autocomplete="family-name" required>
          <label class="input-group-text" for="lastName"><i class="fas fa-id-card" aria-hidden="true"></i></label>
        </div>

        <div class="input-group mb-3">
          <input maxlength="{#EMAIL_MAXLEN#}" name="email" id="email" type="text"
                 class="form-control" placeholder="{$labels.e_mail}"
                 value="{$gui->email|escape}" autocomplete="email" required>
          <label class="input-group-text" for="email"><i class="fas fa-envelope" aria-hidden="true"></i></label>
        </div>

        <button type="submit" name="doEditUser" id="doEditUser" value="{$labels.btn_add_user_data}"
                class="btn btn-primary w-100">
          <i class="fas fa-user-plus me-1" aria-hidden="true"></i>{$labels.btn_add_user_data}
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
