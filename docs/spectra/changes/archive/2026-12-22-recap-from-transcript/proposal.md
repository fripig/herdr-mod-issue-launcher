## Why

The ⓘ dialog read the recap from the agent's Herdr report (`report.msg`). That message is only what Claude is doing right now; a finished session usually reports none, so every dialog showed 「這個 session 還沒有回報 recap。」. The recap the person means is Claude Code's away summary, which Claude writes into the session's transcript.

## What Changes

- When the dialog opens, it reads the session's last away summary: from the session's foreground pid it finds `sessions/<pid>.json` under `~/.claude` or `~/.claude-*` (on the space's machine), takes its `sessionId`, and prints the last `"subtype":"away_summary"` line of `projects/*/<sessionId>.jsonl`.
- The recap shown is that summary's text without Claude's trailing "(turn off recaps in /config)", with its time next to the Recap heading. While reading, the dialog shows 讀取中….
- Without an away summary, the dialog falls back to the agent's reported message, then to 「這個 session 還沒有回報 recap。」.
- RECIPE.md and README.md describe the new source.

## Non-Goals

- No recap on the session line, no history of earlier summaries, and no re-reading while the dialog stays open.
- No change to the ⓘ button, the dialog's other contents, or its buttons.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `issue-sessions`: the recap in "Show a session's full title and recap" comes from the transcript's away summary first.

## Impact

- Affected specs: issue-sessions
- Affected code: mods/issue-launcher/logic.js (`RECAP_SCRIPT`, `parseRecap`), mods/issue-launcher/main.js (dialog reads the recap on open)
- Tests: test/logic.test.js
- Docs: RECIPE.md, README.md
- No new dependencies; uses `sh`, `sed` and `grep` on the space's machine.
