# UI matrix: p27-auth

- captured: 2026-12-20T21:02:38.986Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| login | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| loginExpired | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| loginFirst | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| loginLost | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 6 |  |
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| firstLogin | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 8 |  |
| lostPassword | F6 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 0, inline styles = 64

**Lint (tools/ui-lint.js, source of the templates and tl-ui.css):** inline-style = 484, font-tag = 0, bgcolor = 3, align-attr = 97, plain-button = 104, important = 2, hex-colour = 36 | no count above the baseline

**Body fonts seen (frames):** Source Sans 3 14px x7, Source Sans 3 16px x2
