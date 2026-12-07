# PHP 8.5 Incompatibility Analysis

- **Date:** 2026-12-07
- **Branch:** 2.0.0-December-2026-AdminLTE4
- **Scope:** all git-tracked `*.php` excluding `node_modules/` and `vendor/` → **854 files**
  (506 first-party in `lib/`, root, etc. + 348 in `third_party/`)
- **Method:** authoritative `php -l` under **PHP 8.5.0 CLI** (catches all compile-time
  deprecations + any parse errors) combined with a PHP **tokenizer** scan for runtime
  deprecations `php -l` cannot see. Every finding verified against source to remove false positives.

## TL;DR

| Severity | Category | First-party | Third-party |
|---|---|---:|---:|
| **Fatal (all PHP)** | Parse error — file will not load | **4 files** | 0 |
| 8.5 deprecation | `case ...;` (semicolon, must be colon) | **11** | 0 |
| 8.5 deprecation | `curl_close()` | **8** | 10 |
| 8.5 deprecation | `xml_parser_free()` | 0 | 8 |
| 8.5 deprecation | non-canonical cast `(integer)/(boolean)/(double)` | 0 | **85** |
| 8.5 deprecation | `__sleep()`/`__wakeup()` | 0 | 2 |
| 8.5 deprecation | `ReflectionObject::getConstant()` (low risk) | 0 | 4 |

All 8.5 deprecations still **work** in 8.5 (they emit `E_DEPRECATED`), but become **removals/fatal
errors in PHP 9**. The first-party items are trivial and safe to fix now. The remaining noise is almost entirely in `third_party/` (PHP 8.0-era code).

---

## 1. FATAL — Parse errors (not 8.5-specific, break on every PHP version)

These 4 files fail to compile and would crash any request that includes them. They are pre-existing
bugs (last touched 2020), surfaced here because lint ran under 8.5. Fix regardless of PHP version.

| File | Line | Problem |
|---|---:|---|
| `lib/plan/buildCopyExecTaskAssignment.php` | 99 | `$env = array()` — **missing `;`** |
| `lib/plan/planImport.php` | ~154 | `$env = array()` — **missing `;`** |
| `lib/plan/tc_exec_unassign_all.php` | ~88 | `$env = array()` — **missing `;`** |
| `lib/results/uncoveredTestCases.php` | 120 | `$args->tproject_name = testproject::getName(...)` — **missing `;`** before `return` |

---

## 2. PHP 8.5 deprecations — FIRST-PARTY (fix these)

### 2a. `case` statement terminated with `;` instead of `:` — 11 occurrences
PHP 8.5: `Deprecated: Case statements followed by a semicolon (;) are deprecated, use a colon (:) instead`

| File | Line(s) |
|---|---|
| `lnl.php` | 98, 105 |
| `lib/testcases/tcBulkOp.php` | 55 |
| `lib/execute/execSetResults.php` | 1114 |
| `lib/functions/requirement_spec_mgr.class.php` | 614, 678 |
| `lib/functions/testcase.class.php` | 3569, 10016, 10186 |
| `lib/issuetrackers/issueTrackerEdit.php` | 50 |
| `lib/results/displayMgr.php` | 162 |

**Fix:** change the trailing `;` after each `case 'x'` to `:`. (Autofixable: `php-cs-fixer --rules=switch_case_semicolon_to_colon`.)

### 2b. `curl_close()` — 8 occurrences (OAuth providers)
PHP 8.5: `Deprecated: curl_close()` (no-op since handles are GC'd; removal in PHP 9).

| File | Line(s) |
|---|---|
| `lib/functions/oauth_providers/azuread.php` | 41, 56 |
| `lib/functions/oauth_providers/github.php` | 55, 75, 90 |
| `lib/functions/oauth_providers/google.php` | 38 |
| `lib/functions/oauth_providers/microsoft.php` | 57, 77 |

**Fix:** remove the `curl_close($ch);` calls (or keep for PHP < 8.5 via version guard). Safe to delete.

---

## 3. PHP 8.5 deprecations — THIRD-PARTY (`third_party/`)

All in `third_party/` (unmodified vendor-like code). Low priority; only matters if these libs are
exercised and you later target PHP 9.

| Lib | Count | Deprecation |
|---|---:|---|
| `third_party/codeplex/PHPExcel` | 81 | 74× non-canonical cast `(integer)/(boolean)/(double)` (e.g. `Calculation/DateTime.php`, `Calculation/Statistical.php`), 2× `__sleep`/`__wakeup` in `CachedObjectStorage`, 4× `ReflectionObject::getConstant()` in `Writer/Excel2007.php`, `Writer/OpenDocument.php` |
| `third_party/Zend` | 7 | 5× `(boolean)` cast (`Uri/Http.php`, `Validate.php`, `Validate/EmailAddress.php`, `Validate/Ip.php`), 1× `curl_close()` (`Http/Client/Adapter/Curl.php`), 1× ArrayIterator (non-object, no action) |
| `third_party/daisydiff` | 6 | 4× `xml_parser_free()`, 2× `__sleep`/`__wakeup` (`StringUtils.php`) |
| `third_party/stash-rest` | 4 | `curl_close()` |
| `third_party/xml-rpc` | 3 | 1× `(double)`, 1× `(boolean)`, 1× `xml_parser_free()` |
| `third_party/fayp-jira-rest` | 3 | `curl_close()` |
| `third_party/adodb_xml` | 2 | `xml_parser_free()` |
| `third_party/youtrackclient` | 2 | `curl_close()` |
| `third_party/fogbugz-php-api` | 1 | `curl_close()` |

**Non-canonical cast fix (if you ever patch these):** `(integer)`→`(int)`, `(boolean)`→`(bool)`,
`(double)`→`(float)`, `(binary)`→`(string)`.
**`ReflectionObject::getConstant('OVERWRITE'/'CREATE')`** in PHPExcel writers: deprecation only fires
for a *missing* constant; these target real ZipArchive constants, so low risk.

---

## 4. Not 8.5, but observed while linting (pre-existing)

**Optional parameter declared before required parameter** — deprecated since **PHP 8.0** (not 8.5).
Emits `Deprecated: ...() Optional parameter $x declared before required parameter $y is implicitly
treated as a required parameter`. First-party occurrences:

- `lib/results/neverRunByPP.php:331` — `buildMatrix($options, ...$platforms)`
- `lib/results/resultsByStatus.php:525` — `buildMatrix(...)`
- `lib/testcases/tcCreateFromIssue.php:844` — `importTestSuitesFromSimpleXML(...)`
- `lib/testcases/tcImport.php:994` — `importTestSuitesFromSimpleXML(...)`
- `lib/api/xmlrpc/v1/sample_clients/php/clientReportTCResultOVERWRITE.php:83-84` — `reportResult(...)`
- `lib/api/xmlrpc/v1/sample_clients/php/clientSample.php:117-118` — `reportResult(...)`

**Fix:** give the leading optional parameters default values or reorder (put required params first).

---

## 5. Checked — NO findings (clean)

These 8.5 deprecations were scanned for and do **not** occur in the codebase:
backtick operator, `Reflection*::setAccessible()`, `ReflectionParameter::allowsNull()`,
`ReflectionProperty::getDefaultValue()`, `null` as array offset, `array_key_exists(null, ...)`,
`$http_response_header`, `FILTER_DEFAULT`, `PDO::ERRMODE_WARNING`, `DATE_RFC7231`,
`socket_set_timeout()`, `finfo_close()`, `imagedestroy()`, `mysqli_execute()`,
`SplObjectStorage::contains/attach/detach` (the `->attach()/->detach()` hits are
**PHPExcel_Cell's own methods**, not SplObjectStorage — false positive, excluded).

### Context-dependent (needs runtime confirmation, no static hit = certain)
- `ord()`/`chr()` with non-1-byte / out-of-0-255 values (253 call sites, all in `third_party/PHPExcel`
  + `Zend/Validate/Hostname.php` + `lib/functions/{csrf.php,testplan.class.php}`).
  First-party uses verified safe (`ord('a')+$r`, `ord($code[0])` on single chars → always 0–255).
  Third-party Excel byte-manipulation uses `substr()`-derived single bytes → safe in practice,
  but confirm only if Excel import/export is exercised.

---

## Recommended action order
1. **Fix the 4 parse errors** (section 1) — fatal, blocks the files regardless of PHP version.
2. **Fix 11 `case ...;` → `case ...:`** (section 2a) — 1 char each, eliminates the only
   first-party 8.5 compile-time deprecation.
3. **Remove 8 `curl_close()`** in OAuth providers (section 2b) — trivial, future-proofs for PHP 9.
4. Optional: reorder the 6 `buildMatrix`/`importTestSuitesFromSimpleXML`/`reportResult` signatures
   (section 4) to clear the PHP 8.0 deprecation.
5. `third_party/` (section 3): defer; only address if/when targeting PHP 9.
