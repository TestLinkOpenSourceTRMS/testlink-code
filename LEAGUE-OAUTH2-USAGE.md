# `league/oauth*` (and `omines/oauth2-gitlab`) — Usage Details

- **Project:** testlink-new-tree
- **Generated:** 2026-12-22
- **Purpose:** document in detail how the OAuth2 composer packages are used in the codebase (login flow, classes/methods called, configuration, and known issues)

## Packages under analysis

| Package | Installed | Role in the project |
|---|---|---|
| `league/oauth2-client` | 2.9.0 | Core OAuth2 client library (authorization code grant, CSRF `state`, tokens, resource owners). Provides `AbstractProvider`, `AccessToken`, `GenericProvider`, exception classes, and PSR-7 request factory (via `guzzlehttp/psr7`). |
| `league/oauth2-github` | 2.0.0 | `League\OAuth2\Client\Provider\Github` + `GithubResourceOwner`. Used for **Github** login. |
| `league/oauth2-google` | 3.0.4 | `League\OAuth2\Client\Provider\Google` + `GoogleUser`. Used for **Google** login. |
| `omines/oauth2-gitlab` | 3.4.0 | `Omines\OAuth2\Client\Provider\Gitlab` + `GitlabResourceOwner` (extends `league/oauth2-client`). Used for **GitLab** login. |

> **Note:** `microsoft` / `azuread` providers are **NOT** implemented with the league packages. They use a hand-rolled flow inside `OAuth2Call.php` (`$clientType = 'testLink'`, manual URL building, no league classes). Only `gitlab`, `github`, `google` use the league/omines packages.

---

## 1. Architecture overview

### Entry point: login screen buttons

- `lib/functions/oauth_api.php` → `oauth_link($oauthCfg)` builds the redirect URL for each configured provider:
  ```
  lib/functions/oauth_providers/OAuth2Call.php?oauth2=<oauth_name>
  ```
  Supported names: `azuread`, `gitlab`, `github`, `google`, `microsoft`.
- `login.php` → `init_gui()` builds `$gui->oauth[$name]` (name, link, icon) for every provider where `oauth_enabled == true`, reading from `config_get('OAuthServers')`.
- Templates render the buttons:
  - `gui/templates/dashio/login/login-dashio.tpl`
  - `gui/templates/dashio/login/login-model-marcobiedermann.tpl`
  - `gui/templates/tl-classic/login/login-model-marcobiedermann.tpl`

  Example (`login-dashio.tpl`, lines 74-76):
  ```smarty
  {foreach from=$gui->oauth item=oauth_item}
    <a style="text-decoration: none;" href="{$oauth_item->link}">...
  ```

### Phase A — redirect to provider (uses league packages)

`lib/functions/oauth_providers/OAuth2Call.php`:

1. Reads provider config from `getOAuthProviderCfg($oauth2Name)` (defined in `oauth_api.php`, backed by `$tlCfg->OAuthServers[]`).
2. If `$_GET['code']` is **not** set (first visit), it:
   - builds `$providerCfg = ['clientId', 'clientSecret', 'redirectUri']`,
   - instantiates the league/omines provider:
     - `gitlab` → `new Omines\OAuth2\Client\Provider\Gitlab($providerCfg)`
     - `github` → `new \League\OAuth2\Client\Provider\Github($providerCfg)` (with `$urlOpt = ['scope' => ['user','user:email','public_profile']]`)
     - `google` → `new League\OAuth2\Client\Provider\Google($providerCfg)`
   - calls `$authUrl = $provider->getAuthorizationUrl($urlOpt);`
   - stores the CSRF state: `$_SESSION['oauth2state'] = $provider->getState();`
   - `header('Location: ' . $authUrl); exit;`
   - For `microsoft`/`azuread` it builds the URL manually (`$clientType = 'testLink'`) and embeds the provider id inside the `state` parameter (`"<name>$$$<random>"`), because those providers don't allow a query string on the redirect URL.

### Phase B — callback, token exchange, user profile (uses league packages)

`login.php` → `case 'oauth':` (lines 54-91):

1. Requires `$args->oauth_code`; otherwise renders the login screen.
2. Validates the provider against the `OAuthServers` whitelist (`validateOauth()`).
3. `include_once("<oauth_name>.php")` loads the provider-specific function `oauth_get_token($authCfg, $code)` from `lib/functions/oauth_providers/<name>.php`.
4. Calls `$user_token = oauth_get_token($oauth_params, $args->oauth_code);`
5. On success, `$op = doAuthorize($db, $user_token->options->user, 'oauth', $user_token->options);` creates/loads the TestLink session.

Each `oauth_providers/<name>.php` defines `oauth_get_token()`, which (identical pattern for `github.php`, `gitlab.php`, `google.php`):

1. Rebuilds `$providerCfg` (same shape as Phase A).
2. Instantiates the same provider class.
3. **CSRF check** (recommended by the league docs):
   ```php
   if (empty($_GET['state']) || ($_GET['state'] !== $_SESSION['oauth2state'])) {
       throw new Exception("OAuth CSRF Check using $_SESSION['oauth2state'] -> Failed!", 1);
   }
   ```
4. **Token exchange** (authorization code grant):
   ```php
   $token = $provider->getAccessToken('authorization_code', ['code' => $_GET['code']]);
   ```
5. **Resource owner lookup**:
   ```php
   $user = $provider->getResourceOwner($token);
   ```
6. Maps provider-specific user fields into the result:
   - **github** (`GithubResourceOwner`): `getName()`, `getEmail()`; if email is null (private on GitHub) it issues an authenticated API request to `https://api.github.com/user/emails` via
     ```php
     $request = $provider->getAuthenticatedRequest('GET', 'https://api.github.com/user/emails', $token);
     $array   = $provider->getParsedResponse($request);
     ```
     and picks the entry with `primary === true`. `login` is set to the email.
   - **gitlab** (`GitlabResourceOwner`): `getName()`, `getEmail()`, `getUserName()` (login).
   - **google** (`GoogleUser`): `getFirstName()`, `getLastName()`, `getEmail()` (login = email).
7. Returns `stdClass { status: {status: tl::OK, msg: null}, options: {givenName, familyName, user, email, login, auth: 'oauth'} }`.

> All three provider callbacks wrap the resource-owner lookup in `try/catch (Exception $e) { exit('Oh dear...'); }` — a very opaque failure path (see §5).

---

## 2. League / Omines API surface actually used

| API | Where used | Purpose |
|---|---|---|
| `new <Provider>($providerCfg)` | `OAuth2Call.php`, `github.php`, `gitlab.php`, `google.php` | Instantiate the provider with `clientId`, `clientSecret`, `redirectUri`. |
| `Provider::getAuthorizationUrl(array $urlOpt)` | `OAuth2Call.php` | Build the provider's authorization URL; `$urlOpt` only used to pass `scope` for GitHub. |
| `Provider::getState()` | `OAuth2Call.php` | Retrieve the CSRF `state` just generated (stored in `$_SESSION['oauth2state']`). |
| `Provider::getAccessToken('authorization_code', ['code' => ...])` | `github.php`, `gitlab.php`, `google.php` | Exchange the authorization code for an `AccessToken`. |
| `Provider::getResourceOwner($token)` | `github.php`, `gitlab.php`, `google.php` | Fetch the user profile from the provider. |
| `Provider::getAuthenticatedRequest('GET', $url, $token)` | `github.php` only | Build an authenticated PSR-7 request to `https://api.github.com/user/emails` when the primary email is private. |
| `Provider::getParsedResponse($request)` | `github.php` only | Parse the JSON response of the authenticated request. |
| `GithubResourceOwner::{getName,getEmail}` | `github.php` | Map to `options->user/email/givenName/familyName`. |
| `GitlabResourceOwner::{getName,getEmail,getUserName}` | `gitlab.php` | Same, plus `login`. |
| `GoogleUser::{getFirstName,getLastName,getEmail}` | `google.php` | Same. |
| `League\OAuth2\Client\Provider\GenericProvider` | `lib/experiments/lea.php` only | Experimental use of the generic (custom-URL) provider. Not used in production flow. |
| `League\OAuth2\Client\Provider\Exception\IdentityProviderException` | `lib/experiments/lea.php` only | Exception handling in the experiment. The production provider files use a generic `catch (Exception $e)` instead (see §5). |

**Not used from the installed packages:**
- No `RefreshToken` grant flow (tokens are not persisted; only used for the initial login).
- No `client_credentials` or `password` grants (the `oauth_grant_type` key in the sample configs is vestigial; the code always passes `'authorization_code'`).
- No `hostedDomain` / G Suite restriction for Google (config sample mentions it, but no code path sets it).
- No scope configuration for Google or GitLab (only GitHub passes `scope` via `$urlOpt`; the GitLab sample comment references "managing scopes" but nothing is implemented).
- `phpmailer/phpmailer`'s `OAuth` / `OAuthTokenProvider` (which *does* depend on `league/oauth2-client`) is **not** used for SMTP in this codebase (`setOAuth` never called in project code).

---

## 3. Configuration model

Providers are configured via `$tlCfg->OAuthServers[]` (default: empty array in `config.inc.php` lines 486-505; per-provider samples in `cfg/oauth_samples/`).

### Keys consumed by the code

| Key | Used in | Meaning |
|---|---|---|
| `oauth_name` | `oauth_api.php`, `login.php`, `OAuth2Call.php` | Provider id (must match the file name `oauth_providers/<name>.php` and the `?oauth=<name>` / `?oauth2=<name>` query param). |
| `oauth_enabled` | `login.php::init_gui()` | Whether to show the login button. |
| `oauth_client_id` | `OAuth2Call.php`, `oauth_get_token()` | Passed as `clientId` to the league provider. |
| `oauth_client_secret` | `OAuth2Call.php`, `oauth_get_token()` | Passed as `clientSecret`. |
| `redirect_uri` | `OAuth2Call.php`, `oauth_get_token()` | Passed as `redirectUri`. Automatically upgraded `http://` → `https://` when `$_SERVER['HTTPS']` is set. |
| `oauth_scope`, `oauth_url`, `oauth_domain`, `oauth_force_single` | only `microsoft`/`azuread` branch in `OAuth2Call.php` | Ignored by the league-based providers. |

### Files

- `config.inc.php` (lines 486-505): declares `$tlCfg->OAuthServers = array();` with comments pointing at the samples.
- `cfg/oauth_samples/oauth.gitlab.inc.php`, `oauth.github.inc.php`, `oauth.google.inc.php`, `oauth.microsoft.inc.php`, `oauth.azuread.inc.php`: sample configs (containing **real** TestLink dev-team client credentials — see §5).
- `custom_config.inc.php.example.github_oauth`, `custom_config.inc.php.example.gitlab_oauth`: user-facing examples.
- `custom_config.inc.php.github.testlinkOauth.php`: a real (non-example) config checked into the tree.

---

## 4. Call graph

```
login screen (Smarty template)
    └─ <a href="lib/functions/oauth_providers/OAuth2Call.php?oauth2=<name>">
         │  (link built by oauth_link() in oauth_api.php)
         ▼
  OAuth2Call.php  [no ?code= yet]
    ├─ getOAuthProviderCfg()        (oauth_api.php)
    ├─ new League\...\Github|Google | Omines\...\Gitlab
    ├─ $provider->getAuthorizationUrl()
    ├─ $_SESSION['oauth2state'] = $provider->getState()
    └─ header('Location: ' . $authUrl); exit;
         │
         ▼  (user authorizes on the provider, provider redirects back)
  login.php?action=oauth&oauth=<name>&code=...&state=...
    ├─ init_args()  →  validateOauth()  (whitelist against OAuthServers)
    ├─ include_once("<name>.php")
    └─ oauth_get_token($oauth_params, $args->oauth_code)   [oauth_providers/<name>.php]
         ├─ new <same provider class>
         ├─ CSRF check: $_GET['state'] === $_SESSION['oauth2state']
         ├─ $provider->getAccessToken('authorization_code', ['code' => ...])
         ├─ $provider->getResourceOwner($token)
         │    └─ (github only) getAuthenticatedRequest + getParsedResponse
         │       to https://api.github.com/user/emails when email is private
         └─ return stdClass {status, options{user,email,login,...}}
              │
              ▼
  doAuthorize($db, $user, 'oauth', $options)   (doAuthorize.php)
    → normal session login with auth='oauth'
```

---

## 5. Observations and issues found in the code

1. **`require('autoload.php')` has no reachable target in this checkout.**
   - `OAuth2Call.php` (top-level script) does `require('autoload.php')` at line 14, **before** any `chdir`. The provider callbacks do the same (line 14 of `github.php` / `gitlab.php` / `google.php`).
   - The PHP `include_path` for the web SAPI is the **default** `.;C:\php\pear` (verified from `php.ini`; no `auto_prepend_file`, no `SetEnv PHP_...` override).
   - There is **no file named `autoload.php`** at the project root, at `htdocs/`, at `lib/functions/`, or at `lib/functions/oauth_providers/` — and `C:\php\pear` is absent. The **only** `autoload.php` in the entire htdocs tree is `vendor/autoload.php` (composer's), which is named `vendor/autoload.php`, not `autoload.php`.
   - `config.inc.php` (line 11) and `oauth_api.php` (line 13) contain **no** `require`/`include` of `vendor/autoload.php` or any SPL autoloader, so the composer autoloader is **not** loaded before line 14.
   - Net effect: in **this checkout**, the OAuth redirect would fatal at line 14 with `Failed opening required 'autoload.php' (include_path='. ;C:\php\pear')`.
   - **Why the flow still works in production:** `lib/functions/oauth_providers/test.txt` contains real, dated OAuth redirect/token URLs (GitHub/GitLab), proving the flow succeeded on the live box. That implies the deployment had a **root `autoload.php` shim** (a one-line `require 'vendor/autoload.php';`) that is **not committed to git** and **not present in this working copy**. Verify the shim exists in the target environment (or, better, remove the ambiguity entirely).
   - **Recommended fix:** replace the bare `require('autoload.php')` in `OAuth2Call.php`, `github.php`, `gitlab.php`, `google.php` with a path-absolute require of the composer autoloader, e.g. `require_once(dirname(__DIR__, 2) . '/vendor/autoload.php');` (from `lib/functions/oauth_providers/`). This also matches the pattern already used in `lib/results/*.php` (`require_once('../../vendor/autoload.php')`).

2. **CSRF exception message is truncated.** In all three provider files:
   ```php
   $msg = "OAuth CSRF Check using $_SESSION['oauth2state'] -> Failed!";
   throw new Exception("OAuth CSRF Check using ", 1);   // $msg is never used
   ```

3. **Opaque failure handling.** `catch (Exception $e) { exit('Oh dear...'); }` hides the real provider error (identity provider exception, network failure, bad credentials). It also catches the CSRF `Exception` thrown just above, which was probably not intended to end up there. The league `IdentityProviderException` should be caught specifically (as done correctly in `lib/experiments/lea.php`).

4. **Committed credentials.** `cfg/oauth_samples/*`, `custom_config.inc.php.github.testlinkOauth.php`, and the files under `lib/experiments/` contain real client IDs/secrets for the TestLink dev team (GitHub user `testlinkOAuth`, Google `...apps.googleusercontent.com`, a GitLab secret). Even if those accounts are only for development, they should be removed from the tree or rotated.

5. **`$oauthCfg` vs `$oauthCfg` typo bug (microsoft/azuread branch of `OAuth2Call.php`).** The variable read is `$oauthCfg['oauth_domain']` / `$oauthCfg['oauth_force_single']` while the config is loaded into `$cfg`. On PHP 8 this throws `Warning: Undefined variable $oauthCfg` and the domain-hint / prompt options are silently dropped.

6. **GitHub scopes are not configurable.** Only hardcoded `['user','user:email','public_profile']` is passed in `OAuth2Call.php`; the `oauth_scope` config key is ignored for GitHub. (And the scope param is not passed at all on the callback leg, which is fine, but worth knowing.)

7. **`session_start()` is called in `OAuth2Call.php` after the provider is built** — fine, but note `login.php` later calls `doSessionStart(true)`; the session cookie is therefore started on two different code paths that must agree on `session_name`/cookie params.

8. **The `code` parameter is validated as `STRING_N` length 4000** in `init_args()` — good, but `state` is only 100 chars; league's `state` is a 32-byte hex (64 chars), so it fits, but it is worth re-checking when switching providers that use longer states.

9. **Duplicated code.** The three provider files (`github.php`, `gitlab.php`, `google.php`) are ~90% identical; only the provider class and the field mapping differ. A single generic `oauth_get_token()` with a small map `name → [provider class, field extractors]` would remove the triplication.

10. **`lib/experiments/*`** (`gitlab.php`, `google.php`, `lea.php`) are throwaway scripts that hardcode credentials and dump the resource owner with `var_dump`. They are safe to delete; `lea.php` is the only place `GenericProvider` and `IdentityProviderException` are exercised.

11. **PHP 8.5 compatibility reminder** (see `PHP85-COMPATIBILITY-REPORT.md`): `league/oauth2-github` 2.0.0 and `league/oauth2-google` 3.0.4 declare **no** `php` constraint (UNKNOWN); `league/oauth2-client` 2.9.0 is OK on 8.5 (`<8.6.0` upper bound, fine). `omines/oauth2-gitlab` 3.4.0 is OK (`>=7.2`). Upgrading `oauth2-github` → `^3.1` and `oauth2-google` → `^5.0` would give declared PHP 8.x constraints; both involve class/API changes to verify against the files in §4.

---

## 6. Minimal example (how a provider is used)

The full pattern, condensed (from `gitlab.php`):

```php
require('autoload.php');   // vendor/autoload.php (see issue #1)

function oauth_get_token($authCfg, $code) {
    $result = new stdClass();
    $result->status = ['status' => tl::OK, 'msg' => null];

    $redirectUri = $authCfg['redirect_uri'];
    if (isset($_SERVER['HTTPS'])) {
        $redirectUri = str_replace('http://', 'https://', $redirectUri);
    }

    $provider = new Omines\OAuth2\Client\Provider\Gitlab([
        'clientId'     => $authCfg['oauth_client_id'],
        'clientSecret' => $authCfg['oauth_client_secret'],
        'redirectUri'  => $redirectUri,
    ]);

    // CSRF check (from the league docs)
    if (empty($_GET['state']) || $_GET['state'] !== $_SESSION['oauth2state']) {
        throw new Exception("OAuth CSRF Check failed", 1);
    }

    // Authorization-code grant
    $token = $provider->getAccessToken('authorization_code', ['code' => $_GET['code']]);

    $user = $provider->getResourceOwner($token);

    $result->options = new stdClass();
    $result->options->givenName = $user->getName();
    $result->options->familyName = $user->getName();
    $result->options->user  = $user->getEmail();
    $result->options->email = $user->getEmail();
    $result->options->login = $user->getUserName();
    $result->options->auth  = 'oauth';
    return $result;
}
```

---

## 7. File inventory (league/oauth* usage, non-vendor)

| File | Uses |
|---|---|
| `lib/functions/oauth_api.php` | No direct use; builds links + loads `OAuthServers` config (`getOAuthProviderCfg`, `oauth_link`). |
| `lib/functions/oauth_providers/OAuth2Call.php` | `Omines\...\Gitlab`, `League\...\Github`, `League\...\Google` — Phase A (redirect). |
| `lib/functions/oauth_providers/github.php` | `League\...\Github`, `GithubResourceOwner`, `getAuthenticatedRequest`, `getParsedResponse` — Phase B. |
| `lib/functions/oauth_providers/gitlab.php` | `Omines\...\Gitlab`, `GitlabResourceOwner` — Phase B. |
| `lib/functions/oauth_providers/google.php` | `League\...\Google`, `GoogleUser` — Phase B. |
| `lib/functions/oauth_providers/microsoft.php`, `azuread.php` | No league classes (manual flow). |
| `login.php` | Orchestrates Phase B (`case 'oauth'`, `validateOauth`, `oauth_get_token` call). |
| `gui/templates/dashio/login/*.tpl`, `gui/templates/tl-classic/login/*.tpl` | Render the provider buttons from `$gui->oauth`. |
| `cfg/oauth_samples/*.inc.php`, `custom_config.inc.php.example.*_oauth`, `custom_config.inc.php.github.testlinkOauth.php` | `$tlCfg->OAuthServers` configuration. |
| `lib/experiments/gitlab.php`, `google.php`, `lea.php` | Standalone experiments; `lea.php` also uses `GenericProvider` + `IdentityProviderException`. |
