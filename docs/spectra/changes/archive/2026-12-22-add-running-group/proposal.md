## Why

Issues that already have a Claude session sit inside their status groups, mixed with issues nobody is working on. To get back to running work the person has to scan every group for the `↪` lines, and an issue in a folded group (such as the done status) hides its session entirely.

## What Changes

- Add a group named 執行中 session (`en`: Running sessions) at the top of every tab. It holds the tab's issues that have at least one matched session; those issues leave their status group (or the 已關閉 group), and a group left empty is omitted.
- In 我的 and 其他 the running group is sorted by ascending number, in 已關閉 by descending number, like the groups it draws from.
- Its heading uses the theme's `working` color. It folds, unfolds and joins 全部收合 / 全部展開 like any group, and starts unfolded.
- In 我的 and 其他, each row in the running group shows the issue's status name, in that status's color (dimmed for the done status), between ▶ and the title, since the issue is no longer under its status heading.
- RECIPE.md and README.md describe the running group.

## Non-Goals

- No change to session matching, to the `↪` lines, or to how ▶ starts a session.
- The summary line (進行中 2 · 討論中 5) still counts every open issue assigned to me by status, including those in the running group.
- No setting to turn the running group off or to keep issues in both places.
- No sorting by session status or by most recent activity.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-panel`: the grouping requirement gains a running group on top for issues with a matched session.

## Impact

- Affected specs: issue-panel
- Affected code: mods/issue-launcher/logic.js (`RUNNING_GROUP`, `groupsFor`, `groupName`), mods/issue-launcher/i18n.js (group name), mods/issue-launcher/main.js (heading color, status name in running rows)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies.
