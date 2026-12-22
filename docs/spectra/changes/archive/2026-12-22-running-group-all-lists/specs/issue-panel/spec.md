## MODIFIED Requirements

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
