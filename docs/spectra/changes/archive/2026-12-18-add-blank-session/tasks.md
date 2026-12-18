## 1. Blank session name and text

- [x] 1.1 Add `blankSessionName(root)` to mods/issue-launcher/logic.js: it returns the last path segment of the project's top-level folder, ignoring trailing slashes, and `claude` when that segment is empty. Verify with a new test in test/logic.test.js that checks every row of the "Blank session name" example in the "Start a blank Claude session" requirement (`/Users/a/git/shop` → `shop`, `/Users/a/git/shop/` → `shop`, `/home/b/herdr-mod-issue-launcher` → `herdr-mod-issue-launcher`, `/` → `claude`); `npm test` passes.
- [x] 1.2 Add the `blankSessionTooltip` string to both languages in mods/issue-launcher/i18n.js: "Start a Claude session not tied to an issue" (`en`) and 「開一個不綁 issue 的 Claude session」 (`zh-TW`). Verify with the existing key-parity test in test/i18n.test.js plus a new assertion on both texts; `npm test` passes.

## 2. Title-row ＋ button

- [x] 2.1 Implement "Start a blank Claude session" in mods/issue-launcher/main.js: when `this.project` is set, the title row shows a ＋ icon (same `icon` helper as the account and language switches) before the account switch, with the `blankSessionTooltip` tooltip; it is absent when there is no project. Clicking it runs `tab.new` with `name: L.blankSessionName(project.root)`, the active space, `folder: project.root`, `argv: L.launchArgv(this.account(), name)` and no `task`; for 3 seconds after a click further clicks are ignored (a flag cleared by `cx.timer.after(3000, …)`, like `start`). Verify: `herdr-app check mods/issue-launcher` passes after `scripts/install.sh`, `herdr-app status` shows no errors, and a `herdr-app shot` shows ＋ in the title row; then manually (person in the loop) click ＋ with the default account and with `work` selected and confirm a tab named after the project folder opens running Claude with no first message, and that a double click opens only one tab. [after: 1.1, 1.2]

## 3. Docs

- [x] 3.1 Describe the ＋ button in RECIPE.md (title row in "What you see", the click in "How it behaves", `blankSessionName` and the `tab.new` call without `task` in "Built from", and a "Done when" check) and add a bullet to the 功能 list in README.md. Verify by content review that both documents name the button, its tab name rule, the selected account and the missing first message. [after: 2.1]
