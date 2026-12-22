## Why

The 執行中 session group only gathered issues from the tab being viewed. A session working on a colleague's issue showed up only under 其他, and a session still open on a closed issue showed up only under 已關閉, so the person had to switch tabs to find their running work.

## What Changes

- The running group gathers every loaded issue with a matched session from all three lists (我的, 其他, 已關閉), whoever it is assigned to and whether open or closed, and shows the same group on top of every tab.
- An issue in more than one list appears once. Lists not loaded yet are skipped.
- Open issues come first by ascending number, then closed issues by descending number.
- Each row in the running group shows the issue's status name, or 已關閉 (dimmed) for a closed issue, in every tab.
- Issues in the running group stay out of the viewed tab's own groups.
- RECIPE.md and README.md describe the wider group.

## Non-Goals

- No extra fetch for closed issues assigned to someone else: the 已關閉 list holds only closed issues assigned to me, so a session on another person's closed issue is not shown.
- No change to tab counts, the summary line, or the empty-list messages.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-panel`: the running group draws from all lists instead of the viewed tab.

## Impact

- Affected specs: issue-panel
- Affected code: mods/issue-launcher/logic.js (`runningIssues`, `groupsFor`), mods/issue-launcher/main.js (sessions matched in every list, closed mark on running rows)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies.
