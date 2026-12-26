# OAuth configuration guide

This guide explains how to configure OAuth login in TestLink for each supported provider.

## Supported providers

TestLink supports these OAuth providers:

| Provider | `oauth_name` | Authorization type | Optional email domain check |
|---|---|---|---|
| GitHub | `github` | League OAuth2 provider | No |
| Google | `google` | League OAuth2 provider | Yes |
| GitLab | `gitlab` | League OAuth2 provider | Yes |
| Microsoft | `microsoft` | Direct cURL flow | Yes |
| Azure AD | `azuread` | Direct cURL flow | Yes |
| Keycloak | `keycloak` | Direct cURL flow | Yes |

Only these provider names are accepted. TestLink rejects unknown providers, disabled providers, and provider names that are not in this list.

## Prerequisites

Before you configure a provider, make sure that these conditions are true:

- Composer dependencies are installed. The file `vendor/autoload.php` must exist.
- The PHP cURL extension is enabled for Microsoft, Azure AD, and Keycloak.
- TestLink has a public URL that each provider can redirect to.
- HTTPS is configured for the TestLink URL. Use `https://` in `redirect_uri`.
- The TestLink session cookie works during redirects between TestLink and the provider.
- The default authentication method stays `DB` or `LDAP`. Do not set the default authentication method to OAuth.

## How TestLink starts and finishes OAuth login

1. The login page shows one button for each enabled provider.
2. Each button opens `lib/functions/oauth_providers/OAuth2Call.php?oauth2=<provider>`.
3. `OAuth2Call.php` creates a random state value in the form `<provider>$$$<random_hex>`.
4. `OAuth2Call.php` stores the state in the session and redirects to the provider.
5. The provider redirects back to `login.php`.
6. `login.php` validates the state with `hash_equals()` and removes the state.
7. `login.php` gets the provider profile and calls `doAuthorize()`.

The callback works with both callback URL forms:

- `https://YOURTESTLINKSERVER/login.php`
- `https://YOURTESTLINKSERVER/login.php?oauth=<provider>`

When the callback URL has no `oauth` parameter, TestLink reads the provider name from the state prefix.

## Configuration files

TestLink reads OAuth configuration from `$tlCfg->OAuthServers` in `custom_config.inc.php`.

Sample files are in `cfg/oauth_samples/`:

- `cfg/oauth_samples/oauth.github.inc.php`
- `cfg/oauth_samples/oauth.google.inc.php`
- `cfg/oauth_samples/oauth.gitlab.inc.php`
- `cfg/oauth_samples/oauth.microsoft.inc.php`
- `cfg/oauth_samples/oauth.azuread.inc.php`
- `cfg/oauth_samples/oauth.keycloak.inc.php`

Copy the needed sample file to `cfg/` and include it from `custom_config.inc.php` in the TestLink root:

```php
require_once(__DIR__ . '/cfg/oauth.github.inc.php');
```

Replace all placeholders with your provider values. Do not commit real client secrets to version control.

## Common configuration options

All providers use these options:

| Option | Required | Description |
|---|---|---|
| `oauth_enabled` | Yes | Set to `true` to show the login button and allow login. |
| `oauth_name` | Yes | Canonical provider name: `github`, `google`, `gitlab`, `microsoft`, `azuread`, or `keycloak`. |
| `oauth_client_id` | Yes | Client ID from the provider application. |
| `oauth_client_secret` | Yes | Client secret from the provider application. |
| `redirect_uri` | Yes | Exact callback URL registered with the provider. |

Notes:

- The `oauth_name` value must match one supported provider name. Use lowercase.
- TestLink does not use `oauth_icon`. The login button icon is `<oauth_name>.png` from the active theme image folder.
- Default icons exist in `gui/themes/default/images/` and `gui/themes/adminlte4/images/`.
- When the TestLink request uses HTTPS, TestLink changes `http://` to `https://` in `redirect_uri`. Use `https://` in the configuration directly.
- Register the exact `redirect_uri` value with the provider. A difference in scheme, host, port, path, trailing slash, or query string causes a provider error.

### Optional domain restriction

You can set `oauth_domain` for Google, GitLab, Microsoft, Azure AD, and Keycloak:

```php
$tlCfg->OAuthServers['google']['oauth_domain'] = 'example.com';
```

TestLink compares the email domain after the `@` character with `oauth_domain`. The comparison is case-insensitive and exact. It does not match subdomains.

- For Google, GitLab, Microsoft, Azure AD, and Keycloak, TestLink rejects a login when the email domain does not match.
- For Azure AD, TestLink also sends `oauth_domain` as the `domain_hint` authorization parameter.
- GitHub ignores `oauth_domain`.

Leave `oauth_domain` empty or unset to allow all email domains.

## Account mapping and new users

TestLink matches OAuth users by email address.

- If a TestLink user already has the same email address and is active, OAuth login starts a session for that user. This works for existing DB users also.
- If no user exists, TestLink creates a user with authentication type `OAUTH`.
- New users get first and last names from the provider profile. If a name is empty, TestLink creates a `DynGen ...` fallback from the email address.
- TestLink writes a random password for new OAuth users with `tlUser::setPassword()`. Users cannot log in with a TestLink password.
- Each provider must return a non-empty email address. Login fails when the provider does not return an email address.

## Provider setup

### GitHub

1. Open your GitHub account or organization settings.
2. Go to **Developer settings > OAuth Apps > New OAuth App**.
3. Enter an application name and the TestLink home page URL.
4. Set **Authorization callback URL** to the exact `redirect_uri` value.
5. Register the application and copy the **Client ID**.
6. Generate a **Client secret** and copy it.

Configuration sample: `cfg/oauth_samples/oauth.github.inc.php`.

```php
$tlCfg->OAuthServers['github'] = array();
$tlCfg->OAuthServers['github']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';
$tlCfg->OAuthServers['github']['oauth_enabled'] = true;
$tlCfg->OAuthServers['github']['oauth_name'] = 'github';
$tlCfg->OAuthServers['github']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['github']['oauth_client_secret'] = 'CLIENT_SECRET';
```

Behavior:

- TestLink uses the League GitHub provider. Do not set `oauth_url`, `token_url`, or `oauth_profile`.
- TestLink always requests the `user` and `user:email` scopes. You can add more scopes with `oauth_scope` as a space-separated list.
- TestLink first reads the profile email. If it is empty, TestLink requests `/user/emails` and prefers a primary verified email, then a primary or verified email.
- GitHub must return a usable email address. A GitHub account with no accessible email cannot log in.

### Google

1. Open the Google Cloud console for your project.
2. Configure the OAuth consent screen. Add the `openid`, `email`, and `profile` scopes.
3. Add test users when the application is in testing mode.
4. Go to **APIs & Services > Credentials > Create credentials > OAuth client ID**.
5. Select **Web application**.
6. Add the exact `redirect_uri` value to **Authorized redirect URIs**.
7. Create the client and copy the **Client ID** and **Client secret**.

Configuration sample: `cfg/oauth_samples/oauth.google.inc.php`.

```php
$tlCfg->OAuthServers['google'] = array();
$tlCfg->OAuthServers['google']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';
$tlCfg->OAuthServers['google']['oauth_enabled'] = true;
$tlCfg->OAuthServers['google']['oauth_name'] = 'google';
$tlCfg->OAuthServers['google']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['google']['oauth_client_secret'] = 'CLIENT_SECRET';

// Optional email domain whitelist.
$tlCfg->OAuthServers['google']['oauth_domain'] = 'example.com';

// Optional scopes. Defaults are openid email profile.
// $tlCfg->OAuthServers['google']['oauth_scope'] = 'openid email profile';
```

Behavior:

- TestLink uses the League Google provider. Do not set `oauth_url`, `token_url`, or `oauth_profile`.
- The default scopes are `openid email profile`.
- TestLink reads first name, last name, and email from the Google profile.
- TestLink rejects the login when Google does not return an email address or when `oauth_domain` does not match.

### GitLab

1. Open GitLab and go to **User Settings > Applications**.
2. Alternatively, use the group or instance application settings.
3. Enter an application name.
4. Set the **Redirect URI** to the exact `redirect_uri` value.
5. Select the `read_user` scope. The `api` scope also works.
6. Make sure that the application is confidential so that GitLab gives you a secret.
7. Save the application and copy the **Application ID** and **Secret**.

Configuration sample: `cfg/oauth_samples/oauth.gitlab.inc.php`.

```php
$tlCfg->OAuthServers['gitlab'] = array();
$tlCfg->OAuthServers['gitlab']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';
$tlCfg->OAuthServers['gitlab']['oauth_enabled'] = true;
$tlCfg->OAuthServers['gitlab']['oauth_name'] = 'gitlab';
$tlCfg->OAuthServers['gitlab']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['gitlab']['oauth_client_secret'] = 'CLIENT_SECRET';

// Optional scopes. The provider default is api.
// Set read_user for the minimum profile access.
// $tlCfg->OAuthServers['gitlab']['oauth_scope'] = 'read_user';
```

Behavior:

- TestLink uses the League GitLab provider from `omines/oauth2-gitlab`.
- The provider default scope is `api`. Set `oauth_scope` to `read_user` to request the minimum profile scope.
- TestLink reads `name`, `username`, and `email` from the GitLab user profile.
- TestLink requires an email address and rejects the login when the email is empty or outside `oauth_domain`.
- The current integration uses `https://gitlab.com`. It does not have a configuration option for the domain of a self-managed GitLab instance.

### Microsoft

1. Open the Microsoft Entra admin center.
2. Go to **Applications > App registrations > New registration**.
3. Enter an application name and select the supported account types.
4. Add a **Web** redirect URI with the exact `redirect_uri` value.
5. Register the application and copy the **Application (client) ID**.
6. Go to **Certificates & secrets > New client secret**. Copy the secret value.
7. Open **API permissions** and add Microsoft Graph delegated permissions: `openid`, `profile`, `email`, and `User.Read`.
8. Grant admin consent when your tenant requires it.

Configuration sample: `cfg/oauth_samples/oauth.microsoft.inc.php`.

```php
$tlCfg->OAuthServers['microsoft'] = array();
$tlCfg->OAuthServers['microsoft']['redirect_uri'] =
  'https://YOURTESTLINKSERVER/login.php';
$tlCfg->OAuthServers['microsoft']['oauth_enabled'] = true;
$tlCfg->OAuthServers['microsoft']['oauth_name'] = 'microsoft';
$tlCfg->OAuthServers['microsoft']['oauth_client_id'] = 'CLIENT_ID';
$tlCfg->OAuthServers['microsoft']['oauth_client_secret'] = 'CLIENT_SECRET';

$tlCfg->OAuthServers['microsoft']['oauth_url'] =
  'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
$tlCfg->OAuthServers['microsoft']['token_url'] =
  'https://login.microsoftonline.com/common/oauth2/v2.0/token';
$tlCfg->OAuthServers['microsoft']['oauth_profile'] =
  'https://graph.microsoft.com/v1.0/me';
$tlCfg->OAuthServers['microsoft']['oauth_scope'] =
  'openid profile email User.Read';
$tlCfg->OAuthServers['microsoft']['oauth_grant_type'] = 'authorization_code';
$tlCfg->OAuthServers['microsoft']['oauth_force_single'] = true;

// Optional email domain whitelist.
// $tlCfg->OAuthServers['microsoft']['oauth_domain'] = 'example.com';
```

Behavior:

- TestLink uses the configured `oauth_url`, `token_url`, and `oauth_profile` with a direct cURL flow.
- Use `common` in the endpoints for multi-tenant and personal Microsoft accounts. Replace `common` with your tenant ID to limit login to one tenant.
- `oauth_scope` is required. TestLink rejects a configuration without scopes.
- When `oauth_force_single` is true, TestLink sends `prompt=consent` to the authorization endpoint. TestLink does not send `prompt=none`.
- TestLink reads the email from `userPrincipalName`, then `mail`, then `email`.
- TestLink reads the first name from `givenName` and the last name from `surname`.
- TestLink rejects the login when the profile has no email or when `oauth_domain` does not match.

### Azure AD

Use the same app registration steps as Microsoft.

Configuration sample: `cfg/oauth_samples/oauth.azuread.inc.php`.

```php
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

// Optional email domain whitelist and domain_hint.
$tlCfg->OAuthServers['azuread']['oauth_domain'] = 'YOUR_DOMAIN';
```

Behavior:

- TestLink uses the configured `oauth_url`, `token_url`, and `oauth_profile` with a direct cURL flow.
- `oauth_scope` is required. Include `openid` so that the token response includes `id_token`.
- TestLink reads the `oid` claim from the `id_token` payload. The login fails when `id_token` or `oid` is missing.
- When `oauth_domain` is set, TestLink sends it as `domain_hint` on the authorization request and enforces the email domain check.
- TestLink supports both Graph profile fields and legacy profile fields:
  - Email: `email`, `mail`, `userPrincipalName`
  - First name: `given_name`, `givenName`
  - Last name: `family_name`, `surname`
- TestLink reads the email in this order: `email`, `mail`, `userPrincipalName`.
- `oauth_force_single` applies only to the `microsoft` provider. TestLink does not read it for `azuread`.

You can configure both `microsoft` and `azuread` when you need two different applications or tenants. They appear as separate login buttons.

### Keycloak

1. Open the Keycloak Administration Console for your realm.
2. Go to **Clients > Create client**.
3. Select **OpenID Connect** as the client type.
4. Set **Client authentication** to **On**. TestLink uses a confidential client and a client secret.
5. Enable **Standard flow**.
6. Add the exact `redirect_uri` value to **Valid redirect URIs**.
7. Save the client and copy the **Client ID** from the **Settings** tab.
8. Open the **Credentials** tab and copy the **Client secret**.
9. Make sure that the client has the `email` and `profile` client scopes. The default scopes usually include them. Add them when your realm removed them.

Configuration sample: `cfg/oauth_samples/oauth.keycloak.inc.php`.

```php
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

// Optional email domain whitelist.
// $tlCfg->OAuthServers['keycloak']['oauth_domain'] = 'example.com';
```

Behavior:

- TestLink uses the configured `oauth_url`, `token_url`, and `oauth_profile` with a direct cURL flow.
- Replace `YOUR_KEYCLOAK_SERVER` and `YOUR_REALM` with your Keycloak host and realm name. TestLink uses HTTPS for all three endpoints.
- The three endpoints must be reachable from the browser and from the TestLink server.
- `oauth_scope` is required. Use `openid profile email` so that the userinfo response has the email and name claims.
- TestLink requests the Keycloak userinfo endpoint with the access token.
- TestLink reads the email from `email`, then `mail`. The login fails when the email is empty.
- TestLink reads the first name from `given_name` or `givenName`, and the last name from `family_name` or `surname`. It uses `name` when both names are empty.
- TestLink reads the login name from `preferred_username`. It uses the email address when the login name is empty.
- TestLink sends `oauth_domain` only as an email domain check. Keycloak does not receive `prompt` or `domain_hint` parameters from TestLink.
- TestLink verifies TLS certificates. If Keycloak uses a private CA, install its CA certificate on the TestLink server.

## Troubleshooting

| Symptom or message | Cause and correction |
|---|---|
| No OAuth button on the login page | Make sure that `oauth_enabled` is true, `oauth_name` is a supported lowercase name, and the provider entry is in `$tlCfg->OAuthServers`. |
| Button icon is missing | Make sure that the file `<oauth_name>.png` exists in the active theme image folder. |
| `Invalid OAuth provider.` | Check `oauth_name` and the provider name in the callback URL. Make sure that the provider is configured and enabled. |
| `Invalid OAuth state. Please try again.` | The state is missing, expired, already used, or from another session. Start again from the login page. Make sure that session cookies work across the redirect. |
| `OAuth provider is not configured correctly.` | Check `redirect_uri`, `oauth_client_id`, and `oauth_client_secret`. For Microsoft, Azure AD, and Keycloak, also check `oauth_url`, `token_url`, `oauth_profile`, and `oauth_scope`. |
| Provider shows `redirect_uri_mismatch` or a redirect URI error | Register the exact `redirect_uri` value at the provider. Check scheme, host, port, path, trailing slash, and query string. |
| `OAuth provider did not return an email address.` | The provider profile has no accessible email. Check provider scopes and account email visibility. For GitHub, make sure the app can access `user:email`. |
| `OAuth user email domain is not allowed.` | The email domain does not match `oauth_domain`. Correct the configuration or use a permitted account. |
| `An error occurred during getting token.` | Check the client ID, client secret, secret expiry, redirect URI, endpoints, tenant ID, and server network access. For Azure AD, make sure that the request includes `openid` and the response has `id_token`. |
| `Unable to retrieve user profile.` | Check `oauth_profile`, provider API permissions, scopes, and server network access. For Microsoft and Azure AD, check the `User.Read` permission. For Keycloak, check the client scopes and the userinfo endpoint. |
| TLS or certificate error on Microsoft, Azure AD, or Keycloak | TestLink verifies TLS certificates. Install the correct CA certificates on the server. Do not disable certificate verification. |
| Login works for some users but fails for others | Check `oauth_domain`, provider email visibility, user email, and active TestLink user status. |

## Modifying or adding providers

The provider list is a whitelist in `lib/functions/oauth_api.php`. The login screen also checks the icon and provider file names.

To add a new provider, update these files:

- `lib/functions/oauth_api.php`: add the provider name to `oauth_supported_providers()`.
- `lib/functions/oauth_providers/OAuth2Call.php`: add authorization URL logic.
- `lib/functions/oauth_providers/<provider>.php`: add the profile retrieval function `oauth_get_token()`.
- `gui/themes/default/images/<provider>.png` and `gui/themes/adminlte4/images/<provider>.png`: add the icon files.
- `cfg/oauth_samples/`: add a sample configuration file with placeholders.
