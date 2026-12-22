## 1. Unlinked sessions

- [x] 1.1 Add `UNLINKED_GROUP`, `unlinkedSessions(agents, lists)` (agents mentioning none of the loaded issues, as `{ address, status, label, account, recap }`) and `withUnlinked(groups, sessions)` (after the running group, else first; unchanged when empty) to mods/issue-launcher/logic.js, and the `unlinkedGroup` name to both languages in mods/issue-launcher/i18n.js. Verify with new tests in test/logic.test.js for the "A session on an issue that isn't loaded", "No running group" and "Every session matches an issue" scenarios and the group name in both languages; `npm test` passes.

## 2. Panel

- [x] 2.1 In mods/issue-launcher/main.js, draw session lines with one shared helper (indented under an issue, not in the group), add the unlinked group via `withUnlinked` with a `muted` heading, and show the session's tab name as the recap dialog's title when it has no issue. Verify: `herdr-app check` passes after `scripts/install.sh`, `herdr-app status` shows no errors, and a `herdr-app shot` in a repo without issues shows 其他 session with this session's line and ⓘ. [after: 1.1]

## 3. Docs

- [x] 3.1 Describe the 其他 session group in RECIPE.md ("What you see", "How it behaves") and README.md (功能 list). Verify by content review. [after: 2.1]
