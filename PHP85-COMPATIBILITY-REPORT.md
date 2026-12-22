# PHP 8.5 Compatibility Report — Composer Packages

- **Generated:** 2026-12-22
- **Project:** testlink-new-tree (`user-project-assignment` branch)
- **Runtime checked:** PHP 8.5.0 (composer.lock constraints evaluated against PHP `8.5.0`)
- **Sources:** `composer.lock` (installed metadata), Packagist v2 API (`repo.packagist.org/p2`, latest stable per package), `composer.json` (root constraints)
- **Method:** Each installed version's `require.php` constraint is tested with Composer's SemVer engine. For every package the latest stable release published on Packagist is listed, together with that release's own PHP requirement.

> **Data caveat:** Packagist's compressed metadata omits the `php` field for some older releases. Where the metadata is absent, the version is marked `UNKNOWN` and is **not** counted as PHP 8.5-compatible. The constraints of the *installed* versions are always taken from `composer.lock` (authoritative).

## Summary

| Verdict (installed on PHP 8.5) | Count | Packages |
|---|---|---|
| ✅ Compatible | 29 | see full table |
| ❌ Incompatible | 5 | `laminas/laminas-diactoros`, `nyholm/psr7-server`, `phpoffice/phpspreadsheet`, `slim/psr7`, `smarty/smarty` |
| ⚠️ Unknown (no `php` constraint declared) | 2 | `league/oauth2-github`, `league/oauth2-google` |
| **Total** | **36** | |

Additional statistics:

- **15 packages** are behind the latest version that remains compatible with the current `composer.json` constraints and PHP 8.5 (simple `composer update` candidates).
- **5 incompatible packages** all require a **major-version bump** to become PHP 8.5 compatible; no patch/minor release in their current line supports PHP 8.5.
- **3 packages** have newer PHP 8.5-compatible releases but are blocked by the root `composer.json` constraint (`guzzlehttp/psr7`, `phpmailer/phpmailer`, `psr/log`).

## ⚠️ Critical project-level issue: `config.platform`

`composer.json` pins the Composer platform to **PHP 7.4.2**:

```json
"config": { "platform": { "php": "7.4.2" } }
```

This makes Composer resolve dependencies for a PHP 7.4 target, which is exactly why the lockfile contains packages with constraints like `~8.1.0` or `<8.5.0`. **While this pin is in place, `composer update` will keep (re)selecting packages that are not PHP 8.5 compatible.** To run on PHP 8.5, change the pin to `"php": "8.5"` (or remove it) and update the constraints of the 5 incompatible packages below.

## ❌ Incompatible with PHP 8.5 (5)

| Package | Installed | PHP requirement (installed) | Latest available | PHP requirement (latest) | Path to PHP 8.5 |
|---|---|---|---|---|---|
| `laminas/laminas-diactoros` | 2.17.0 | `^7.4 \|\| ~8.0.0 \|\| ~8.1.0` | 3.10.2 (2026-12-16) | `~8.3.0 \|\| ~8.4.0 \|\| ~8.5.0 \|\| ~8.6.0` | Major bump **2.x → 3.x** (change root constraint `^2.2`). The whole 2.x line ends at 2.26.0 (`…~8.3.0` only) and never supports 8.5. |
| `nyholm/psr7-server` | 0.4.2 | `^7.1` | 1.1.0 (2023-11-08) | `^7.1 \|\| ^8.0` | Bump **0.x → 1.x** (change root constraint `^0.4.1` → `^1.1`). |
| `phpoffice/phpspreadsheet` | 1.30.1 | `>=7.4.0 <8.5.0` — **explicitly excludes 8.5** | 5.13.0 (2026-12-14) | `^8.2` | Major bump required. Options by target: **2.4.10** (`>=8.1.0 <8.6.0`, lowest-risk), 3.10.11 (`^8.1`), 5.13.0 (`^8.2`, current major). The 1.x line ends at 1.30.9 and stays capped at `<8.5.0`. |
| `slim/psr7` | 0.6 | `^7.1` | 1.9.0 (2026-12-19) | `^8.0` | Bump **0.6 → 1.x** (change root constraint `^0.6.0`). |
| `smarty/smarty` | 3.1.48 | `^5.2 \|\| ^7.0` | 5.9.5 (2026-12-20) | `^7.2 \|\| ^8.0` | Major bump. Lowest-risk: **4.6.5** (`^7.1 \|\| ^8.0`, root constraint `^3.1` → `^4.6`); current major: 5.9.5. |

Notes on the incompatible set:

- Every 8.5-compatible target listed above has a **declared, verified** PHP constraint including 8.5.
- `phpoffice/phpspreadsheet` 1.x is the only package that *explicitly* blocks PHP 8.5 in its own constraint.
- The four PSR-7/PSR-17 implementations in `composer.json` (`slim/psr7`, `nyholm/psr7`, `guzzlehttp/psr7`, `laminas/laminas-diactoros`, plus `http-interop/http-factory-guzzle`) overlap heavily. When bumping, consider consolidating on a single implementation (e.g. keep `nyholm/psr7` and `laminas/laminas-diactoros` 3.x, drop `slim/psr7` and `guzzlehttp/psr7` if unused) to reduce future maintenance.

## ⚠️ Unknown PHP constraint (2)

| Package | Installed | Note | Latest available | PHP requirement (latest) |
|---|---|---|---|---|
| `league/oauth2-github` | 2.0.0 | No `php` requirement declared in the lock | 3.1.1 (2024-09-03) | `^7.3 \|\| ^8.0` (compatible) |
| `league/oauth2-google` | 3.0.4 | No `php` requirement declared in the lock | 5.0.0 (2026-03-23) | `^8.0` (compatible) |

These should be treated as "unverified" rather than "compatible". Upgrading them (root constraints are `^2.0` / `^3.0`) would also move them onto releases with declared PHP 8.x support.

## ✅ Compatible with PHP 8.5 (29)

Legend: **Updatable** = newer release exists that satisfies both PHP 8.5 and the current root constraint. **Blocked** = newer 8.5-compatible releases exist but the root constraint prevents them.

| Package | Installed | PHP requirement (installed) | Latest available | PHP requirement (latest) | Upgrade path (staying in root constraint) |
|---|---|---|---|---|---|
| `adodb/adodb-php` | v5.22.12 | `^7.0 \|\| ^8.0` | v5.22.12 | same | up to date |
| `composer/pcre` | 3.3.2 | `^7.4 \|\| ^8.0` | 3.4.0 | `^7.4 \|\| ^8.0` | 3.3.2 → **3.4.0** |
| `ezyang/htmlpurifier` | v4.19.0 | `~5.6.0 … ~8.5.0` (explicit) | v4.19.1 | same | v4.19.0 → **v4.19.1** |
| `fig/http-message-util` | 1.1.5 | `^5.3 \|\| ^7.0 \|\| ^8.0` | 1.1.5 | same | up to date |
| `guzzlehttp/guzzle` | 7.8.2 | `^7.2.5 \|\| ^8.0` | 8.8.1 | `^7.4 \|\| ^8.0` | 7.8.2 → **7.19.1** (8.x only if constraint `^7.8` → `^7.8 \|\| ^8.0`) |
| `guzzlehttp/promises` | 2.3.0 | `^7.2.5 \|\| ^8.0` | 3.2.0 | `^7.4 \|\| ^8.0` | 2.3.0 → **3.2.0** |
| `guzzlehttp/psr7` | 1.9.1 | `>=5.4.0` | 3.7.0 | `^7.4 \|\| ^8.0` | **Blocked** by root `^1.6`; 1.x line is EOL |
| `http-interop/http-factory-guzzle` | 1.2.0 | `>=7.3` | 1.2.1 | `>=7.3` | 1.2.0 → **1.2.1** |
| `league/oauth2-client` | 2.9.0 | `^7.1 \|\| >=8.0.0 <8.6.0` | 2.10.0 | `~8.2.0 … ~8.6.0` | 2.9.0 → **2.10.0** (note: 2.10.0 requires PHP ≥ 8.2) |
| `maennchen/zipstream-php` | 2.2.6 | `^7.4 \|\| ^8.0` | 3.2.2 (no php declared) | (none declared) | 2.2.6 → **2.4.0** (`^8.0`); 3.x not recommended (no declared PHP constraint) |
| `markbaker/complex` | 3.0.2 | `^7.2 \|\| ^8.0` | 3.0.2 | same | up to date |
| `markbaker/matrix` | 3.0.1 | `^7.1 \|\| ^8.0` | 3.0.1 | same | up to date |
| `myclabs/php-enum` | 1.8.5 | `^7.3 \|\| ^8.0` | 1.8.5 | same | up to date |
| `nikic/fast-route` | v1.3.0 | `>=5.4.0` | 1.4.0 | `>=7.3` | v1.3.0 → **1.4.0** |
| `nyholm/psr7` | 1.8.2 | `>=7.2` | 1.8.3 | `>=7.2` | 1.8.2 → **1.8.3** |
| `omines/oauth2-gitlab` | 3.4.0 | `>=7.2` | 3.8.1 | `>=8.3` | 3.4.0 → **3.8.1** (requires PHP ≥ 8.3) |
| `phpmailer/phpmailer` | v6.12.0 | `>=5.5.0` | v7.5.0 | `>=5.5.0` | **Blocked** by root `^6.1` (v7.5.0 is 8.5-compatible if bumped) |
| `psr/container` | 2.0.2 | `>=7.4.0` | 2.0.2 | same | up to date |
| `psr/http-client` | 1.0.3 | `^7.0 \|\| ^8.0` | 1.0.3 | same | up to date |
| `psr/http-factory` | 1.1.0 | `>=7.1` | 1.1.0 | same | up to date |
| `psr/http-message` | 1.1 | `^7.2 \|\| ^8.0` | 2.0 | `^7.2 \|\| ^8.0` | 1.1 → **2.0** (transitive; may be pulled by other packages) |
| `psr/http-server-handler` | 1.0.2 | `>=7.0` | 1.0.2 | same | up to date |
| `psr/http-server-middleware` | 1.0.2 | `>=7.0` | 1.0.2 | same | up to date |
| `psr/log` | 1.1.4 | `>=5.3.0` | 3.0.2 | `>=8.0.0` | **Blocked** by root `^1.1` (3.x is 8.5-compatible if bumped) |
| `psr/simple-cache` | 1.0.1 | `>=5.3.0` | 3.0.0 | `>=8.0.0` | 1.0.1 → **3.0.0** (transitive; verify consumers accept the interface bump) |
| `ralouphie/getallheaders` | 3.0.3 | `>=5.6` | 3.0.3 | same | up to date |
| `slim/slim` | 4.15.1 | `~7.4.0 … ~8.5.0` (explicit) | 4.16.3 | `~7.4.0 … ~8.5.0 \|\| ~8.6.0` | 4.15.1 → **4.16.3** |
| `symfony/deprecation-contracts` | v2.5.4 | `>=7.1` | v3.8.1 | `>=8.1` | v2.5.4 → **v3.8.1** (transitive) |
| `symfony/polyfill-mbstring` | v1.33.0 | `>=7.2` | v1.44.1 | `>=7.2` | v1.33.0 → **v1.44.1** |

## Recommended migration path

1. **Update `composer.json` platform pin:** `"config": { "platform": { "php": "8.5" } }` (or remove it).
2. **Bump the 5 incompatible packages** (major changes, test each):
   - `slim/psr7: ^0.6.0 → ^1.9` (or remove in favor of the other PSR-7 implementations)
   - `nyholm/psr7-server: ^0.4.1 → ^1.1`
   - `laminas/laminas-diactoros: ^2.2 → ^3.10`
   - `smarty/smarty: ^3.1 → ^4.6` (or `^5.9`; 4.x keeps the familiar API longer)
   - `phpoffice/phpspreadsheet: ^1.29 → ^2.4` (lowest-risk, `>=8.1 <8.6`), or `^3`/`^5` as API review allows
3. **Run `composer update`** to pull the 15 compatible upgrades listed above.
4. **Optionally** resolve the 2 "unknown" packages by upgrading (`league/oauth2-github ^2.0 → ^3.1`, `league/oauth2-google ^3.0 → ^5.0`) and unblock `guzzlehttp/psr7`, `phpmailer/phpmailer` (`^6.1 → ^7.5`), `psr/log` (`^1.1 → ^3.0`) if desired.
5. **Re-validate** with `composer validate` and a full functional test pass, since the major bumps in step 2 carry API-breakage risk.

---

*Generated automatically by comparing `composer.lock` against Packagist v2 metadata with Composer's SemVer library (bundled in `composer.phar`). Packagist snapshots retrieved 2026-12-22.*
