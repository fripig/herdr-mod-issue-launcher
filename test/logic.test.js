import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_BOARD, parseBoard, detectProvider, listArgs, viewCommand, parseIssues, toIssue, othersOf,
  groupsFor, summarize, toggle, extractMentions, sameProject, matchSessions, sessionName, blankSessionName, initialPrompt,
  openUrlCommand, NO_STATUS, CLOSED_GROUP, RUNNING_GROUP, UNLINKED_GROUP, runningIssues, unlinkedSessions, withUnlinked,
} from "../mods/issue-launcher/logic.js";
import * as mod from "../mods/issue-launcher/logic.js";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const raw = (iid, labels = [], title = `t${iid}`) => ({ iid, title, labels, url: `u${iid}`, updatedAt: "" });
const ids = (groups) => groups.map(([s, list]) => [s, list.map((i) => i.iid)]);

// 2.1 Status board from CLAUDE.md / provider detection

test("custom board with a color", () => {
  const md = "# Proj\n\n## Issue 狀態\n\n- 進行中 #ff0000\n- 可處理\n- 已完成\n\n## Other\n- x\n";
  const board = parseBoard(md);
  assert.deepEqual(board.statuses, ["進行中", "可處理", "已完成"]);
  assert.equal(board.colors["進行中"], "#ff0000");
  assert.equal(board.colors["可處理"], "#4ade80");
  assert.equal(board.done, "已完成");
  assert.equal(board.colors["已完成"], undefined);
});

test("no board section gives undefined, default has eight labels", () => {
  assert.equal(parseBoard("# Proj\n- 進行中\n"), undefined);
  assert.equal(parseBoard(null), undefined);
  assert.deepEqual(DEFAULT_BOARD.statuses, ["進行中", "檢驗中", "測試站待檢驗", "正式站待檢驗", "已上線待檢驗", "可處理", "討論中", "已完成"]);
  assert.equal(DEFAULT_BOARD.done, "已完成");
});

test("origin URLs pick the CLI", () => {
  assert.equal(detectProvider("git@github.com:fripig/x.git"), "github");
  assert.equal(detectProvider("https://github.com/fripig/x"), "github");
  assert.equal(detectProvider("git@gitlab.example.com:team/x.git"), "gitlab");
  assert.equal(detectProvider(""), "gitlab");
  assert.equal(detectProvider(undefined), "gitlab");
});

// 2.2 Three issue lists

test("commands per provider and tab", () => {
  const gh = ["--limit", "100", "--json", "number,title,labels,url,updatedAt"];
  assert.deepEqual(listArgs("gitlab", "mine"), ["glab", "issue", "list", "--assignee=@me", "--per-page", "100", "--output", "json"]);
  assert.deepEqual(listArgs("gitlab", "others"), ["glab", "issue", "list", "--per-page", "100", "--output", "json"]);
  assert.deepEqual(listArgs("gitlab", "closed"), ["glab", "issue", "list", "--assignee=@me", "--closed", "--per-page", "100", "--output", "json"]);
  assert.deepEqual(listArgs("github", "mine"), ["gh", "issue", "list", "--assignee", "@me", "--state", "open", ...gh]);
  assert.deepEqual(listArgs("github", "others"), ["gh", "issue", "list", "--state", "open", ...gh]);
  assert.deepEqual(listArgs("github", "closed"), ["gh", "issue", "list", "--assignee", "@me", "--state", "closed", ...gh]);
});

test("view commands", () => {
  assert.equal(viewCommand("gitlab", 12), "glab issue view 12 --comments");
  assert.equal(viewCommand("github", 15), "gh issue view 15 --json title,body,labels,comments");
});

test("parses both providers' JSON and rejects junk", () => {
  assert.deepEqual(parseIssues("gitlab", JSON.stringify([{ iid: 3, title: "a", labels: ["進行中"], web_url: "w", updated_at: "d" }])),
    [{ iid: 3, title: "a", labels: ["進行中"], url: "w", updatedAt: "d" }]);
  assert.deepEqual(parseIssues("github", JSON.stringify([{ number: 4, title: "b", labels: [{ name: "討論中" }], url: "w", updatedAt: "d" }])),
    [{ iid: 4, title: "b", labels: ["討論中"], url: "w", updatedAt: "d" }]);
  assert.throws(() => parseIssues("github", "not json"), /^Error: unparsable$/);
  assert.throws(() => parseIssues("gitlab", "{}"), /^Error: unparsable$/);
});

test("others list excludes my issues", () => {
  assert.deepEqual(othersOf([raw(1), raw(2), raw(3)], [raw(2)]).map((i) => i.iid), [1, 3]);
});

// 2.3 Grouping by status / collapsible groups

test("issues land in board order", () => {
  const issues = [raw(5, ["討論中"]), raw(3, ["進行中"]), raw(4, ["進行中", "bug"]), raw(9, ["bug"])].map((r) => toIssue(r));
  assert.deepEqual(ids(groupsFor("mine", issues)), [["進行中", [3, 4]], ["討論中", [5]], [NO_STATUS, [9]]]);
});

test("issues with a session move to a running group on top", () => {
  const withSession = (i) => ({ ...i, sessions: [{ address: "t1", status: "working", label: "x", account: null, count: 1 }] });
  const issues = [raw(5, ["討論中"]), raw(3, ["進行中"]), raw(4, ["進行中"]), raw(9, ["bug"])]
    .map((r) => toIssue(r)).map((i) => ({ ...i, sessions: [] }));
  issues[0] = withSession(issues[0]);
  issues[3] = withSession(issues[3]);
  assert.deepEqual(ids(groupsFor("mine", issues)), [[RUNNING_GROUP, [5, 9]], ["進行中", [3, 4]]]);
  // Closed: newest first in both groups.
  const closed = [raw(2), raw(8), raw(5), raw(7)].map((r) => toIssue(r)).map((i) => ({ ...i, sessions: [] }));
  closed[0] = withSession(closed[0]);
  closed[3] = withSession(closed[3]);
  assert.deepEqual(ids(groupsFor("closed", closed)), [[RUNNING_GROUP, [7, 2]], [CLOSED_GROUP, [8, 5]]]);
  // No running group when nothing has a session.
  assert.deepEqual(ids(groupsFor("mine", [toIssue(raw(3, ["進行中"]))])), [["進行中", [3]]]);
});

test("running group gathers every list: anyone's issues and closed ones", () => {
  const session = [{ address: "t1", status: "working", label: "x", account: null, count: 1 }];
  const mk = (iid, labels, sessions = []) => ({ ...toIssue(raw(iid, labels)), sessions });
  const lists = {
    mine: [mk(3, ["進行中"], session), mk(4, ["進行中"])],
    others: [mk(1, ["討論中"], session), mk(6, ["可處理"])],
    closed: [mk(2, [], session), mk(9, [], session), mk(8, [])].map((i) => ({ ...i, closed: true })),
  };
  const running = runningIssues(lists);
  // Open ones by number, then closed ones newest first; closed ones keep their mark.
  assert.deepEqual(running.map((i) => i.iid), [1, 3, 9, 2]);
  assert.deepEqual(running.map((i) => Boolean(i.closed)), [false, false, true, true]);
  // Every tab shows the same running group and leaves those issues out of its own groups.
  assert.deepEqual(ids(groupsFor("mine", lists.mine, DEFAULT_BOARD, running)), [[RUNNING_GROUP, [1, 3, 9, 2]], ["進行中", [4]]]);
  assert.deepEqual(ids(groupsFor("others", lists.others, DEFAULT_BOARD, running)), [[RUNNING_GROUP, [1, 3, 9, 2]], ["可處理", [6]]]);
  assert.deepEqual(ids(groupsFor("closed", lists.closed, DEFAULT_BOARD, running)), [[RUNNING_GROUP, [1, 3, 9, 2]], [CLOSED_GROUP, [8]]]);
  // An issue in two lists appears once; lists not loaded yet are skipped.
  assert.deepEqual(runningIssues({ mine: [mk(3, [], session)], others: [mk(3, [], session)], closed: null }).map((i) => i.iid), [3]);
  assert.deepEqual(runningIssues({ mine: null, others: null, closed: null }), []);
});

test("running group name follows the language", () => {
  assert.equal(mod.groupName(RUNNING_GROUP, "zh-TW"), "執行中 session");
  assert.equal(mod.groupName(RUNNING_GROUP, "en"), "Running sessions");
  assert.notEqual(RUNNING_GROUP, "執行中 session");
});

test("closed tab is one group, newest first", () => {
  const issues = [raw(2, ["已完成"]), raw(8), raw(5)].map((r) => toIssue(r));
  assert.deepEqual(ids(groupsFor("closed", issues)), [[CLOSED_GROUP, [8, 5, 2]]]);
  assert.deepEqual(groupsFor("closed", []), []);
});

test("summary skips the done status", () => {
  const issues = [raw(1, ["進行中"]), raw(2, ["進行中"]), ...[3, 4, 5, 6, 7].map((n) => raw(n, ["討論中"])), raw(8, ["已完成"])].map((r) => toIssue(r));
  assert.equal(summarize(issues), "進行中 2 · 討論中 5");
});

test("toggle one group", () => {
  assert.deepEqual(toggle(["已完成"], "進行中"), ["已完成", "進行中"]);
  assert.deepEqual(toggle(["已完成", "進行中"], "進行中"), ["已完成"]);
});

// 2.4 Match agents to issues

test("mentions in agent text", () => {
  const nums = (t) => [...extractMentions(t).keys()];
  assert.deepEqual(nums("#12 新增登入頁"), [12]);
  assert.deepEqual(nums("/repo/.worktrees/gl-15-export"), [15]);
  assert.deepEqual(nums("Issue 7 review"), [7]);
  assert.deepEqual(nums('claude -n #12 新增登入頁'), [12]);
  assert.deepEqual(nums("https://gitlab.example.com/a/b/-/issues/42"), [42]);
  assert.deepEqual(nums("v1.2.3 build 2024"), []);
  assert.deepEqual(nums("#123456"), []);
  assert.deepEqual(nums("票 #8, work item 9"), [8, 9]);
  assert.equal(extractMentions("#12 a #12 b").get(12), 2);
});

test("agent in another repository is not matched", () => {
  assert.equal(sameProject("/repo/a", "/repo/a"), true);
  assert.equal(sameProject("/repo/a/sub", "/repo/a"), true);
  assert.equal(sameProject("/repo", "/repo/a"), true);
  assert.equal(sameProject("/repo/ab", "/repo/a"), false);
  assert.equal(sameProject("/other/b", "/repo/a"), false);
  assert.equal(sameProject(null, "/repo/a"), false);
  const agents = [
    { address: "t1", cwd: "/repo/a", text: "#12 fix", status: "working", label: "#12 fix" },
    { address: "t2", cwd: "/other/b", text: "#12 fix", status: "idle", label: "#12 fix" },
  ].filter((a) => sameProject(a.cwd, "/repo/a"));
  const [issue] = matchSessions([toIssue(raw(12))], agents);
  assert.deepEqual(issue.sessions.map((s) => s.address), ["t1"]);
});

test("sessions sorted by mention count", () => {
  const agents = [
    { address: "t1", cwd: "/r", text: "#3", status: "idle", label: "a" },
    { address: "t2", cwd: "/r", text: "#3 #3 issue 3", status: "working", label: "b" },
    { address: "t3", cwd: "/r", text: "#4", status: "idle", label: "c" },
  ];
  const [issue] = matchSessions([toIssue(raw(3))], agents);
  assert.deepEqual(issue.sessions, [
    { address: "t2", status: "working", label: "b", account: null, recap: null, count: 3 },
    { address: "t1", status: "idle", label: "a", account: null, recap: null, count: 1 },
  ]);
});

// 2.5 Session name, first message, browser command

test("session name and cut", () => {
  assert.equal(sessionName(raw(15, [], "匯出報表 CSV")), "#15 匯出報表 CSV");
  const long = sessionName(raw(1, [], "x".repeat(50)));
  assert.equal(long.length, 40);
  assert.ok(long.endsWith("…"));
});

test("first message uses the provider's view command", () => {
  const p = initialPrompt("github", raw(15, [], "匯出報表 CSV"));
  assert.ok(p.includes("gh issue view 15 --json title,body,labels,comments"));
  assert.ok(initialPrompt("gitlab", raw(12)).includes("glab issue view 12 --comments"));
  assert.ok(p.includes("不要開始改程式碼"));
});

test("browser command per platform", () => {
  assert.deepEqual(openUrlCommand("macos", "u"), ["open", ["u"]]);
  assert.deepEqual(openUrlCommand("linux", "u"), ["xdg-open", ["u"]]);
});

test("error line skips glab's lone ERROR", () => {
  const { errorLine } = mod;
  assert.equal(errorLine("   ERROR  \n          \n  No git remotes found.   \n"), "No git remotes found.");
  assert.equal(errorLine("HTTP 401: Bad credentials\nmore"), "HTTP 401: Bad credentials");
  assert.equal(errorLine(""), "");
});

// Review fixes

test("issue words need a word boundary", () => {
  assert.deepEqual([...extractMentions("reissue 5").keys()], []);
  assert.deepEqual([...extractMentions("票5 issue#6").keys()], [5, 6]);
});

test("session name cuts on characters, not UTF-16 units", () => {
  const name = sessionName(raw(1, [], "😀".repeat(50)));
  assert.equal([...name].length, 40);
  assert.ok(!name.includes("�"));
  assert.equal([...name].at(-2), "😀");
});

test("collapse/expand all only touches shown groups", () => {
  assert.deepEqual(mod.collapseShown(["已完成"], ["進行中", "討論中"]), ["已完成", "進行中", "討論中"]);
  assert.deepEqual(mod.expandShown(["已完成", "進行中", "已關閉"], ["進行中", "討論中"]), ["已完成", "已關閉"]);
});

test("CLI not logged in keeps the previous list", () => {
  const prev = { ...mod.emptyData(), mine: [raw(1)], others: [raw(2)], closed: [raw(3)], fetchedAt: "10:00:00" };
  const next = mod.nextData(prev, { mine: { error: "401 Unauthorized" }, all: { raws: [] }, closed: { raws: [] } }, DEFAULT_BOARD, "10:05:00");
  assert.equal(next.error, "401 Unauthorized");
  assert.deepEqual(next.mine.map((i) => i.iid), [1]);
  assert.deepEqual(next.others.map((i) => i.iid), [2]);
  assert.equal(next.fetchedAt, "10:05:00");
});

test("empty list and per-tab errors", () => {
  const prev = { ...mod.emptyData(), others: [raw(9)], closed: [raw(8)] };
  const next = mod.nextData(prev, { mine: { raws: [] }, all: { error: "boom" }, closed: { raws: [raw(4)] } }, DEFAULT_BOARD, "t");
  assert.deepEqual(next.mine, []);
  assert.equal(next.error, null);
  assert.deepEqual(next.others.map((i) => i.iid), [9]);
  assert.deepEqual(next.errors, { others: "boom", closed: null });
  assert.deepEqual(next.closed.map((i) => i.iid), [4]);
});

test("agents are limited to the project's machine and folder", () => {
  const live = {
    spaces: [{ id: "s1", machine: null }, { id: "s2", machine: "vps" }],
    panes: [{ pane: "p1", cwd: "/repo/a" }, { pane: "p2", cwd: "/repo/a" }, { pane: "p3", cwd: "/other" }],
    terminals: [{ address: "t1", argv: ["claude", "-n", "#12 x"] }],
    agents: [
      { address: "t1", pane: "p1", space: "s1", tab_name: "1", title: "Claude", status: "working" },
      { address: "vps/t2", pane: "p2", space: "s2", tab_name: "#12 y", title: "", status: "idle" },
      { address: "t3", pane: "p3", space: "s1", tab_name: "#12 z", title: "", status: "idle" },
    ],
  };
  const here = mod.agentInputs(live, { root: "/repo/a", on: null });
  assert.deepEqual(here.map((a) => a.address), ["t1"]);
  assert.equal(here[0].label, "Claude");
  assert.ok(here[0].text.includes("claude -n #12 x"));
  assert.deepEqual(mod.agentInputs(live, null), []);
});

// dock-issue-panel

test("panels list gains issues", () => {
  assert.deepEqual(mod.withIssuesPanel(undefined), ["files", "changes", "issues"]);
  assert.deepEqual(mod.withIssuesPanel(null), ["files", "changes", "issues"]);
  assert.deepEqual(mod.withIssuesPanel(["files", "changes"]), ["files", "changes", "issues"]);
  assert.deepEqual(mod.withIssuesPanel([]), ["issues"]);
  const same = ["files", "changes", "issues"];
  assert.equal(mod.withIssuesPanel(same), same);
});

test("button clicks", () => {
  // layout() doesn't report the panel's shown/hidden clicks, so the click goes by the stack's active child only.
  const show = [["layout.select", { stack: "panel-body", child: "issues" }], ["layout.show", { id: "panel" }]];
  assert.deepEqual(mod.panelToggle("files"), show);
  assert.deepEqual(mod.panelToggle("changes"), show);
  assert.deepEqual(mod.panelToggle("issues"), [["layout.toggle", { id: "panel" }]]);
  assert.equal(mod.panelOn(false, "issues"), true);
  assert.equal(mod.panelOn(true, "issues"), false);
  assert.equal(mod.panelOn(null, "issues"), false);
});

test("panel hidden from Herdr's layout state file", () => {
  assert.equal(mod.panelHidden('{"nodes":{"panel":{"hidden":false}}}', true), false);
  assert.equal(mod.panelHidden('{"nodes":{"panel-body":{"active":"issues"}}}', true), true);
  assert.equal(mod.panelHidden(null, true), true);
  assert.equal(mod.panelHidden("not json", true), null);
});

test("pop out and dock back", () => {
  assert.deepEqual(mod.WINDOW, { mod: "issue-launcher", kind: "window", key: "issue-launcher", keep: true, width: 380, height: 0.8 });
  assert.deepEqual(mod.popOutCommands(), [["layout.hide", { id: "panel" }]]);
  assert.deepEqual(mod.dockBackCommands(), [["layout.select", { stack: "panel-body", child: "issues" }], ["layout.show", { id: "panel" }]]);
  const files = { id: "files" }, issues = { id: "issues" };
  assert.equal(mod.canDock({ id: "panel-body", children: [files, issues] }), true);
  assert.equal(mod.canDock({ id: "panel-body", children: [files] }), false);
  assert.equal(mod.canDock(null), false);
});

test("mod.json overlay matches the pop-out window", async () => {
  const { readFile } = await import("node:fs/promises");
  const json = JSON.parse(await readFile(new URL("../mods/issue-launcher/mod.json", import.meta.url), "utf8"));
  const { mod: _m, ...spec } = mod.WINDOW;
  assert.deepEqual(json.overlay, spec);
});

// add-interface-languages

test("English board heading", () => {
  const board = parseBoard("## Issue status\n\n- Doing\n- Done\n");
  assert.deepEqual(board.statuses, ["Doing", "Done"]);
  assert.equal(board.done, "Done");
  assert.deepEqual(parseBoard("### ISSUE STATUS\n- a\n- b\n").statuses, ["a", "b"]);
});

test("default board per language", () => {
  assert.deepEqual(mod.defaultBoard("en").statuses, ["In progress", "In review", "Ready", "Discussion", "Done"]);
  assert.equal(mod.defaultBoard("en").done, "Done");
  assert.deepEqual(mod.defaultBoard("zh-TW"), DEFAULT_BOARD);
});

test("group and summary names follow the language, keys stay", () => {
  assert.equal(mod.groupName(NO_STATUS, "en"), "(No status)");
  assert.equal(mod.groupName(CLOSED_GROUP, "en"), "Closed");
  assert.equal(mod.groupName("進行中", "en"), "進行中");
  assert.equal(mod.groupName(NO_STATUS, "zh-TW"), "（無狀態）");
  const issues = [raw(1, ["In progress"]), raw(2)].map((r) => toIssue(r, mod.defaultBoard("en")));
  assert.equal(summarize(issues, mod.defaultBoard("en"), "en"), "In progress 1 · (No status) 1");
});

test("English first message", () => {
  const p = initialPrompt("github", raw(15, [], "Export CSV"), "en");
  assert.ok(p.includes("gh issue view 15 --json title,body,labels,comments"));
  assert.ok(p.includes("#15"));
  assert.ok(p.startsWith("First read"));
});

test("a real label named like a built-in group is not translated", () => {
  const board = parseBoard("## Issue 狀態\n- 已關閉\n- 完成\n");
  const issues = [raw(1, ["已關閉"])].map((r) => toIssue(r, board));
  const [[key]] = groupsFor("mine", issues, board);
  assert.equal(mod.groupName(key, "en"), "已關閉");
  assert.notEqual(NO_STATUS, "（無狀態）");
  assert.notEqual(CLOSED_GROUP, "已關閉");
});

// add-claude-accounts

test("accounts from the folder scan: default first, then by name", () => {
  const accounts = mod.parseAccounts("/Users/a\n/Users/a/.claude-work\n/Users/a/.claude-client-x\n");
  assert.deepEqual(accounts, [
    { name: "default", dir: null, email: null },
    { name: "client-x", dir: "/Users/a/.claude-client-x", email: null },
    { name: "work", dir: "/Users/a/.claude-work", email: null },
  ]);
  assert.deepEqual(mod.parseAccounts(""), [{ name: "default", dir: null, email: null }]);
  assert.deepEqual(mod.parseAccounts(null), [{ name: "default", dir: null, email: null }]);
});

test("account email from .claude.json never throws", () => {
  assert.equal(mod.accountEmail('{"oauthAccount":{"emailAddress":"a@b.c"}}'), "a@b.c");
  assert.equal(mod.accountEmail('{"oauthAccount":{}}'), null);
  assert.equal(mod.accountEmail("{not json"), null);
  assert.equal(mod.accountEmail(null), null);
});

test("remembered account per project, default when gone", () => {
  const accounts = mod.parseAccounts("/Users/a\n/Users/a/.claude-work");
  assert.equal(mod.selectedAccount(accounts, "/Users/a/.claude-work").name, "work");
  assert.equal(mod.selectedAccount(accounts, "").name, "default");
  assert.equal(mod.selectedAccount(accounts, null).name, "default");
  assert.equal(mod.selectedAccount(accounts, "/Users/a/.claude-gone").name, "default");
});

test("the account switch moves to the next account and wraps", () => {
  const accounts = mod.parseAccounts("/Users/a\n/Users/a/.claude-work");
  assert.equal(mod.nextAccount(accounts, accounts[0]).name, "work");
  assert.equal(mod.nextAccount(accounts, accounts[1]).name, "default");
});

test("launch argv per account", () => {
  assert.deepEqual(mod.launchArgv({ name: "default", dir: null }, "#15 匯出報表 CSV"), ["claude", "-n", "#15 匯出報表 CSV"]);
  assert.deepEqual(mod.launchArgv({ name: "work", dir: "/Users/a/.claude-work" }, "#15 匯出報表 CSV"),
    ["/bin/zsh", "-lc", 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"', "csr", "/Users/a/.claude-work", "-n", "#15 匯出報表 CSV"]);
});

test("the account script sets CLAUDE_CONFIG_DIR and passes the rest to claude unchanged", () => {
  const bin = mkdtempSync(join(tmpdir(), "acct-"));
  writeFileSync(join(bin, "claude"), '#!/bin/sh\nprintf "%s\\n" "$CLAUDE_CONFIG_DIR" "$@"\n');
  chmodSync(join(bin, "claude"), 0o755);
  const [, , script, zero, dir, ...rest] = mod.launchArgv({ name: "work", dir: "/Users/a/my dir/.claude-work" }, "#15 \"x\" $HOME");
  const r = spawnSync("/bin/sh", ["-c", script, zero, dir, ...rest], { encoding: "utf8", env: { PATH: `${bin}:/usr/bin:/bin`, CLAUDE_CONFIG_DIR: "/wrong" } });
  assert.equal(r.stdout, "/Users/a/my dir/.claude-work\n-n\n#15 \"x\" $HOME\n");
});

test("foreground pid from hc get", () => {
  assert.equal(mod.foregroundPid('{"foreground":{"argv":["claude"],"pid":512}}'), 512);
  assert.equal(mod.foregroundPid('{"foreground":null}'), null);
  assert.equal(mod.foregroundPid('{"foreground":{"pid":"512"}}'), null);
  assert.equal(mod.foregroundPid("not json"), null);
  assert.equal(mod.foregroundPid(""), null);
});

test("account folders: default ~/.claude first, then account folders", () => {
  const accounts = mod.parseAccounts("/Users/a\n/Users/a/.claude-work");
  assert.deepEqual(mod.accountFolders(accounts, "/Users/a").map((f) => [f.account.name, f.folder]),
    [["default", "/Users/a/.claude"], ["work", "/Users/a/.claude-work"]]);
  assert.deepEqual(mod.accountFolders(accounts, "").map((f) => f.account.name), ["work"]);
  assert.equal(mod.terminalId("vps/t2"), "t2");
  assert.equal(mod.terminalId("t22"), "t22");
});

test("matched sessions carry the account of their terminal", () => {
  const live = {
    spaces: [{ id: "s1", machine: null }],
    panes: [{ pane: "p1", cwd: "/repo/a" }, { pane: "p2", cwd: "/repo/a" }],
    terminals: [
      { address: "t1", argv: ["claude", "-n", "#12 新增登入頁"] },
      { address: "t2", argv: ["claude", "-n", "#12 other"] },
    ],
    agents: [
      { address: "t1", pane: "p1", space: "s1", tab_name: "#12 新增登入頁", title: "", status: "working" },
      { address: "t2", pane: "p2", space: "s1", tab_name: "#12 other", title: "", status: "idle" },
    ],
  };
  const accountOf = (address) => (address === "t1" ? "work" : null);
  const [issue] = matchSessions([toIssue(raw(12))], mod.agentInputs(live, { root: "/repo/a", on: null }, accountOf));
  assert.deepEqual(issue.sessions.map((s) => [s.address, s.account]).sort(), [["t1", "work"], ["t2", null]]);
  assert.equal(mod.accountOfArgv, undefined);
});

// review follow-ups

test("findAccount: the example rows of Session started under another account", async () => {
  const folders = mod.accountFolders(mod.parseAccounts("/Users/a\n/Users/a/.claude-work"), "/Users/a");
  const files = new Set(["/Users/a/.claude-work/sessions/512.json", "/Users/a/.claude/sessions/513.json"]);
  const exists = async (path) => files.has(path);
  assert.deepEqual(await mod.findAccount(512, folders, exists), { pid: 512, account: "work", file: "/Users/a/.claude-work/sessions/512.json" });
  assert.deepEqual(await mod.findAccount(513, folders, exists), { pid: 513, account: null, file: "/Users/a/.claude/sessions/513.json" });
  assert.deepEqual(await mod.findAccount(514, folders, exists), { pid: 514, account: null, file: null });
  assert.deepEqual(await mod.findAccount(mod.foregroundPid(""), folders, exists), { pid: null, account: null, file: null });
});

test("matchedAddresses: only agents mentioning a fetched issue", () => {
  const agents = [
    { address: "t1", text: "#12 新增登入頁" },
    { address: "t2", text: "random shell" },
    { address: "t3", text: "/repo/.worktrees/gl-15-export" },
  ];
  assert.deepEqual(mod.matchedAddresses(agents, [12, 15]), ["t1", "t3"]);
  assert.deepEqual(mod.matchedAddresses(agents, []), []);
});

test("the account scan lists only ~/.claude-* folders holding .claude.json", () => {
  const home = mkdtempSync(join(tmpdir(), "home-"));
  mkdirSync(join(home, ".claude-work"));
  writeFileSync(join(home, ".claude-work", ".claude.json"), "{}");
  mkdirSync(join(home, ".claude-worktrees"));
  const r = spawnSync("/bin/sh", ["-c", mod.ACCOUNT_SCAN], { encoding: "utf8", env: { HOME: home, PATH: "/usr/bin:/bin" } });
  assert.equal(r.status, 0);
  assert.deepEqual(mod.parseAccounts(r.stdout).map((a) => [a.name, a.dir]), [["default", null], ["work", join(home, ".claude-work")]]);
});

test("blank session name is the project folder's name", () => {
  assert.equal(blankSessionName("/Users/a/git/shop"), "shop");
  assert.equal(blankSessionName("/Users/a/git/shop/"), "shop");
  assert.equal(blankSessionName("/home/b/herdr-mod-issue-launcher"), "herdr-mod-issue-launcher");
  assert.equal(blankSessionName("/"), "claude");
});

// session-recap

test("the recap is the agent's reported message", () => {
  assert.equal(mod.agentRecap({ report: { app: "claude-code", msg: "改用 db_write", state: "done" } }), "改用 db_write");
  assert.equal(mod.agentRecap({ report: { state: "working" } }), null);
  assert.equal(mod.agentRecap({ report: { msg: "  " } }), null);
  assert.equal(mod.agentRecap(undefined), null);
  const live = {
    spaces: [{ id: "s1", machine: null }],
    panes: [{ pane: "p1", cwd: "/repo/a" }],
    terminals: [{ address: "t1", argv: ["claude"], report: { msg: "摘要" } }],
    agents: [{ address: "t1", pane: "p1", space: "s1", tab_name: "#12 x", title: "", status: "done" }],
  };
  const [issue] = matchSessions([toIssue(raw(12))], mod.agentInputs(live, { root: "/repo/a", on: null }));
  assert.equal(issue.sessions[0].recap, "摘要");
  assert.equal(issue.sessions[0].label, "#12 x");
});

test("the recap script finds the session's last away summary under any account", () => {
  const home = mkdtempSync(join(tmpdir(), "recap-"));
  const sid = "d1166d99-4a8b-4a66-b548-681cbb546cbb";
  mkdirSync(join(home, ".claude", "sessions"), { recursive: true });
  mkdirSync(join(home, ".claude-work", "sessions"), { recursive: true });
  mkdirSync(join(home, ".claude-work", "projects", "-repo-a"), { recursive: true });
  writeFileSync(join(home, ".claude-work", "sessions", "52170.json"), JSON.stringify({ pid: 52170, sessionId: sid, cwd: "/repo/a" }));
  const line = (content, timestamp) => JSON.stringify({ type: "system", subtype: "away_summary", content, timestamp });
  writeFileSync(join(home, ".claude-work", "projects", "-repo-a", `${sid}.jsonl`), [
    JSON.stringify({ type: "user", message: { content: "hi" } }),
    line("舊的摘要 (turn off recaps in /config)", "2026-12-22T03:44:47.185Z"),
    JSON.stringify({ type: "assistant", message: { content: "ok" } }),
    line("#199 已推上 master，尚未部署。 (turn off recaps in /config)", "2026-12-22T04:11:03.086Z"),
  ].join("\n") + "\n");
  const run = (pid) => spawnSync("/bin/sh", ["-c", mod.RECAP_SCRIPT, "recap", String(pid)], { encoding: "utf8", env: { HOME: home, PATH: "/usr/bin:/bin" } });
  const found = run(52170);
  assert.equal(found.status, 0);
  assert.deepEqual(mod.parseRecap(found.stdout), { text: "#199 已推上 master，尚未部署。", at: "2026-12-22T04:11:03.086Z" });
  // No session file, or one without a summary: no recap.
  assert.equal(mod.parseRecap(run(1).stdout), null);
  assert.equal(mod.parseRecap(""), null);
  assert.equal(mod.parseRecap("not json"), null);
});

// unlinked-sessions

test("sessions that mention no loaded issue are listed apart", () => {
  const agents = [
    { address: "t1", cwd: "/r", text: "#3 fix", status: "working", label: "#3 fix", account: null, recap: null },
    { address: "t2", cwd: "/r", text: "herdr-mod-issue-launcher", status: "idle", label: "1", account: "work", recap: "done" },
    { address: "t3", cwd: "/r", text: "#999 old", status: "done", label: "#999 old" },
  ];
  const lists = { mine: [toIssue(raw(3))], others: null, closed: [toIssue(raw(4))] };
  assert.deepEqual(unlinkedSessions(agents, lists), [
    { address: "t2", status: "idle", label: "1", account: "work", recap: "done" },
    { address: "t3", status: "done", label: "#999 old", account: null, recap: null },
  ]);
  assert.deepEqual(unlinkedSessions([], lists), []);
});

test("the unlinked group follows the running group, else leads", () => {
  const s = [{ address: "t2" }];
  assert.deepEqual(withUnlinked([[RUNNING_GROUP, ["r"]], ["進行中", ["a"]]], s), [[RUNNING_GROUP, ["r"]], [UNLINKED_GROUP, s], ["進行中", ["a"]]]);
  assert.deepEqual(withUnlinked([["進行中", ["a"]]], s), [[UNLINKED_GROUP, s], ["進行中", ["a"]]]);
  assert.deepEqual(withUnlinked([["進行中", ["a"]]], []), [["進行中", ["a"]]]);
  assert.equal(mod.groupName(UNLINKED_GROUP, "zh-TW"), "其他 session");
  assert.equal(mod.groupName(UNLINKED_GROUP, "en"), "Other sessions");
});
