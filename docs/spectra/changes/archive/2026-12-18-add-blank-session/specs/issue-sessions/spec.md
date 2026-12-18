## ADDED Requirements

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
