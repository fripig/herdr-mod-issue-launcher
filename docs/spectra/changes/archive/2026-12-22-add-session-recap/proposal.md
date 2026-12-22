## Why

A session line under an issue shows only the session's tab name, cut to one line. The issue's full title is often cut too, and what the session last did (the recap Claude reports to Herdr) is not shown anywhere in the panel, so the person has to switch to the session to see where it stands.

## What Changes

- Each matched session line gets an ⓘ button at its right end, with the tooltip "Show the full title and recap" / 「顯示完整標題與 recap」. The line itself is unchanged and still focuses the agent when clicked.
- Clicking ⓘ opens a dialog showing the issue's full `#<id> <title>`, the session's status mark and tab name, and its recap: the message the agent last reported to Herdr (`report.msg` from `terminals()`), read live, or 「這個 session 還沒有回報 recap。」 / "This session hasn't reported a recap yet." when there is none.
- The dialog has 切到 session / Go to session (focuses the agent and closes the dialog, shown while the agent exists) and 關閉 / Close.
- Sessions carry their recap from `agentInputs` through `matchSessions`.
- RECIPE.md and README.md describe the button and dialog.

## Non-Goals

- The session line keeps its full tab name; no shortening when it repeats the issue title.
- No recap on the line itself and no history of earlier recaps.
- No editing or sending messages to the session from the dialog.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-sessions`: add a requirement for showing a matched session's full title and recap.

## Impact

- Affected specs: issue-sessions
- Affected code: mods/issue-launcher/logic.js (`agentRecap`, recap in `agentInputs` and `matchSessions`), mods/issue-launcher/main.js (ⓘ button, recap dialog), mods/issue-launcher/i18n.js (dialog and tooltip text)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies.
