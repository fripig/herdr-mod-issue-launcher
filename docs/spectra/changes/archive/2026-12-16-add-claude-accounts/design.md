## Context

The panel's ▶ runs the herdr command `tab.new` with `argv: ["claude", "-n", name]` (`start` in mods/issue-launcher/main.js). The person keeps a second Claude account in `~/.claude-work` and switches to it with the shell alias `claude-work="CLAUDE_CONFIG_DIR=~/.claude-work claude"`. Herdr's `tab.new {name?, space?, folder?, argv?, task?, focus?}` has no environment option. Each account folder holds a `.claude.json` whose `oauthAccount.emailAddress` is the signed-in email; `~/.claude-worktrees` is an example of a `~/.claude-*` folder that is not an account (it has no `.claude.json`). The default account lives in `~/.claude` with `~/.claude.json` in the home folder.

## Goals / Non-Goals

**Goals:**

- Start an issue session under any detected Claude account with one click, after choosing the account once per project.
- Show which account a matched session was started with.

**Non-Goals:**

- Configuring accounts in CLAUDE.md or any settings file; detection is the only source.
- Signing in or out of accounts, or creating account folders.
- Labelling sessions of the default account; only non-default accounts get a `[name]`.
- Labelling non-Claude agents, or Claude sessions whose session file is in a folder that is not a detected account.
- A per-issue account choice or a menu on ▶.

## Decisions

### Account detection by folder scan

Accounts are found by one shell run on the project's machine (`exec("sh", ["-c", script], { on })`) that prints `$HOME`, then every `$HOME/.claude-*` folder that contains `.claude.json`, one per line. The pure function `parseAccounts(stdout)` in logic.js turns that into `[{ name, dir, email }]`, default first with `dir: null`, others sorted by name. Emails are filled afterwards by reading each `.claude.json` with `readTextFile(path, { on })` and `accountEmail(text)`; an unreadable or malformed file leaves `email: null`. Alternative considered: a list in CLAUDE.md — rejected by the person in favour of zero configuration.

Detection runs when the project (machine + top-level folder) changes and on the `refresh` button and timer, alongside the issue fetch; a failed run yields only the default account for a project with no earlier success, and keeps the last successful accounts and home folder for the same project otherwise, so a transient failure (a remote timeout) never silently moves ▶ to the default account. The scan script is exported from logic.js as `ACCOUNT_SCAN` so a test can run it against a temporary home folder.

### Account switch in the title row

The switch is an icon-style button next to the language switch, built like it, showing the selected account's name (`default` / `預設` for the default account). Its tooltip shows the email, or the folder when the email is unknown. Clicking selects the next account in the list order, wrapping. It is hidden when only the default account exists. Alternative considered: one ▶ per account on every issue row — rejected as too crowded for a 380 px window.

### Per-project remembered choice

The choice is stored with the panel's existing `save`/`load` local storage under the key `account:<machine>\n<root>` (the project key), as the account folder path, or `""` for the default. `selectedAccount(accounts, stored)` returns the account whose `dir` equals the stored value, else the default. Alternative considered: Herdr's shared values — rejected because the choice is per project, not global.

### Launch through a login-shell script

Supersedes the earlier decision "Launch through env" (`["env", "CLAUDE_CONFIG_DIR=<dir>", "claude", …]`), replaced on the person's instruction to follow myAgent (`CREATE_ACCOUNT_ARGV` in ~/git/sideproject/myAgent/agent/src/hc.ts).

`launchArgv(account, name)` returns `["claude", "-n", name]` for the default account and `["/bin/zsh", "-lc", 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"', "csr", dir, "-n", name]` otherwise. The folder is `$1`, never part of the script text, so no quoting of the path is needed. The variable is set after the login profile has run, so the selected account wins over a `CLAUDE_CONFIG_DIR` in the profile. `exec` replaces the shell with `claude`, so the terminal's foreground program is Claude. Herdr wraps a `tab.new` argv as `/bin/zsh -lic '"$@"; exec "$0" -li' /bin/zsh <argv…>` (seen in `hc get --json` output), which runs this script unchanged. Alternative considered: `env`, the superseded decision — rejected because a login profile that exports `CLAUDE_CONFIG_DIR` could not be overridden consistently with myAgent.

### Account label from the session file of the foreground pid

Supersedes the earlier decision "Account label from launch arguments" (`accountOfArgv` reading `CLAUDE_CONFIG_DIR=` from the terminal argv), replaced on the person's instruction to follow myAgent (`createRecapReader` in agent/src/recap.ts and the pid cache in agent/src/agent.ts). Reason: the argv method misses sessions started with the `claude-work` alias, and Herdr's wrapped argv makes it brittle.

Claude Code keeps `<config folder>/sessions/<pid>.json` for every running session. For each agent matched to a shown issue, the panel runs `hc get --json <terminal id>` on the project's machine (the terminal id is the agent address without a `<machine>/` prefix) and takes `foreground.pid`. The pure function `foregroundPid(stdout)` in logic.js parses that, returning `null` for unparsable output or a missing pid. The account is the first account, in detected order (default first, whose folder is `<home>/.claude`), whose `sessions/<pid>.json` can be read with `readTextFile(…, { on })`; none means no account. The pure function `accountFolders(accounts, home)` gives each account's config folder in that order.

Results are cached per terminal address as `{ pid, account, file }` in a Map on the panel. Lookups run from the panel's 1-second timer, only when more than one account exists, and only for addresses of agents that mention an issue in any of the three fetched lists (`matchedAddresses(agents, iids)` in logic.js), at most one at a time per address. The folder search is the pure async function `findAccount(pid, folders, exists)` in logic.js, which returns the first folder holding `sessions/<pid>.json`. A result without a session file (Claude still starting, so the file is not written yet) is looked up again 5 seconds later, up to 6 tries (about 30 seconds, an estimate of Claude Code's start-up time, not measured); after that it stays until the next forced refresh. On each forced refresh (start-up, the 5-minute timer, the `refresh` button) every cached entry whose `sessions/<pid>.json` can no longer be read is dropped (the files are checked in parallel), so a restarted Claude in the same terminal is looked up again. Entries for addresses no longer among this project's agents are dropped on each 1-second tick. `agentInputs` takes the cached account as `account` (`null` when uncached or the default account), and `matchSessions` carries it into each session, as already implemented. A failed `hc` run or missing pid is cached like a result without a session file, so it is retried on the same schedule.

## Implementation Contract

- `parseAccounts(stdout)`: first line is the home folder; the remaining non-empty lines are account folders. Returns `[{ name: "default", dir: null, email: null }, ...others]` with others `{ name: <suffix>, dir: <path>, email: null }` sorted by name. Empty or missing output returns only the default account.
- `accountEmail(text)`: `oauthAccount.emailAddress` of the JSON text when a non-empty string, else `null`; never throws.
- `selectedAccount(accounts, stored)`: the account with `dir === stored`; the first (default) account otherwise, including when `stored` is `""`, `null`, or a folder no longer listed.
- `nextAccount(accounts, current)`: the account after `current` in the list, wrapping to the first.
- `launchArgv(account, name)`: as in "Launch through a login-shell script".
- `foregroundPid(stdout)`: `foreground.pid` of `hc get --json` output when a positive integer, else `null`; never throws.
- `accountFolders(accounts, home)`: `[{ account, folder }]` in account order, folder `<home>/.claude` for the default account and `dir` otherwise; the default entry is left out when `home` is empty.
- `accountOfArgv(argv)` is removed once the session label uses the pid lookup.
- Title row: the switch appears only when `accounts.length > 1`; label is the account name, with the default account shown as `default` (en) or `預設` (zh-TW); tooltip is the email or folder.
- ▶ passes `launchArgv(selected, name)` as `argv`; everything else in `tab.new` is unchanged.
- Session line text: `↪ <mark> <label>` plus ` [<account>]` when the pid lookup found a non-default account.
- In scope: logic.js, main.js, i18n.js, test/logic.test.js, README.md behaviour list. Out of scope: everything listed in Non-Goals.
- Acceptance: `npm test` passes with new tests for every function above; manually, with `~/.claude-work` present, the switch shows `預設`/`work`, ▶ on `work` opens a tab whose Claude runs with `CLAUDE_CONFIG_DIR=<home>/.claude-work` and receives the first message, that session's line ends with `[work]`, and a session started in a shell with the `claude-work` alias whose tab mentions an issue also ends with `[work]`.

## Risks / Trade-offs

- [Herdr may not recognise an agent launched through the login-shell script, or may not deliver `task`] → the manual acceptance check covers it before archiving; myAgent starts its sessions the same way through herdr-core, which is evidence but not proof for Herdr's `tab.new`.
- [One `hc get` per matched agent costs a process run] → cached per terminal and pid, so steady state runs none; the estimate that a panel shows under 20 matched agents is unmeasured and only affects the first render's latency, not correctness.
- [`hc` missing on a remote machine] → the lookup fails, is cached as no account, and the line shows no account.
- [A `~/.claude-*` folder with a `.claude.json` that is not an account] → it shows as an extra account; harmless, and the email tooltip makes it visible.
- [The account folder path appears in the agent's launch arguments, which are part of the text used for issue matching] → it contains no `#`, `gl-`, `/issues/` or `issue` followed by digits for normal names; a folder named like `.claude-issue12` would add a mention, accepted as unlikely.

## Migration Plan

No data migration: with no stored choice every project uses the default account, which launches exactly as before. Rollback is reverting the commit.

## Open Questions

None.
