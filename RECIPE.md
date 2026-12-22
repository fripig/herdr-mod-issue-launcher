# Issue launcher

A right-side panel, with an Issues button next to Files and Changes, that lists the GitLab or GitHub issues of the repo you are working in, grouped by your board's status labels. Under each issue it shows the Herdr agents already working on it. One click jumps to an agent, starts a new Claude Code session that reads the issue, or opens the issue in the browser.

![Issue launcher](preview.png)

This file is the brief: enough to build Issue launcher from an empty folder. The files next to it (`mods/issue-launcher/`) are one build of it. If they don't work on your Herdr, or you want it different, build it again from here. The panel speaks English or Traditional Chinese (see Languages); the examples below quote the Chinese text.

## What you see

The `issue-launcher` layout: Herdr's `main` layout (Herdr app 0.1.15) with two additions.

- **Issues button**, in an 88px block right of the tab bar, at its 42px height: theme `chrome` background with a 1px `border` line underneath, continuing the tab bar. The button copies the shipped Files and Changes buttons: 26px high, 8px padding, 5px gap, 6px corners, 12px text, a 14px circle-dot icon (`issues.svg`). While the right panel shows Issues it uses `selected` with `foreground` text, otherwise `chrome` with `muted` text.
- **Issues panel**, a third child of the right panel stack after Files and Changes, so it uses the same 368px panel (resizable 280–900px).

The same panel also opens as a Herdr window (`kind: "window"`), 380px wide and 80% of the window's height. The window sits over the layout, can be dragged anywhere, and reopens where it was left on the next start.

The panel itself, top to bottom:

1. **Title row**, 30px, theme `chrome` background, 1px `border` line underneath: "GitHub issues" or "GitLab issues" (semibold), or "Issues" before a repo is known. On the right:
   - when a repo is known: ＋ (shows "…" for 3s after a click), left of the account chip, tooltip 「開一個不綁 issue 的 Claude session」 / "Start a Claude session not tied to an issue"
   - with more than one Claude account: a chip naming the account ▶ uses (預設 / default, or the folder suffix such as `work`), left of the language chip (see Claude accounts)
   - docked: ⧉ pops the panel out into the window
   - window: ⇲ docks it back, shown only when the layout has the Issues panel, and ✕ closes it
2. **Header**, then a scrolling body. 10px padding, 10px gaps, 13px text on theme `surface`:
   - "更新於 HH:MM:SS" (the last fetch time) in `dim`, then a 重新整理 button and a 全部收合 / 全部展開 button.
   - A summary of the open issues assigned to you per status, without the done status, in `muted`: "進行中 2 · 討論中 5".
   - Three tab buttons with counts: 我的（n）, 其他（n）, 已關閉（n）. The selected one uses `selected`, the others `raised` with `muted` text. "…" stands in for a count that isn't loaded yet.
   - Messages: a red (`ansi1`) "gh 失敗：<reason>" line, "目前的 space 不在 git repo 裡。", or an empty-list line such as "沒有指派給你的 open issue。"
   - Status groups: a ▾ or ▸ arrow, then the status name and count, semibold, in the status color. The done status is drawn in `dim`.
   - A 執行中 session group (Running sessions in English) on top of the others in every tab, its heading in the theme's `working` color. Its rows show the issue's status name in that status's color between ▶ and the title, or 已關閉 in `dim` for a closed issue.
   - A 其他 session group (Other sessions) right after it, or first when there is no running group, its heading in `muted`. It lists the repo's agents that mention no loaded issue, one session line each without the indent.
   - Each issue row: a `#<id>` button, a ▶ button (shows "…" for 3s after a click), then the title, cut with an ellipsis.
   - Under an issue, one line per matched agent, indented 14px, in `muted`: "↪ ◑ #12 新增登入頁". The mark shows the agent's status and the text is its tab name, or its terminal title when the tab is unnamed. A session running under a non-default Claude account ends with the account name: "↪ ◑ #12 新增登入頁 [work]".
   - Each agent line ends with an ⓘ button (tooltip 顯示完整標題與 recap). It opens a dialog with the issue's full `#<id> <title>`, the agent's mark and tab name, and its recap, with 切到 session and 關閉 buttons.

Buttons are small chips: 6px horizontal padding, 5px corners, `raised` background, `hover` on hover. Every color except the status colors comes from `theme()`, so the window follows light and dark themes.

Status colors come from the board (see below). Default palette in order: `#4ade80`, `#facc15`, `#22d3ee`, `#c084fc`, `#60a5fa`, `#fb923c`, `#f472b6`.

## How it behaves

- **Which repo:** the active space's focused pane folder, else the focused terminal's folder, else the space folder, on the space's machine. `git rev-parse --show-toplevel` turns that into the repo root. Switching spaces switches repos.
- **Which CLI:** `gh` when `origin` contains `github.com:` or `github.com/`, otherwise `glab` (self-hosted GitLab, and repos with no origin).
- **Tabs:**
  - 我的: open issues assigned to you.
  - 其他: every open issue minus yours, unassigned ones included.
  - 已關閉: your closed issues.

  Each list holds at most 100 issues. A failing 其他 or 已關閉 fetch shows its error on that tab only.
- **Board:** the list under a `## Issue 狀態` or `## Issue status` heading in the repo's `CLAUDE.md`, else `.claude/CLAUDE.md`. Each item is one label, and an item can end with `#rgb` or `#rrggbb` to set its color. The last item is the done status. Without the section, the board depends on the interface language: 進行中, 檢驗中, 測試站待檢驗, 正式站待檢驗, 已上線待檢驗, 可處理, 討論中, 已完成 in Chinese; In progress, In review, Ready, Discussion, Done in English. The board is re-read on every fetch.
- **Grouping:** each issue goes in the first board label it carries, else （無狀態）, which comes last. Issues are sorted by number. 已關閉 is one group, newest first. Every loaded issue with at least one matched session, from 我的, 其他 and 已關閉 alike, goes instead in the 執行中 session group on top of every tab: open ones by number, then closed ones newest first, each once. The group is left out when no issue has a session. The summary still counts every issue by status. 已關閉 only holds closed issues assigned to you, so a session on someone else's closed issue isn't shown. Agents of the project that mention none of the loaded issues (我的, 其他, 已關閉) go in 其他 session, in Herdr's order, the same in every tab and left out when empty; their recap dialog is titled with the tab name.
- **Collapse:** click an arrow to fold one group. At first only the done group is folded. 全部收合 and 全部展開 touch only the groups on screen. The folded set and the chosen tab survive a reload.
- **Refresh:** fetches on start, every 5 minutes, and on 重新整理. While a fetch runs, the button reads 讀取中… and further clicks are ignored. A 1-second timer notices when the focused folder or machine changes, re-checks the repo, and fetches again only when the repo changed. A failed 我的 fetch keeps the previous lists on screen.
- **Agent statuses:**

  | Status | Mark |
  | --- | --- |
  | working | ◑ |
  | blocked | ! |
  | done | ✓ |
  | idle | · |

  Lines update live, without refetching.
- **Matching:** an agent counts when its folder is the repo root, under it, or contains it, and it runs on the same machine. Its tab name, title, folder and launch arguments are searched for issue numbers (1–5 digits) after `#`, `gl-`, `/issues/`, `/work_items/`, or the words `issue`, `work item` or `票`. Agents that mention the issue more often are listed first.
- **Clicks:**
  - A matched agent line focuses that agent (`agent.focus`).
  - ⓘ on that line opens the recap dialog instead. On open it reads Claude Code's away summary: the terminal's foreground pid finds `sessions/<pid>.json` under `~/.claude` or `~/.claude-*` (on the space's machine), whose `sessionId` names `projects/*/<sessionId>.jsonl`; the last `away_summary` line's text, without "(turn off recaps in /config)", is the recap, with its time. It shows 讀取中… meanwhile. Without one it falls back to the agent's reported message, `report.msg` of its entry in `terminals()`, and with neither it says 這個 session 還沒有回報 recap。
  - ▶ opens a new tab in the active space named `#<id> <title>`, cut to 40 characters. The tab runs `claude -n "<that name>"` in the repo root (under the selected Claude account, see below), with a first message asking Claude to read the issue and its comments, summarise the requirement, acceptance criteria and open questions, and stop. The issue is read with `gh issue view <id> --json title,body,labels,comments` or `glab issue view <id> --comments`. The new session shows up under the issue by itself.
  - ＋ in the title row opens a new tab in the active space for work not tied to an issue. The tab is named after the repo root's last folder (`herdr-mod-issue-launcher`, or `claude` for `/`) and runs `claude -n "<that name>"` in the repo root under the selected Claude account, with no first message. A second ＋ opens another tab with the same name. Clicks within 3 seconds of a start are ignored. The tab mentions no issue, so it is not listed under any issue.
  - `#<id>` opens the issue page with `open` (macOS) or `xdg-open`. A failure posts an error notification.
- **Issues button:** clicking it shows the right panel on Issues, or hides the panel when Issues is already shown, like Files and Changes. Herdr's tab bar remembers each space's last panel only for ids in the shared `workspace.panels` list, so the button adds `issues` to it (keeping the other entries).
- **⧉ / ⇲:**
  - ⧉ hides the right panel and opens the window with `openOverlay`, not `mod.open`, because `mod.open` toggles and would close an open window.
  - ⇲ selects Issues, shows the panel, and closes the window.
- **Claude accounts:** for people who keep a second Claude Code login in another config folder, e.g. `alias claude-work="CLAUDE_CONFIG_DIR=~/.claude-work claude"`.

  ![Account chip in the title row](docs/images/claude-accounts.png)

  - **Detection**, on the repo's machine, whenever the repo changes and on every forced refresh: the default account (no `CLAUDE_CONFIG_DIR`, folder `~/.claude`) first, then every `~/.claude-<suffix>` folder that holds a `.claude.json`, by name. `~/.claude-worktrees` has none, so it is not an account. The name is the suffix (`work`); the default is 預設 / default. The email is `oauthAccount.emailAddress` from the account's `.claude.json` (`~/.claude.json` for the default). A failed scan keeps the last successful one for the same repo, so a remote timeout never moves ▶ back to the default account.
  - **Choosing:** the chip appears only with two or more accounts. Its tooltip is the email (or the folder). A click moves to the next account, wrapping. The choice is remembered per repo (machine + root) in `localStorage` key `account:<machine>\n<root>`, as the folder, `""` for the default; a folder that disappears falls back to the default.
  - **Starting:** the default account runs `claude -n <name>` as before. Any other runs `/bin/zsh -lc 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"' csr <folder> -n <name>`. The folder is `$1`, never part of the script text, and the variable is set after the login profile, so the chosen account wins over a profile that exports `CLAUDE_CONFIG_DIR`.
  - **Labelling:** Claude Code keeps `<config folder>/sessions/<pid>.json` for every running session. For agents that mention a fetched issue, the panel runs `hc get --json <terminal id>` (the address without its `<machine>/` prefix), takes `foreground.pid`, and the account is the first folder, default first, holding that file. Only non-default accounts get `[name]`. This also labels sessions started by hand with the alias. Results are cached per terminal; one without a session file yet (Claude still starting) is retried every 5s up to 6 times, and a forced refresh drops entries whose file is gone (Claude exited or restarted). With a single account, no `hc` runs at all.
- **Nothing animates.** Timers only fetch data.
- **Languages:** English and Traditional Chinese, from `i18n.js`.
  - At start each copy asks the system once: `defaults read -g AppleLanguages` on macOS (first entry), `LANG` elsewhere. `zh…` gives Chinese; anything else, or a failed check, gives English.
  - The title row has a chip naming the other language (EN or 中). It sets Herdr's shared value `issue-launcher.lang`, which every copy follows, and which overrides the detected language.
  - Only the panel's own text is translated: tabs, buttons, messages, the "no status" and "closed" group names, and the first message to a new session. Status labels are data and stay as written. Groups keep fixed keys, so collapsed groups survive a language switch.

## Built from

- **The layout**, `layouts/issue-launcher.json`: a copy of `main.json` with every id kept, because the shipped `tabs`, `spaces` and `agents` mods find `sidebar`, `panel` and `panel-body` by id. Two changes:
  - `panel-body` gains `{ "id": "issues", "type": "block", "content": { "mod": "issue-launcher" } }`.
  - The `tabs` block (42px, `window_drag`) becomes weight 1 inside `{ "id": "tabs-row", "type": "row", "resizable": false, "size": { "px": 42 } }`, followed by `{ "id": "issues-button", "type": "block", "size": { "px": 88 }, "content": { "mod": "issue-launcher", "props": { "role": "button" } } }`.
- **One mod**, `mods/issue-launcher/`, with no `keys.json`. `props().role === "button"` draws only the button and runs no timers. Without a role it draws the panel, docked or in a window:
  - `mod.json`: `{ "place": "none", "title": "Issues", "overlay": { "kind": "window", "key": "issue-launcher", "keep": true, "width": 380, "height": 0.8 } }`. Open it with `mod.open {name: "issue-launcher"}` (`herdr-app do mod.open --name issue-launcher`, or the command palette).
  - `logic.js`: pure functions with no `herdr` imports, so `node --test` can run them. Board parsing, provider detection, CLI arguments, JSON parsing for both CLIs, grouping, mention extraction, agent filtering, the post-fetch state, tab names (`sessionName`, and `blankSessionName` for ＋) and the first message. For accounts: the scan script `ACCOUNT_SCAN`, `parseAccounts`, `accountEmail`, `selectedAccount`, `nextAccount`, `launchArgv`, `foregroundPid`, `accountFolders`, `findAccount` and `matchedAddresses`.
  - `i18n.js`: the `en` and `zh-TW` strings, `pickLanguage` and `t`.
  - `main.js`: the View. It holds the state, the timers, the `exec` calls and the rendering.
- **herdr data:** `spaces()`, `focused()`, `panes()` (folder per pane), `agents()`, `terminals()` (argv), `theme()`, `window()` (platform), `props().overlay`.
- **herdr calls:**
  - `exec` for `git`, `gh`, `glab`, `open` and `xdg-open`, plus `sh -c <ACCOUNT_SCAN>` and `hc get --json` for accounts, with `on` set to the space's machine.
  - `readTextFile` for `CLAUDE.md`, each account's `.claude.json`, and `sessions/<pid>.json`.
  - `run("tab.new", { name, space, folder, argv, task })` for ▶, and the same without `task` for ＋.
  - `run("agent.focus", { terminal })`.
  - `notify`, `openOverlay`, `closeOverlay`.
  - The button takes `panel-body.active` from `layout()`. On click it runs `layout.toggle {id: "panel"}` when the active child is `issues`, otherwise `layout.select` plus `layout.show`. For the highlight it reads the panel's shown/hidden click from `layouts/.state/<shared("layout")>.json` twice a second. It also calls `setShared("workspace.panels", …)`.
- **State:** the fetched lists, the detected accounts and the per-terminal account cache live on the View instance. `localStorage` keys `tab`, `collapsed` and `account:<project>` hold the per-copy choices.
- **Programs it runs:** `git`, `gh` or `glab` (the network goes through them), `sh` and `hc` for accounts, `claude` (directly or through `/bin/zsh -lc`) in the new tab, and `open` or `xdg-open`. It reads `CLAUDE.md` and `.claude/CLAUDE.md` inside the repo, and outside it only `~/.claude.json`, `~/.claude-*/.claude.json` and Claude Code's `sessions/<pid>.json` files.

## Watch out

- **`layout()` doesn't report the panel's shown/hidden clicks** (Herdr app 0.1.15). It keeps the layout file's `"hidden": true` even while the panel is open; only the stack's `active` child is live. A button that decides show versus hide from `layout().…panel.hidden` therefore always shows, and never closes. Toggle instead, and read `layouts/.state/` for the highlight. That file is Herdr's own, so treat it as read-only and as liable to change.
- **The layout is a snapshot of `main` from Herdr app 0.1.15.** Herdr's later changes to `main` don't reach it. Re-copy `main.json` and re-apply the two changes.
- **The gap between Changes and Issues is about 7px wider** than the gap between Files and Changes, because the shipped tab bar has 10px right padding. Avoiding it means copying the shipped `tabs` mod.
- **`place: "right"` did not dock the mod** into the shipped `main` layout on Herdr as of 2026-11-15. That held after a restart and after switching layouts, which is why it is a window. If docking works on your Herdr, a side block is fine too.
- **Don't symlink the mod folder or its files.** A symlinked folder never showed up in `seen.json`. With per-file symlinks, `import "./logic.js"` fails `herdr-app check` ("resolves outside the application directory") and saving the source doesn't reload. Copy the files instead. The source repo's `scripts/install.sh` does that and refuses to overwrite a folder it didn't install.
- **Esc doesn't close a window,** so the ✕ is required. Stop mouse-down on every control (`cx.stop_propagation()`), or pressing it drags the window.
- **Call `cx.notify()` when a fetch starts,** not only when it ends, or the 重新整理 button never shows 讀取中….
- **Don't refetch on every folder change.** Moving focus between panes in one repo would run three `gh`/`glab` list calls each time. Compare the repo root first.
- **`herdr-app shot` returns the last frame Herdr drew.** It is stale while Herdr isn't redrawing, so switch something on screen before shooting.
- **`glab` prints a lone `ERROR` line before the reason.** Skip it when showing the error.
- **`sameProject` also matches an agent whose folder contains the repo,** such as an agent started in `~`, as long as it mentions the issue number.
- **Issue numbers are only meaningful per repo,** so a stray "#1" in another agent of the same repo gives a false match.
- **Herdr's own worktrees live outside the repo** (`~/.herdr/worktrees/<repo>/<branch>`), so their agents are not matched.
- **`tab.new` has no environment option,** so an account can only travel in `argv`. Herdr wraps that argv as `/bin/zsh -lic '"$@"; exec "$0" -li' /bin/zsh <argv…>` (visible in `hc get --json`), so reading `CLAUDE_CONFIG_DIR` back from `terminals()` argv is brittle and misses alias-started sessions; that is why the label goes through the pid.
- **`terminals()` has no pid.** `hc get --json <id>` does, under `foreground.pid`.
- **A live mod's `localStorage` is not written to `data/<mod>/store.json` right away,** and debug files written from `render` may never appear. To see what the window shows, use `herdr-app shot`; the account chip is small and easy to miss.
- **Assumptions:** `gh` or `glab` are logged in, and `claude` is on the login shell's PATH. Status labels share the same names on GitHub and GitLab.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/issue-launcher` prints `check passed`.
- `node --test test/*.test.js` passes. The repo's tests cover every example table: origin URLs, CLI arguments, mention extraction, grouping, a failed fetch keeping the old list, and per-tab errors. For accounts: the scan run against a temporary home, the launch script run against a fake `claude`, and the pid-to-account rows.
- In a GitHub repo space, the window lists the same issues as `gh issue list --assignee @me`, grouped as the board says. In a repo with no remote, it shows "glab 失敗：No git remotes found.", and in a folder outside git, "目前的 space 不在 git repo 裡。"
- Switching to a space in another repo switches the list. Moving focus within one repo doesn't change "更新於".
- Folding a group, then reinstalling the mod, keeps it folded. ✕ closes the window and `mod.open` reopens it.
- In the `issue-launcher` layout:
  - Issues shows and hides the right panel on the issue list, highlighted while shown.
  - Files and Changes still switch the panel.
  - A space that showed Issues shows it again after switching spaces.
  - ⧉ pops the panel out to the window and ⇲ docks it back.
  - In `main`, the window has no ⇲.
- ▶ opens a tab named `#<id> <title>` in which Claude summarises the issue and stops. The tab then appears under the issue, and clicking that line focuses it.
- `#<id>` opens the issue in the browser.
- ＋ opens a tab named after the repo folder in which Claude starts with no first message, under the selected account (`/status` shows the work login when `work` is selected). A quick double click opens one tab. In a folder outside git, no ＋ is shown.
- With `~/.claude-work/.claude.json` present: the chip reads 預設, a click turns it to `work` and back, and the choice returns after visiting another repo. ▶ on `work` starts a Claude whose `/status` shows the work login and that receives the first message; its line ends with `[work]`, as does a session started with the alias in a tab naming the issue. Without other accounts, no chip is shown.
