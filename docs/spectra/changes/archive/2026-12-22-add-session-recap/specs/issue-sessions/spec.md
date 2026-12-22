## ADDED Requirements

### Requirement: Show a session's full title and recap

Each matched session line under an issue SHALL keep its text and click behaviour and SHALL end with an ⓘ button whose tooltip is "Show the full title and recap" in `en` and 「顯示完整標題與 recap」 in `zh-TW`. Clicking ⓘ SHALL NOT focus the agent; it SHALL open a dialog showing the issue's full `#<id> <title>`, the session's status mark and tab name (its terminal title when the tab is unnamed), and the session's recap. The recap SHALL be the agent's last reported message (`report.msg` of its entry in `terminals()`, trimmed), read each time the dialog renders; when it is missing or blank the dialog SHALL show "This session hasn't reported a recap yet." in `en` and 「這個 session 還沒有回報 recap。」 in `zh-TW`. The dialog SHALL have a 關閉 / Close button that closes it and, while the agent exists, a 切到 session / Go to session button that runs `agent.focus` for it and closes the dialog.

#### Scenario: Open the recap

- **WHEN** issue #199 has a session in tab "#199 外部推稿帳號…" whose agent reported "SKILL.md 同步步驟改用 db_write" and the person clicks ⓘ on its line
- **THEN** a dialog shows "#199" with the issue's full title, the tab name, and "SKILL.md 同步步驟改用 db_write", and the agent is not focused

#### Scenario: No recap yet

- **WHEN** the session's agent has reported no message and the person clicks ⓘ
- **THEN** the dialog shows 「這個 session 還沒有回報 recap。」 in `zh-TW`

#### Scenario: Go to the session

- **WHEN** the person clicks 切到 session in the dialog
- **THEN** `agent.focus` runs for that session's terminal and the dialog closes

##### Example: Recap from the agent's report

| `report` | Recap |
| -------- | ----- |
| `{ msg: "改用 db_write", state: "done" }` | 改用 db_write |
| `{ state: "working" }` | none |
| `{ msg: "  " }` | none |
| missing | none |
