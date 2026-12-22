## 1. Running group

- [x] 1.1 Add `RUNNING_GROUP` to mods/issue-launcher/logic.js and make `groupsFor` put issues with at least one matched session into `[RUNNING_GROUP, list]` before the other groups (ascending number in 我的 and 其他, descending in 已關閉), leaving them out of their status or 已關閉 group and omitting the running group when empty; `groupName` maps it to the new `runningGroup` string. Verify with new tests in test/logic.test.js for the "Issues with a session move to the running group", "Running group in the closed tab" and "No session" scenarios of "Grouping by status", plus the group name in both languages; `npm test` passes.
- [x] 1.2 Add the `runningGroup` string to both languages in mods/issue-launcher/i18n.js: "Running sessions" (`en`) and 「執行中 session」 (`zh-TW`). Verify with the existing key-parity test in test/i18n.test.js; `npm test` passes.

## 2. Panel

- [x] 2.1 In mods/issue-launcher/main.js, draw the running group heading in the theme's `working` color and, in 我的 and 其他, show the issue's status name between ▶ and the title in rows of the running group, in the status's board color (dimmed for the done status). Verify: `herdr-app check` passes after `scripts/install.sh` and `herdr-app status` shows no errors. [after: 1.1, 1.2]

## 3. Docs

- [x] 3.1 Describe the running group in RECIPE.md ("What you see", "How it behaves") and in README.md (sample panel and 功能 list). Verify by content review that both name the group, its place on top, that issues leave their status group, and the status name on its rows. [after: 2.1]
