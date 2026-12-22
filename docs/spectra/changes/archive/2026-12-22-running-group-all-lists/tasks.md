## 1. Running group from all lists

- [x] 1.1 Add `runningIssues({ mine, others, closed })` to mods/issue-launcher/logic.js: every issue with a matched session from the three lists, each issue once, null lists skipped, open ones by ascending number then closed ones by descending number. `groupsFor` takes the running list as a fourth argument (by default the running issues of the given list alone), puts it first and leaves its issues out of the tab's groups. Verify with a new test in test/logic.test.js for the "Running group gathers every list" scenario of "Grouping by status", plus de-duplication and unloaded lists; `npm test` passes.

## 2. Panel

- [x] 2.1 In mods/issue-launcher/main.js, match sessions in all three lists (marking issues from 已關閉 as closed), pass `L.runningIssues(...)` to `groupsFor`, and show the status name, or 已關閉 dimmed for a closed issue, on running rows in every tab. Verify: `herdr-app check` passes after `scripts/install.sh` and `herdr-app status` shows no errors. [after: 1.1]

## 3. Docs

- [x] 3.1 Update the running group in RECIPE.md ("What you see", "How it behaves") and README.md (功能 list) to say it gathers anyone's issues and closed ones in every tab. Verify by content review. [after: 2.1]
