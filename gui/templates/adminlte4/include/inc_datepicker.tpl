{*
Testlink Open Source Project - http://testlink.sourceforge.net/
@filesource inc_datepicker.tpl
Purpose: loads Flatpickr (the AdminLTE 4 standard/recommended date picker, pinned
         vendor under third_party/flatpickr/4.6.13/dist/) and auto-initializes every
         <input class="tl-datepicker"> on the page with the localized TestLink date
         format. Replaces the legacy ExtJS Ext.DatePicker (showCal) in the adminlte4
         template tree.
         Guarded: safe to include from several templates of the same page (the
         guard key must be this literal, not __FILE__ - see inc_ext_js.tpl comment).
         The value written into the input is ALWAYS the locale date format
         ({$gsmarty_datepicker_format}) so the server-side parsers keep working.
         Exposes window.tlClearDatepicker(el) for the "clear date" icon and
         window.tlToggleDatepicker(el) for the calendar icon.
*}
{if guard_header_smarty('inc_datepicker.tpl')}

  {* Map the TestLink locale to a Flatpickr l10n module. Fallback: en.
     en_US/en_GB -> en, pt_PT -> pt, zh_CN -> zh. Mirrors the if/elseif pattern
     used by inc_ext_js.tpl for ExtJS ext-lang files. *}
  {$fp_locale = "en"}
  {if $smarty.session.locale == "cs_CZ"}
    {$fp_locale = "cs"}
  {elseif $smarty.session.locale == "de_DE"}
    {$fp_locale = "de"}
  {elseif $smarty.session.locale == "en_GB"}
    {$fp_locale = "en"}
  {elseif $smarty.session.locale == "en_US"}
    {$fp_locale = "en"}
  {elseif $smarty.session.locale == "es_AR"}
    {$fp_locale = "es"}
  {elseif $smarty.session.locale == "es_ES"}
    {$fp_locale = "es"}
  {elseif $smarty.session.locale == "fi_FI"}
    {$fp_locale = "fi"}
  {elseif $smarty.session.locale == "fr_FR"}
    {$fp_locale = "fr"}
  {elseif $smarty.session.locale == "id_ID"}
    {$fp_locale = "id"}
  {elseif $smarty.session.locale == "it_IT"}
    {$fp_locale = "it"}
  {elseif $smarty.session.locale == "ja_JP"}
    {$fp_locale = "ja"}
  {elseif $smarty.session.locale == "ko_KR"}
    {$fp_locale = "ko"}
  {elseif $smarty.session.locale == "nl_NL"}
    {$fp_locale = "nl"}
  {elseif $smarty.session.locale == "pl_PL"}
    {$fp_locale = "pl"}
  {elseif $smarty.session.locale == "pt_BR"}
    {$fp_locale = "pt"}
  {elseif $smarty.session.locale == "pt_PT"}
    {$fp_locale = "pt"}
  {elseif $smarty.session.locale == "ru_RU"}
    {$fp_locale = "ru"}
  {elseif $smarty.session.locale == "zh_CN"}
    {$fp_locale = "zh"}
  {/if}

  <link rel="stylesheet" href="{$flatpickrHomeURL}flatpickr.min.css">
  {* Theme rules for the picker (z-index clamp + input metrics). Loaded after
     flatpickr.min.css so it wins on overlap; see the file header for why it
     is included here (guarded, once per page) rather than in testlink.css. *}
  <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-flatpickr.css?v=1">
  <script type="text/javascript" src="{$flatpickrHomeURL}flatpickr.min.js"></script>
  {* Locale module: registers window.flatpickr.l10ns.{$fp_locale}. *}
  <script type="text/javascript" src="{$flatpickrHomeURL}l10n/{$fp_locale}.js"></script>

  <script type="text/javascript">
  //<!--
  /* inc_datepicker.tpl - Flatpickr wiring for the adminlte4 theme */
  (function () {
    // The locale date format TestLink already uses everywhere, e.g. "d.m.Y",
    // "m/d/Y", "Y-m-d". Flatpickr's dateFormat uses the same case-sensitive
    // Y/m/d tokens, so we pass it straight through. The server parses the input
    // with this same format, so the on-submit value format is unchanged.
    var TL_DATE_FORMAT = "{$gsmarty_datepicker_format}";
    var TL_FP_LOCALE  = "{$fp_locale}";

    function tlInitDatepickers(root) {
      var nodes = (root || document).querySelectorAll('input.tl-datepicker');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (el.getAttribute('data-fp-init') === '1') { continue; } // idempotent
        el.setAttribute('data-fp-init', '1');
        flatpickr(el, {
          dateFormat: TL_DATE_FORMAT,
          locale: TL_FP_LOCALE,
          allowInput: false,           // parity with the readonly ExtJS picker
          disableMobile: true,         // always use the on-page calendar, not the OS picker
          positionElement: el
        });
      }
    }

    // Used by the "clear date" trash icon next to the field.
    window.tlClearDatepicker = function (el) {
      if (el && el._flatpickr) {
        el._flatpickr.clear();
      } else if (el) {
        el.value = '';
      }
    };

    // Used by the calendar icon next to the field: opens (or toggles) the picker.
    window.tlToggleDatepicker = function (el) {
      if (el && el._flatpickr) {
        el._flatpickr.toggle();
      }
    };

    // Allow late rows (e.g. dynamically inserted) to adopt pickers too.
    window.tlInitDatepickers = tlInitDatepickers;

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { tlInitDatepickers(); });
    } else {
      tlInitDatepickers();
    }
  })();
  //-->
  </script>
{/if}
