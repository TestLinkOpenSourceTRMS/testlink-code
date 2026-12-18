/**
 * adminlte4-frame.js
 * AdminLTE 4 shell-level behaviour (Phase 3).
 *
 * Loaded in main.tpl (the shell document).  The shell contains two
 * iframes (titlebar + mainframe) that are same-origin, so the shell
 * can reach into them directly.
 *
 * Responsibilities:
 *  - Own the sidebar open/closed state (localStorage 'tl4-sidebar-collapsed').
 *  - Expose a small API on window for the titlebar to call
 *    (toggleSidebar, restoreSidebar, isCollapsed).
 *
 * How the sidebar collapse works:
 *  - The state is the class 'tl4-sb-collapsed' on the <html> element of every
 *    document that renders the sidebar (CSS: testlink.css, "sidebar" block).
 *  - On load, each such document applies the saved state itself, before the
 *    first paint (inline script at the top of aside.tpl): no flash.
 *  - On click, toggleSidebar() flips the saved state and applies it to the
 *    mainframe document AND every nested frame (tree frame, work frame...),
 *    so it works whatever the page structure is.
 *
 * Later phases will add:
 *  - notification toast bootstrap (replaces gritter)
 *  - project/plan switcher URL persistence
 *  - print-mode helpers
 */
(function () {
  'use strict';

  // Same key and values as before the rewrite: browsers keep their choice.
  var STORAGE_KEY = 'tl4-sidebar-collapsed';
  var COLLAPSED_CLASS = 'tl4-sb-collapsed';
  var MAX_FRAME_DEPTH = 8;

  function warn(message, err) {
    if (window.console && console.warn) {
      console.warn('[tl4Shell] ' + message, err || '');
    }
  }

  /** @return {boolean} true when the saved state is "collapsed" */
  function isCollapsed() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch (e) {
      warn('cannot read the sidebar state', e);
      return false;
    }
  }

  function saveState(collapsed) {
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
    } catch (e) {
      warn('cannot save the sidebar state', e);
    }
  }

  /** Set or remove the collapsed class on one window's <html> element. */
  function applyToWindow(win, collapsed) {
    try {
      win.document.documentElement.classList.toggle(COLLAPSED_CLASS, collapsed);
    } catch (e) {
      // e.g. a cross-origin frame: skip it, keep going with the others
      warn('frame skipped (not reachable)', e);
    }
  }

  /** Call fn(win) for win and, recursively, for each of its frames. */
  function forEachFrame(win, fn, depth) {
    depth = depth || 0;
    if (!win || depth > MAX_FRAME_DEPTH) return;
    fn(win);
    var count = 0;
    try {
      count = win.frames.length;
    } catch (e) {
      warn('cannot list the frames of a window', e);
      return;
    }
    for (var i = 0; i < count; i++) {
      try {
        forEachFrame(win.frames[i], fn, depth + 1);
      } catch (e) {
        warn('frame skipped', e);
      }
    }
  }

  function applyToAllFrames(collapsed) {
    forEachFrame(window.frames['mainframe'], function (win) {
      applyToWindow(win, collapsed);
    });
  }

  /**
   * Toggle the sidebar. Called by the hamburger button in the titlebar
   * (navBar.tpl).
   * @return {boolean} the new state (true = collapsed)
   */
  function toggleSidebar() {
    var collapsed = !isCollapsed();
    saveState(collapsed);
    applyToAllFrames(collapsed);
    return collapsed;
  }

  /** Re-apply the saved state to the mainframe and its nested frames. */
  function restoreSidebar() {
    applyToAllFrames(isCollapsed());
  }

  // Expose on window so the titlebar iframe can call them.
  window.tl4Shell = {
    toggleSidebar: toggleSidebar,
    restoreSidebar: restoreSidebar,
    isCollapsed: isCollapsed
  };

  // Each page applies the saved state by itself while loading (aside.tpl).
  // This listener only keeps nested frames in sync after the mainframe loads.
  var mf = document.getElementById('mainframe');
  if (mf) {
    mf.addEventListener('load', restoreSidebar);
  }

})();
