# Plan: refactor OAuth integration to match reference (`testlink_1_9_20_fixed`)

## 1. Objective and scope

Adapt the OAuth login implementation on branch `2.0.0-20261226-refactor-oauth` (base commit `86d759482`) to the reference implementation on branch `testlink_1_9_20_fixed` (reference snapshot `cb376a352`), while preserving this branch's AdminLTE 4 login page changes and fixing defects in the reference code.

Scope:

- OAuth provider initiation, callback handling and token/user-profile retrieval.
- OAuth-related configuration, sample files, icons and legacy entry points.
- OAuth-related integration points in `lib/functions/doAuthorize.php`.
- Do not copy real credentials from the reference samples or unrelated login security rewrites.

Out of scope unless explicitly requested:

- Reference `authorizePostProcessing()` destination rewrite.
- Reference `configCheck.php` bootstrap-order change.
- Reference `sso_only` feature (documented as an optional follow-up in section 10).

## 2. Current state vs reference

| Area | Current branch | Reference | Adaptation |
|---|---|---|---|
| Provider initiation | `oauth_api.php` builds the authorization URL directly, includes `prompt=none`, `domain_hint` and `state=<provider>` | `oauth_link()` points to `lib/functions/oauth_providers/OAuth2Call.php?oauth2=<provider>` | Introduce `OAuth2Call.php` as the single initiation endpoint; keep `login.php` as the callback |
| GitHub / Google | Manual cURL token and profile calls | League OAuth2 Client providers | Rewrite with `league/oauth2-github` and `league/oauth2-google` |
| GitLab | Not implemented | `Omines\OAuth2\Client\Provider\Gitlab` via `omines/oauth2-gitlab` | Add `lib/functions/oauth_providers/gitlab.php` |
| Microsoft / Azure AD | Manual cURL flow | Manual cURL flow, moved under the shared OAuth2 state flow | Retain direct flow, fix configuration/state/security issues below |
| CSRF state | Static provider name in `state` | Random state in `$_SESSION['oauth2state']`, provider parsed from `<name>$$$<random>` | Implement cryptographically random, validated, one-time state for all providers |
| Provider whitelist | Provider filename read from `$_GET['oauth']` | Whitelist against configured `OAuthServers` | Whitelist and resolve canonical provider name; never include arbitrary input |
| Icons | Configurable `oauth_icon` per provider | Derived from provider name: `<oauth_name>.png` | Derive icon filename; add `gitlab.png` to both theme image folders |
| Samples | Stale files under `cfg/samples/` | `cfg/oauth_samples/oauth.<provider>.inc.php` | Replace stale examples with new sample files using placeholders only |
| Dependencies | `league/oauth2-client`, `league/oauth2-github`, `league/oauth2-google`, `omines/oauth2-gitlab` already in `composer.json` | Same packages | Use existing `vendor/autoload.php`; no dependency changes expected |
| Legacy return page | `microsoftoauth.php` exists | Not needed because callback identifies provider from state | Delete after confirming no remaining references |

## 3. Target OAuth flow

1. Login page renders one button per enabled entry in `$tlCfg->OAuthServers`. Each button links to:

   ```
   lib/functions/oauth_providers/OAuth2Call.php?oauth2=<provider>
   ```

2. `OAuth2Call.php`:
   - Loads configuration, common functions, OAuth API helper and Composer autoload.
   - Resolves and validates the requested provider against configured, enabled OAuth servers.
   - Starts the TestLink session.
   - Generates state in the form `<canonical_provider_name>$$$<random_hex>` and stores it in `$_SESSION['oauth2state']`.
   - Redirects to the provider authorization URL:
     - GitHub, Google, GitLab: League OAuth2 provider `getAuthorizationUrl()`, with the explicit state passed/stored.
     - Microsoft, Azure AD: authorization URL built from config with the same state, `response_type=code`, `client_id`, `redirect_uri`, `scope`.
   - Does not call `prompt=none`. For Microsoft, `oauth_force_single` adds `prompt=consent`. For Azure AD, `oauth_domain` adds `domain_hint` only when configured and non-empty.

3. Provider redirects back to `redirect_uri` (normally `login.php`, optionally `login.php?oauth=<provider>`).

4. `login.php`:
   - Detects OAuth callback from `oauth` parameter or from the state prefix when no provider query parameter is present (required for providers that do not allow query strings in the registered redirect URI).
   - Resolves the canonical provider name against enabled configured servers.
   - Validates `state` against `$_SESSION['oauth2state']` using `hash_equals()`; rejects missing or mismatched state.
   - Clears the stored state after validation/use.
   - Includes the provider file by explicit path under `lib/functions/oauth_providers/`.
   - Calls `oauth_get_token($providerCfg, $code)`.
   - On success, starts the session and calls `doAuthorize($db, $user_token->options->user, 'oauth', $user_token->options)`.
   - On failure, renders the login screen with a user-facing note instead of dying silently or exposing exceptions.

## 4. File-by-file implementation plan

### 4.1 `lib/functions/oauth_api.php`

- Change `oauth_link($oauthCfg)` to return the `OAuth2Call.php?oauth2=<provider>` link for supported providers:
  - `azuread`, `gitlab`, `github`, `google`, `microsoft`.
- URL-encode the provider name and use a defined return value for unsupported providers (do not return an undefined `$url`).
- Keep HTTPS normalization of `redirect_uri` compatible with existing configs.
- Add `getOAuthProviderCfg($provider)`:
  - Trim and compare provider names case-insensitively.
  - Return the matching config entry, or `null`/false when not found.
  - Expose a helper or return only configured providers; validation must also reject disabled providers where appropriate.
- Add shared state helpers if useful (generate state, validate/clear state) so `OAuth2Call.php` and `login.php` use one implementation.

### 4.2 New: `lib/functions/oauth_providers/OAuth2Call.php`

- Bootstrap with robust absolute paths based on `__DIR__`:
  - `dirname(__DIR__, 3) . '/config.inc.php'`
  - Then `common.php`, `oauth_api.php`
  - `require_once dirname(__DIR__, 3) . '/vendor/autoload.php'`
- Do not use the reference's brittle `explode('lib', __DIR__)` path lookup or `require('autoload.php')`.
- Validate `$_GET['oauth2']` via the configured provider lookup; return an error/HTTP 400 rather than throwing an uncaught exception.
- Preserve HTTPS upgrade behavior for `redirect_uri`.
- For League providers:
  - Build provider config with `clientId`, `clientSecret`, `redirectUri`.
  - Generate state with the provider-name prefix and pass it to the authorization URL.
  - Store the full state string in `$_SESSION['oauth2state']`.
  - GitHub scopes: `user`, `user:email` (avoid relying on non-standard scopes).
- For Microsoft/Azure AD:
  - Use `$cfg` consistently, not the reference's undefined `$oauthCfg`.
  - Guard optional keys with `isset`/`!empty`.
  - Build and validate the authorization URL from `oauth_url`.
- Start the session before writing state; reuse the project session helper where appropriate.
- Redirect with `header('Location: ...')` and `exit`.

### 4.3 `lib/functions/oauth_providers/github.php`

- Rewrite using `League\OAuth2\Client\Provider\Github`.
- Load Composer autoload via `__DIR__`; do not use bare `require('autoload.php')`.
- Use the `$code` argument and configured `redirect_uri`, not undefined variables or `$_GET['code']` directly.
- Rely on central state validation in `login.php` (or validate consistently and avoid duplicate checks).
- Retrieve resource owner:
  - Map name to `givenName` / `familyName`.
  - Use `getEmail()`; if null/empty, request `https://api.github.com/user/emails` with the authenticated request and select the primary verified email.
  - Set `options->user`, `options->email` to the resolved email and `options->auth = 'oauth'`.
  - Return a structured `tl::ERROR` result if token/profile/email retrieval fails; do not `exit('Oh dear...')` or dump exception details.
- Remove the old cURL and query-string token/profile logic, including the undefined `$oauthCfg`.

### 4.4 `lib/functions/oauth_providers/google.php`

- Rewrite using `League\OAuth2\Client\Provider\Google` and Composer autoload via `__DIR__`.
- Remove the hardcoded development redirect URI bug in the current provider.
- Map resource owner fields:
  - `givenName` = `getFirstName()`
  - `familyName` = `getLastName()`
  - `user`, `email`, `login` = `getEmail()`
  - `auth = 'oauth'`
- If `oauth_domain` is configured and non-empty, enforce the email-domain whitelist; treat missing email as an authentication error.
- Return structured errors instead of throwing uncaught exceptions.

### 4.5 New: `lib/functions/oauth_providers/gitlab.php`

- Add provider using `Omines\OAuth2\Client\Provider\Gitlab`.
- Build provider config with `clientId`, `clientSecret`, `redirectUri`.
- Map resource owner:
  - `givenName` / `familyName` from `getName()`
  - `user` / `email` from `getEmail()`
  - `login` from `getUserName()` (fall back safely if unavailable)
  - `auth = 'oauth'`
- Require a usable email for TestLink account mapping; return a structured error when absent.
- Handle token/profile exceptions cleanly.
- Optionally support a configured custom GitLab base URL only if the config contract defines it; otherwise keep reference default behavior.

### 4.6 `lib/functions/oauth_providers/microsoft.php` and `azuread.php`

Keep the manual cURL token/profile flow for parity with the reference, but do not copy its defects:

- Use `$authCfg` consistently; check required config keys and HTTP/JSON failures before indexing results.
- Microsoft:
  - Use configured `oauth_url`, `token_url`, `oauth_profile`, scopes and redirect URI.
  - Map `givenName`, `surname`, `userPrincipalName` as currently/reference.
  - Return `tl::ERROR` with a useful message when token or profile is missing.
- Azure AD:
  - Use `$authCfg['oauth_profile']` instead of hardcoding the Graph URL.
  - Normalize profile fields to support both Graph-style and legacy-style responses:
    - email: `email` / `mail` / `userPrincipalName`
    - given name: `given_name` / `givenName`
    - family name: `family_name` / `surname`
  - Decode JWT payload using base64url-safe handling; verify `oid` presence as in reference.
  - Domain restriction: compare against the normalized email domain only when `oauth_domain` is configured and non-empty; handle case-insensitive domains and missing email safely.
- Security/quality fixes to apply to both:
  - Do not disable TLS certificate verification with `CURLOPT_SSL_VERIFYPEER = false`; use secure default/true.
  - Avoid `curl_close()` on PHP 8.5 because it is deprecated according to the repository's PHP 8.5 analysis; let handles be released automatically or guard for older PHP.
  - Do not echo raw cURL errors, var_dump responses, or call `die()` inside provider functions.
  - Validate CSRF state through the common login/OAuth flow for these providers too; the reference only sets state in `OAuth2Call.php`, so the callback validation must be added.

### 4.7 `login.php`

Preserve all AdminLTE 4 login page work (template selection, `loginBgName` normalization, current rendering functions and POST/login behavior), and merge only the OAuth flow changes:

- `init_args()`:
  - Add `code` (max 4000) and `state` (max 100) input parameters.
  - Detect OAuth action when:
    - `oauth` is non-empty (current behavior), or
    - `code` and `state` are present and state contains `$$$`.
  - Parse provider from state prefix when `oauth` is absent.
  - Validate/resolve provider against enabled `OAuthServers` and store canonical `oauth_name` and `oauth_code`.
  - Preserve existing `viewer`/other login parameters used by the AdminLTE login form; do not blindly overwrite unrelated fields.
- Add `validateOauth($name)` / canonical resolver:
  - Case-insensitive comparison against configured `oauth_name`.
  - Reject unknown or disabled services with a generic error and safe login screen handling.
- OAuth callback case:
  - Require provider file via explicit path:
    ```php
    __DIR__ . '/lib/functions/oauth_providers/' . $provider . '.php'
    ```
    after the name is resolved against the whitelist.
  - Validate `$_GET['state']` against `$_SESSION['oauth2state']` using `hash_equals()`.
  - Clear state after use.
  - Call `oauth_get_token($oauth_params, $code)`.
  - On success, call `doSessionStart(true)`, then `doAuthorize(...)` with an options object including `doSessionExistsCheck` set appropriately.
  - On failure, set `$gui->note` and render login screen.
  - Do not use the reference's missing include path (`$args->oauth_name . '.php'`) or arbitrary include from request data.
- `init_gui()`:
  - Set icon to `$name . '.png'` (aligned with reference).
  - Keep existing template contract `$gui->oauth[$name]->link/name/icon`.
- Bootstrap:
  - Keep current `config.inc.php` / `common.php` / include path setup unless a separate verified change is required; do not adopt the reference's `configCheck.php` reorder blindly.
- Do not port the reference `authorizePostProcessing()` destination validation rewrite in this change.

### 4.8 `lib/functions/doAuthorize.php`

Port the OAuth-relevant integration fixes:

- Normalize new OAuth-created user names:
  - Trim `firstName` and `lastName`.
  - If empty, generate a safe fallback from the email local part/domain using `DynGen ...` style, with safe handling when the email has no `@` (avoid undefined array offset).
  - If email is absent, fail with a clear error rather than creating a malformed user.
- New-user password:
  - Any unusable generated password is acceptable, but it must go through `tlUser::setPassword()` so the current `password_hash()` implementation is used.
  - Do not copy the reference's legacy double-`md5` chain as a requirement; prefer a random unguessable generated value.
- Session check guard:
  - Replace direct `$options->doSessionExistsCheck` access with a null/object-safe check, e.g. `is_object($options) && !empty($options->doSessionExistsCheck)`.
  - Reference uses `property_exists()`; ensure it does not throw on `null` options.
- Port the safe fixes:
  - `count((array)$rs)` at the relevant result-count checks to avoid PHP 8 errors on non-countable results.
  - `$userObj->getSecurityCookie()` instead of undefined `$user->getSecurityCookie()` in `doSessionSetUp()`.
- Verify existing password/LDAP/SSO login paths remain unchanged after these edits.

### 4.9 Configuration and sample files

- Add reference-style sample files under `cfg/oauth_samples/`:
  - `oauth.azuread.inc.php`
  - `oauth.github.inc.php`
  - `oauth.gitlab.inc.php`
  - `oauth.google.inc.php`
  - `oauth.microsoft.inc.php`
- Use placeholders only (`CLIENT_ID`, `CLIENT_SECRET`, tenant/domain placeholders); never copy credentials from the reference samples.
- Document the configuration contract:
  - All providers: `oauth_enabled`, `oauth_name`, `oauth_client_id`, `oauth_client_secret`, `redirect_uri`.
  - Microsoft/Azure AD: `oauth_url`, `token_url`, `oauth_profile`, `oauth_scope`, `oauth_grant_type`, optionally `oauth_force_single`, `oauth_domain`.
  - Google optional: `oauth_domain`, legacy endpoint keys remain ignored/compatible.
  - GitHub/GitLab: client credentials and redirect URI; League provider defaults handle endpoints/scopes.
  - `oauth_icon` is no longer required; icons are derived from `oauth_name`.
- Remove stale OAuth examples from `cfg/samples/`:
  - `custom_config.inc.php.example.github_oauth`
  - `custom_config.inc.php.github.testlinkOauthProvider`
  - `custom_config.inc.php.google_oauth`
- Confirm links in `config.inc.php` already point to `cfg/oauth_samples/`.
- No `composer.json` change expected; verify `vendor/autoload.php` exists and is committed/available in deployment.

### 4.10 Assets and templates

- Add `gitlab.png` to:
  - `gui/themes/default/images/gitlab.png`
  - `gui/themes/adminlte4/images/gitlab.png`
  - Copy the icon from the reference default theme or generate a matching asset; keep existing azuread/github/google/microsoft icons.
- No template logic change is required: `gui/templates/adminlte4/login/login-adminlte4.tpl` already consumes `$oauth_item->link`, `$oauth_item->icon` and relative theme image path.
- Verify the icon path works in both themes and that provider names match filenames.

### 4.11 Retire legacy entry point

- Remove `microsoftoauth.php` after confirming no code, template, config sample or documentation references it.
- The unified callback via `login.php` plus state-based provider parsing makes it unnecessary.

## 5. Reference defects not to copy

Explicitly do not reproduce these reference issues:

1. `login.php`: provider include uses `$args->oauth_name . '.php'` without the `lib/functions/oauth_providers/` path. Use the explicit path after whitelist validation.
2. `OAuth2Call.php` and provider files: `require('autoload.php')` points to a file that does not exist at repository root. Use `vendor/autoload.php` via `__DIR__`.
3. `OAuth2Call.php`: Microsoft/Azure branch references undefined `$oauthCfg` instead of `$cfg`.
4. `oauth_link()`: default switch branch leaves `$url` undefined for unsupported providers.
5. `login.php`: missing state validation for Microsoft/Azure callback path in the reference; centralize validation for every provider.
6. Provider files: CSRF check compares `$_GET['state']` with `$_SESSION['oauth2state']`, which breaks if state carries the `provider$$$` prefix unless validation and state generation are kept consistent. Use one state contract and `hash_equals()`.
7. Provider files: using `$_GET['code']` instead of the `$code` parameter; use the validated parameter.
8. Provider files: `exit('Oh dear...')` / uncaught exceptions / raw response dumps; return structured TestLink error results.
9. Azure AD: reference reads fields that differ between Graph and legacy profile schemas; normalize fields safely and use configured `oauth_profile`.
10. cURL providers: disabling TLS verification and adding `curl_close()` conflicts with security and PHP 8.5 deprecation guidance.
11. Reference sample files contain hardcoded credentials; use placeholders only.
12. Do not copy unrelated reference login destination/security rewrite into the AdminLTE 4 login flow.

## 6. Configuration compatibility and behavior changes

- Existing OAuth server entries remain under `$tlCfg->OAuthServers[<key>]`.
- `oauth_icon` is deprecated/ignored; provider icon is `<oauth_name>.png`. Existing deployments with custom icons must name the image after the provider or keep using matching existing names.
- `prompt=none` is removed. Users will see the provider's normal interactive consent/login screen; `oauth_force_single` on Microsoft still requests consent.
- `redirect_uri` must be registered exactly with each provider. Support both callback forms:
  - `.../login.php` (provider resolved from state prefix)
  - `.../login.php?oauth=<provider>` (existing/current configs)
- Existing Google/Microsoft/Azure config keys (`oauth_url`, `token_url`, `oauth_profile`, `oauth_domain`, `oauth_scope`, `oauth_grant_type`, `oauth_force_single`) remain accepted where relevant.
- OAuth-created users are mapped by email/login as returned by each provider; verify account-linking behavior for existing users.

## 7. Verification plan

### Static checks

- `php -l` on every modified/new PHP file:
  - `login.php`
  - `lib/functions/oauth_api.php`
  - `lib/functions/doAuthorize.php`
  - `lib/functions/oauth_providers/OAuth2Call.php`
  - `lib/functions/oauth_providers/{github,google,gitlab,azuread,microsoft}.php`
  - sample configs (syntax/lint only; do not execute with secrets)
- Confirm `composer.json`/lock already include required packages and `vendor/autoload.php` resolves from OAuth2Call and providers.
- Search for remaining references to `microsoftoauth.php`, `oauth_icon`, old sample filenames, and undefined `$oauthCfg`.

### Functional checks

Use development/test OAuth apps or mocked provider endpoints where live credentials are unavailable:

1. Login screen lists only enabled providers, with correct names, icons and `OAuth2Call.php?oauth2=<name>` links.
2. Unknown, disabled, case-varied and path-traversal provider values are rejected; no arbitrary PHP include is possible.
3. Clicking each provider:
   - Redirects to the expected authorization endpoint.
   - Includes a random state containing the provider prefix.
   - Uses the configured `redirect_uri` and scopes.
   - Does not include `prompt=none`.
4. Callback:
   - Succeeds for GitHub, Google, GitLab, Microsoft and Azure AD test accounts.
   - Rejects missing state, replayed/old state, and state from another provider/session.
   - Works for both `login.php` and `login.php?oauth=<provider>` redirect URIs.
   - Renders login screen with a note on provider/token/profile errors.
5. Provider-specific:
   - GitHub account with private email resolves primary verified email via API.
   - Google domain restriction rejects an email outside configured `oauth_domain`.
   - GitLab login creates/maps user and displays the GitLab icon.
   - Azure AD domain restriction and Graph profile mapping work; missing profile fields fail cleanly.
   - Microsoft token/profile flow works with configured endpoints.
6. User provisioning:
   - Existing OAuth user logs in without duplicate account creation.
   - New OAuth user with/without given/family name gets valid fallback names and can be stored.
   - OAuth user with missing email fails gracefully.
   - Session-exists check does not emit warnings for OAuth options or non-object options.
7. Regression:
   - Standard password login and existing non-OAuth SSO remain functional.
   - AdminLTE 4 login page renders correctly, including background image handling.
   - Audit logging and normal post-login redirect still work.
   - Run on PHP 8.5 without new warnings/deprecations, especially around cURL and null options.

## 8. Suggested implementation order

1. Add config samples and documentation placeholders; remove stale samples after new files are in place.
2. Add shared OAuth helper functions in `oauth_api.php` (provider lookup, state generation/validation, link builder).
3. Add `OAuth2Call.php` and update provider files (GitLab new, GitHub/Google League rewrite, Microsoft/Azure fixes).
4. Update `login.php` callback parsing, whitelist, state validation and icon derivation while preserving AdminLTE 4 rendering.
5. Apply `doAuthorize.php` OAuth integration fixes.
6. Add GitLab icons, remove legacy `microsoftoauth.php`.
7. Run static checks and manual/mocked functional tests.

## 9. Acceptance criteria

- OAuth buttons route through `OAuth2Call.php` and all configured providers (GitHub, Google, GitLab, Microsoft, Azure AD) can initiate and complete login with valid state.
- No OAuth request can include an unwhitelisted provider file or bypass CSRF state validation.
- Provider profile fields map into TestLink user creation/session setup without PHP notices, fatal errors or uncaught exceptions.
- Existing config format remains usable; new samples contain no secrets and are discoverable under `cfg/oauth_samples/`.
- AdminLTE 4 login page and ordinary password login are unchanged in behavior.
- PHP 8.5 lint checks pass and no new deprecation warnings are introduced.

## 10. Optional follow-ups (not required for OAuth parity)

- Reference `authentication['sso_only']` flag (`config.inc.php` default `false`; `init_gui()` forcing `external_password_mgmt = true`; template support if desired).
- Reference `authorizePostProcessing()` destination validation enhancements.
- Reference `configCheck.php` bootstrap-order change after verifying include-path initialization.
- Add automated PHPUnit/integration tests for state validation and provider response mapping if the project introduces a test harness.
