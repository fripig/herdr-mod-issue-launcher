# issue-panel Specification

## Purpose

The issue panel is a herdr-app mod that shows the GitLab or GitHub issues of the project the person is working in, grouped by the project's board status labels, so they can see their queue without leaving the Herdr window.

## Requirements

### Requirement: Panel follows the active project

The panel SHALL take its project from the active space: the working folder of the focused pane, else the focused terminal's folder, else the space folder, resolved to its git top-level folder on the space's machine. When that project changes, the panel SHALL discard the previous project's issues and fetch the new project's issues.

#### Scenario: Switching spaces changes the project

- **WHEN** the person selects a space whose focused pane is inside a different git repository
- **THEN** the panel clears the previous issues, shows a loading line, and lists the issues of the new repository

#### Scenario: Folder is not a git repository

- **WHEN** the active space's folder is not inside a git repository
- **THEN** the panel shows the message "目前的 space 不在 git repo 裡。" and runs no issue CLI

---
### Requirement: Provider detection from the origin remote

The panel SHALL use `gh` when the repository's `origin` remote URL contains `github.com` followed by `:` or `/`, and SHALL use `glab` in every other case, including a missing `origin` remote.

#### Scenario: Remote decides the CLI

- **WHEN** the panel resolves the provider for a repository
- **THEN** it picks the CLI by the origin URL

##### Example: origin URLs

| origin URL | CLI |
| ---------- | --- |
| git@github.com:fripig/x.git | gh |
| https://github.com/fripig/x | gh |
| git@gitlab.example.com:team/x.git | glab |
| (no origin) | glab |

---
### Requirement: Status board from CLAUDE.md

The panel SHALL read the status labels from a `## Issue 狀態` or `## Issue status` heading (any heading level, case-insensitive) in the project's `CLAUDE.md`, else `.claude/CLAUDE.md`, taking each list item under it as one label until the next heading; a trailing `#rgb` or `#rrggbb` on an item SHALL set that label's color. Labels without a color SHALL take colors in order from the palette `#4ade80`, `#facc15`, `#22d3ee`, `#c084fc`, `#60a5fa`, `#fb923c`, `#f472b6`. The last label SHALL be the done status. When neither file has the section, the panel SHALL use the default labels of the interface language: for `zh-TW` 進行中, 檢驗中, 測試站待檢驗, 正式站待檢驗, 已上線待檢驗, 可處理, 討論中, 已完成; for `en` In progress, In review, Ready, Discussion, Done. The board SHALL be re-read on every refresh.

#### Scenario: Custom board with a color

- **WHEN** CLAUDE.md contains the section with items "進行中 #ff0000", "可處理", "已完成"
- **THEN** the board is [進行中, 可處理, 已完成], 進行中 is `#ff0000`, 可處理 is `#4ade80`, and 已完成 is the done status

#### Scenario: English heading

- **WHEN** CLAUDE.md contains `## Issue status` with items "Doing", "Done"
- **THEN** the board is [Doing, Done] with Done as the done status, in either interface language

#### Scenario: No board section

- **WHEN** neither CLAUDE.md file has a board heading
- **THEN** the default labels of the interface language are used, with 已完成 (`zh-TW`) or Done (`en`) as the done status

---
### Requirement: Three issue lists

The panel SHALL offer three tabs: 我的 (open issues assigned to me), 其他 (all open issues of the project minus those assigned to me, including unassigned ones), and 已關閉 (closed issues assigned to me). Each tab button SHALL show its issue count. A failure fetching 其他 or 已關閉 SHALL be shown only on that tab and SHALL NOT hide the 我的 list.

#### Scenario: CLI arguments per tab

- **WHEN** the panel fetches a list
- **THEN** it runs the provider's command for that tab, limited to 100 issues, with JSON output

##### Example: commands

| Provider | Tab | Command |
| -------- | --- | ------- |
| gitlab | mine | glab issue list --assignee=@me --per-page 100 --output json |
| gitlab | others | glab issue list --per-page 100 --output json |
| gitlab | closed | glab issue list --assignee=@me --closed --per-page 100 --output json |
| github | mine | gh issue list --assignee @me --state open --limit 100 --json number,title,labels,url,updatedAt |
| github | others | gh issue list --state open --limit 100 --json number,title,labels,url,updatedAt |
| github | closed | gh issue list --assignee @me --state closed --limit 100 --json number,title,labels,url,updatedAt |

#### Scenario: Others list excludes my issues

- **WHEN** the project has open issues #1, #2, #3 and #2 is assigned to me
- **THEN** 我的 shows #2 and 其他 shows #1 and #3

---
### Requirement: Grouping by status

In the 我的 and 其他 tabs, the panel SHALL put each issue in the first board label it carries, else in a group named （無狀態）, show groups in board order with （無狀態） last, omit empty groups, and sort issues in a group by ascending number. In the 已關閉 tab the panel SHALL show one group named 已關閉 sorted by descending number. Each group heading SHALL show its label in its board color and its count; the done status SHALL be drawn dimmed.

The panel SHALL show a group named 執行中 session (`en`: Running sessions) before all other groups in every tab. It SHALL hold every issue with at least one matched session from all loaded lists (我的, 其他 and 已關閉), whichever tab is viewed, with each issue at most once; lists not loaded yet SHALL be skipped. Open issues SHALL come first by ascending number, then closed issues by descending number. The issues in it SHALL NOT be shown in the viewed tab's other groups. The running group SHALL be omitted when no loaded issue has a matched session. Its heading SHALL use the theme's `working` color and its count. Each row in the running group SHALL show, between ▶ and the title, the issue's status name (its board label, or （無狀態）) in that status's board color, dimmed for the done status, or 已關閉 dimmed for a closed issue. The running group SHALL fold, unfold, and take part in 全部收合 / 全部展開 like the other groups, and SHALL start unfolded.

#### Scenario: Issues land in board order

- **WHEN** issues are #5 [討論中], #3 [進行中], #4 [進行中, bug], #9 [bug]
- **THEN** the groups are 進行中 (#3, #4), 討論中 (#5), （無狀態） (#9)

#### Scenario: Issues with a session move to the running group

- **WHEN** in 我的 the issues are #5 [討論中] with a matched session, #3 [進行中], #4 [進行中], and #9 [bug] with a matched session, and the other lists have no session
- **THEN** the groups are 執行中 session (#5, #9), 進行中 (#3, #4), and the rows of #5 and #9 show 討論中 and （無狀態）

#### Scenario: Running group gathers every list

- **WHEN** 我的 has #3 [進行中] with a session and #4 [進行中], 其他 has #1 [討論中] with a session and #6 [可處理], and 已關閉 has #2 and #9 with sessions and #8
- **THEN** every tab starts with 執行中 session (#1, #3, #9, #2); 我的 then shows 進行中 (#4), 其他 shows 可處理 (#6), 已關閉 shows 已關閉 (#8); the rows of #9 and #2 show 已關閉

#### Scenario: No session

- **WHEN** no loaded issue has a matched session
- **THEN** there is no 執行中 session group and the groups are the status groups alone


<!-- @trace
source: running-group-all-lists
updated: 2026-12-22
code:
  - RECIPE.md
  - mods/issue-launcher/logic.js
  - mods/issue-launcher/main.js
  - README.md
tests:
  - test/logic.test.js
-->

---
### Requirement: Collapsible groups

Each group SHALL collapse and expand when its arrow is clicked. Before the person has toggled anything, only the done status group SHALL be collapsed. A 全部收合 / 全部展開 button SHALL collapse all shown groups or expand them all. The collapsed set and the selected tab SHALL survive a reload of the mod.

#### Scenario: Toggle one group

- **WHEN** the person clicks the arrow of the expanded group 進行中
- **THEN** its issues are hidden and its arrow changes from ▾ to ▸, and other groups stay as they were

---
### Requirement: Refresh and errors

The panel SHALL fetch issues when it starts, every 5 minutes, when the project changes, and when the 重新整理 button is clicked, and SHALL NOT start a fetch while one is running. The header SHALL show the time of the last fetch as "更新於 HH:MM:SS" and a summary of open counts per non-done status of the 我的 list, such as "進行中 2 · 討論中 5". When the 我的 fetch fails, the panel SHALL show "<cli> 失敗：<first line of stderr>" in red and keep showing the issues from the last successful fetch.

#### Scenario: CLI not logged in

- **WHEN** `glab issue list` exits non-zero with stderr "401 Unauthorized"
- **THEN** the panel shows "glab 失敗：401 Unauthorized" in red and the previous list stays

#### Scenario: Empty list

- **WHEN** 我的 fetch succeeds with no issues
- **THEN** the panel shows "沒有指派給你的 open issue。"

---
### Requirement: Docked issue panel layout

The project SHALL provide a Herdr layout named `issue-launcher` that has the same regions as Herdr's `main` layout (sidebar with spaces and agents, tab bar, active tab, right panel, status bar) and adds an `issues` block, showing the `issue-launcher` mod, as a third child of the right panel stack `panel-body` after `files` and `changes`. While that block is shown, the issue panel SHALL behave as specified for the floating window, except that it SHALL NOT draw the ✕ close button.

#### Scenario: Panel shown in the layout

- **WHEN** the `issue-launcher` layout is shown and the right panel shows its `issues` child
- **THEN** the issue panel fills the right panel and lists the active project's issues, with no ✕ button

#### Scenario: Floating window keeps its close button

- **WHEN** the panel is opened with `mod.open` as a floating window
- **THEN** its title row shows the ✕ button and clicking it closes the window

---
### Requirement: Issues button in the tab bar

The `issue-launcher` layout SHALL place, to the right of the tab bar and at the tab bar's height, a block showing the `issue-launcher` mod with `props: { role: "button" }`. That copy SHALL draw only an "Issues" button styled like Herdr's Files and Changes buttons, highlighted while the right panel is visible with `issues` as its active child. Clicking the highlighted button SHALL hide the right panel. Clicking it otherwise SHALL select `issues` in `panel-body` and show the right panel.

#### Scenario: Toggle the panel

- **WHEN** the person clicks Issues in each of the panel states below
- **THEN** the panel and button end in the state shown

##### Example: button clicks

| Panel before | Active child before | After click | Button after |
| ------------ | ------------------- | ----------- | ------------ |
| hidden | files | shown, active issues | highlighted |
| shown | changes | shown, active issues | highlighted |
| shown | issues | hidden | not highlighted |

---
### Requirement: Issues panel kept per space

The `issue-launcher` mod SHALL ensure the shared value `workspace.panels` contains `issues`, adding it after the existing entries when it is missing (treating a missing value as `files`, `changes`), and SHALL NOT remove or reorder other entries. With `issues` in that list, Herdr's tab bar restores the Issues panel for a space that last showed it.

#### Scenario: Adding issues to the panels list

- **WHEN** the mod starts in the layout
- **THEN** `workspace.panels` becomes the value below

##### Example: panels list

| workspace.panels before | after |
| ----------------------- | ----- |
| (unset) | files, changes, issues |
| files, changes | files, changes, issues |
| (empty list) | issues |
| files, changes, issues | unchanged |

---
### Requirement: Pop out and dock back

The docked issue panel SHALL show a ⧉ button in its title row. Clicking it SHALL hide the right panel and open the issue panel as the floating window (`kind: "window"`, key `issue-launcher`, kept, 380px wide, 80% high), opening it when absent and leaving an already open window open. The floating window SHALL show a ⇲ button next to ✕ only when the shown layout has an `issues` child in `panel-body`. Clicking ⇲ SHALL close the window, select `issues` in `panel-body` and show the right panel.

#### Scenario: Pop out

- **WHEN** the person clicks ⧉ in the docked panel
- **THEN** the right panel is hidden and the floating issue window is open

#### Scenario: Dock back

- **WHEN** the person clicks ⇲ in the floating window while the `issue-launcher` layout is shown
- **THEN** the window closes and the right panel shows the issue panel

#### Scenario: No dock in another layout

- **WHEN** the floating window is open while Herdr's `main` layout is shown
- **THEN** the window shows ✕ but no ⇲

---
### Requirement: Interface language

The panel SHALL show all of its own text in one interface language, `en` or `zh-TW`. Its own text means tabs, header, buttons, messages, errors, the "no status" and "closed" group names, and the first message of a session started with ▶. Status labels, issue titles, and CLI output SHALL NOT be translated. The language SHALL be the shared value `issue-launcher.lang` when it is `en` or `zh-TW`. Otherwise it SHALL be detected once at start: the first entry of `defaults read -g AppleLanguages` on macOS, else the `LANG` environment value. A value starting with `zh` (case-insensitive) selects `zh-TW`; any other value, or a failed detection, selects `en`. The title row SHALL show a switch labelled with the other language ("EN" while in `zh-TW`, "中" while in `en`). Clicking it SHALL set `issue-launcher.lang` to that language, so every copy of the panel changes at once.

#### Scenario: Detected language

- **WHEN** the panel starts with `issue-launcher.lang` unset
- **THEN** it picks the language from the system value

##### Example: detection

| System value | Language |
| ------------ | -------- |
| zh-Hant-TW | zh-TW |
| zh_TW.UTF-8 | zh-TW |
| en-US | en |
| ja-JP | en |
| (detection failed) | en |

#### Scenario: Switching language

- **WHEN** the panel is in `zh-TW` and the person clicks EN
- **THEN** `issue-launcher.lang` becomes `en`, and every open copy shows 我的 as "Mine", 重新整理 as "Refresh" and 沒有指派給你的 open issue。 as "No open issues assigned to you."