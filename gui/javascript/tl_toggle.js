/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * @filesource  tl_toggle.js
 *
 * TLToggle: activate / deactivate (open / close, enable / disable) icons that
 * work through AJAX instead of a form submit. Template adminlte4 only.
 *
 * Markup (one icon per item, see inc_tl_toggle.tpl):
 *   <i class="fas fa-toggle-on" role="button" tabindex="0" title="..."
 *      data-tl-toggle data-entity="testplan" data-attr="active" data-id="12"
 *      data-value="1" data-title-on="..." data-title-off="..."></i>
 * Optional: data-icon-on / data-icon-off (default fa-toggle-on / fa-toggle-off),
 *           data-sync-cell-attr (attribute of the parent <td> that mirrors the
 *           value, used by the QA hooks of the platforms page).
 *
 * Behaviour:
 *   - click (or Enter / Space) sends the DESIRED state (the opposite of
 *     data-value) to lib/ajax/setItemState.php; the icon changes only when the
 *     server answers success; nothing is submitted, the page is not reloaded;
 *   - requests are sent one at a time: the CSRF token is single use and every
 *     answer carries the next one;
 *   - after the change the answer can ask to refresh the navbar frame and the
 *     left menu (they depend on the active flag of projects and test plans);
 *   - success shows a short toast (can be disabled in config.inc.php:
 *     $tlCfg->gui->ajax_toggles->show_toast);
 *   - errors are shown with TLDialog.alert and the icon is left as it was.
 *
 * No dependency (ES5 + fetch); it does not need Bootstrap JS, jQuery is used
 * only to tell DataTables that a cell changed, when DataTables is present.
 */
(function (win, doc) {
  'use strict';

  if (win.TLToggle) { return; }

  var cfg = {
    url: 'lib/ajax/setItemState.php',
    loginUrl: 'login.php?note=expired',
    tprojectId: 0,
    navbarUpdateMain: false,
    showToast: true,
    toastMs: 4000,
    labels: { error: 'Error', net: 'The server cannot be reached. Nothing was changed.' }
  };
  var csrf = null;      // {name, token}: the one the next request will use
  var queue = [];
  var running = false;
  var toastEl = null;
  var toastTimer = null;

  /* ------------------------------------------------------------------ utils */

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function all(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }

  function closest(node, sel) {
    while (node && node.nodeType === 1) {
      if ((node.matches || node.msMatchesSelector).call(node, sel)) { return node; }
      node = node.parentNode;
    }
    return null;
  }

  /** token printed by the server inside a form of the page (first request only) */
  function tokenFromDom(from) {
    var form = from ? closest(from, 'form') : null;
    var n = form ? form.querySelector('input[name="CSRFName"]') : doc.querySelector('input[name="CSRFName"]');
    var t = n ? n.parentNode.querySelector('input[name="CSRFToken"]') : null;
    return (n && t) ? { name: n.value, token: t.value } : null;
  }

  /* ------------------------------------------------------------------ messages */

  function showError(message, after) {
    var title = cfg.labels.error;
    if (win.TLDialog) {
      win.TLDialog.alert(esc(title), esc(message), function () { if (after) { after(); } });
    } else {
      win.alert(message);
      if (after) { after(); }
    }
  }

  /**
   * Short message after a successful change.
   * It appears right ABOVE the element the user clicked (the eye is already
   * there), below it when there is no room above. The other icons of the row
   * stay free: the toast does not take mouse clicks. Without a visible anchor
   * it goes to the top right corner of the window.
   */
  function toast(message, anchor) {
    if (!cfg.showToast || !message) { return; }
    if (!toastEl) {
      toastEl = doc.createElement('div');
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.className = 'tl-toggle-toast';
      toastEl.style.cssText = 'position:fixed;z-index:2100;max-width:22rem;box-sizing:border-box;' +
        'padding:.55rem .9rem;border-radius:.4rem;color:#fff;background:#146c43;' +
        'border:2px solid #fff;box-shadow:0 .4rem 1rem rgba(0,0,0,.4);font-size:.95rem;font-weight:600;' +
        'line-height:1.3;opacity:0;transition:opacity .2s;pointer-events:none;';
      doc.body.appendChild(toastEl);
    }
    toastEl.textContent = '\u2713 ' + message;     // text, never HTML
    toastEl.style.left = '0px';
    toastEl.style.top = '0px';
    toastEl.style.right = 'auto';

    var w = toastEl.offsetWidth, h = toastEl.offsetHeight;
    var vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    var left, top;
    if (r && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) {
      left = r.left + (r.width - w) / 2;                       // centred on the icon
      top = r.top - h - 10;                                    // above it
      if (top < 8) { top = r.bottom + 10; }                    // no room above: below
      left = Math.max(8, Math.min(left, vw - w - 8));
      top = Math.max(8, Math.min(top, vh - h - 8));
    } else {
      left = Math.max(8, vw - w - 16);
      top = 72;                                                // below the top bar
    }
    toastEl.style.left = Math.round(left) + 'px';
    toastEl.style.top = Math.round(top) + 'px';
    toastEl.style.opacity = '1';
    if (toastTimer) { win.clearTimeout(toastTimer); }
    toastTimer = win.setTimeout(function () { toastEl.style.opacity = '0'; }, cfg.toastMs);
  }

  /** brief green flash of the table row: shows WHICH item changed, also when the toast is off */
  function flashRow(el) {
    var row = closest(el, 'tr');
    if (!row) { return; }
    var cells = all('td', row);
    cells.forEach(function (c) {
      c.style.transition = 'background-color .4s';
      c.style.backgroundColor = '#d1e7dd';
    });
    win.setTimeout(function () {
      cells.forEach(function (c) { c.style.backgroundColor = ''; });
      win.setTimeout(function () { cells.forEach(function (c) { c.style.transition = ''; }); }, 450);
    }, 1200);
  }

  /* ------------------------------------------------------------------ icon state */

  function setState(el, value) {
    var on = el.getAttribute('data-icon-on') || 'fa-toggle-on';
    var off = el.getAttribute('data-icon-off') || 'fa-toggle-off';
    var v = value ? '1' : '0';
    el.classList.remove(on);
    el.classList.remove(off);
    el.classList.add(value ? on : off);
    el.setAttribute('data-value', v);
    el.setAttribute('aria-pressed', value ? 'true' : 'false');
    var title = el.getAttribute(value ? 'data-title-on' : 'data-title-off');
    if (title !== null) { el.setAttribute('title', title); }

    var cell = closest(el, 'td');
    if (cell) {
      var mirror = el.getAttribute('data-sync-cell-attr');
      if (mirror) { cell.setAttribute(mirror, v); }
      if (cell.hasAttribute('data-order')) { cell.setAttribute('data-order', v); }
      if (cell.hasAttribute('data-search')) { cell.setAttribute('data-search', v); }
      invalidateCell(cell);
    }
  }

  /** tell DataTables that the cell changed: sort and filter use the new value */
  function invalidateCell(cell) {
    try {
      var $ = win.jQuery;
      var table = closest(cell, 'table');
      if ($ && table && $.fn && $.fn.dataTable && $.fn.dataTable.isDataTable(table)) {
        $(table).DataTable().cell(cell).invalidate();
      }
    } catch (e) { /* the icon is already right: nothing else to do */ }
  }

  function setBusy(el, on) {
    if (on) {
      el.setAttribute('aria-busy', 'true');
      el.style.opacity = '.4';
      el.style.pointerEvents = 'none';
    } else {
      el.removeAttribute('aria-busy');
      el.style.opacity = '';
      el.style.pointerEvents = '';
    }
  }

  /* ------------------------------------------------------------------ side effects */

  /** same as the old doViewReload script: reload only the navbar frame */
  function refreshNavBar() {
    try {
      var tb = win.parent && win.parent !== win ? win.parent.titlebar : null;
      if (!tb) { return; }
      var url = tb.location.href.split('?')[0] + '?tproject_id=' + cfg.tprojectId;
      if (cfg.navbarUpdateMain) { url += '&updateMainPage=1'; }
      tb.location = url;
    } catch (e) { /* no frame: nothing to refresh */ }
  }

  /**
   * The left menu is part of the page and some entries depend on the number of
   * active test plans: read it again from the server and replace it. The menus
   * the user has opened stay open.
   */
  function refreshMenu() {
    var cur = doc.getElementById('nav-accordion');
    if (!cur || !win.fetch || !win.DOMParser) { return; }
    win.fetch(win.location.href, { credentials: 'same-origin',
                                   headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) { return; }
        var fresh = new win.DOMParser().parseFromString(html, 'text/html').getElementById('nav-accordion');
        if (!fresh) { return; }
        var opened = all(':scope > li.nav-item', cur).map(function (li) { return li.classList.contains('menu-open'); });
        cur.innerHTML = fresh.innerHTML;
        all(':scope > li.nav-item', cur).forEach(function (li, i) {
          if (opened[i]) { li.classList.add('menu-open'); } else { li.classList.remove('menu-open'); }
        });
      })
      .catch(function () { /* the menu stays as it is */ });
  }

  function runRefresh(list) {
    var i;
    list = list || [];
    for (i = 0; i < list.length; i++) {
      if (list[i] === 'navbar') { refreshNavBar(); }
      if (list[i] === 'menu') { refreshMenu(); }
    }
  }

  /* ------------------------------------------------------------------ transport */

  /**
   * job = { params: {entity, attr, value, id | ids}, from: element, done: fn(answer) }
   * One request at a time: every answer returns the token for the next one.
   */
  function send(job) {
    queue.push(job);
    pump();
  }

  function pump() {
    if (running || queue.length === 0) { return; }
    running = true;
    var job = queue.shift();
    var body = new win.URLSearchParams();
    var p = job.params, k, i;
    for (k in p) {
      if (Object.prototype.hasOwnProperty.call(p, k) && k !== 'ids') { body.append(k, p[k]); }
    }
    if (p.ids) { for (i = 0; i < p.ids.length; i++) { body.append('ids[]', p.ids[i]); } }
    var tk = csrf || tokenFromDom(job.from);
    if (tk) { body.append('CSRFName', tk.name); body.append('CSRFToken', tk.token); }

    function finish(answer) {
      running = false;
      try { job.done(answer); } finally { pump(); }
    }

    win.fetch(cfg.url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: body
    }).then(function (r) {
      return r.json().catch(function () { return null; });
    }).then(function (json) {
      if (json && json.csrf) { csrf = json.csrf; } else if (json) { csrf = null; }
      finish(json || { success: false, code: 'net', message: cfg.labels.net });
    }).catch(function () {
      finish({ success: false, code: 'net', message: cfg.labels.net });
    });
  }

  /** common handling of a failed answer */
  function fail(answer) {
    if (answer.code === 'session') {
      showError(answer.message, function () { win.top.location.href = cfg.loginUrl; });
    } else if (answer.code === 'csrf') {
      // the page is too old: a new one has new tokens
      showError(answer.message, function () { win.location.reload(); });
    } else {
      showError(answer.message);
    }
  }

  /* ------------------------------------------------------------------ public */

  function toggle(el) {
    if (!el || el.getAttribute('aria-busy') === 'true') { return; }
    var next = el.getAttribute('data-value') === '1' ? 0 : 1;
    setBusy(el, true);
    send({
      from: el,
      params: {
        entity: el.getAttribute('data-entity'),
        attr: el.getAttribute('data-attr'),
        id: el.getAttribute('data-id'),
        value: next
      },
      done: function (answer) {
        setBusy(el, false);
        if (!answer.success) { fail(answer); return; }
        setState(el, answer.value === 1);
        flashRow(el);
        toast(answer.message, el);
        runRefresh(answer.refresh);
      }
    });
  }

  /**
   * Several items in one call (test plans bulk buttons).
   * opts: { entity, attr, value (0/1), ids: [..], from: element }
   * Every icon of those items on the page gets the new state.
   */
  function bulk(opts) {
    send({
      from: opts.from,
      params: { entity: opts.entity, attr: opts.attr, value: opts.value, ids: opts.ids },
      done: function (answer) {
        if (!answer.success) { fail(answer); return; }
        all('[data-tl-toggle][data-entity="' + opts.entity + '"][data-attr="' + opts.attr + '"]').forEach(function (el) {
          if (answer.ids.indexOf(parseInt(el.getAttribute('data-id'), 10)) !== -1) {
            setState(el, answer.value === 1);
            flashRow(el);
          }
        });
        toast(answer.message, opts.from);
        runRefresh(answer.refresh);
      }
    });
  }

  function enhance(root) {
    all('[data-tl-toggle]', root).forEach(function (el) {
      if (!el.hasAttribute('role')) { el.setAttribute('role', 'button'); }
      if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); }
      el.setAttribute('aria-pressed', el.getAttribute('data-value') === '1' ? 'true' : 'false');
    });
  }

  doc.addEventListener('click', function (e) {
    var el = closest(e.target, '[data-tl-toggle]');
    if (el) { e.preventDefault(); toggle(el); }
  });

  doc.addEventListener('keydown', function (e) {
    var key = e.key || '';
    if (key !== 'Enter' && key !== ' ' && key !== 'Spacebar') { return; }
    var el = closest(e.target, '[data-tl-toggle]');
    if (el) { e.preventDefault(); toggle(el); }
  });

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', function () { enhance(); });
  } else {
    enhance();
  }

  win.TLToggle = {
    init: function (o) {
      var k;
      o = o || {};
      for (k in o) {
        if (Object.prototype.hasOwnProperty.call(o, k)) {
          if (k === 'labels') {
            cfg.labels.error = o.labels.error || cfg.labels.error;
            cfg.labels.net = o.labels.net || cfg.labels.net;
          } else { cfg[k] = o[k]; }
        }
      }
    },
    toggle: toggle,
    bulk: bulk,
    enhance: enhance
  };
}(window, document));
