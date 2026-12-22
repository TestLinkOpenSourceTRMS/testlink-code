# PHP 8.5 Compatibility Report — Composer-managed packages

> Project: `tl20-git` · Branch: `2.0.0-20261222-VC-CVD-03013`
> Platform pinned in `composer.json` (`config.platform.php`): **8.5.0** · Verified on runtime PHP 8.5.0, Composer 2.9.2
> Generated: 2026-12-22 21:33 (UTC)

## Executive summary

- Total packages (incl. transitive): **22**
- PHP 8.5 compatible by declared constraint: **22**
- Incompatible with 8.5 by declared constraint: **0**
- Unresolvable constraints: **0**
- `composer check-platform-reqs`: **all pass** on PHP 8.5.0 (`ext-ctype`, `ext-filter`, `ext-hash`, `ext-intl`, `ext-json`, `ext-mbstring`, `php`).
- **2026-12-22**: safe in-major updates applied via `composer update guzzlehttp/guzzle guzzlehttp/psr7 slim/slim smarty/smarty` (guzzle 8.8.1, psr7 3.7.0, slim 4.16.3, smarty v4.6.5); no security advisories found.

## Per-package detail

| Package | Locked | PHP constraint (locked) | 8.5 status | Latest (same major) | PHP constraint (at latest) | 8.5 status (at latest) | Latest overall | Up to date? |
|---|---|---|---|---|---|---|---|---|
| `adodb/adodb-php` | v5.22.12 | `^7.0 || ^8.0` | :white_check_mark: YES | v5.22.12 | `^7.0 || ^8.0` | :white_check_mark: YES | v5.22.12 | **yes** |
| `guzzlehttp/guzzle` | 8.8.1 | `^7.4 || ^8.0` | :white_check_mark: YES | 8.8.1 | `^7.4 || ^8.0` | :white_check_mark: YES | 8.8.1 | **yes** |
| `guzzlehttp/promises` | 3.2.0 | `^7.4 || ^8.0` | :white_check_mark: YES | 3.2.0 | `^7.4 || ^8.0` | :white_check_mark: YES | 3.2.0 | **yes** |
| `guzzlehttp/psr7` | 3.7.0 | `^7.4 || ^8.0` | :white_check_mark: YES | 3.7.0 | `^7.4 || ^8.0` | :white_check_mark: YES | 3.7.0 | **yes** |
| `league/oauth2-client` | 2.10.0 | `~8.2.0 || ~8.3.0 || ~8.4.0 || ~8.5.0 || ~8.6.0` | :white_check_mark: YES | 2.10.0 | `~8.2.0 || ~8.3.0 || ~8.4.0 || ~8.5.0 || ~8.6.0` | :white_check_mark: YES | 2.10.0 | **yes** |
| `league/oauth2-github` | 3.1.1 | `^7.3 || ^8.0` | :white_check_mark: YES | 3.1.1 | `^7.3 || ^8.0` | :white_check_mark: YES | 3.1.1 | **yes** |
| `league/oauth2-google` | 4.2.0 | `^7.3 || ^8.0` | :white_check_mark: YES | 4.2.0 | `^7.3 || ^8.0` | :white_check_mark: YES | 5.0.0 | **yes** |
| `nikic/fast-route` | 1.4.0 | `>=7.3` | :white_check_mark: YES | 1.4.0 | `>=7.3` | :white_check_mark: YES | 1.4.0 | **yes** |
| `omines/oauth2-gitlab` | 3.8.1 | `>=8.3` | :white_check_mark: YES | 3.8.1 | `>=8.3` | :white_check_mark: YES | 3.8.1 | **yes** |
| `phpmailer/phpmailer` | v7.5.0 | `>=5.5.0` | :white_check_mark: YES | v7.5.0 | `>=5.5.0` | :white_check_mark: YES | v7.5.0 | **yes** |
| `psr/container` | 2.0.2 | `>=7.4.0` | :white_check_mark: YES | 2.0.2 | `>=7.4.0` | :white_check_mark: YES | 2.0.2 | **yes** |
| `psr/http-client` | 1.0.3 | `^7.0 || ^8.0` | :white_check_mark: YES | 1.0.3 | `^7.0 || ^8.0` | :white_check_mark: YES | 1.0.3 | **yes** |
| `psr/http-factory` | 1.1.0 | `>=7.1` | :white_check_mark: YES | 1.1.0 | `>=7.1` | :white_check_mark: YES | 1.1.0 | **yes** |
| `psr/http-message` | 2.0 | `^7.2 || ^8.0` | :white_check_mark: YES | 2.0 | `^7.2 || ^8.0` | :white_check_mark: YES | 2.0 | **yes** |
| `psr/http-server-handler` | 1.0.2 | `>=7.0` | :white_check_mark: YES | 1.0.2 | `>=7.0` | :white_check_mark: YES | 1.0.2 | **yes** |
| `psr/http-server-middleware` | 1.0.2 | `>=7.0` | :white_check_mark: YES | 1.0.2 | `>=7.0` | :white_check_mark: YES | 1.0.2 | **yes** |
| `psr/log` | 3.0.2 | `>=8.0.0` | :white_check_mark: YES | 3.0.2 | `>=8.0.0` | :white_check_mark: YES | 3.0.2 | **yes** |
| `slim/slim` | 4.16.3 | `~7.4.0 || ~8.0.0 || ~8.1.0 || ~8.2.0 || ~8.3.0 || ~8.4.0 || ~8.5.0 || ~8.6.0` | :white_check_mark: YES | 4.16.3 | `~7.4.0 || ~8.0.0 || ~8.1.0 || ~8.2.0 || ~8.3.0 || ~8.4.0 || ~8.5.0 || ~8.6.0` | :white_check_mark: YES | 4.16.3 | **yes** |
| `smarty/smarty` | v4.6.5 | `^7.1 || ^8.0` | :white_check_mark: YES | v4.6.5 | `^7.1 || ^8.0` | :white_check_mark: YES | v5.9.5 | **yes** |
| `symfony/deprecation-contracts` | v3.8.1 | `>=8.1` | :white_check_mark: YES | v3.8.1 | `>=8.1` | :white_check_mark: YES | v3.8.1 | **yes** |
| `symfony/polyfill-php80` | v1.43.0 | `>=7.2` | :white_check_mark: YES | v1.43.0 | `>=7.2` | :white_check_mark: YES | v1.43.0 | **yes** |
| `symfony/polyfill-php82` | v1.43.0 | `>=7.2` | :white_check_mark: YES | v1.43.0 | `>=7.2` | :white_check_mark: YES | v1.43.0 | **yes** |

## Methodology

- "8.5 status" = `Composer\Semver\Semver::satisfies('8.5.0', <require.php constraint>)`, evaluated against the **locked** version's constraint.
- "8.5 status (at latest)" = same test against the **latest same-major** version's constraint — what you get if you update.
- "Latest (same major)" = highest non-prerelease version of the package within the same major version as the locked one (the practical drop-in update target). "Latest overall" = highest non-prerelease version on Packagist at generation time.
- `composer check-platform-reqs` executed against the installed `vendor/` set on PHP 8.5.0.

## Caveats

- A declared constraint that admits 8.5 does not by itself prove runtime correctness. Before deploying, check the changelog of each updated package for PHP 8.5 deprecations (e.g. implicit nullable parameters, removal of `E_STRICT`, etc.).
- "Up to date?" compares the locked version against "Latest (same major)"; a **no** means a compatible update exists, not that the locked version is broken. Major jumps (e.g. Smarty 4 → 5, league/oauth2-google 4 → 5) are listed under "Latest overall" and are not treated as drop-in updates.
