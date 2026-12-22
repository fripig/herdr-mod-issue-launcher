// The issue launcher's pure logic. No herdr or gpui-kit imports, so `node --test` runs it.
import { t } from "./i18n.js";

// Group keys (also what the collapsed set stores); groupName shows them in the interface language.
// They can't match a status label, so a real label named "已關閉" is never translated.
export const NO_STATUS = "@issue-launcher:no-status";
export const CLOSED_GROUP = "@issue-launcher:closed";
export const RUNNING_GROUP = "@issue-launcher:running";
export const UNLINKED_GROUP = "@issue-launcher:unlinked";
const BUILT_IN_GROUPS = { [NO_STATUS]: "noStatus", [CLOSED_GROUP]: "closedGroup", [RUNNING_GROUP]: "runningGroup", [UNLINKED_GROUP]: "unlinkedGroup" };
export const groupName = (key, lang) => (BUILT_IN_GROUPS[key] ? t(lang, BUILT_IN_GROUPS[key]) : key);
// Colors, in order, for status labels that don't name one.
export const PALETTE = ["#4ade80", "#facc15", "#22d3ee", "#c084fc", "#60a5fa", "#fb923c", "#f472b6"];

// Labels in workflow order; the last one is the done status: no color, dimmed, collapsed at first.
export const makeBoard = (entries) => {
  const done = entries[entries.length - 1]?.name ?? "";
  const colors = {};
  let next = 0;
  for (const e of entries.filter((e) => e.name !== done)) colors[e.name] = e.color ?? PALETTE[next++ % PALETTE.length];
  return { statuses: entries.map((e) => e.name), colors, done };
};

export const DEFAULT_BOARD = makeBoard(
  ["進行中", "檢驗中", "測試站待檢驗", "正式站待檢驗", "已上線待檢驗", "可處理", "討論中", "已完成"].map((name) => ({ name })),
);
export const EN_BOARD = makeBoard(["In progress", "In review", "Ready", "Discussion", "Done"].map((name) => ({ name })));
// The board used when CLAUDE.md has none: labels are data, so each language has its own default set.
export const defaultBoard = (lang) => (lang === "en" ? EN_BOARD : DEFAULT_BOARD);

// Reads the list under a "## Issue 狀態" or "## Issue status" heading, one label per item with an optional #color, up to the next heading.
export const parseBoard = (markdown) => {
  const lines = (markdown ?? "").split("\n");
  const start = lines.findIndex((l) => /^#{1,6}\s*issue\s*(?:狀態|status)\s*$/i.test(l.trim()));
  if (start < 0) return undefined;
  const entries = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6}\s/.test(line.trim())) break;
    const m = /^\s*[-*+]\s+(.+?)(?:\s+(#[0-9a-f]{3}(?:[0-9a-f]{3})?))?\s*$/i.exec(line);
    if (m?.[1]) entries.push(m[2] ? { name: m[1], color: m[2] } : { name: m[1] });
  }
  return entries.length > 0 ? makeBoard(entries) : undefined;
};

export const PROVIDERS = {
  gitlab: { name: "GitLab", cli: "glab" },
  github: { name: "GitHub", cli: "gh" },
};

// origin on github.com uses gh; everything else, self-hosted GitLab and no origin included, uses glab.
export const detectProvider = (remoteUrl) => (/github\.com[:/]/i.test(remoteUrl ?? "") ? "github" : "gitlab");

// tab: "mine" (open, assigned to me), "others" (every open issue), "closed" (closed, assigned to me).
export const listArgs = (provider, tab) =>
  provider === "github"
    ? ["gh", "issue", "list", ...(tab === "others" ? [] : ["--assignee", "@me"]), "--state", tab === "closed" ? "closed" : "open", "--limit", "100", "--json", "number,title,labels,url,updatedAt"]
    : ["glab", "issue", "list", ...(tab === "others" ? [] : ["--assignee=@me"]), ...(tab === "closed" ? ["--closed"] : []), "--per-page", "100", "--output", "json"];

// gh issue view --comments queries the retired Projects (classic) and fails, so GitHub uses --json.
export const viewCommand = (provider, id) =>
  provider === "github" ? `gh issue view ${id} --json title,body,labels,comments` : `glab issue view ${id} --comments`;

// Both CLIs' JSON as { iid, title, labels, url, updatedAt }. Throws Error("unparsable") on anything else.
export const parseIssues = (provider, stdout) => {
  let data;
  try {
    data = JSON.parse(stdout);
  } catch {
    throw new Error("unparsable");
  }
  if (!Array.isArray(data)) throw new Error("unparsable");
  return provider === "github"
    ? data.map((i) => ({ iid: i.number, title: i.title, labels: (i.labels ?? []).map((l) => l.name), url: i.url, updatedAt: i.updatedAt }))
    : data.map((i) => ({ iid: i.iid, title: i.title, labels: i.labels ?? [], url: i.web_url, updatedAt: i.updated_at }));
};

export const toIssue = (raw, board = DEFAULT_BOARD) => ({
  ...raw,
  status: raw.labels.find((l) => board.statuses.includes(l)) ?? NO_STATUS,
  sessions: [],
});

// The others tab: the project's open issues minus mine.
export const othersOf = (all, mine) => {
  const mineIids = new Set(mine.map((i) => i.iid));
  return all.filter((i) => !mineIids.has(i.iid));
};

export const groupByStatus = (issues, board = DEFAULT_BOARD) =>
  [...board.statuses, NO_STATUS]
    .map((s) => [s, issues.filter((i) => i.status === s).sort((x, y) => x.iid - y.iid)])
    .filter(([, list]) => list.length > 0);

// Closed issues mostly still carry the done label: one group, newest first.
const listGroups = (tab, issues, board) =>
  tab !== "closed"
    ? groupByStatus(issues, board)
    : issues.length > 0 ? [[CLOSED_GROUP, [...issues].sort((x, y) => y.iid - x.iid)]] : [];

// Every loaded issue with a matched session, whoever it is assigned to and whether open or closed:
// open ones by ascending number, then closed ones newest first. Lists not loaded yet (null) are skipped.
export const runningIssues = ({ mine, others, closed }) => {
  const seen = new Set();
  const pick = (list) => (list ?? []).filter((i) => i.sessions?.length > 0 && !seen.has(i.iid) && seen.add(i.iid));
  const open = [...pick(mine), ...pick(others)].sort((x, y) => x.iid - y.iid);
  return [...open, ...pick(closed).sort((x, y) => y.iid - x.iid)];
};

// The running group comes first in every tab; its issues leave the tab's own groups.
export const groupsFor = (tab, issues, board = DEFAULT_BOARD, running = runningIssues({ [tab === "closed" ? "closed" : "mine"]: issues })) => {
  const inRunning = new Set(running.map((i) => i.iid));
  const rest = listGroups(tab, issues.filter((i) => !inRunning.has(i.iid)), board);
  return running.length > 0 ? [[RUNNING_GROUP, running], ...rest] : rest;
};

export const summarize = (issues, board = DEFAULT_BOARD, lang = "zh-TW") =>
  groupByStatus(issues, board)
    .filter(([s]) => s !== board.done)
    .map(([s, list]) => `${groupName(s, lang)} ${list.length}`)
    .join(" · ");

export const toggle = (list, status) => (list.includes(status) ? list.filter((s) => s !== status) : [...list, status]);

// Issue numbers after #, gl-, /issues/, /work_items/, "issue", "work item" or 票, with how often each appears.
const MENTION = /(?:\/(?:work_items|issues)\/|\bgl-|#|(?:\b(?:issue|work item)|票) ?#?)(\d{1,5})\b/gi;
export const extractMentions = (text) => {
  const counts = new Map();
  for (const m of (text ?? "").matchAll(MENTION)) {
    const n = Number(m[1]);
    counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  return counts;
};

// Issue numbers only mean something inside one project: the agent's folder is the root, under it, or contains it.
export const sameProject = (agentCwd, root) =>
  !!agentCwd && !!root && (agentCwd === root || agentCwd.startsWith(`${root}/`) || root.startsWith(`${agentCwd}/`));

// agents: [{ address, cwd, text, status, label, account? }] already limited to this project.
export const matchSessions = (issues, agents) => {
  const mentions = agents.map((a) => ({ a, counts: extractMentions(a.text) }));
  return issues.map((issue) => ({
    ...issue,
    sessions: mentions
      .flatMap(({ a, counts }) => (counts.has(issue.iid) ? [{ address: a.address, status: a.status, label: a.label, account: a.account ?? null, recap: a.recap ?? null, count: counts.get(issue.iid) }] : []))
      .sort((x, y) => y.count - x.count),
  }));
};

// Agents in the project that mention none of the loaded issues, in Herdr's order, as session lines.
export const unlinkedSessions = (agents, { mine, others, closed }) => {
  const iids = new Set([mine, others, closed].flatMap((list) => (list ?? []).map((i) => i.iid)));
  return agents
    .filter((a) => ![...extractMentions(a.text).keys()].some((n) => iids.has(n)))
    .map((a) => ({ address: a.address, status: a.status, label: a.label, account: a.account ?? null, recap: a.recap ?? null }));
};

// The unlinked group goes right after the running group, or first when there is none; left out when empty.
export const withUnlinked = (groups, sessions) => {
  if (sessions.length === 0) return groups;
  const at = groups[0]?.[0] === RUNNING_GROUP ? 1 : 0;
  return [...groups.slice(0, at), [UNLINKED_GROUP, sessions], ...groups.slice(at)];
};

export const STATUS_MARK = { working: "◑", blocked: "!", done: "✓", idle: "·" };

export const sessionName = (issue) => {
  const chars = [...`#${issue.iid} ${issue.title}`];
  return chars.length > 40 ? `${chars.slice(0, 39).join("")}…` : chars.join("");
};

// A session not tied to an issue is named after the project's top-level folder.
export const blankSessionName = (root) => root.split("/").filter(Boolean).pop() || "claude";

// The new session's first message: read the issue and its comments with the CLI, summarise, then wait.
export const initialPrompt = (provider, issue, lang = "zh-TW") =>
  t(lang, "prompt", { view: viewCommand(provider, issue.iid), id: issue.iid });

export const openUrlCommand = (platform, url) => (platform === "macos" ? ["open", [url]] : ["xdg-open", [url]]);

// The CLI's reason in one line: glab prints a lone "ERROR" before it.
export const errorLine = (output) =>
  (output ?? "").split("\n").map((l) => l.trim()).find((l) => l && !/^error:?$/i.test(l)) ?? "";

// W3: collapse or expand only the groups on screen, keeping other tabs' choices.
export const collapseShown = (collapsed, shown) => [...new Set([...collapsed, ...shown])];
export const expandShown = (collapsed, shown) => collapsed.filter((s) => !shown.includes(s));

// board: null until CLAUDE.md is read and when it has none; the panel then uses defaultBoard(lang).
export const emptyData = () => ({ mine: null, others: null, closed: null, board: null, fetchedAt: null, error: null, errors: {} });

// What the panel shows after a fetch. Each result is { raws } or { error }.
// A failed mine list keeps every previous list; a failed others or closed list keeps that list and errors on its tab only.
export const nextData = (prev, { mine, all, closed }, board, fetchedAt) =>
  mine.error
    ? { ...prev, board, fetchedAt, error: mine.error }
    : {
        board,
        fetchedAt,
        error: null,
        mine: mine.raws,
        others: all.raws ? othersOf(all.raws, mine.raws) : prev.others,
        closed: closed.raws ?? prev.closed,
        errors: { others: all.error ?? null, closed: closed.error ?? null },
      };

// Herdr's live agents as matchSessions takes them: same machine as the project, folder in the project.
// accountOf(address): the session's account name, or null (default account or unknown).
export const agentInputs = ({ agents, panes, terminals, spaces }, project, accountOf = () => null) => {
  if (!project) return [];
  const paneCwd = new Map(panes.map((p) => [p.pane, p.cwd]));
  const terms = new Map(terminals.map((t) => [t.address, t]));
  const machineOf = new Map(spaces.map((s) => [s.id, s.machine ?? null]));
  return agents.flatMap((a) => {
    if ((machineOf.get(a.space) ?? null) !== (project.on ?? null)) return [];
    const t = terms.get(a.address);
    const cwd = paneCwd.get(a.pane) ?? t?.cwd ?? null;
    if (!sameProject(cwd, project.root)) return [];
    const argv = Array.isArray(t?.argv) ? t.argv.join(" ") : "";
    // An unnamed tab is called by its position: the title says more then.
    const label = /^\d+$/.test(a.tab_name ?? "") ? a.title || a.tab_name : a.tab_name || a.title || a.address;
    return [{ address: a.address, cwd, status: a.status, label, account: accountOf(a.address) ?? null, recap: agentRecap(t), text: [a.tab_name, a.title, cwd, argv].join("\n") }];
  });
};

// The recap: the message the agent last reported to Herdr (terminals()' `report.msg`), or null.
export const agentRecap = (terminal) => {
  const msg = terminal?.report?.msg;
  return typeof msg === "string" && msg.trim() ? msg.trim() : null;
};

// Claude Code's recap (the "away summary" it shows when you come back) lives in the session's transcript.
// $1: the session's foreground pid. Finds sessions/<pid>.json under ~/.claude or ~/.claude-*, then prints
// the last away_summary line of projects/*/<sessionId>.jsonl, or nothing.
export const RECAP_SCRIPT = [
  'pid="$1"',
  'for d in "$HOME/.claude" "$HOME"/.claude-*; do',
  '  s="$d/sessions/$pid.json"; [ -f "$s" ] || continue',
  '  sid=$(sed -n \'s/.*"sessionId":"\\([^"]*\\)".*/\\1/p\' "$s")',
  '  [ -n "$sid" ] || continue',
  '  for f in "$d"/projects/*/"$sid".jsonl; do [ -f "$f" ] && grep \'"subtype":"away_summary"\' "$f" | tail -n 1; done',
  '  exit 0',
  'done',
  'true',
].join("\n");

// The recap from RECAP_SCRIPT's output: { text, at }, without Claude's "(turn off recaps in /config)" hint, or null.
export const parseRecap = (stdout) => {
  const line = String(stdout ?? "").trim().split("\n").pop();
  try {
    const entry = JSON.parse(line);
    const text = typeof entry?.content === "string" ? entry.content.replace(/\s*\(turn off recaps in \/config\)\s*$/, "").trim() : "";
    return text ? { text, at: typeof entry.timestamp === "string" ? entry.timestamp : null } : null;
  } catch {
    return null;
  }
};

// Herdr's tab bar restores a space's panel only if its id is in workspace.panels (default files, changes).
export const withIssuesPanel = (list) => {
  const current = Array.isArray(list) ? list : ["files", "changes"];
  return current.includes("issues") ? current : [...current, "issues"];
};

// The Issues button: on while the right panel shows issues (hidden null = unknown, not on).
export const panelOn = (hidden, active) => hidden === false && active === "issues";
// layout() reports the stack's active child but not the panel's shown/hidden clicks (Herdr app 0.1.15),
// so the click goes by the active child alone: on issues, toggle the panel; otherwise switch to issues and show it.
export const panelToggle = (active) =>
  active === "issues"
    ? [["layout.toggle", { id: "panel" }]]
    : [["layout.select", { stack: "panel-body", child: "issues" }], ["layout.show", { id: "panel" }]];
// The panel's shown/hidden click, from Herdr's layouts/.state/<layout>.json; the layout file's value when never
// clicked, null when the state can't be read.
export const panelHidden = (stateText, fileHidden) => {
  if (stateText == null) return fileHidden;
  try {
    return JSON.parse(stateText)?.nodes?.panel?.hidden ?? fileHidden;
  } catch {
    return null;
  }
};

// The floating window, as mod.json describes it, for openOverlay (which replaces rather than toggles).
export const WINDOW = { mod: "issue-launcher", kind: "window", key: "issue-launcher", keep: true, width: 380, height: 0.8 };
// ⧉ hides the docked panel (then opens WINDOW); ⇲ shows the Issues panel (then closes the window).
export const popOutCommands = () => [["layout.hide", { id: "panel" }]];
export const dockBackCommands = () => [["layout.select", { stack: "panel-body", child: "issues" }], ["layout.show", { id: "panel" }]];
// ⇲ only makes sense in a layout whose right panel has the issues block.
export const canDock = (panelBody) => (panelBody?.children ?? []).some((c) => c.id === "issues");

// Claude accounts. The default account has dir null (no CLAUDE_CONFIG_DIR); the others are ~/.claude-<suffix> folders.
export const DEFAULT_ACCOUNT = { name: "default", dir: null, email: null };

// An account name from its folder: the last path segment without a leading ".claude-".
export const accountName = (dir) => {
  const last = (dir ?? "").replace(/\/+$/, "").split("/").pop() ?? "";
  return last.startsWith(".claude-") ? last.slice(".claude-".length) : last;
};

// Prints the home folder, then every ~/.claude-* folder holding a .claude.json, one per line.
export const ACCOUNT_SCAN = 'printf "%s\\n" "$HOME"; for d in "$HOME"/.claude-*/; do [ -f "${d}.claude.json" ] && printf "%s\\n" "${d%/}"; done; true';

// The account scan's output: the home folder, then one account folder per line. Default first, others by name.
export const parseAccounts = (stdout) => {
  const [, ...dirs] = (stdout ?? "").split("\n").map((l) => l.trim());
  const others = [...new Set(dirs.filter(Boolean))]
    .map((dir) => ({ name: accountName(dir), dir, email: null }))
    .filter((a) => a.name)
    .sort((x, y) => x.name.localeCompare(y.name));
  return [{ ...DEFAULT_ACCOUNT }, ...others];
};

// The signed-in email in a .claude.json, or null.
export const accountEmail = (text) => {
  try {
    const email = JSON.parse(text ?? "")?.oauthAccount?.emailAddress;
    return typeof email === "string" && email ? email : null;
  } catch {
    return null;
  }
};

// The remembered account (stored as its folder, "" for the default); the default when it is gone.
export const selectedAccount = (accounts, stored) =>
  (stored ? accounts.find((a) => a.dir === stored) : null) ?? accounts[0] ?? { ...DEFAULT_ACCOUNT };

// The account after current, wrapping to the first.
export const nextAccount = (accounts, current) => {
  const i = accounts.findIndex((a) => a.dir === (current?.dir ?? null));
  return accounts[(i + 1) % accounts.length] ?? { ...DEFAULT_ACCOUNT };
};

// tab.new has no env option. As myAgent does, a non-default account starts through a login shell that sets
// CLAUDE_CONFIG_DIR after the profile has run; the folder is $1, never part of the script text.
export const ACCOUNT_SCRIPT = 'export CLAUDE_CONFIG_DIR="$1"; shift; exec claude "$@"';
export const launchArgv = (account, name) =>
  account?.dir ? ["/bin/zsh", "-lc", ACCOUNT_SCRIPT, "csr", account.dir, "-n", name] : ["claude", "-n", name];

// The foreground pid in `hc get --json` output, or null.
export const foregroundPid = (stdout) => {
  try {
    const pid = JSON.parse(stdout ?? "")?.foreground?.pid;
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
};

// Each account's Claude Code config folder, default first: Claude Code keeps <folder>/sessions/<pid>.json per session.
export const accountFolders = (accounts, home) =>
  accounts.flatMap((account) => (account.dir ? [{ account, folder: account.dir }] : home ? [{ account, folder: `${home}/.claude` }] : []));

// The account whose folder holds sessions/<pid>.json, folders in order; exists(path) resolves to a boolean.
// { pid, account: non-default account name or null, file: the session file found, or null }.
export const findAccount = async (pid, folders, exists) => {
  if (pid) {
    for (const { account, folder } of folders) {
      const file = `${folder}/sessions/${pid}.json`;
      if (await exists(file)) return { pid, account: account.dir ? account.name : null, file };
    }
  }
  return { pid: pid ?? null, account: null, file: null };
};

// Addresses of agents that mention any of the issue numbers: the only ones whose account is looked up.
export const matchedAddresses = (agents, iids) => {
  const wanted = new Set(iids);
  return agents.filter((a) => [...extractMentions(a.text).keys()].some((n) => wanted.has(n))).map((a) => a.address);
};

// The terminal id `hc` takes on the agent's own machine: the address without its "<machine>/" prefix.
export const terminalId = (address) => (address ?? "").split("/").pop();
