import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, panes, focused, agents, terminals, exec, readTextFile, run, notify, theme, props, openOverlay, closeOverlay, layout, shared, setShared, appHome, window as appWindow } from "herdr";
import * as L from "./logic.js";
import { languageFromDetection, chooseLanguage, t as tr } from "./i18n.js";

const REFRESH_MS = 5 * 60 * 1000;
const TABS = [["mine", "tabMine", "emptyMine"], ["others", "tabOthers", "emptyOthers"], ["closed", "tabClosed", "emptyClosed"]];
const LANG_KEY = "issue-launcher.lang";
// "Label (3)" in English, "標籤（3）" with full-width parentheses in Chinese.
const counted = (lang, label, n) => (lang === "en" ? `${label} (${n})` : `${label}（${n}）`);

// The system language, asked once per panel copy: macOS AppleLanguages, else LANG.
async function detectLanguage() {
  const platform = appWindow()?.platform;
  const res = await (platform === "macos"
    ? exec("defaults", ["read", "-g", "AppleLanguages"], { timeout: 5000 })
    : exec("sh", ["-c", 'printf %s "$LANG"'], { timeout: 5000 })).catch(() => null);
  return languageFromDetection(platform, res);
}
// The window drags on any press a control doesn't stop.
const stop = (_e, cx) => cx.stop_propagation();
const firstLine = L.errorLine;
const pad = (n) => String(n).padStart(2, "0");
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The right panel's active child, which layout() reports correctly.
const panelActive = () => find(layout(), "panel-body")?.active ?? null;

// Whether the right panel is hidden. layout() keeps the file's `hidden`, so read Herdr's click state instead.
async function readPanelHidden() {
  const fileHidden = find(layout(), "panel")?.hidden ?? false;
  const name = shared("layout");
  if (typeof name !== "string") return null;
  try {
    return L.panelHidden(await readTextFile(`${appHome()}/layouts/.state/${name}.json`), fileHidden);
  } catch {
    return null;
  }
}

// Where the person is working, as the shipped changes mod finds it.
function location() {
  const space = spaces().find((s) => s.active), f = focused();
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder || null, on };
}

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Per-copy convenience only.
  }
}

// The board from CLAUDE.md, or null so render can use the interface language's default board.
async function loadBoard(root, on) {
  for (const path of [`${root}/CLAUDE.md`, `${root}/.claude/CLAUDE.md`]) {
    try {
      const board = L.parseBoard(await readTextFile(path, { on }));
      if (board) return board;
    } catch {
      // Unreadable: try the next one, then the default board.
    }
  }
  return null;
}

const emptyData = L.emptyData;

// The Claude accounts on the project's machine: the default one plus each ~/.claude-* folder with a .claude.json.
// null when the scan fails, so the caller can keep an earlier success.
async function detectAccounts(on) {
  const res = await exec("sh", ["-c", L.ACCOUNT_SCAN], { on, timeout: 10000 }).catch(() => null);
  if (!res || res.code !== 0) return null;
  const home = res.stdout.split("\n")[0].trim();
  const accounts = L.parseAccounts(res.stdout);
  await Promise.all(accounts.map(async (a) => {
    const path = a.dir ? `${a.dir}/.claude.json` : home ? `${home}/.claude.json` : null;
    if (path) a.email = L.accountEmail(await readTextFile(path, { on }).catch(() => null));
  }));
  return { home, accounts };
}

const readable = (path, on) => readTextFile(path, { on }).then(() => true, () => false);

// As myAgent does: the account whose folder holds sessions/<pid>.json for the terminal's foreground pid.
// { pid, account: non-default account name or null, file: the session file found, or null }.
async function lookupAccount(address, folders, on) {
  const res = await exec("hc", ["get", "--json", L.terminalId(address)], { on, timeout: 10000 }).catch(() => null);
  return L.findAccount(res?.code === 0 ? L.foregroundPid(res.stdout) : null, folders, (file) => readable(file, on));
}
// A lookup without a session file (Claude still starting) is tried again this often, this many times.
const RETRY_MS = 5000;
const RETRIES = 6;

export default class IssueLauncher extends View {
  init(_props, cx) {
    // The tab-bar button only draws a toggle; it never fetches.
    if (props()?.role === "button") {
      const panels = shared("workspace.panels");
      const next = L.withIssuesPanel(panels);
      if (next !== panels) setShared("workspace.panels", next);
      // Layout clicks don't re-render a mod: check the panel twice a second and redraw on change.
      this.panelHidden = null;
      this.panelActive = panelActive();
      const check = (cx) => cx.spawn(async (cx) => {
        const hidden = await readPanelHidden();
        const active = panelActive();
        if (hidden !== this.panelHidden || active !== this.panelActive) {
          this.panelHidden = hidden;
          this.panelActive = active;
          cx.notify();
        }
      });
      check(cx);
      cx.timer.every(500, check);
      return;
    }
    // The recap window reads everything live from props and Herdr; it never fetches.
    if (props()?.role === "recap") {
      this.detected = load("detectedLang", "en");
      this.recap = undefined; // undefined while reading, then { text, at } or null
      const { address, on } = props() ?? {};
      const pid = terminals().find((x) => x.address === address)?.foreground?.pid;
      if (!pid) this.recap = null;
      else cx.spawn(async (cx) => {
        const res = await exec("sh", ["-c", L.RECAP_SCRIPT, "recap", String(pid)], { on: on ?? null, timeout: 10000 }).catch(() => null);
        this.recap = res?.code === 0 ? L.parseRecap(res.stdout) : null;
        cx.notify();
      });
      return;
    }
    this.project = null; // { key, root, on, provider }
    this.notGit = false;
    this.data = emptyData();
    this.loading = false;
    this.queued = null; // null, or whether the queued refresh must refetch issues
    this.where = null;
    this.launching = new Set();
    this.startingBlank = false;
    this.accounts = L.parseAccounts("");
    this.home = "";
    this.accountCache = new Map(); // terminal address -> lookupAccount's result
    this.looking = new Set();
    // The last detected language until this start's detection answers, so the panel doesn't flash English.
    this.detected = load("detectedLang", "en");
    cx.spawn(async (cx) => {
      this.detected = await detectLanguage();
      save("detectedLang", this.detected);
      cx.notify();
    });
    this.tab = load("tab", "mine");
    this.collapsed = load("collapsed", null);
    this.refresh(cx, true);
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx, true));
    // A change of folder or machine only checks the repo; issues are fetched again when the repo changed.
    cx.timer.every(1000, (cx) => {
      const { cwd, on } = location();
      const where = `${on ?? ""}\n${cwd ?? ""}`;
      if (where !== this.where) this.refresh(cx, false);
      this.lookupAccounts(cx);
    });
  }

  // force: fetch the issue lists even when the repo is the same (start-up, timer, the `refresh` button).
  refresh(cx, force) {
    if (this.loading) {
      this.queued = Boolean(this.queued) || force;
      return;
    }
    this.loading = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        await this.fetch(cx, force);
      } finally {
        this.loading = false;
        cx.notify();
        if (this.queued !== null) {
          const again = this.queued;
          this.queued = null;
          this.refresh(cx, again);
        }
      }
    });
  }

  async fetch(cx, force) {
    const { cwd, on } = location();
    this.where = `${on ?? ""}\n${cwd ?? ""}`;
    const top = cwd ? await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(() => null) : null;
    if (!top || top.code !== 0) {
      this.project = null;
      this.notGit = true;
      this.data = emptyData();
      return;
    }
    this.notGit = false;
    const root = top.stdout.trim();
    const key = `${on ?? ""}\n${root}`;
    if (key !== this.project?.key) {
      const remote = await exec("git", ["remote", "get-url", "origin"], { cwd: root, on }).catch(() => null);
      this.project = { key, root, on, provider: L.detectProvider(remote?.code === 0 ? remote.stdout.trim() : "") };
      this.data = emptyData();
      this.accounts = L.parseAccounts("");
      this.home = "";
      this.accountCache.clear();
      cx.notify();
    } else if (!force) {
      return;
    }
    const { provider } = this.project;
    const accountsFound = detectAccounts(on);
    const board = await loadBoard(root, on);
    const list = async (tab) => {
      const [cmd, ...args] = L.listArgs(provider, tab);
      const res = await exec(cmd, args, { cwd: root, on, timeout: 30000 });
      if (res.code !== 0) throw new Error(firstLine(res.stderr) || firstLine(res.stdout) || `exit ${res.code}`);
      return L.parseIssues(provider, res.stdout);
    };
    const settle = (tab) => list(tab).then((raws) => ({ raws }), (err) => ({ error: err?.message ?? String(err) }));
    const [mine, all, closed] = await Promise.all([settle("mine"), settle("others"), settle("closed")]);
    this.data = L.nextData(this.data, { mine, all, closed }, board, clock(new Date()));
    const found = await accountsFound;
    if (this.project?.key !== key) return;
    // A failed scan keeps this project's last success (a project change already reset them).
    if (found) {
      this.accounts = found.accounts;
      this.home = found.home;
    }
    // A forced refresh drops lookups whose session file is gone (Claude restarted or exited) and failed ones.
    const entries = [...this.accountCache];
    const kept = await Promise.all(entries.map(([, entry]) => (entry.file ? readable(entry.file, on) : false)));
    entries.forEach(([address], i) => { if (!kept[i]) this.accountCache.delete(address); });
  }

  // The shared choice when set, else what the system says.
  lang() {
    return chooseLanguage(shared(LANG_KEY), this.detected);
  }

  // Agents in this project, as matchSessions takes them.
  agentsHere() {
    return L.agentInputs({ agents: agents(), panes: panes(), terminals: terminals(), spaces: spaces() }, this.project,
      (address) => this.accountCache.get(address)?.account ?? null);
  }

  // Look up the account of agents that mention a fetched issue; only when there is more than one account.
  // A result without a session file is tried again RETRY_MS later, RETRIES times, then waits for a forced refresh.
  lookupAccounts(cx) {
    const project = this.project;
    if (!project || this.accounts.length < 2) return;
    const here = this.agentsHere();
    const present = new Set(here.map((a) => a.address));
    for (const address of this.accountCache.keys()) if (!present.has(address)) this.accountCache.delete(address);
    const iids = [this.data.mine, this.data.others, this.data.closed].flatMap((list) => (list ?? []).map((i) => i.iid));
    const folders = L.accountFolders(this.accounts, this.home);
    const now = Date.now();
    for (const address of L.matchedAddresses(here, iids)) {
      const cached = this.accountCache.get(address);
      if (this.looking.has(address)) continue;
      if (cached && (cached.file || cached.tries >= RETRIES || now < cached.retryAt)) continue;
      this.looking.add(address);
      cx.spawn(async (cx) => {
        const entry = await lookupAccount(address, folders, project.on);
        this.looking.delete(address);
        if (this.project?.key !== project.key) return;
        const tries = (cached?.tries ?? 0) + 1;
        this.accountCache.set(address, { ...entry, tries, retryAt: Date.now() + RETRY_MS });
        if (entry.account) cx.notify();
      });
    }
  }

  // The account ▶ uses in this project: the remembered one, else the default.
  account() {
    return L.selectedAccount(this.accounts, this.project ? load(`account:${this.project.key}`, "") : "");
  }

  nextAccount(cx) {
    if (!this.project) return;
    save(`account:${this.project.key}`, L.nextAccount(this.accounts, this.account()).dir ?? "");
    cx.notify();
  }

  start(issue, cx) {
    const project = this.project;
    if (!project || this.launching.has(issue.iid)) return;
    this.launching.add(issue.iid);
    const name = L.sessionName(issue);
    const space = spaces().find((s) => s.active);
    run("tab.new", { name, space: space?.id, folder: project.root, argv: L.launchArgv(this.account(), name), task: L.initialPrompt(project.provider, issue, this.lang()) });
    // run returns before the agent is up; ignore repeat clicks for a moment.
    cx.timer.after(3000, (cx) => {
      this.launching.delete(issue.iid);
      cx.notify();
    });
    cx.notify();
  }

  // A Claude session not tied to any issue, in the project folder, under the selected account.
  startBlank(cx) {
    const project = this.project;
    if (!project || this.startingBlank) return;
    this.startingBlank = true;
    const name = L.blankSessionName(project.root);
    const space = spaces().find((s) => s.active);
    run("tab.new", { name, space: space?.id, folder: project.root, argv: L.launchArgv(this.account(), name) });
    cx.timer.after(3000, (cx) => {
      this.startingBlank = false;
      cx.notify();
    });
    cx.notify();
  }

  open(issue, cx) {
    const [cmd, args] = L.openUrlCommand(appWindow()?.platform, issue.url);
    cx.spawn(async () => {
      try {
        const res = await exec(cmd, args, { timeout: 10000 });
        if (res.code !== 0) throw new Error(firstLine(res.stderr) || `exit ${res.code}`);
      } catch (err) {
        notify({ level: "error", title: tr(this.lang(), "openFailed", { reason: err?.message ?? String(err) }) });
      }
    });
  }

  setTab(tab, cx) {
    this.tab = tab;
    save("tab", tab);
    cx.notify();
  }

  setCollapsed(list, cx) {
    this.collapsed = list;
    save("collapsed", list);
    cx.notify();
  }

  // The Issues button, styled like the shipped tab bar's Files and Changes buttons.
  renderButton() {
    const t = theme();
    const on = L.panelOn(this.panelHidden, this.panelActive);
    return h_flex().size_full().pr(10).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .child(h_flex().id("panel-issues").h(26).px(8).gap(5).flex_none().items_center().rounded(6).cursor_pointer()
        .text_size(12).bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
        .hover((s) => s.bg(t.hover)).on_mouse_down("left", stop)
        .on_click(() => { for (const [name, args] of L.panelToggle(panelActive())) run(name, args); })
        .child(svg("mods/issue-launcher/issues.svg").size(14)).child("Issues"));
  }

  // The ⓘ dialog: the issue's full title, the session's tab name, and its recap, read live.
  renderRecap() {
    const t = theme();
    const lang = this.lang();
    const say = (key, params) => tr(lang, key, params);
    const { address, iid, title, overlay } = props() ?? {};
    const agent = agents().find((a) => a.address === address);
    // Claude's away summary from the transcript, else the message the agent last reported to Herdr.
    const reported = L.agentRecap(terminals().find((x) => x.address === address));
    const at = this.recap?.at ? new Date(this.recap.at) : null;
    const when = at && !Number.isNaN(at.getTime()) ? ` · ${at.toLocaleString(lang === "en" ? "en" : "zh-TW", { hour12: false })}` : "";
    const recap = this.recap === undefined ? null : this.recap?.text ?? reported;
    const label = agent ? (/^\d+$/.test(agent.tab_name ?? "") ? agent.title || agent.tab_name : agent.tab_name || agent.title) : address;
    const heading = (text) => div().text_size(11).text_color(t.dim).child(text);
    const chip = (id, text, onClick) => div().id(id).flex_none().px(8).py(2).rounded(5).cursor_pointer()
      .bg(t.raised).hover((s) => s.bg(t.hover)).on_mouse_down("left", stop).on_click(onClick).child(text);
    return v_flex().p(14).gap(10).bg(t.surface).text_size(13).text_color(t.foreground)
      .child(div().font_semibold().child(iid ? `#${iid} ${title ?? ""}` : label ?? ""))
      .child(v_flex().gap(2)
        .child(heading(say("sessionHeading")))
        .child(div().text_color(t.muted).child(`${L.STATUS_MARK[agent?.status] ?? "·"} ${label ?? ""}`)))
      .child(v_flex().gap(2)
        .child(heading(`${say("recapHeading")}${this.recap?.text ? when : ""}`))
        .child(div().text_color(recap ? t.foreground : t.dim).child(this.recap === undefined ? say("loading") : recap ?? say("noRecap"))))
      .child(h_flex().gap(6).justify_end()
        .when(Boolean(agent), (el) => el.child(chip("recap-focus", say("focusSession"), () => { run("agent.focus", { terminal: address }); closeOverlay(overlay); })))
        .child(chip("recap-close", say("close"), () => closeOverlay(overlay))));
  }

  render() {
    if (props()?.role === "button") return this.renderButton();
    if (props()?.role === "recap") return this.renderRecap();
    const t = theme();
    const lang = this.lang();
    const project = this.project;
    const data = this.data;
    const board = data.board ?? L.defaultBoard(lang);
    const say = (key, params) => tr(lang, key, params);
    const reason = (message) => (message === "unparsable" ? say("unparsable") : message);
    const provider = project?.provider;
    const cli = provider ? L.PROVIDERS[provider].cli : "";
    const lists = { mine: data.mine, others: data.others, closed: data.closed };
    const here = this.agentsHere();
    // Sessions are matched in every list, so the running group shows anyone's issues and closed ones too.
    const matched = Object.fromEntries(Object.entries(lists).map(([id, list]) =>
      [id, list ? L.matchSessions(list.map((r) => ({ ...L.toIssue(r, board), closed: id === "closed" })), here) : null]));
    const shown = matched[this.tab] ?? [];
    // Sessions in this repo that mention none of the loaded issues get their own group under the running one.
    const groups = L.withUnlinked(L.groupsFor(this.tab, shown, board, L.runningIssues(matched)), L.unlinkedSessions(here, matched));
    const closedGroups = this.collapsed ?? [board.done];
    const allClosed = groups.length > 0 && groups.every(([s]) => closedGroups.includes(s));
    const tabError = this.tab === "mine" ? null : data.errors[this.tab];
    const summary = data.mine ? L.summarize(data.mine.map((r) => L.toIssue(r, board)), board, lang) : "";

    const button = (id, label, onPress, opts = {}) =>
      div().id(id).flex_none().px(6).py(1).rounded(5).cursor_pointer()
        .bg(opts.on ? t.selected : t.raised).text_color(opts.dim ? t.muted : t.foreground)
        .hover((s) => s.bg(t.hover))
        .on_mouse_down("left", stop)
        .on_click((_e, cx) => onPress(cx))
        .child(label);

    const overlay = props()?.overlay;
    const runAll = (commands) => { for (const [name, args] of commands) run(name, args); };
    const icon = (id, label, onPress) =>
      div().id(id).px(4).rounded(4).cursor_pointer().text_color(t.muted).hover((s) => s.bg(t.hover))
        .on_mouse_down("left", stop).on_click(onPress).child(label);
    const account = this.account();
    const accountLabel = account.dir ? account.name : say("defaultAccount");
    const title = h_flex().h(30).px(10).flex_none().items_center().justify_between().bg(t.chrome).border_b(1).border_color(t.border)
      .child(div().font_semibold().text_color(t.foreground).child(provider ? `${L.PROVIDERS[provider].name} issues` : "Issues"))
      .child(h_flex().gap(2)
        // Start a Claude session not tied to an issue.
        .when(Boolean(this.project), (el) => el.child(icon("blank-session", this.startingBlank ? "…" : "＋", (_e, cx) => this.startBlank(cx))
          .tooltip(say("blankSessionTooltip"))))
        // Claude account for ▶: shows the selected one, a click moves to the next.
        .when(this.accounts.length > 1, (el) => el.child(icon("account", accountLabel, (_e, cx) => this.nextAccount(cx))
          .tooltip(say("accountTooltip", { who: account.email ?? account.dir ?? "~/.claude" }))))
        // Interface language: shows the other one; every copy follows the shared choice.
        .child(icon("lang", say("switchLabel"), () => setShared(LANG_KEY, lang === "en" ? "zh-TW" : "en")))
        // Docked: pop out into the floating window.
        .when(!overlay, (el) => el.child(icon("pop-out", "⧉", () => { runAll(L.popOutCommands()); openOverlay(L.WINDOW); })))
        // Floating: dock back when this layout has the Issues panel, and close.
        .when(Boolean(overlay) && L.canDock(find(layout(), "panel-body")), (el) => el.child(icon("dock-back", "⇲", () => { runAll(L.dockBackCommands()); closeOverlay(overlay); })))
        .when(Boolean(overlay), (el) => el.child(icon("close", "✕", () => closeOverlay(overlay)))));

    const header = v_flex().gap(4).flex_none()
      .child(h_flex().gap(6).items_center()
        .child(div().text_color(t.dim).child(data.fetchedAt ? say("updatedAt", { time: data.fetchedAt }) : this.notGit ? "" : say("loading")))
        .child(button("refresh", this.loading ? say("loading") : say("refresh"), (cx) => { if (!this.loading) this.refresh(cx, true); }))
        .when(groups.length > 0, (el) => el.child(button("toggle-all", allClosed ? say("expandAll") : say("collapseAll"),
          (cx) => this.setCollapsed((allClosed ? L.expandShown : L.collapseShown)(closedGroups, groups.map(([s]) => s)), cx)))))
      .when(Boolean(summary), (el) => el.child(div().text_color(t.muted).truncate().child(summary)))
      .child(h_flex().gap(4).children(TABS.map(([id, label]) =>
        button(`tab-${id}`, counted(lang, say(label), lists[id] ? lists[id].length : "…"), (cx) => this.setTab(id, cx), { on: this.tab === id, dim: this.tab !== id }))));

    const messages = [];
    if (this.notGit) messages.push(div().text_color(t.muted).child(say("notGit")));
    if (data.error) messages.push(div().text_color(t.ansi1).child(say("cliFailed", { cli, reason: reason(data.error) })));
    if (tabError) messages.push(div().text_color(t.ansi1).child(say("cliFailed", { cli, reason: reason(tabError) })));
    if (lists[this.tab] && shown.length === 0 && !tabError) messages.push(div().text_color(t.dim).child(say(TABS.find(([id]) => id === this.tab)[2])));

    // In the running group an issue is away from its own group, so the row names its status, or 已關閉.
    // One session: a click focuses it, ⓘ opens a dialog with the issue's full title (if any) and the recap.
    const sessionLine = (s, issue) => {
      const key = `${issue ? issue.iid : "none"}-${s.address}`;
      return h_flex().w_full().pl(issue ? 14 : 0).gap(4).items_center().min_w(0).overflow_hidden()
        .child(div().id(`agent-${key}`).flex_1().min_w(0).cursor_pointer().truncate().text_color(t.muted).rounded(4)
          .hover((st) => st.bg(t.hover).text_color(t.foreground))
          .on_mouse_down("left", stop)
          .on_click(() => run("agent.focus", { terminal: s.address }))
          .child(`↪ ${L.STATUS_MARK[s.status] ?? "·"} ${s.label}${s.account ? ` [${s.account}]` : ""}`))
        .child(div().id(`recap-${key}`).flex_none().px(4).rounded(4).cursor_pointer().text_color(t.muted)
          .hover((st) => st.bg(t.hover).text_color(t.foreground))
          .on_mouse_down("left", stop)
          .on_click(() => openOverlay({ mod: "issue-launcher", kind: "dialog", width: 520,
            props: { role: "recap", address: s.address, on: this.project?.on ?? null, iid: issue?.iid ?? null, title: issue?.title ?? null } }))
          .tooltip(say("recapTooltip"))
          .child("ⓘ"));
    };

    const row = (i, running) => v_flex()
      .child(h_flex().gap(6).items_center().min_w(0)
        .child(button(`open-${i.iid}`, `#${i.iid}`, (cx) => this.open(i, cx)))
        .child(button(`start-${i.iid}`, this.launching.has(i.iid) ? "…" : "▶", (cx) => this.start(i, cx)))
        .when(running, (el) => el.child(div().flex_none().text_size(11)
          .text_color(i.closed || i.status === board.done ? t.dim : board.colors[i.status] ?? t.muted)
          .child(L.groupName(i.closed ? L.CLOSED_GROUP : i.status, lang))))
        .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(i.title)))
      .children(i.sessions.map((s) => sessionLine(s, i)));

    const group = ([status, list]) => {
      const folded = closedGroups.includes(status);
      return v_flex().gap(4)
        .child(h_flex().id(`group-${status}`).gap(6).items_center().cursor_pointer()
          .on_mouse_down("left", stop)
          .on_click((_e, cx) => this.setCollapsed(L.toggle(closedGroups, status), cx))
          .child(div().w(12).text_color(t.muted).child(folded ? "▸" : "▾"))
          .child(div().font_semibold().text_color(status === board.done ? t.dim : status === L.RUNNING_GROUP ? t.working : status === L.UNLINKED_GROUP ? t.muted : board.colors[status] ?? t.foreground)
            .child(counted(lang, L.groupName(status, lang), list.length))))
        .when(!folded, (el) => el.children(status === L.UNLINKED_GROUP
          ? list.map((s) => sessionLine(s, null))
          : list.map((i) => row(i, status === L.RUNNING_GROUP))));
    };

    return v_flex().size_full().bg(t.surface).text_size(13).text_color(t.foreground)
      .child(title)
      .child(v_flex().id("body").flex_1().min_h(0).p(10).gap(10).overflow_y_scrollbar()
        .child(header)
        .children(messages)
        .children(groups.map(group)));
  }
}
