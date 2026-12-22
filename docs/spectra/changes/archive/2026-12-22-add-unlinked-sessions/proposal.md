## Why

The panel lists a Claude session only under an issue it mentions. Sessions in the same repo that mention no loaded issue (a blank session started with ＋, a chore, a session on someone else's closed issue) are invisible in the panel, so the person can't see or jump to them from there.

## What Changes

- Add a group named 其他 session (`en`: Other sessions) listing the project's agents that mention none of the loaded issues (我的, 其他 and 已關閉), in Herdr's agent order. It is the same in every tab, comes right after 執行中 session (first when there is no running group), and is left out when empty.
- Each line is a session line like those under issues ("↪ <mark> <tab name> [account]", click to focus, ⓘ for the recap), without the indent.
- Its heading is drawn in `muted`. It folds and takes part in 全部收合 / 全部展開 like the other groups.
- The recap dialog of a session without an issue shows the session's tab name as its title.
- RECIPE.md and README.md describe the group.

## Non-Goals

- No limit to the active space: the group uses the same project rule as issue matching (same machine, folder in or around the repo).
- No fetch of issues a session mentions but the panel hasn't loaded; such a session counts as unlinked.
- No way to link a session to an issue from the panel.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-sessions`: add a requirement for listing the project's sessions that match no loaded issue.

## Impact

- Affected specs: issue-sessions
- Affected code: mods/issue-launcher/logic.js (`UNLINKED_GROUP`, `unlinkedSessions`, `withUnlinked`), mods/issue-launcher/main.js (shared session line, group rendering, dialog title), mods/issue-launcher/i18n.js (group name)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies.
