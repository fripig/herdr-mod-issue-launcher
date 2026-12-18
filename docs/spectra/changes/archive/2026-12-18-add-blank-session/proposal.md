## Why

The panel can only start a Claude session through an issue's ▶, so every new session is tied to one issue and starts with an issue-reading first message. Work that is not tied to any issue (a quick question, a chore, exploring the repo) has no way to start from the panel with the right folder and the selected Claude account.

## What Changes

- Add a ＋ button to the panel's title row, before the account switch, shown only when the panel shows a project.
- Clicking ＋ runs the herdr command `tab.new` in the active space with the project's top-level folder, the tab name set to the name of that folder, the program `claude -n <tab name>` under the selected Claude account (same program rules as ▶), and no first message.
- Repeat clicks on ＋ are ignored for 3 seconds after a start, like ▶.
- The ＋ button has a tooltip in English and Traditional Chinese.
- RECIPE.md and README.md describe the ＋ button.

## Non-Goals

- No prompt or dialog for a session name or a first message; the name is always the folder name.
- No numbering for repeated blank sessions; a second ＋ opens another tab with the same name.
- Blank sessions are not listed anywhere in the panel; they are not matched to issues (their name adds no issue mention beyond the project folder, which is already part of every agent's searched text).
- No keyboard shortcut for ＋.
- No change to how ▶ starts issue sessions.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-sessions`: add a requirement for starting a Claude session that is not tied to any issue from the title row.

## Impact

- Affected specs: issue-sessions
- Affected code: mods/issue-launcher/main.js (title row button and start handler), mods/issue-launcher/logic.js (blank session name), mods/issue-launcher/i18n.js (tooltip text)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies; uses the existing `tab.new` command and the existing account launch program.
