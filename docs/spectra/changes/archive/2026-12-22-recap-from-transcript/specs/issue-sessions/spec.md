## MODIFIED Requirements

### Requirement: Show a session's full title and recap

Each matched session line under an issue SHALL keep its text and click behaviour and SHALL end with an ⓘ button whose tooltip is "Show the full title and recap" in `en` and 「顯示完整標題與 recap」 in `zh-TW`. Clicking ⓘ SHALL NOT focus the agent; it SHALL open a dialog showing the issue's full `#<id> <title>`, the session's status mark and tab name (its terminal title when the tab is unnamed), and the session's recap. When the dialog opens it SHALL read the session's last away summary on the space's machine: from the foreground pid of the session's terminal, the first of `~/.claude` and `~/.claude-*` holding `sessions/<pid>.json` gives the `sessionId`, and the recap SHALL be the `content` of the last line with `"subtype":"away_summary"` in that folder's `projects/*/<sessionId>.jsonl`, without a trailing "(turn off recaps in /config)", trimmed, with its `timestamp` shown next to the Recap heading. While it reads, the dialog SHALL show 讀取中… (`en`: Loading…) as the recap. Without an away summary the recap SHALL be the agent's last reported message (`report.msg` of its entry in `terminals()`, trimmed); when that is missing or blank too, the dialog SHALL show "This session hasn't reported a recap yet." in `en` and 「這個 session 還沒有回報 recap。」 in `zh-TW`. The dialog SHALL have a 關閉 / Close button that closes it and, while the agent exists, a 切到 session / Go to session button that runs `agent.focus` for it and closes the dialog.

#### Scenario: Open the recap

- **WHEN** issue #199 has a session whose transcript's last away summary is "#199 已推上 master，尚未部署。 (turn off recaps in /config)" and the person clicks ⓘ on its line
- **THEN** a dialog shows "#199" with the issue's full title, the tab name, and "#199 已推上 master，尚未部署。" with the summary's time, and the agent is not focused

#### Scenario: Working session without a summary

- **WHEN** the session's transcript has no away summary and its agent reports "Creating two commits"
- **THEN** the dialog shows "Creating two commits" as the recap

#### Scenario: No recap yet

- **WHEN** the session has no away summary and its agent has reported no message, and the person clicks ⓘ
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
