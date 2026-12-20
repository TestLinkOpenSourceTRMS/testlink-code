# UI matrix: p19-baseline

- captured: 2026-12-20T17:06:54.209Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| pluginView | F9 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |
| pluginView | F9 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 5 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 0, inline styles = 32

**Body fonts seen (frames):** Source Sans 3 16px x2, Source Sans 3 14px x1, Helvetica Neue 14px x1
