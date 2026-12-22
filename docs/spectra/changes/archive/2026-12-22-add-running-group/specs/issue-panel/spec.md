## MODIFIED Requirements

### Requirement: Grouping by status

In the 我的 and 其他 tabs, the panel SHALL put each issue in the first board label it carries, else in a group named （無狀態）, show groups in board order with （無狀態） last, omit empty groups, and sort issues in a group by ascending number. In the 已關閉 tab the panel SHALL show one group named 已關閉 sorted by descending number. Each group heading SHALL show its label in its board color and its count; the done status SHALL be drawn dimmed.

In every tab, an issue with at least one matched session SHALL be shown in a group named 執行中 session (`en`: Running sessions) placed before all other groups, and SHALL NOT be shown in its status group or in 已關閉. The running group SHALL be omitted when no shown issue has a matched session. It SHALL be sorted by ascending number in 我的 and 其他 and by descending number in 已關閉. Its heading SHALL use the theme's `working` color and its count. In 我的 and 其他, each row in the running group SHALL show the issue's status name (its board label, or （無狀態）) between ▶ and the title, in that status's board color, dimmed for the done status. The running group SHALL fold, unfold, and take part in 全部收合 / 全部展開 like the other groups, and SHALL start unfolded.

#### Scenario: Issues land in board order

- **WHEN** issues are #5 [討論中], #3 [進行中], #4 [進行中, bug], #9 [bug]
- **THEN** the groups are 進行中 (#3, #4), 討論中 (#5), （無狀態） (#9)

#### Scenario: Issues with a session move to the running group

- **WHEN** in 我的 the issues are #5 [討論中] with a matched session, #3 [進行中], #4 [進行中], and #9 [bug] with a matched session
- **THEN** the groups are 執行中 session (#5, #9), 進行中 (#3, #4), and the rows of #5 and #9 show 討論中 and （無狀態）

#### Scenario: Running group in the closed tab

- **WHEN** in 已關閉 the issues are #2 with a matched session, #8, #5, and #7 with a matched session
- **THEN** the groups are 執行中 session (#7, #2), 已關閉 (#8, #5), and the rows show no status name

#### Scenario: No session

- **WHEN** no shown issue has a matched session
- **THEN** there is no 執行中 session group and the groups are the status groups alone
