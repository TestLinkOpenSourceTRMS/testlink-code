/**
 * adminlte4-frame.js
 * AdminLTE 4 shell-level behaviour (Phase 3).
 *
 * Loaded in main.tpl (the shell document).  The shell contains two
 * iframes (titlebar + mainframe) that are same-origin, so the shell
 * can reach into them directly.
 *
 * Responsibilities (Phase 3):
 *  - Keep the mainframe scrolled to top on initial load.
 *  - Expose a small API on window for the titlebar to call
 *    (toggleSidebar, refreshMain).
 *
 * Later phases will add:
 *  - notification toast bootstrap (replaces gritter)
 *  - project/plan switcher URL persistence
 *  - print-mode helpers
 */
(function () {
  'use strict';

  /**
   * Toggle the AdminLTE sidebar that lives inside the mainframe iframe.
   * Called by the hamburger button in the titlebar (navBar.tpl).
   */
  function toggleSidebar() {
    try {
      var mf = window.frames['mainframe'];
      if (!mf || !mf.document) return;
      var sb = mf.document.querySelector('.app-sidebar');
      if (sb) {
        sb.classList.toggle('sidebar-collapse');
        // Persist state so the collapse survives a content-page reload.
        try {
          var collapsed = sb.classList.contains('sidebar-collapse');
          mf.localStorage.setItem('tl4-sidebar-collapsed', collapsed ? '1' : '0');
        } catch (e) { /* localStorage may be unavailable in sandboxed iframe */ }
      }
    } catch (e) {
      /* mainframe not ready yet, or cross-origin (should not happen) */
    }
  }

  /**
   * Restore the sidebar collapse state (called on mainframe load).
   */
  function restoreSidebar() {
    try {
      var mf = window.frames['mainframe'];
      if (!mf || !mf.document) return;
      var sb = mf.document.querySelector('.app-sidebar');
      if (!sb) return;
      var collapsed = '1';
      try { collapsed = mf.localStorage.getItem('tl4-sidebar-collapsed') || '0'; } catch (e) {}
      if (collapsed === '1') sb.classList.add('sidebar-collapse');
    } catch (e) { /* ignore */ }
  }

  // Expose on window so the titlebar iframe can call them.
  window.tl4Shell = {
    toggleSidebar: toggleSidebar,
    restoreSidebar: restoreSidebar
  };

  // When the mainframe finishes loading, restore the sidebar state.
  // (The mainframe src is set before this script runs, so the load event
  //  may have already fired; handle both cases.)
  var mf = document.getElementById('mainframe');
  if (mf) {
    mf.addEventListener('load', restoreSidebar);
    // If the iframe already loaded (fast / cached), call directly.
    if (mf.contentDocument && mf.contentDocument.readyState === 'complete') {
      restoreSidebar();
    }
  }

})();
