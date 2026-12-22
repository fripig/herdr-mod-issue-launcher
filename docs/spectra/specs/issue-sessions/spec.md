# issue-sessions Specification

## Purpose

Issue sessions tie each issue in the panel to the Herdr agents working on it, so the person can jump to an existing Claude session for an issue, start a new one with the issue already loaded, or open the issue page.

## Requirements

### Requirement: Match agents to issues

For every issue shown, the panel SHALL list the Herdr agents that mention the issue number, using only agents in the same project: the agent's working folder equals the project's top-level folder, is under it, or contains it, and the agent runs on the same machine. The text searched for each agent SHALL be its tab name, its terminal title, its working folder and its terminal's launch arguments. A mention SHALL be a number of 1 to 5 digits directly after `#`, `gl-`, `/issues/`, `/work_items/`, or the words `issue`, `work item` or `票` (case-insensitive, optionally followed by a space and/or `#`). Agents SHALL be ordered by how many mentions of that issue they contain, most first. The list SHALL update when agents, tabs or titles change, without refetching issues.

#### Scenario: Mentions in agent text

- **WHEN** the panel extracts issue numbers from an agent's text
- **THEN** it finds the numbers below

##### Example: extraction

| Agent text | Issue numbers |
| ---------- | ------------- |
| tab "#12 新增登入頁" | 12 |
| folder /repo/.worktrees/gl-15-export | 15 |
| title "Issue 7 review" | 7 |
| argv claude -n "#12 新增登入頁" | 12 |
| https://gitlab.example.com/a/b/-/issues/42 | 42 |
| "v1.2.3 build 2024" | (none) |

#### Scenario: Agent in another repository

- **WHEN** an agent's tab is named "#12 fix" but its working folder is in a different repository
- **THEN** it is not listed under issue #12 of this project

---
### Requirement: Focus a matched agent

Each matched agent SHALL be shown under its issue as one clickable line with a status mark (◑ working, ! blocked, ✓ done, · idle) and its tab name or terminal title. When the agent runs under a detected non-default Claude account, the line SHALL end with ` [<account name>]`; otherwise the line SHALL show no account. The account SHALL be found from the agent terminal's foreground process: its pid from `hc get --json <terminal>` on the project's machine, and the account SHALL be the first detected account, default first, whose config folder holds `sessions/<pid>.json` (`<home>/.claude` for the default account). The result SHALL be kept per terminal and looked up again after a refresh finds that session file gone. When the pid or the session file cannot be found, the line SHALL show no account. Clicking the line SHALL run the herdr command `agent.focus` with that agent's terminal address.

#### Scenario: Jump to the session

- **WHEN** the person clicks the line "↪ ◑ #12 新增登入頁" under issue #12
- **THEN** Herdr shows the space and tab of that agent and focuses its pane

#### Scenario: Session started under another account

- **WHEN** issue #12's agent has foreground pid 512 and `/Users/a/.claude-work/sessions/512.json` exists
- **THEN** its line reads "↪ ◑ #12 新增登入頁 [work]"

##### Example: account from the foreground pid

| Foreground pid | Session file found in | Account shown |
| -------------- | --------------------- | ------------- |
| 512 | /Users/a/.claude-work/sessions/512.json | work |
| 513 | /Users/a/.claude/sessions/513.json | (none, default account) |
| 514 | (no folder) | (none) |
| (hc get failed) | - | (none) |

#### Scenario: Session started with a shell alias

- **WHEN** the person ran `claude-work` (an alias for `CLAUDE_CONFIG_DIR=~/.claude-work claude`) in a tab named "#12 review"
- **THEN** the line under issue #12 ends with `[work]`

#### Scenario: Claude restarted in the same terminal

- **WHEN** a terminal labelled `[work]` exits Claude and starts it again under the default account, and the panel refreshes
- **THEN** the line no longer shows `[work]`


<!-- @trace
source: add-claude-accounts
updated: 2026-12-16
code:
  - mods/issue-launcher/i18n.js
  - README.md
  - mods/issue-launcher/main.js
  - mods/issue-launcher/logic.js
tests:
  - test/logic.test.js
-->

---
### Requirement: Start a Claude session for an issue

Every issue SHALL have a ▶ button, also when sessions already exist for it. Clicking it SHALL run the herdr command `tab.new` in the active space with the tab name `#<id> <title>` (cut to 39 characters plus `…` when longer than 40), the project's top-level folder as the folder, the program `claude -n <tab name>` under the selected Claude account, and a first message that asks Claude to read the issue and its comments with the provider's view command, summarise the requirement, acceptance criteria and open questions, and stop without changing code. For the default account the program SHALL be `claude -n <tab name>`; for any other account it SHALL be `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr <account folder> -n <tab name>`, with the account folder and the tab name each passed as their own argument, never inside the script text. The view command SHALL be `glab issue view <id> --comments` for GitLab and `gh issue view <id> --json title,body,labels,comments` for GitHub. While a start for an issue is in progress, further clicks on that issue's ▶ SHALL be ignored.

#### Scenario: Start a session on GitHub

- **WHEN** the person clicks ▶ on GitHub issue #15 "匯出報表 CSV" with the default account selected
- **THEN** a new tab named "#15 匯出報表 CSV" opens in the active space, runs `claude -n "#15 匯出報表 CSV"` in the project folder, and its first message contains `gh issue view 15 --json title,body,labels,comments`

#### Scenario: Start a session under the work account

- **WHEN** the person clicks ▶ on issue #15 "匯出報表 CSV" with `work` (folder `/Users/a/.claude-work`) selected
- **THEN** the new tab runs `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr /Users/a/.claude-work -n "#15 匯出報表 CSV"`, Claude runs with `CLAUDE_CONFIG_DIR=/Users/a/.claude-work`, and it receives the same first message

#### Scenario: New session is matched

- **WHEN** a session started from ▶ for issue #15 is running
- **THEN** issue #15 lists that agent as a matched session without the person refreshing


<!-- @trace
source: add-claude-accounts
updated: 2026-12-16
code:
  - mods/issue-launcher/i18n.js
  - README.md
  - mods/issue-launcher/main.js
  - mods/issue-launcher/logic.js
tests:
  - test/logic.test.js
-->

---
### Requirement: Open the issue page

Clicking the issue number button `#<id>` SHALL open the issue's web URL in the system browser of this computer, using `open` on macOS and `xdg-open` elsewhere. When the program fails or exits non-zero, the panel SHALL post an error notification "開啟 issue 頁面失敗：<reason>".

#### Scenario: Open in browser

- **WHEN** the person clicks `#12`
- **THEN** the issue's URL opens in the default browser

---
### Requirement: Start a blank Claude session

When the panel shows a project, the title row SHALL show a ＋ button before the account switch (or before the language switch when the account switch is hidden), whose tooltip SHALL be "Start a Claude session not tied to an issue" in `en` and 「開一個不綁 issue 的 Claude session」 in `zh-TW`. When the panel shows no project (the folder is not in a git repository, or the project has not been loaded yet), the ＋ button SHALL NOT be shown. Clicking ＋ SHALL run the herdr command `tab.new` in the active space with the project's top-level folder as the folder, the tab name set to the last path segment of that folder (or `claude` when that segment is empty), the program `claude -n <tab name>` under the selected Claude account with the same program rules as the issue ▶ (for any other account `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr <account folder> -n <tab name>`), and no first message. For 3 seconds after a click, further clicks on ＋ SHALL be ignored.

#### Scenario: Start a blank session with the default account

- **WHEN** the panel shows the project at `/Users/a/git/shop` with the default account selected and the person clicks ＋
- **THEN** a new tab named `shop` opens in the active space, runs `claude -n shop` in `/Users/a/git/shop`, and Claude receives no first message

#### Scenario: Start a blank session under the work account

- **WHEN** the panel shows the project at `/Users/a/git/shop` with `work` (folder `/Users/a/.claude-work`) selected and the person clicks ＋
- **THEN** the new tab runs `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr /Users/a/.claude-work -n shop` and receives no first message

#### Scenario: Repeated click

- **WHEN** the person clicks ＋ twice within 3 seconds
- **THEN** only one new tab opens

#### Scenario: No project

- **WHEN** the panel's folder is not inside a git repository
- **THEN** the title row shows no ＋ button

##### Example: Blank session name

| Project top-level folder | Tab name |
| ------------------------ | -------- |
| `/Users/a/git/shop` | `shop` |
| `/Users/a/git/shop/` | `shop` |
| `/home/b/herdr-mod-issue-launcher` | `herdr-mod-issue-launcher` |
| `/` | `claude` |

<!-- @trace
source: add-blank-session
updated: 2026-12-18
code:
  - mods/issue-launcher/i18n.js
  - mods/issue-launcher/main.js
  - RECIPE.md
  - mods/issue-launcher/logic.js
  - README.md
tests:
  - test/i18n.test.js
  - test/logic.test.js
-->

---
### Requirement: Show a session's full title and recap

Each matched session line under an issue SHALL keep its text and click behaviour and SHALL end with an ⓘ button whose tooltip is "Show the full title and recap" in `en` and 「顯示完整標題與 recap」 in `zh-TW`. Clicking ⓘ SHALL NOT focus the agent; it SHALL open a dialog showing the issue's full `#<id> <title>`, the session's status mark and tab name (its terminal title when the tab is unnamed), and the session's recap. When the dialog opens it SHALL read the session's last away summary on the space's machine: from the foreground pid of the session's terminal, the first of `~/.claude` and `~/.claude-*` holding `sessions/<pid>.json` gives the `sessionId`, and the recap SHALL be the `content` of the last line with `"subtype":"away_summary"` in that folder's `projects/*/<sessionId>.jsonl`, without a trailing "(turn off recaps in /config)", trimmed, with its `timestamp` shown next to the Recap heading. While it reads, the dialog SHALL show 讀取中… (`en`: Loading…) as the recap. Without an away summary the recap SHALL be the agent's last reported message (`report.msg` of its entry in `terminals()`, trimmed); when that is missing or blank too, the dialog SHALL show "This session hasn't reported a recap yet." in `en` and 「這個 session 還沒有回報 recap。」 in `zh-TW`. The dialog SHALL have a 關閉 / Close button that closes it and, while the agent exists, a 切到 session / Go to session button that runs `agent.focus` for it and closes the dialog.

#### Scenario: Open the recap

- **WHEN** issue #199 has a session whose transcript's last away summary is "#199 已推上 master，尚未部署。 (turn off recaps in /config)" and the person clicks ⓘ on its line
- **THEN** a dialog shows "#199" with the issue's full title, the tab name, and "#199 已推上 master，尚未部署。" with the summary's time, and the agent is not focused

#### Scenario: Working session without a summary

- **WHEN** the session's transcript has no away summary and its agent reports "Creating two commits"
- **THEN** the dialog shows "Creating two commits" as the recap

#### Scenario: No recap yet

- **WHEN** the session has no away summary and its agent has reported no message, and the person clicks ⓘ
- **THEN** the dialog shows 「這個 session 還沒有回報 recap。」 in `zh-TW`

#### Scenario: Go to the session

- **WHEN** the person clicks 切到 session in the dialog
- **THEN** `agent.focus` runs for that session's terminal and the dialog closes

##### Example: Recap from the agent's report

| `report` | Recap |
| -------- | ----- |
| `{ msg: "改用 db_write", state: "done" }` | 改用 db_write |
| `{ state: "working" }` | none |
| `{ msg: "  " }` | none |
| missing | none |

<!-- @trace
source: recap-from-transcript
updated: 2026-12-22
code:
  - README.md
  - mods/issue-launcher/logic.js
  - mods/issue-launcher/main.js
  - RECIPE.md
tests:
  - test/logic.test.js
-->

---
### Requirement: List sessions without an issue

The panel SHALL show a group named 其他 session (`en`: Other sessions) holding every agent of the project (by the same project rule as "Match agents to issues") whose searched text mentions none of the issues in the loaded lists 我的, 其他 and 已關閉, in Herdr's agent order. The group SHALL be the same in every tab, SHALL come right after the 執行中 session group, or before all groups when there is no running group, and SHALL be omitted when it is empty. Its heading SHALL be drawn in `muted` with its count, and it SHALL fold, unfold and take part in 全部收合 / 全部展開 like the other groups. Each entry SHALL be a session line as under an issue, without the indent: "↪ <status mark> <tab name>" followed by " [<account>]" for a non-default account, focusing the agent on click, and ending with the ⓘ button of "Show a session's full title and recap"; the dialog opened from it SHALL show the session's tab name as its title.

#### Scenario: A blank session is listed

- **WHEN** the project has an agent in tab "shop" that mentions no issue, and 我的 holds #3 with its own session
- **THEN** the groups start with 執行中 session (#3) followed by 其他 session (1) with the line "↪ · shop"

#### Scenario: A session on an issue that isn't loaded

- **WHEN** an agent's tab is "#999 old" and #999 is in none of the loaded lists
- **THEN** that agent is listed in 其他 session

#### Scenario: No running group

- **WHEN** no loaded issue has a session and one project agent mentions no issue
- **THEN** 其他 session is the first group

#### Scenario: Every session matches an issue

- **WHEN** every project agent mentions a loaded issue
- **THEN** there is no 其他 session group

<!-- @trace
source: add-unlinked-sessions
updated: 2026-12-22
code:
  - mods/issue-launcher/i18n.js
  - README.md
  - mods/issue-launcher/logic.js
  - RECIPE.md
  - mods/issue-launcher/main.js
tests:
  - test/logic.test.js
-->