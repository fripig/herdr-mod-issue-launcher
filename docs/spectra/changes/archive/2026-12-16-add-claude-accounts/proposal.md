## Why

The person uses more than one Claude account on the same computer (a personal one and a work one, switched with `CLAUDE_CONFIG_DIR=~/.claude-work claude`), but the panel's ▶ always runs plain `claude`, so every session it starts uses the default account. They need to start an issue session under the account that belongs to the project, and see which account an existing session runs on.

## What Changes

- Detect the Claude accounts on the project's machine: the default account (no `CLAUDE_CONFIG_DIR`) plus every `~/.claude-*` folder that contains a `.claude.json`. Each account has a name (the folder suffix, e.g. `work`) and, when readable, its signed-in email from `.claude.json`.
- Add an account switch to the panel's title row, next to the language switch, shown only when more than one account exists. It shows the selected account's name, its tooltip shows the email, and clicking moves to the next account.
- Remember the selected account per project (machine + top-level folder) in the panel's local storage; a remembered account that no longer exists falls back to the default.
- ▶ starts the session under the selected account: for a non-default account the program becomes `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr <folder> -n <tab name>`, as myAgent (~/git/sideproject/myAgent) starts account sessions, so the account folder is an argument and wins over a login-profile setting.
- Each matched session line ends with `[<account name>]` when the session runs under a non-default account. As in myAgent, the account is found from the terminal's foreground process: `hc get --json <terminal>` gives its pid, and the account is the one whose folder holds `sessions/<pid>.json`. This also recognises sessions started outside the panel, such as with the `claude-work` alias.

## Capabilities

### New Capabilities

- `claude-accounts`: detecting the Claude accounts on the project's machine, choosing one in the panel, and remembering the choice per project.

### Modified Capabilities

- `issue-sessions`: ▶ starts Claude under the selected account, and matched session lines show the account a session was started with.

## Impact

- Affected specs: new `claude-accounts`; modified `issue-sessions`.
- Affected code: mods/issue-launcher/logic.js (account parsing, launch arguments, foreground pid and account lookup), mods/issue-launcher/main.js (detection, title-row switch, ▶, session lines), mods/issue-launcher/i18n.js (default account name and tooltip text), test/logic.test.js.
- Documentation: README.md behaviour list.
- No new dependencies; Herdr's `tab.new` has no environment option, so the account is passed through a login-shell script in `argv`. The account lookup runs `hc` (herdr-core's CLI) on the project's machine, because Herdr's `terminals()` has no pid.
