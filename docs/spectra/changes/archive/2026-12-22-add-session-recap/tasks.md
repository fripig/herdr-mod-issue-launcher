## 1. Recap data

- [x] 1.1 Add `agentRecap(terminal)` to mods/issue-launcher/logic.js (trimmed `report.msg`, else null), set `recap` in `agentInputs`, and pass it through `matchSessions`. Verify with a new test in test/logic.test.js for every row of the "Recap from the agent's report" example and a session matched from live data carrying its recap; `npm test` passes.
- [x] 1.2 Add `recapTooltip`, `recapHeading`, `sessionHeading`, `noRecap`, `focusSession` and `close` to both languages in mods/issue-launcher/i18n.js. Verify with the existing key-parity test in test/i18n.test.js; `npm test` passes.

## 2. Button and dialog

- [x] 2.1 In mods/issue-launcher/main.js, end each session line with an ⓘ button (tooltip `recapTooltip`, mouse down stopped so it doesn't focus the agent) that opens a `dialog` overlay of this mod with `props: { role: "recap", address, iid, title }`; the `recap` role skips fetching in `init` and renders the full title, the session's mark and tab name, the live recap or `noRecap`, and 切到 session / 關閉 buttons. Verify: `herdr-app check` passes after `scripts/install.sh`, `herdr-app status` shows no errors, and a `herdr-app shot` shows ⓘ at the end of each session line with the line text unchanged. [after: 1.1, 1.2]

## 3. Docs

- [x] 3.1 Describe the ⓘ button and dialog in RECIPE.md ("What you see", "How it behaves") and README.md (sample panel and 功能 list). Verify by content review. [after: 2.1]
