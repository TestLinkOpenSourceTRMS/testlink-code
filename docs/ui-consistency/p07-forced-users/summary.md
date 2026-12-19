# UI matrix: p07-forced-users

- captured: 2026-12-19T14:22:54.152Z  |  browser: chromium 159.0.8154.6  |  base: http://localhost/tl20-git/
- project id: 1  |  plan id: 2  |  viewports: 1440x900, 1000x800

| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | F3 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| home | F3 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 0 | 27 | non-deterministic |
| usersView | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersView | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 59 |  |
| usersAssign | F2 | 1440x900 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| usersAssign | F2 | 1000x800 | 200 | 0 | 0 | 0 |  |  |  | 0 | 1 | 25 |  |
| usersEdit_create | F2 | 1440x900 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |
| usersEdit_create | F2 | 1000x800 | 200 | 1 | 0 | 0 |  |  |  | 0 | 0 | 39 |  |

**Trend counters** (first viewport, resolved pages): legacy-skin buttons = 0, unclassed buttons = 1, inline styles = 150

**Body fonts seen (frames):** Source Sans 3 14px x3, Source Sans 3 8.75px x3
