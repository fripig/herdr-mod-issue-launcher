## MODIFIED Requirements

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
