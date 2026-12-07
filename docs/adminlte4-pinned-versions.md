# AdminLTE 4 Migration - Pinned Front-End Versions

Recorded during **Phase 0** (freeze/baseline). These are the exact versions the
migration builds against. Do not "upgrade to latest" mid-migration; change only
as a deliberate, separately-reviewed decision.

Target: **AdminLTE 4** (stable line, not the v5.0.0-alpha / Bootstrap 6 line).

## Target (introduced by the migration)

| Component | Pinned version | Source | Location (when added, Phase 1) |
|---|---|---|---|
| AdminLTE | **4.10.4** | https://github.com/ColorlibHQ/AdminLTE/releases/tag/v4.10.4 | `third_party/adminlte/4.10.4/dist/` |
| Bootstrap (AdminLTE dependency) | **5.3.9** | https://github.com/ColorlibHQ/AdminLTE/releases (v4.10.2+ built on 5.3.9) | `third_party/bootstrap/5.3.9/dist/` |
| DataTables (replaces 1.10.4 BS3 build) | **1.13.x** (latest 1.13, BS5 styling) | https://datatables.net | `third_party/datatables/1.13.x/` (Phase 4) |

> Record the **SHA256** of each downloaded dist here (and in a `VENDOR.txt` next
> to it) when it is vendored in Phase 1.

## Vendored (Phase 4, adminlte4 only)

DataTables **1.13.11** (BS5 styling package) in `third_party/datatables/1.13.11/`,
re-vendored **without the Select extension** (see `MIGRATION_dashio_to_adminlte4.md`,
Phase 4.2 - Select 2.x is a DataTables-2-only extension and throws on the 1.13 core).
Components: dt-1.13.11, af-2.6.0, b-2.4.2 (+colvis/html5/print), cr-1.6.2, fc-4.2.2,
fh-3.2.4, kt-2.10.0, jszip-3.10.1, r-2.5.0, rg-1.3.1, rr-1.3.2, sc-2.1.0.
Reproduce: `powershell -ExecutionPolicy Bypass -File tools/dt-vendor.ps1`
(recorded hashes: `tools/dt-vendor.txt`):

- `datatables.min.js`  354068 bytes  `50C592FAFA56A1608A155C36BF47AA82A936F9B9612798A8B2DA203D7C0B23CD`
- `datatables.min.css`  32478 bytes  `929BCC49C2B2677321C87BC5A6CC237D325B6793EFC6720B837772EFB88EE6BE`

## Kept as-is (existing, NOT upgraded in this cycle)

| Component | Current pinned version | Location | Note |
|---|---|---|---|
| jQuery | **3.4.1** | `third_party/jquery/jquery-3.4.1.min.js` (`TL_JQUERY`) | Kept (decision D3) so Chosen, DataTables, ExtJS, datepickers, validation, and the app's own `gui/javascript/*.js` keep working. AdminLTE 4 JS is vanilla and coexists. |
| Font Awesome | **6.2.0** (web) | `gui/templates/dashio/dashio-template/lib/fontawesome-free-6.2.0-web/` | Kept for icons (decision D5). |
| Bootstrap (legacy, Dashio tree only) | 3.3.7 / 3.4.1 | `.../dashio-template/lib/bootstrap/`, `third_party/bootstrap/3.4.1` | Used only by the Dashio theme; stays until Phase 7 removes Dashio. |
| DataTables (legacy) | 1.10.4 | `third_party/DataTables-1.10.4/` | Replaced by the 1.13.x BS5 build in Phase 4; removed in Phase 7. |
| Chosen | (bundled) | `third_party/chosen/` | Kept, restyled, in this cycle. |
| ExtJS | (bundled) | `third_party/ext-js` | Out of scope. |
| TinyMCE / CKEditor | (bundled) | `third_party/tinymce`, `third_party/ckeditor` | Out of scope. |

## Runtime (host)

| Component | Version observed |
|---|---|
| PHP | 8.5.0 (`C:\var\environment\php-8.5.0\php.exe`) |
| Apache | 2.4 (`C:\var\environment\Apache24`), DocumentRoot `htdocs` |
| MySQL | host `localhost:3307`, db `testlink20` (see `config_db.inc.php`) |
| Browser (baseline capture) | Playwright headless Chromium, version pinned at capture time (see `baseline-report.md`) |

## Browser support assumption

Modern evergreen (Chrome/Edge, Firefox, Safari). **No Internet Explorer.** This
assumption must be confirmed before Phase 3 (see plan, Open Questions #3); BS5
drops IE, so if IE support is still required the whole approach changes.
