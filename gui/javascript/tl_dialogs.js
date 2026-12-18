/**
 * TestLink Open Source Project - http://testlink.sourceforge.net/
 * @filesource  tl_dialogs.js
 *
 * TLDialog: native AdminLTE 4 / Bootstrap 5 modal dialogs that replace the
 * Ext JS message boxes (Ext.Msg / Ext.MessageBox).
 *
 * The API keeps the SAME argument order and the SAME callback contract as Ext,
 * so a call site migrates by renaming only:
 *
 *   Ext.Msg.alert(title, msg, fn, scope)                   -> TLDialog.alert(...)
 *   Ext.Msg.confirm(title, msg, fn, scope)                 -> TLDialog.confirm(...)
 *   Ext.Msg.prompt(title, msg, fn, scope, multiline, val)  -> TLDialog.prompt(...)
 *   Ext.Msg.wait(msg, title)  (+ .hide())                  -> TLDialog.wait(...)
 *   Ext.MessageBox.buttonText.yes = '..'                   -> TLDialog.setLabels({yes:'..'})
 *
 * Callback: fn(btn, text) where btn is 'yes' | 'no' | 'ok' | 'cancel'.
 *   - the callback runs ONCE, AFTER the dialog is closed (like Ext);
 *   - closing with X / Esc / backdrop click gives 'cancel' (confirm, prompt)
 *     or 'ok' (alert). Callers must only test for 'yes' / 'ok'.
 *   - title and msg are inserted as HTML (like Ext). Escape them in the caller
 *     exactly as before; this file does not add or remove escaping.
 *
 * Rendering: Bootstrap 5 modal markup, styled by adminlte.min.css.
 *   - If window.bootstrap.Modal exists (BS 5 bundle loaded) it is used.
 *   - Otherwise a small built-in "lite" driver shows the same markup. This is
 *     the normal case on leaf pages, which load Bootstrap 3 JS (or none) and
 *     must not get their jQuery plugins overridden by the BS 5 bundle.
 *
 * Safety switches:
 *   - window.TL_NATIVE_DIALOGS === false  -> every call is forwarded to Ext.Msg
 *     (set by inc_del_onclick.tpl from the PHP constant TL_NATIVE_DIALOGS).
 *   - if the Bootstrap modal CSS is not loaded on a page, the call is forwarded
 *     to Ext.Msg instead of showing a broken box.
 */
(function (win, doc) {
  'use strict';

  if (win.TLDialog) { return; }

  var labels = { yes: 'Yes', no: 'No', ok: 'OK', cancel: 'Cancel', close: 'Close', wait: 'Please wait...' };
  var uid = 0;
  var active = null;   // dialog on screen
  var queue = [];      // dialogs waiting (Ext had a single box: one at a time)

  /* ------------------------------------------------------------------ utils */

  function str(v) { return (v === undefined || v === null) ? '' : String(v); }

  function extAvailable() { return !!(win.Ext && win.Ext.Msg); }

  function useNative() { return win.TL_NATIVE_DIALOGS !== false || !extAvailable(); }

  function bsAvailable() { return !!(win.bootstrap && win.bootstrap.Modal) && !win.TL_DIALOG_FORCE_LITE; }

  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }

  // Calls fn once when the CSS transition of n ends (with a timeout safety net).
  function afterTransition(n, fn) {
    var done = false, timer = null;
    function go() {
      if (done) { return; }
      done = true;
      clearTimeout(timer);
      n.removeEventListener('transitionend', onEnd);
      fn();
    }
    function onEnd(e) { if (e.target === n) { go(); } }
    n.addEventListener('transitionend', onEnd);
    timer = setTimeout(go, 350);
  }

  function focusables(root) {
    var all = root.querySelectorAll(
      'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(all, function (e) { return e.offsetParent !== null; });
  }

  /* ---------------------------------------------------------------- drivers */
  // A driver shows a ready .modal element and returns { hide() }.
  // cb.shown() is called when fully visible, cb.hidden() when fully hidden.

  function presentBootstrap(n, opts, cb) {
    var m = new win.bootstrap.Modal(n, {
      backdrop: opts.dismissible ? true : 'static',
      keyboard: !!opts.dismissible,
      focus: true
    });
    n.addEventListener('shown.bs.modal', function () { cb.shown(); });
    n.addEventListener('hidden.bs.modal', function () {
      try { m.dispose(); } catch (e) { /* ignore */ }
      cb.hidden();
    });
    m.show();
    return { hide: function () { m.hide(); } };
  }

  function presentLite(n, opts, cb) {
    var body = doc.body;
    var backdrop = el('div', 'modal-backdrop fade');
    var prevOverflow = body.style.overflow;
    var prevPadding = body.style.paddingRight;
    var scrollbar = win.innerWidth - doc.documentElement.clientWidth;
    var closed = false;
    var pressedOnBackdrop = false;

    function onKey(e) {
      var key = e.key || '';
      if (key === 'Escape' || e.keyCode === 27) {
        if (opts.dismissible) { e.preventDefault(); e.stopPropagation(); api.hide(); }
        return;
      }
      if (key === 'Tab' || e.keyCode === 9) {            // keep focus inside the dialog
        var f = focusables(n);
        if (!f.length) { e.preventDefault(); return; }
        var first = f[0], last = f[f.length - 1];
        if (!n.contains(doc.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    n.addEventListener('mousedown', function (e) { pressedOnBackdrop = (e.target === n); });
    n.addEventListener('mouseup', function (e) {
      if (pressedOnBackdrop && e.target === n && opts.dismissible) { api.hide(); }
      pressedOnBackdrop = false;
    });

    var api = {
      hide: function () {
        if (closed) { return; }
        closed = true;
        doc.removeEventListener('keydown', onKey, true);
        n.classList.remove('show', 'in');
        backdrop.classList.remove('show', 'in');
        afterTransition(n, function () {
          n.style.display = 'none';
          if (backdrop.parentNode) { backdrop.parentNode.removeChild(backdrop); }
          body.style.overflow = prevOverflow;
          body.style.paddingRight = prevPadding;
          cb.hidden();
        });
      }
    };

    body.appendChild(backdrop);
    body.style.overflow = 'hidden';
    if (scrollbar > 0) {
      body.style.paddingRight = ((parseFloat(win.getComputedStyle(body).paddingRight) || 0) + scrollbar) + 'px';
    }
    n.style.display = 'block';
    n.removeAttribute('aria-hidden');
    void n.offsetWidth;                                  // force reflow so the fade runs
    // 'show' = Bootstrap 5, 'in' = Bootstrap 3. Some leaf pages load the BS3 stylesheet after AdminLTE
    // (DataTables), and BS3 only reveals a fading modal that has 'in'. Both classes: visible with either.
    backdrop.classList.add('show', 'in');
    n.classList.add('show', 'in');
    doc.addEventListener('keydown', onKey, true);
    afterTransition(n, function () { if (!closed) { cb.shown(); } });
    return api;
  }

  /* ---------------------------------------------------------------- builder */

  function build(spec) {
    spec.id = 'tl-dlg-' + (++uid);
    spec.btnEls = {};

    var m = el('div', 'modal fade tl-dialog');
    m.id = spec.id;
    m.tabIndex = -1;
    m.style.display = 'none';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-hidden', 'true');

    var dlg = el('div', 'modal-dialog modal-dialog-centered' + (spec.kind === 'wait' ? ' modal-sm' : ''));
    var content = el('div', 'modal-content');

    if (spec.kind === 'wait') {
      m.setAttribute('aria-label', labels.wait);
    } else {
      var header = el('div', 'modal-header');
      var h = el('h5', 'modal-title');
      h.id = spec.id + '-title';
      if (spec.titleIsText) { h.textContent = str(spec.title); } else { h.innerHTML = str(spec.title); }
      header.appendChild(h);
      if (spec.dismissible) {
        var x = el('button', 'btn-close');
        x.type = 'button';
        x.setAttribute('aria-label', labels.close);
        x.onclick = function () { finish(spec, spec.dismissId); };
        header.appendChild(x);
      }
      content.appendChild(header);
      m.setAttribute('aria-labelledby', h.id);
    }

    var body = el('div', 'modal-body');
    var msg = el('div', 'tl-dialog-msg');
    msg.id = spec.id + '-msg';
    msg.innerHTML = str(spec.msg);
    spec.msgNode = msg;

    if (spec.kind === 'wait') {
      body.className = 'modal-body d-flex align-items-center';
      var sp = el('div', 'spinner-border spinner-border-sm text-primary me-3');
      sp.setAttribute('role', 'status');
      body.appendChild(sp);
      if (!str(spec.msg)) { msg.textContent = labels.wait; }
      body.appendChild(msg);
    } else {
      if (spec.kind !== 'login') { m.setAttribute('aria-describedby', msg.id); }
      body.appendChild(msg);
      if (spec.kind === 'prompt') {
        var input = spec.multiline ? el('textarea', 'form-control mt-3') : el('input', 'form-control mt-3');
        if (spec.multiline) { input.rows = 4; } else { input.type = 'text'; }
        input.value = str(spec.value);
        input.setAttribute('aria-labelledby', msg.id);
        if (!spec.multiline) {
          input.onkeydown = function (e) {
            if ((e.key === 'Enter' || e.keyCode === 13)) { e.preventDefault(); finish(spec, 'ok'); }
          };
        }
        spec.input = input;
        body.appendChild(input);
      }
      if (spec.extra) { spec.extra(body, spec); }
    }
    content.appendChild(body);

    if (spec.buttons && spec.buttons.length) {
      var footer = el('div', 'modal-footer');
      for (var i = 0; i < spec.buttons.length; i++) {
        (function (b) {
          var btn = el('button', 'btn ' + (b.primary ? 'btn-primary' : 'btn-secondary'), b.text);
          btn.type = 'button';
          btn.onclick = function () { if (b.handler) { b.handler(spec, btn); } else { finish(spec, b.id); } };
          spec.btnEls[b.id] = btn;
          footer.appendChild(btn);
        })(spec.buttons[i]);
      }
      content.appendChild(footer);
    }

    dlg.appendChild(content);
    m.appendChild(dlg);
    return m;
  }

  /* -------------------------------------------------------------- lifecycle */

  function focusInitial(spec) {
    var t = spec.input || spec.focusEl;
    if (!t) {
      for (var i = 0; i < spec.buttons.length; i++) {
        if (spec.buttons[i].primary) { t = spec.btnEls[spec.buttons[i].id]; break; }
      }
    }
    try {
      (t || spec.node).focus();
      if (t && t.select && t.tagName !== 'BUTTON') { t.select(); }
    } catch (e) { /* ignore */ }
  }

  function show(spec) {
    active = spec;
    spec.prevFocus = doc.activeElement;
    var n = build(spec);
    spec.node = n;
    doc.body.appendChild(n);

    // The .modal rules come from adminlte.min.css. If a page does not load it, do not
    // show a broken box: use the old Ext box (when there is one).
    if (win.getComputedStyle(n).position !== 'fixed') {
      if (win.console && console.warn) { console.warn('TLDialog: Bootstrap modal CSS not loaded on this page'); }
      if (extAvailable() && spec.ext) {
        n.parentNode.removeChild(n);
        spec.closed = true;
        spec.fallbackUsed = true;
        active = null;
        spec.ext();
        next();
        return;
      }
    }

    spec.presenter = (bsAvailable() ? presentBootstrap : presentLite)(n, { dismissible: spec.dismissible }, {
      shown: function () {
        spec.isShown = true;
        if (spec.pendingHide) { spec.presenter.hide(); } else { focusInitial(spec); }
      },
      hidden: function () { cleanup(spec); }
    });
  }

  // Ask to close the dialog with result btn. Idempotent.
  function finish(spec, btn) {
    if (spec.closed || spec.finished) { return; }
    spec.finished = true;
    spec.btn = btn;
    if (spec.input) { spec.text = spec.input.value; }
    if (spec.isShown) { spec.presenter.hide(); } else { spec.pendingHide = true; }
  }

  function cleanup(spec) {
    if (spec.closed) { return; }
    spec.closed = true;
    if (spec.input && spec.text === undefined) { spec.text = spec.input.value; }
    var btn = spec.btn || spec.dismissId;                 // not finished by us: Esc / backdrop
    if (spec.node.parentNode) { spec.node.parentNode.removeChild(spec.node); }
    active = null;
    try {
      if (spec.prevFocus && spec.prevFocus.focus && doc.body.contains(spec.prevFocus)) { spec.prevFocus.focus(); }
    } catch (e) { /* ignore */ }
    try {
      if (spec.fn) { spec.fn.call(spec.scope || win, btn, spec.text); }
    } finally {
      next();
    }
  }

  function next() {
    if (!active && queue.length) { show(queue.shift()); }
  }

  function hideSpec(spec) {
    if (spec.fallbackUsed) { if (extAvailable() && win.Ext.Msg.hide) { win.Ext.Msg.hide(); } return; }
    var i = queue.indexOf(spec);
    if (i >= 0) { queue.splice(i, 1); spec.closed = true; return; }
    finish(spec, 'hide');
  }

  function enqueue(spec) {
    var handle = {
      hide: function () { hideSpec(spec); },
      update: function (m) { spec.msg = m; if (spec.msgNode) { spec.msgNode.innerHTML = str(m); } },
      isOpen: function () { return !spec.closed; }
    };
    handle.updateText = handle.update;                     // Ext.Msg.updateText name
    spec.handle = handle;
    if (active) { queue.push(spec); } else { show(spec); }
    return handle;
  }

  /* -------------------------------------------------------------- public API */

  var TLDialog = {
    version: '1.0',

    setLabels: function (o) {
      if (!o) { return; }
      for (var k in labels) {
        if (Object.prototype.hasOwnProperty.call(labels, k) && typeof o[k] === 'string' && o[k] !== '') { labels[k] = o[k]; }
      }
    },

    isOpen: function () { return !!active; },

    alert: function (title, msg, fn, scope) {
      if (!useNative()) { return win.Ext.Msg.alert(title, msg, fn, scope); }
      return enqueue({
        kind: 'alert', title: title, msg: msg, fn: fn, scope: scope, dismissible: true, dismissId: 'ok',
        buttons: [{ id: 'ok', text: labels.ok, primary: true }],
        ext: function () { win.Ext.Msg.alert(title, msg, fn, scope); }
      });
    },

    confirm: function (title, msg, fn, scope) {
      if (!useNative()) { return win.Ext.Msg.confirm(title, msg, fn, scope); }
      return enqueue({
        kind: 'confirm', title: title, msg: msg, fn: fn, scope: scope, dismissible: true, dismissId: 'cancel',
        buttons: [{ id: 'yes', text: labels.yes, primary: true }, { id: 'no', text: labels.no }],
        ext: function () { win.Ext.Msg.confirm(title, msg, fn, scope); }
      });
    },

    prompt: function (title, msg, fn, scope, multiline, value) {
      if (!useNative()) { return win.Ext.Msg.prompt(title, msg, fn, scope, multiline, value); }
      return enqueue({
        kind: 'prompt', title: title, msg: msg, fn: fn, scope: scope, multiline: !!multiline, value: value,
        dismissible: true, dismissId: 'cancel',
        buttons: [{ id: 'ok', text: labels.ok, primary: true }, { id: 'cancel', text: labels.cancel }],
        ext: function () { win.Ext.Msg.prompt(title, msg, fn, scope, multiline, value); }
      });
    },

    // Progress / "please wait" box without buttons. Returns { hide(), update(msg) }.
    wait: function (msg, title) {
      if (!useNative()) {
        win.Ext.Msg.wait(msg, title);
        return {
          hide: function () { win.Ext.Msg.hide(); },
          update: function (m) { if (win.Ext.Msg.updateText) { win.Ext.Msg.updateText(m); } },
          updateText: function (m) { if (win.Ext.Msg.updateText) { win.Ext.Msg.updateText(m); } },
          isOpen: function () { return true; }
        };
      }
      return enqueue({
        kind: 'wait', title: title, msg: msg, dismissible: false, dismissId: 'hide', buttons: [],
        ext: function () { win.Ext.Msg.wait(msg, title); }
      });
    },

    /**
     * Re-login form (replaces the Ext.Window + Ext.Msg.alert of
     * Ext.ux.requireSessionAndSubmit). Cannot be dismissed (like the Ext window).
     * o: { title, titleHtml (true: title is trusted HTML, e.g. contains <br>),
     *      userLabel, passLabel, okLabel, errorFallback,
     *      doLogin(user, pwd, done)  -> done({success:true} | {success:false, reason:'..'}),
     *      onSuccess(),              -> called once, after the dialog is closed
     *      fallback() }              -> old Ext window, used if the modal CSS is missing
     * The server "reason" is shown as TEXT inside the dialog (no second dialog).
     */
    loginModal: function (o) {
      o = o || {};
      var user, pwd, err;
      var spec = {
        kind: 'login', title: o.title, titleIsText: !o.titleHtml, msg: '', dismissible: false, dismissId: 'cancel',
        buttons: [{ id: 'ok', text: o.okLabel || labels.ok, primary: true, handler: function () { submit(); } }],
        fn: function (btn) { if (btn === 'ok' && o.onSuccess) { o.onSuccess(); } },
        ext: function () { if (o.fallback) { o.fallback(); } },
        extra: function (body, s) {
          err = el('div', 'alert alert-danger py-2 d-none');
          err.setAttribute('role', 'alert');
          body.appendChild(err);
          function field(text, type, name, auto) {
            var g = el('div', 'mb-3');
            var l = el('label', 'form-label', str(text));
            var i = el('input', 'form-control');
            i.type = type; i.name = name; i.id = s.id + '-' + name;
            i.setAttribute('autocomplete', auto);
            l.htmlFor = i.id;
            i.onkeydown = function (e) { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); submit(); } };
            g.appendChild(l); g.appendChild(i); body.appendChild(g);
            return i;
          }
          user = field(o.userLabel, 'text', 'tl_login', 'username');
          pwd = field(o.passLabel, 'password', 'tl_password', 'current-password');
          s.focusEl = user;
        }
      };

      function showError(text) {
        err.textContent = text;
        if (text) { err.classList.remove('d-none'); } else { err.classList.add('d-none'); }
      }

      function setBusy(on) {
        var b = spec.btnEls.ok, spin = b.querySelector('.spinner-border');
        b.disabled = on; user.readOnly = on; pwd.readOnly = on;
        if (on && !spin) {
          spin = el('span', 'spinner-border spinner-border-sm me-2');
          spin.setAttribute('aria-hidden', 'true');
          b.insertBefore(spin, b.firstChild);
        } else if (!on && spin) { b.removeChild(spin); }
      }

      function submit() {
        if (spec.busy || spec.closed || spec.finished) { return; }
        spec.busy = true;
        setBusy(true);
        showError('');
        var settled = false;
        function done(res) {
          if (settled) { return; }
          settled = true;
          spec.busy = false;
          setBusy(false);
          if (res && res.success === true) { finish(spec, 'ok'); return; }
          showError(res && res.reason ? String(res.reason) : str(o.errorFallback));
          pwd.value = '';
          pwd.focus();
        }
        try { o.doLogin(user.value, pwd.value, done); } catch (e) { done({ success: false, reason: '' }); }
      }

      return enqueue(spec);
    }
  };

  win.TLDialog = TLDialog;
})(window, document);
