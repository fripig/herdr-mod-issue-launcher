# claude-accounts Specification

## Purpose

Claude accounts let the person start issue sessions under one of several Claude accounts on the same machine. The panel detects the accounts, offers a switch to choose one, and remembers the choice per project.

## Requirements

### Requirement: Detect Claude accounts

The panel SHALL detect the Claude accounts on the project's machine whenever the project changes and on every issue refresh. The accounts SHALL be the default account (no `CLAUDE_CONFIG_DIR`) first, then every folder `<home>/.claude-<suffix>` that contains a file `.claude.json`, ordered by name. A detected account's name SHALL be the folder name without the leading `.claude-`; the default account SHALL be named `default` in `en` and `預設` in `zh-TW`. Each account's email SHALL be `oauthAccount.emailAddress` from its `.claude.json` (`<home>/.claude.json` for the default account), or unknown when the file cannot be read or has no such value. When detection fails for a project with no earlier successful detection, the only account SHALL be the default account; when it fails after an earlier success for the same project, the panel SHALL keep the accounts of that success.

#### Scenario: Work account folder

- **WHEN** the home folder holds `.claude-work/.claude.json` and `.claude-worktrees/` without a `.claude.json`
- **THEN** the accounts are the default account and `work`, in that order

##### Example: account names from folders

| Folder | Account name |
| ------ | ------------ |
| /Users/a/.claude-work | work |
| /Users/a/.claude-client-x | client-x |
| (no folder, default) | default / 預設 |

#### Scenario: Detection fails

- **WHEN** the detection program cannot run on the project's machine
- **THEN** the panel lists only the default account and hides the account switch

#### Scenario: Detection fails after a success

- **WHEN** the panel has detected the default account and `work` for project A, `work` is selected, and the detection on the next refresh times out
- **THEN** the switch still shows `work` and ▶ still starts sessions under `work`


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
### Requirement: Choose the account in the title row

When more than one account is detected, the title row SHALL show an account switch next to the language switch, labelled with the selected account's name, whose tooltip SHALL be the account's email, or its folder when the email is unknown. Clicking the switch SHALL select the next account in the detected order, wrapping from the last to the first. With only the default account, the switch SHALL NOT be shown.

#### Scenario: Switching to the work account

- **WHEN** the accounts are the default account and `work`, the panel is in `zh-TW` with 預設 selected, and the person clicks the switch
- **THEN** the switch shows `work` and the next ▶ starts the session under `work`

#### Scenario: Wrapping around

- **WHEN** `work` is the last account and selected, and the person clicks the switch
- **THEN** the default account is selected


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
### Requirement: Remember the account per project

The selected account SHALL be remembered per project, where a project is the machine together with its top-level folder, in the panel's local storage, as the account's folder, or empty for the default account. When the panel shows a project, it SHALL select the remembered account; when nothing is remembered or the remembered folder is no longer detected, it SHALL select the default account.

#### Scenario: Two projects with different accounts

- **WHEN** the person selects `work` in project A, then moves to project B where nothing is remembered
- **THEN** project B shows the default account, and returning to project A shows `work`

#### Scenario: Account folder removed

- **WHEN** project A remembers `/Users/a/.claude-work` and that folder no longer has a `.claude.json`
- **THEN** project A selects the default account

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