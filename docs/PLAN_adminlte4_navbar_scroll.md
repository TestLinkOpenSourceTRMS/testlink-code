# Plan: remove the vertical scrollbar in the AdminLTE 4 top bar (navbar)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: **PLAN ONLY. No code changed yet.**
- Scope: only `gui/templates/adminlte4` (and its theme CSS). The `dashio` template is not touched.
- Hard rule: **no regressions**. The change is small, local to the navbar document and easy to revert.

---

## 1. Goal

The top bar (hamburger, reload icon, `TESTLINK`, project drop-down, `Logout`) must fit exactly inside its 50 px strip.
No scrollbar, no clipped content, and every item vertically centred.

The screenshot shows a small vertical scrollbar (up arrow, thumb, down arrow) at the right end of the bar.
It also shows the project drop-down (`TDOG:TAIKO-DOG`) sitting lower than the other items. Both symptoms come from the same cause (section 2).

---

## 2. What I found (root cause)

### 2.1 How the top bar is built (background, so the cause makes sense)

The page is made of **three documents**, one inside the other:

```
main.tpl                     (the shell: outer document)
 ├─ <div class="shell-header">          height: 50px   <- frame.css
 │    └─ <iframe id="titlebar">         100% x 100% of that 50 px box
 │          └─ navBar.tpl               (its own HTML document: the navbar)
 └─ <div class="shell-content">
      └─ <iframe id="mainframe"> ...
```

An `<iframe>` is a window with its own scroll. If the document inside is **taller than the iframe**, the browser adds a scrollbar.
So the question is: why is `navBar.tpl` taller than 50 px?

### 2.2 The arithmetic

All numbers below are real values read from the files.

| Part | Source | Value |
|---|---|---|
| Iframe box (the space available) | `frame.css` `.shell-header { height: 50px }` | **50 px** |
| Navbar vertical padding (top + bottom) | AdminLTE/Bootstrap `.navbar { --bs-navbar-padding-y: 0.5rem }` | 8 + 8 = **16 px** |
| Inner row height | `navBar.tpl` inline style `.app-header.navbar .container-fluid { min-height: 50px }` | **50 px** |
| Bottom border | AdminLTE `.app-header { border-bottom: 1px solid ... }` | **1 px** |
| **Total document height** | 16 + 50 + 1 | **67 px** |

67 px of content inside a 50 px window = **17 px overflow** = vertical scrollbar. The same extra padding pushes the drop-down down, because the row is 50 px tall but starts 8 px below the top.

### 2.3 Why it happens (the real mistake)

`navBar.tpl` sets `min-height: 50px` on **both** the `<nav>` and its inner `container-fluid`.
The `<nav>` already has 16 px of padding, so the inner row must be at most 34 px, not 50 px.
In other words: the height was set on the wrong level.

### 2.4 A second finding: some navbar CSS never reaches this document

`gui/themes/adminlte4/css/testlink.css` (lines 1388-1401) already contains the correct intent:

```css
.app-header.navbar { min-height: 50px; padding: 0; box-shadow: none; border-bottom: none; }
```

`padding: 0` and `border-bottom: none` would remove 17 of the 17 extra pixels. **But `navBar.tpl` does not load `testlink.css`.**
It loads only `adminlte.min.css`, FontAwesome and a small inline `<style>` block. `testlink.css` is loaded by `mainPage.tpl` (the mainframe document), not by the titlebar document.
So the whole block "top bar (rendered inside the titlebar iframe)" in `testlink.css` is **dead code for the titlebar** today.
This is also why the bar is white with dark text in the screenshot while `testlink.css` styles it for a dark bar (white text, translucent selects).

Note: the dark/white colour mismatch is a separate topic. It is listed in section 7 (out of scope) so this fix stays small.

---

## 3. Options considered

| Option | What it does | Verdict |
|---|---|---|
| **A. Fix the box model inside `navBar.tpl`** (padding 0, no border, inner row `height: 100%`) | Removes the cause. Content is exactly 50 px. | **Chosen** |
| B. Add `scrolling="no"` to the titlebar `<iframe>` in `main.tpl` | Hides the scrollbar but the content is still 17 px too tall, so the bottom is clipped and the drop-down stays off-centre. | Only as an optional safety net (step 4) |
| C. Load the whole `testlink.css` in `navBar.tpl` | Would apply the dead rules, but pulls 37 KB of sidebar / workbench / Phase 4 rules into a document that does not need them. High regression risk. | Rejected |
| D. Make the iframe taller (e.g. 67 px) | Changes the layout of every page (`shell-header`, sidebar offsets) for a cosmetic issue. | Rejected |

---

## 4. Implementation plan (step by step)

Create a branch first: `2.0.0-20261218-navbar-scroll`.

### Step 0. Reproduce and measure (5 minutes, no code change)

1. Log in, open any page, press `F12`.
2. In the DevTools **Elements** panel, right-click inside the top bar and choose *This Frame > Inspect* (or switch the console context to `titlebar`).
3. Run in the console of the `titlebar` frame:
   ```js
   ({ scrollH: document.documentElement.scrollHeight,
      clientH: document.documentElement.clientHeight,
      navH: document.querySelector('.app-header').offsetHeight })
   ```
   Expected today: `scrollH ≈ 67`, `clientH = 50`, `navH ≈ 67`. This confirms the analysis.

### Step 1. Fix `navBar.tpl` (the actual fix)

File: `gui/templates/adminlte4/navBar.tpl`, the inline `<style>` block (currently lines 40-51).

Replace these three rules:

```css
html, body { margin: 0; padding: 0; height: 100%; }
...
.app-header.navbar { min-height: 50px; box-shadow: none; }
.app-header.navbar .container-fluid { padding: 0 0.5rem; min-height: 50px; }
```

with:

```css
html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; }
...
/* The titlebar iframe is exactly 50px tall (frame.css .shell-header).
   Fix the navbar to that height and remove the Bootstrap padding and the
   AdminLTE border, which add 17px and made the iframe scroll. */
.app-header.navbar { height: 50px; min-height: 0; padding: 0; border-bottom: 0; box-shadow: none; }
.app-header.navbar .container-fluid { height: 100%; min-height: 0; padding: 0 0.5rem; flex-wrap: nowrap; }
```

What each line does (so a beginner can follow):

- `height: 50px; min-height: 0` : the navbar is exactly as tall as its iframe, never taller.
- `padding: 0` : removes Bootstrap's 8 px top and bottom padding.
- `border-bottom: 0` : removes AdminLTE's 1 px line.
- `.container-fluid { height: 100% }` : the inner row fills the 50 px, and its `align-items: center` (from Bootstrap) centres the drop-down and links vertically.
- `flex-wrap: nowrap` : on narrow windows the items stay on one line instead of wrapping to a second line (which would again make the document taller).
- `html, body { overflow: hidden }` : last line of defence. If some browser or zoom level adds 1 px, no scrollbar appears.

Do not change anything else in the file (switcher forms, JS bridge `parent.tl4Shell.toggleSidebar()` and the `target="_top"` logic stay as they are).

### Step 2. Make the 50 px a single, documented value

`50px` now lives in three places: `frame.css` (`.shell-header`), `navBar.tpl` (inline) and `testlink.css` (dead block, section 2.4).

1. Add a comment next to each of the first two: `/* keep in sync with navBar.tpl / frame.css: 50px */`.
2. In `testlink.css`, add above the "top bar" block: `/* NOTE: navBar.tpl does not load this file; the live navbar rules are in navBar.tpl */`.
   Do not delete the block in this task. Moving it is a separate cleanup (section 7).

### Step 3. Clear the Smarty compiled template

`gui/templates_c` holds compiled copies of the templates. If the old one is served, the fix looks like it did nothing.

- Preferred: reload once; Smarty normally recompiles when the `.tpl` timestamp changes.
- If the change does not show: delete only `navBar.tpl` entries in `gui/templates_c` (or all `*.php` files inside it), then hard refresh with `Ctrl+F5`.

### Step 4 (optional safety net). `scrolling="no"` on the titlebar iframe

File: `gui/templates/adminlte4/main.tpl`, line 38.

```html
<iframe src="{$gui->titleframe}" id="titlebar" name="titlebar"
        class="shell-titlebar" scrolling="no" style="display:block;"></iframe>
```

Apply this only if after Step 1 a scrollbar still appears in some browser. It is not needed for the fix, and it can hide future overflow problems, so the default decision is **skip it**.

---

## 5. Verification

Run every check after Steps 1-3.

| # | Check | Expected |
|---|---|---|
| 1 | Repeat the console snippet from Step 0 in the `titlebar` frame | `scrollH = clientH = 50`, `navH = 50` |
| 2 | Look at the bar at 100%, 125% and 150% browser zoom (Windows display scaling is common here) | No scrollbar at any zoom |
| 3 | Resize the window to about 1280, 1024, 800 and 600 px wide | No vertical scrollbar. No second row of items. If items overlap on very narrow windows, note it (section 7), it is not a regression |
| 4 | Visual alignment | Hamburger, reload icon, `TESTLINK`, both drop-downs and `Logout` share the same vertical centre line |
| 5 | Hamburger | Still opens / closes the sidebar (`parent.tl4Shell.toggleSidebar()`) |
| 6 | Project drop-down and plan drop-down | Changing the value still submits and reloads the whole page (`target="_top"`) |
| 7 | Reload icon and `Logout` | Still work |
| 8 | Login page, and a page with no test project | Top bar still renders (the `{if $gui->testProjects != ""}` branch is skipped) |
| 9 | Other pages that embed the navbar (test spec, execution, plan, requirements) | Same result, because the navbar is one shared document |
| 10 | Print preview | Unchanged (print hides `.app-header`) |

Automated check (the repo already has a `pw-work` folder for Playwright): one small test that opens the home page and asserts, inside the `titlebar` frame, that `document.documentElement.scrollHeight <= document.documentElement.clientHeight`.
This guards against the problem coming back.

---

## 6. Risks and rollback

| Risk | Likelihood | Mitigation |
|---|---|---|
| A long project name makes the drop-down wider and pushes `Logout` out of view | Low (`max-width: 220px` already set, names are truncated with `#TESTPROJECT_TRUNCATE_SIZE#`) | Verify check 3. If needed, add `min-width: 0` to the `<ul>` items |
| `overflow: hidden` hides a real overflow problem in the future | Low | The Playwright check above fails if content is taller than the bar |
| Old compiled template still served | Medium | Step 3 |

Rollback: revert the single commit (it touches `navBar.tpl`, plus comments in `frame.css` and `testlink.css`). No database or PHP change is involved.

---

## 7. Out of scope (noticed while analysing, not part of this fix)

1. **Colour mismatch.** The bar is white (`bg-body`) with dark text, while `testlink.css` styles it for a dark bar (white brand text, translucent selects) and `navBar.tpl` sets `body { background: #343a40 }`. Decide one look (light or dark) in a separate task. If dark is wanted, use `data-bs-theme="dark"` on the `<nav>`.
2. **Dead CSS block** in `testlink.css` lines 1388-1450. Either move it to a small `gui/themes/adminlte4/css/navbar.css` loaded by `navBar.tpl`, or delete it.
3. Very narrow windows (under about 600 px) may still need a collapsed menu for the switchers.

---

## 8. Summary (one paragraph)

The scrollbar appears because the navbar document is 67 px tall inside a 50 px iframe: Bootstrap adds 16 px of padding, AdminLTE adds a 1 px border, and `navBar.tpl` also forces the inner row to 50 px. The rules that would have removed the padding and border exist in `testlink.css`, but that file is not loaded in the titlebar document. The fix is a 3-line CSS change inside `navBar.tpl` (fixed 50 px height, no padding, no border, inner row `height: 100%`, `overflow: hidden` on `html, body`), followed by a Smarty cache clear and the checks in section 5.
