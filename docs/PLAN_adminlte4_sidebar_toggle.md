# Plan: fix the sidebar toggle driven by the hamburger icon

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: **PLAN ONLY. No code changed yet.**
- Scope: only the `adminlte4` theme (`navBar.tpl`, `aside.tpl`, `adminlte4-frame.js`, `testlink.css`). The `dashio` template is not touched.
- Hard rule: **no regressions**. Each phase is shippable and reversible on its own.
- Branch suggestion: `2.0.0-20261218-sidebar-toggle`

> **Open point.** The request did not describe the exact symptom (nothing happens? wrong page? state lost after a click?).
> The defects in section 2 come from reading the code. Section 2.4 lists what I could **not** confirm without running the pages.
> Phase 0 settles it in about 10 minutes, so please also tell me what you see.

---

## 1. Goal

One click on the hamburger icon (`☰`) in the top bar must always show or hide the left menu (the "sidebar") **on every page**, with these properties:

1. It works on every page type (home page, workbench with tree + work area, search pages, etc.).
2. The state (open / closed) is remembered and applied **before the page is drawn**, so the menu does not flash open and then close.
3. It never fails silently: if something goes wrong, the browser console says why.
4. The icon is accessible (keyboard, screen reader) and the layout does not leave an empty 260 px gap when the menu is hidden.

---

## 2. What I found (analysis of the current code)

### 2.1 How it works today (background)

```
main.tpl (shell)                     <- loads adminlte4-frame.js  ->  window.tl4Shell
 ├─ iframe "titlebar"  = navBar.tpl  <- hamburger: onclick="parent.tl4Shell.toggleSidebar()"
 └─ iframe "mainframe" = a page      <- contains <aside class="app-sidebar"> (from aside.tpl)
                                          └─ may contain its own iframes (treeframe, workframe)
```

`toggleSidebar()` (in `gui/javascript/adminlte4-frame.js`, lines 26-42) does this:

1. `window.frames['mainframe'].document.querySelector('.app-sidebar')`
2. toggles the class `sidebar-collapse` on it
3. saves `'1'` / `'0'` in `localStorage['tl4-sidebar-collapsed']`

`testlink.css` (lines 1257-1273) turns that class into `width: 0` and removes the 260 px left margin of `#main-content`.

### 2.2 Defects confirmed in the code

| # | Defect | Where | Effect |
|---|---|---|---|
| D1 | The script looks for `.app-sidebar` **only in the top document of `mainframe`**. It never searches inside nested iframes. | `adminlte4-frame.js` 28-31 | Pages whose `mainframe` is `frmInner.tpl` (tree + work area, rendered by `frmWorkArea.php`, `linkto.php`, `ltx.php`) have **no** `<aside>` in that top document (`frmInner.tpl` does not include `aside.tpl`). `querySelector` returns `null` and the click does **nothing**. If the sidebar is rendered inside a nested leaf page instead, it is never reached either. |
| D2 | The saved state is restored **only** on the `load` event of the `mainframe` iframe. | `adminlte4-frame.js` 65-75 | When the user clicks a link **inside** the main area, only a nested frame (or the same frame) reloads. The state is restored late or not at all, so the menu can reappear although it was closed. |
| D3 | Restore runs **after** the page is loaded and painted. | same | Visible "flash": the menu appears open for a moment, then closes (layout jump of 260 px). |
| D4 | Every `catch` block is empty. | `adminlte4-frame.js` 39-41, 55-56 | Failures are silent, which makes this bug hard to diagnose. |
| D5 | The hamburger calls `parent.tl4Shell.toggleSidebar()` with no guard. | `navBar.tpl` line 71 | If `tl4Shell` is not defined yet (script not loaded, titlebar opened alone), the click throws `TypeError` in the console and nothing else happens. |
| D6 | The hamburger has no `aria-expanded` state, and the link uses `href="#"`. | `navBar.tpl` 68-73 | Screen readers do not know the state. Because of the `onclick ... return false;` the URL is not changed, but it is better to use a `<button>`. |
| D7 | The collapse rule `.app-sidebar.sidebar-collapse ~ #main-content` needs the content to be a **sibling** with id `main-content`. | `testlink.css` 1271-1273 | Pages whose content container has another id or is not a sibling keep an empty gap (or lose their left margin) when toggled. |
| D8 | `testlink.css` is requested as `testlink.css?v=1`, and `adminlte4-frame.js` without a version. | `mainPage.tpl` 38, `main.tpl` 68 | After a CSS/JS change, browsers keep the old cached file, so the fix looks like it did nothing. |

### 2.3 Things that already work (do not touch)

- Sub-menu open/close inside the sidebar (`data-lte-toggle="treeview"`, handled by `adminlte.min.js`). This is a different feature from the hamburger.
- `workbench.tpl` includes `aside.tpl` in the same document as the two panes, so the current script works there.
- The state key name `tl4-sidebar-collapsed` and its values `'1'` / `'0'`. Keep them, so existing browsers keep their saved choice.

### 2.4 What I could not confirm (verify in Phase 0)

1. Which page types render `<aside>` in which document. I read `mainPage.tpl`, `workbench.tpl`, `frmInner.tpl` and `aside.tpl`. The comment in `aside.tpl` says about 30 leaf views include it, but I did not open them.
2. Whether pages that are shown **inside** `workframe` also include `aside.tpl` (that would show a second menu inside the narrow work area).
3. Whether the exact symptom you see matches D1 (no reaction on some pages) or D2/D3 (wrong or flashing state).

---

## 3. Design of the fix

Principle: **the shell owns the state, every document that has a sidebar applies it by itself.**

1. **State**: `localStorage['tl4-sidebar-collapsed']` stays the single source of truth (same key, same values).
2. **Applying the state**: a tiny inline script at the top of `aside.tpl` (so it runs in every document that has a sidebar) sets the class on `<html>` **before** the sidebar is drawn. No flash, no dependence on the `mainframe` load event.
3. **Toggling**: `toggleSidebar()` flips the state, saves it, then walks **all frames recursively** (`window.frames`, depth-first) and applies the new state to each document. This fixes nested frames (D1) with no need to know the page structure.
4. **CSS**: the collapse rule is moved from the `<aside>` class to a class on `<html>` (`html.tl4-sb-collapsed`). This works even if the content container is not a sibling (D7).
5. **Safety**: no empty `catch`. Errors go to `console.warn('[tl4Shell] ...')`. The hamburger checks that `parent.tl4Shell` exists.

Why `<html>` and not `<aside>`: when the inline script runs, the `<aside>` element is not yet parsed. `document.documentElement` always exists, so the class can be set immediately and the CSS applies on the very first paint.

---

## 4. Implementation plan (step by step)

### Phase 0. Reproduce and inventory (no code change)

1. Log in. Click the hamburger on the **home page**. Note: works / does nothing.
2. Open a page that uses the tree + work area (for example *Test Specification*). Click the hamburger. Note: works / does nothing.
3. Close the menu, then click a link inside the work area. Note: does the menu stay closed? Is there a flash?
4. In DevTools, open the console in the **titlebar** frame and click the hamburger. Note any error.
5. In the **top** console run:
   ```js
   (function walk(w, d, out){ try { out.push('  '.repeat(d) + (w.name||'(top)') + ' -> aside: ' +
     !!w.document.querySelector('.app-sidebar')); for (var i=0;i<w.frames.length;i++) walk(w.frames[i], d+1, out); }
     catch(e){ out.push('  '.repeat(d)+'(cross-origin or error)'); } return out; })(window,0,[]).join('\n')
   ```
   It prints every frame and whether it contains a sidebar. Keep the output: it tells us which pages have the sidebar in which frame.
6. Find all templates that include the sidebar (run in the project root, PowerShell):
   ```powershell
   Select-String -Path gui\templates\adminlte4\*\*.tpl, gui\templates\adminlte4\*.tpl -Pattern 'aside.tpl' | Select-Object Path, LineNumber
   ```

Result goes into a short table at the end of this document ("Phase 0 results").

### Phase 1. Make the toggle work on every page (fixes D1, D4, D5)

File: `gui/javascript/adminlte4-frame.js`

1. Add a helper `forEachFrame(win, fn)` that calls `fn(win)` and then recurses over `win.frames`, each call inside `try/catch` with `console.warn` (cross-origin frames are skipped, not fatal).
2. Add `applyState(win, collapsed)`: sets or removes the class `tl4-sb-collapsed` on `win.document.documentElement`.
3. Rewrite `toggleSidebar()`:
   ```js
   function toggleSidebar() {
     var collapsed = !(readState() === '1');      // flip
     writeState(collapsed ? '1' : '0');            // localStorage (try/catch + console.warn)
     forEachFrame(window.frames['mainframe'], function (w) { applyState(w, collapsed); });
     return collapsed;                             // navBar uses it for aria-expanded
   }
   ```
4. `readState()` / `writeState()` use `window.localStorage` of the **shell** (same origin as all frames), with `console.warn` on failure.
5. Keep `restoreSidebar()` as an alias that re-applies the saved state to all frames (backward compatible with existing callers).

File: `gui/templates/adminlte4/navBar.tpl` (hamburger, lines 67-74)

6. Replace the `<a href="#">` by a button and guard the call:
   ```html
   <button type="button" class="nav-link btn btn-link" id="tl4-hamburger"
           title="{$labels.toggle_navigation}" aria-label="{$labels.toggle_navigation}"
           aria-controls="nav-accordion" aria-expanded="true"
           onclick="tl4ToggleSidebar(this)">
     <i class="fas fa-bars"></i>
   </button>
   ```
   and in the same file, before `</body>`:
   ```html
   <script>
     function tl4ToggleSidebar(btn) {
       if (!parent || !parent.tl4Shell) { console.warn('[tl4] shell script not ready'); return; }
       var collapsed = parent.tl4Shell.toggleSidebar();
       btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
     }
   </script>
   ```
   Add `.app-header .nav-link.btn { border: 0; }` to the inline `<style>` so the look does not change.

### Phase 2. Apply the saved state before first paint (fixes D2, D3)

File: `gui/templates/adminlte4/aside.tpl`, **first line after the Smarty header comment** (before `<aside>`):

```html
<script>
  (function () {
    try {
      if (window.localStorage.getItem('tl4-sidebar-collapsed') === '1') {
        document.documentElement.classList.add('tl4-sb-collapsed');
      }
    } catch (e) { console.warn('[tl4] cannot read sidebar state', e); }
  })();
</script>
```

Every document that includes `aside.tpl` now sets its own state while loading. That covers: first load, navigation inside the work area, browser Back/Forward, F5.

File: `gui/javascript/adminlte4-frame.js`

- Remove the `mf.addEventListener('load', restoreSidebar)` logic (no longer needed). Keep `restoreSidebar` exported but unused, or make it call the new apply function.

### Phase 3. CSS: use the `<html>` class (fixes D7, D8)

File: `gui/themes/adminlte4/css/testlink.css`, sidebar block (lines 1243-1274).

```css
/* collapsed state is set on <html> by aside.tpl (on load) and tl4Shell.toggleSidebar() */
html.tl4-sb-collapsed .app-sidebar { width: 0; min-width: 0; overflow: hidden; }
html.tl4-sb-collapsed #main-content { margin-left: 0; }
```

- Keep the old `.sidebar-collapse` rules for one release (they are harmless and keep old behaviour if some page still uses them). Mark them `/* legacy */`.
- Optional smooth movement: `.app-sidebar, #main-content { transition: width .2s, margin-left .2s; }`. Skip it if it causes a visible lag in the tree frame.

Cache busting (D8):

- `mainPage.tpl`, `workbench.tpl`, `frmInner.tpl`: change `testlink.css?v=1` to `testlink.css?v=2`.
- `main.tpl` line 68: change `adminlte4-frame.js` to `adminlte4-frame.js?v=2`.
- Leaf templates that load `testlink.css?v=1`: replace with `?v=2` (find them with the PowerShell search from Phase 0, using the pattern `testlink.css\?v=1`).

### Phase 4 (optional). Small screens

- Below 768 px wide, collapse the sidebar by default if the user has never chosen (`localStorage` key absent). Do not overwrite an explicit choice.
- Only do this if Phase 0-3 are stable and you want it.

---

## 5. Verification

Run after each phase. Clear the Smarty compiled templates (`gui/templates_c`) if a change does not show, then `Ctrl+F5`.

| # | Check | Expected |
|---|---|---|
| 1 | Hamburger on the home page | Menu hides, content uses the full width. Click again: menu returns |
| 2 | Hamburger on a tree + work area page (Test Specification, Execution, Plans) | Same behaviour, no reaction gap (this was D1) |
| 3 | Close the menu, click a link inside the work area | Menu stays closed, **no flash** of the open menu |
| 4 | Close the menu, press F5 | Menu stays closed from the first paint |
| 5 | Close the menu, switch project in the top bar (full reload) | Menu stays closed |
| 6 | Open the menu, repeat 3-5 | Menu stays open |
| 7 | Open the app in a second browser tab | Uses the same saved state (same key) |
| 8 | Keyboard: `Tab` to the hamburger, press `Enter` / `Space` | Toggles. `aria-expanded` flips between `true` and `false` |
| 9 | Console on every page above | No errors, no `[tl4]` warnings |
| 10 | Sub-menus (Search, Test Design, Execution...) | Still expand and collapse as before |
| 11 | Page with no test project or no sidebar permissions | Hamburger does nothing harmful; no console error |
| 12 | Print preview | Unchanged (sidebar hidden by the print rules) |
| 13 | Existing browser with saved `'1'` from before the change | Still starts collapsed (same key and values) |

Automated check (the repo has a `pw-work` folder for Playwright): open the home page, click `#tl4-hamburger`, assert that in every frame `document.documentElement.classList.contains('tl4-sb-collapsed')` and that `.app-sidebar` width is `0`. Reload and assert the state is kept. Repeat on one tree + work area page.

---

## 6. Risks and rollback

| Risk | Likelihood | Mitigation |
|---|---|---|
| Recursive walk touches a cross-origin frame (for example an embedded external bug tracker page) | Low | Every access is inside `try/catch`; the frame is skipped with a console warning |
| `<html>` class and the old `.sidebar-collapse` class both exist during the transition | Low | Both produce the same result (`width: 0`); the legacy rule is removed in a later cleanup |
| A leaf page shows its own `<aside>` inside the narrow `workframe` | Unknown | Phase 0 step 5 shows it. If it happens, that page must not include `aside.tpl` (separate task) |
| Old cached CSS or JS is served | Medium | Version bump in Phase 3, then `Ctrl+F5` |

Rollback: revert the branch. No database, PHP or language-file change is involved.

---

## 7. Out of scope

1. Persisting which sub-menus (Search, Test Design...) are open.
2. Replacing the iframe architecture (Decision D2 of the AdminLTE 4 migration keeps it).
3. The light/dark colour of the top bar (see `PLAN_adminlte4_navbar_scroll.md`, section 7).

---

## 8. Files touched (summary)

| File | Change |
|---|---|
| `gui/javascript/adminlte4-frame.js` | recursive toggle, state helpers, logging, version bump |
| `gui/templates/adminlte4/aside.tpl` | inline "apply saved state before paint" script |
| `gui/templates/adminlte4/navBar.tpl` | hamburger as button, `aria-expanded`, guarded call |
| `gui/themes/adminlte4/css/testlink.css` | `html.tl4-sb-collapsed` rules, version bump |
| `main.tpl`, `mainPage.tpl`, `workbench.tpl`, `frmInner.tpl` (+ leaf templates that load the CSS) | `?v=1` to `?v=2` |

---

## 9. Phase 0 results (to fill in)

| Page | Frame that contains `.app-sidebar` | Hamburger works today? |
|---|---|---|
| Home (`mainPage.tpl`) | | |
| Test Specification | | |
| Test Execution | | |
| Test Plan management | | |
| Search | | |
