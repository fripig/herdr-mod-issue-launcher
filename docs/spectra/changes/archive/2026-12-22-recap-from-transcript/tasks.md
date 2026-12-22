## 1. Away summary

- [x] 1.1 Add `RECAP_SCRIPT` (pid in `$1`: find `sessions/<pid>.json` under `~/.claude` or `~/.claude-*`, read `sessionId`, print the last away_summary line of `projects/*/<sessionId>.jsonl`) and `parseRecap(stdout)` (`{ text, at }` without the "(turn off recaps in /config)" hint, or null) to mods/issue-launcher/logic.js. Verify with a new test in test/logic.test.js that runs the script against a temporary home with a `.claude-work` account and checks the "Open the recap" scenario's text, an unknown pid, empty and unparsable output; `npm test` passes.

## 2. Dialog

- [x] 2.1 In mods/issue-launcher/main.js, the `recap` role runs `RECAP_SCRIPT` on the space's machine (`on` passed in props) with the terminal's foreground pid when it opens, shows 讀取中… until it answers, then the summary with its time, else `agentRecap`, else `noRecap`. Verify: `herdr-app check` passes after `scripts/install.sh`, `herdr-app status` shows no errors, and running the script with the pids of real newssite sessions prints their away summaries. [after: 1.1]

## 3. Docs

- [x] 3.1 Update the recap source in RECIPE.md ("How it behaves") and README.md (功能 list). Verify by content review. [after: 2.1]
