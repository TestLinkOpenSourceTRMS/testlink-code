/**
 * bs5-jquery-modal-shim.js
 *
 * Phase 7 follow-up (MIGRATION_dashio_to_adminlte4.md): the retired Dashio
 * tree used Bootstrap 3.4.1, whose jQuery plugin ($.fn.modal) was the only
 * driver left for bootbox (third_party/bootbox/bootbox.all.min.js, v6.0.4).
 * bootbox 6.0.4 throws at call time when $.fn.modal is absent, so the adminlte4
 * leaf pages that load bootbox (projectEdit, planEdit, planAddTC, execSetResults,
 * reqSpecView, reqViewVersions, containerView, tcView, usersEdit, and the shared
 * gui/javascript/checkboxes.js checkbox-removal alert) needed a driver.
 *
 * This shim bridges the single call shape bootbox uses onto the Bootstrap
 * 5.3.9 ESM API that the shell already loads
 * (third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js, global
 * window.bootstrap). Everything else on adminlte4 leaf pages is driven by
 * AdminLTE 4 / jQuery 3.4.1 directly; no other $.fn.* Bootstrap plugin is
 * referenced in the template tree (verified by sweep).
 *
 * Guarded: if $.fn.modal already exists (e.g. an older Bootstrap bundle is
 * ever loaded first), the shim does not override it.
 */
(function ($) {
  'use strict';
  if (!$ || $.fn.modal) return;

  // Resolve the BS5 instance for an element: reuse a live instance created by
  // another path (the AdminLTE shell) instead of stacking modals.
  function inst(el) {
    var bs = window.bootstrap;
    if (!bs || !bs.Modal) return null;
    try {
      return bs.Modal.getOrCreateInstance(el);
    } catch (e) {
      return null;
    }
  }

  $.fn.modal = function (options) {
    options = options || {};
    var arg = this[0];
    var show = options.show;
    delete options.show;
    this.each(function () {
      var m = inst(this);
      if (!m) return;
      if (options.backdrop) m._config.backdrop = options.backdrop;
      if (options.keyboard !== undefined) m._config.keyboard = options.keyboard;
      if (show) m.show();
    });
    return this;
  };

  $.fn.modal.Constructor = function () {
    try { return window.bootstrap.Modal; } catch (e) { return null; }
  };
  try {
    Object.defineProperty($.fn.modal.Constructor, 'VERSION', {
      get: function () {
        var m = window.bootstrap && window.bootstrap.Modal;
        return m && m.DataApiKeyConfigHandler ? '5.3.9' : '5.3.9';
      }
    });
  } catch (e) { /* older engines */ }
})(window.jQuery);
