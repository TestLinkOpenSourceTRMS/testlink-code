/*
TestLink Open Source Project - http://testlink.sourceforge.net/

@filesource tl-tom-select.js
@filedesc Phase 6.1 (2026-12-25): Chosen -> Tom Select.

Central helper that turns a <select> into a Tom Select control using the
option names TestLink templates have used with Chosen since 2014. The
templates call:

  TLTomSelect.init("selector", { width: "100%", allow_single_deselect: true,
                                 search_contains: true, auto_submit: true });

Option translation (Chosen -> Tom Select):
  width: "NN%"            -> "tl-ts-wNN" class on wrapper and control,
                             plus the inline width on the native <select>
                             (Tom Select copies it to the wrapper).
  allow_single_deselect   -> allowEmptyOption: true  (placeholder = "Choose...")
  search_contains: true   -> filter: (item, data) => text.includes(query)
                             (Chosen's default substring matching)
  auto_submit: true       -> fire form.requestSubmit() (or submit()) when the
                             selection changes. Replaces the legacy
                             onchange="this.form.submit()" which stops firing
                             once the <select> is hidden by a picker.
                             The form is located from the select; if none,
                             nothing happens.
  placeholder             -> data-placeholder is read from the <select>
                             (both Chosen and Tom Select do this natively).

Everything else (multiple selects, disabled selects, required, pre-selected
options) works out of the box because Tom Select syncs the native <select>
values, which is also what the PHP back-end reads on submit.

The file is jQuery-independent on purpose: Phase 6.3 (jQuery removal) will
drop jquery-3.4.1, and the helper must keep working.

No global besides `TLTomSelect`. It is loaded (after tom-select.js) by
include/inc_head.tpl, include/workbench.tpl, include/frmInner.tpl - the same
three include sites Chosen previously occupied.
*/

/* global TomSelect */

(function (global) {
  'use strict';

  var TS_VERSION = '2.7.0';

  function toPct(v) {
    if (typeof v === 'number') { return v + '%'; }
    return String(v);
  }

  function makeFilter() {
    // Chosen matched case-insensitively on a substring of the label text.
    // Tom Select's default filter() also does a case-insensitive substring
    // match, so "search_contains: true" needs no special handler; this only
    // exists to keep the call site honest and extensible.
    return function (item, data) {
      var q = this.inputValue.trim().toLowerCase();
      var t = String(data.concrete || data.text || '').toLowerCase();
      return !q || t.indexOf(q) !== -1;
    };
  }

  function init(selector, opts) {
    if (typeof TomSelect === 'undefined') {
      // Asset missing (custom deployment without third_party/tom-select).
      // Leave the native <select> usable and report once.
      if (!global.console || !global.console.warn) { return; }
      console.warn('TLTomSelect.init: tom-select.js not loaded; keeping native selects for "' + selector + '"');
      return;
    }
    opts = opts || {};

    var els = typeof selector === 'string'
      ? Array.prototype.slice.call(document.querySelectorAll(selector))
      : (selector.length !== undefined ? Array.prototype.slice.call(selector) : [selector]);

    els.forEach(function (el) {
      if (!el || el.tagName !== 'SELECT') { return; }
      if (el.getAttribute('data-tl-ts-init') !== null) { return; } // already initialized
      el.setAttribute('data-tl-ts-init', '1');

      var isMultiple = el.multiple === true;
      var o = {
        // Keep Tom Select's default class names: .ts-wrapper gives position
        // relative, min-height and the state classes (.single/.multi/.focus),
        // .ts-control draws the border, flex row and the single chevron.
        // Replacing them breaks the control and the dropdown position.
        wrapperClass: 'ts-wrapper tl-ts-wrap',
        controlClass: 'ts-control tl-ts-ctl',
        placeholder: (el.getAttribute('data-placeholder') !== null
          ? el.getAttribute('data-placeholder')
          : (isMultiple ? 'Select Some Options' : 'Choose...')),
        // Chosen hid the placeholder once items were selected (single and multi).
        hidePlaceholder: true,
        // Chosen's allow_single_deselect only applies to single selects.
        allowEmptyOption: !isMultiple && opts.allow_single_deselect === true,
        // Chosen always matched on substring (search_contains was the
        // common usage); keep it the default here for parity.
        filter: makeFilter(),
        // Chosen offered a search box on single selects that already had a
        // selection; Tom Select needs the dropdown_input plugin for that.
        // Multi selects already have an inline input - no plugin needed.
        plugins: isMultiple ? [] : ['dropdown_input']
      };

      var width = opts.width;
      if (width) {
        var w = toPct(width);
        var cls = 'tl-ts-w' + Math.round(parseFloat(w) || 100);
        o.controlClass += ' ' + cls;
        o.wrapperClass += ' ' + cls;
        // Tom Select copies the native select's inline width to the wrapper.
        el.style.width = w;
      }

      var submit = opts.auto_submit === true;
      if (submit) {
        o.onChange = function () {
          var form = el.form;
          if (!form) { return; }
          if (typeof form.requestSubmit === 'function') { form.requestSubmit(); }
          else { form.submit(); }
        };
      }

      var ts = new TomSelect(el, o);
      el.setAttribute('data-tl-ts-version', TS_VERSION);
      // Expose the instance for programmatic refresh (replaces the legacy
      // jQuery(el).trigger("chosen:updated") calls in the templates).
      if (typeof jQuery !== 'undefined' && window.jQuery) {
        jQuery(el).data('tl-tomselect', ts);
      }
    });
  }

  /*
   * Re-sync an initialized select after its <option> list was changed by
   * JavaScript. Replaces the legacy:
   *     jQuery("#x").trigger("chosen:updated");
   * Usage: TLTomSelect.update("#bulk_user_select");
   */
  function update(selector) {
    var el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (el && el.tomselect) { el.tomselect.sync(); }
  }

  /*
   * Convenience for the "value then refresh" pattern used by
   * tc_exec_assignment_flat.tpl:
   *     TLTomSelect.setValue("#x", ["1","2"]);
   */
  function setValue(selector, value) {
    var el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) { return; }
    el.value = value;
    if (el.multiple) {
      // Set via options to be explicit about multi-value.
      Array.prototype.forEach.call(el.options, function (op) {
        op.selected = value.indexOf(op.value) !== -1;
      });
    }
    update(el);
  }

  global.TLTomSelect = {
    init: init,
    update: update,
    setValue: setValue,
    version: TS_VERSION
  };

  // The navbar test-project switcher (navBar.tpl #tl-nav-project-select) uses
  // its plain inline onchange="this.form.submit()" to post
  // index.php?action=projectChange. The selected project is the single source
  // of truth for the whole shell (see docs/PLAN_usersAssign_letter_filter_tpid.md,
  // "NAVBAR-OWNS-PROJECT"); no client-side interception is required.
})(window);
