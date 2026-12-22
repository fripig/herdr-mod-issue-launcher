## ADDED Requirements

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
