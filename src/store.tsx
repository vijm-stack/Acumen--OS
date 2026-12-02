import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { DEFAULT_FILTERS, ROLES, SUPPLY_LABELS, computeMarket, marketSources, type Filters, type Seg } from "./data";
import { WORK_MS } from "./agent";
import type { ConfirmPart, PlanPart, SourcePart, StepState, TaskPart, ThoughtPart, ToolPart, WorkKind } from "./agentTypes";
import { go } from "./router";

export type Status = "input" | "progress" | "idle";

export interface Msg {
  id: string;
  role: "user" | "agent";
  segs: Seg[];
  market?: Filters; // snapshot the result cards were computed for
  fresh?: boolean; // still streaming in
  thought?: ThoughtPart;
  task?: TaskPart;
  plan?: PlanPart;
  tool?: ToolPart;
  confirm?: ConfirmPart;
  sources?: SourcePart[];
  suggest?: string[];
  rating?: "up" | "down";
}

export interface Chat {
  id: string;
  title: string;
  kind: "market" | "general";
  status: Status;
  time: string;
  messages: Msg[];
  filters: Filters | null; // set once a market analysis exists
  stage: "clarify" | "ready";
  analysisReady: boolean;
  typing: boolean;
  work?: WorkKind;
  updating: boolean;
  pinned?: boolean;
  archived?: boolean;
  deleted?: boolean;
}

export interface Notif { id: string; title: string; body: string; time: string; unread: boolean; chatId?: string }
export interface Toast { id: string; text: string; tone?: "ok" | "info"; action?: { label: string; run: () => void } }
export interface User { email: string; name: string }

interface State {
  user: User | null;
  chats: Chat[];
  notifs: Notif[];
  toasts: Toast[];
  sidebarOpen: boolean;
}

const uid = () => Math.random().toString(36).slice(2, 9);
const t = (text: string): Seg[] => [{ t: text }];

/** Everything the agent attaches to a market answer: reasoning, the steps it took, sources and next steps. */
function marketExtras(f: Filters): Partial<Msg> {
  const m = computeMarket(f);
  const other = f.location === "Seattle" ? "Austin" : "Seattle";
  return {
    market: f,
    thought: {
      secs: 4,
      text: `You asked about ${f.seniority.toLowerCase()} ${f.role}s in ${f.location}. I used ${m.months} months of postings, counted pay only from the ${m.withPay} postings that list it, and read ${m.supply} candidates per opening as ${SUPPLY_LABELS[m.supplyIdx].toLowerCase()}. The recommendation weighs pay against how hard the role will be to fill.`,
    },
    task: {
      title: "Analyzed the market",
      steps: [
        { icon: "search", title: "Searched job postings", detail: `${m.postings.toLocaleString("en-US")} found` },
        { icon: "file", title: "Read posted pay", detail: `${m.withPay} list pay` },
        { icon: "scale", title: "Compared talent supply", detail: `${m.supply} per opening` },
        { icon: "building", title: "Ranked employers", detail: `Top 3 = ${m.topShare}%` },
      ],
    },
    sources: marketSources(f),
    suggest: [`Compare with ${other}`, f.seniority === "Mid-level" ? "Show senior instead" : "Show mid-level instead", "Who is hiring the most?"],
  };
}

export const SEED_MARKET: Filters = { role: "Cloud Technology Consultant", location: "United States", seniority: "Senior and above", range: "12 months" };

const SEED_CHATS: Chat[] = [
  {
    id: "seed-contractor", title: "Starting a contractor assistance…", kind: "general", status: "input", time: "2h",
    messages: [
      { id: "s1", role: "user", segs: t("Starting a contractor assistance program for the finance team.") },
      { id: "s2", role: "agent", segs: t("Good place to start. How many contractors do you expect to onboard in the first quarter, and which cost centre will carry them?") },
    ],
    filters: null, stage: "ready", analysisReady: false, typing: false, updating: false,
  },
  {
    // Open a request: waiting on skills and experience.
    id: "seed-cloud", title: "Cloud technology consultant · Columbus", kind: "general", status: "progress", time: "Tue",
    messages: [
      { id: "c1", role: "user", segs: t("Open a request for a cloud technology consultant in Columbus.") },
      {
        id: "c2", role: "agent", segs: t("I’ve captured the role and checked the rates. Before I draft it, confirm the required skills and experience."),
        plan: {
          title: "Plan: open a contract requisition",
          steps: [
            { title: "Capture the role and program", state: "done" },
            { title: "Check rates against the catalog", state: "done" },
            { title: "Confirm skills and experience", state: "running" },
            { title: "Review and submit", state: "pending" },
          ],
        },
        suggest: ["Use the suggested skills", "Add AWS certification", "Lower experience to 3 years"],
      },
    ],
    filters: null, stage: "clarify", analysisReady: false, typing: false, updating: false,
  },
  {
    // Explore a market: analysis done, decision pending.
    id: "seed-market", title: "Cloud technology consultant · United States", kind: "market", status: "idle", time: "Wed",
    messages: [
      { id: "m1", role: "user", segs: t("What’s the market like for cloud technology consultants across the United States?") },
      { id: "m2", role: "agent", segs: computeMarket(SEED_MARKET).summary, ...marketExtras(SEED_MARKET) },
    ],
    filters: SEED_MARKET, stage: "ready", analysisReady: true, typing: false, updating: false,
  },
  {
    // Analyze a job: edits proposed, waiting for approval.
    id: "seed-job", title: "Job analysis · Cloud technology consultant", kind: "general", status: "input", time: "Thu",
    messages: [
      { id: "j1", role: "user", segs: t("Analyze the cloud technology consultant job description.") },
      {
        id: "j2", role: "agent",
        segs: t("I compared the description with 214 similar postings. Two skills look out of date for this role, and most postings ask for one you don’t list."),
        task: {
          title: "Reviewed the job description",
          steps: [
            { icon: "file", title: "Read the job description" },
            { icon: "search", title: "Compared with similar postings", detail: "214 found" },
            { icon: "clipboard", title: "Checked skills against the level" },
          ],
        },
        confirm: {
          question: "Apply 3 suggested edits to the job description?",
          description: "Remove COBOL and mainframe operations, add Terraform. Nothing changes until you approve.",
          state: "pending",
          approvedLabel: "Approved · edits applied",
          approvedReply: "Done. The job description is updated, and the previous version is kept in its history.",
        },
        sources: [
          { id: 1, title: "Similar postings", meta: "214 cloud consultant postings · past 12 months" },
          { id: 2, title: "Skills taxonomy", meta: "Skills by occupation and level" },
        ],
      },
    ],
    filters: null, stage: "ready", analysisReady: false, typing: false, updating: false,
  },
];

const SEED_NOTIFS: Notif[] = [
  { id: "n1", title: "Request needs your input", body: "Cloud technology consultant · Columbus is waiting on required skills.", time: "2h", unread: true, chatId: "seed-cloud" },
  { id: "n2", title: "Job edits ready to review", body: "3 suggested edits for the cloud technology consultant description.", time: "Thu", unread: true, chatId: "seed-job" },
];

type Action =
  | { type: "signIn"; user: User }
  | { type: "signOut" }
  | { type: "addChat"; chat: Chat }
  | { type: "patchChat"; id: string; patch: Partial<Chat> }
  | { type: "addMsg"; id: string; msg: Msg }
  | { type: "removeMsg"; id: string; msgId: string }
  | { type: "patchMsg"; id: string; msgId: string; patch: Partial<Msg> }
  | { type: "notify"; n: Notif }
  | { type: "readNotifs" }
  | { type: "toast"; toast: Toast }
  | { type: "dismissToast"; id: string }
  | { type: "sidebar"; open: boolean };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "signIn": return { ...s, user: a.user };
    case "signOut": return { ...s, user: null };
    case "addChat": return { ...s, chats: [a.chat, ...s.chats] };
    case "patchChat": return { ...s, chats: s.chats.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case "addMsg": return { ...s, chats: s.chats.map((c) => (c.id === a.id ? { ...c, messages: [...c.messages, a.msg] } : c)) };
    case "removeMsg": return { ...s, chats: s.chats.map((c) => (c.id === a.id ? { ...c, messages: c.messages.filter((m) => m.id !== a.msgId) } : c)) };
    case "patchMsg":
      return { ...s, chats: s.chats.map((c) => c.id === a.id ? { ...c, messages: c.messages.map((m) => (m.id === a.msgId ? { ...m, ...a.patch } : m)) } : c) };
    case "notify": return { ...s, notifs: [a.n, ...s.notifs] };
    case "readNotifs": return { ...s, notifs: s.notifs.map((n) => ({ ...n, unread: false })) };
    case "toast": return { ...s, toasts: [...s.toasts, a.toast].slice(-3) };
    case "dismissToast": return { ...s, toasts: s.toasts.filter((x) => x.id !== a.id) };
    case "sidebar": return { ...s, sidebarOpen: a.open };
  }
}

const KEY = "acumen-proto-v2";
const read = (): Partial<State> => {
  try {
    const u = sessionStorage.getItem(KEY + ":user");
    const c = localStorage.getItem(KEY + ":chats");
    const chats = c ? (JSON.parse(c) as Chat[]).map((x) => ({
      ...x, typing: false, updating: false,
      messages: x.messages.map((m) => ({ ...m, fresh: false })),
    })) : undefined;
    return { user: u ? JSON.parse(u) : null, chats };
  } catch { return {}; }
};

function init(): State {
  const saved = read();
  return {
    user: saved.user ?? null,
    chats: saved.chats ?? SEED_CHATS,
    notifs: SEED_NOTIFS,
    toasts: [],
    sidebarOpen: true,
  };
}

const MIDDLE = /mid/i, ENTRY = /entry|junior/i, CITY = /city|downtown|san francisco only/i;

export function useAppStore() {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    try {
      if (state.user) sessionStorage.setItem(KEY + ":user", JSON.stringify(state.user));
      else sessionStorage.removeItem(KEY + ":user");
    } catch { /* storage can be blocked */ }
  }, [state.user]);
  useEffect(() => {
    try { localStorage.setItem(KEY + ":chats", JSON.stringify(state.chats)); } catch { /* ignore */ }
  }, [state.chats]);

  const toast = useCallback((text: string, opts: Partial<Toast> = {}) => {
    const id = uid();
    dispatch({ type: "toast", toast: { id, text, ...opts } });
    setTimeout(() => dispatch({ type: "dismissToast", id }), opts.action ? 6000 : 3200);
  }, []);

  const agentSay = useCallback((chatId: string, segs: Seg[], extra: Partial<Msg> = {}, work: WorkKind = "reply") => {
    dispatch({ type: "patchChat", id: chatId, patch: { typing: true, work } });
    return new Promise<string>((resolve) => {
      setTimeout(() => {
        const id = uid();
        dispatch({ type: "patchChat", id: chatId, patch: { typing: false } });
        dispatch({ type: "addMsg", id: chatId, msg: { id, role: "agent", segs, fresh: true, ...extra } });
        resolve(id);
      }, WORK_MS(work));
    });
  }, []);

  const api = useMemo(() => {
    const chatOf = (id: string) => ref.current.chats.find((c) => c.id === id);

    const runMarket = (chatId: string, filters: Filters, lead?: string) => {
      const m = computeMarket(filters);
      const segs = lead ? [{ t: lead + " " }, ...m.summary] : m.summary;
      return agentSay(chatId, segs, marketExtras(filters), "market");
    };

    const setPlan = (chatId: string, states: StepState[]) => {
      const msg = chatOf(chatId)?.messages.find((m) => m.plan);
      if (!msg?.plan) return;
      dispatch({ type: "patchMsg", id: chatId, msgId: msg.id, patch: { plan: { ...msg.plan, steps: msg.plan.steps.map((s, i) => ({ ...s, state: states[i] ?? s.state })) } } });
    };

    return {
      signIn(email: string) {
        const local = email.split("@")[0].split(/[._-]/)[0] || "there";
        const name = local.charAt(0).toUpperCase() + local.slice(1);
        dispatch({ type: "signIn", user: { email, name } });
        go("/");
      },
      signOut() { dispatch({ type: "signOut" }); go("/login"); },
      toggleSidebar() { dispatch({ type: "sidebar", open: !ref.current.sidebarOpen }); },
      readNotifs() { dispatch({ type: "readNotifs" }); },
      toast,
      dismissToast(id: string) { dispatch({ type: "dismissToast", id }); },

      /** Start a chat from the home screen and run the scripted agent reply. */
      startChat(kind: "market" | "general", firstUserText: string, title?: string) {
        const id = uid();
        const chat: Chat = {
          id, kind, title: title ?? (kind === "market" ? "Product Manager · SF Bay Area" : firstUserText.slice(0, 36)),
          status: "progress", time: "now",
          messages: [{ id: uid(), role: "user", segs: t(firstUserText) }],
          filters: null, stage: "clarify", analysisReady: false, typing: false, updating: false,
        };
        dispatch({ type: "addChat", chat });
        go(`/chat/${id}`);
        if (kind === "market") {
          void agentSay(id, t("Happy to dig in. Which level, and the whole Bay Area or the city only?"), {}, "reply");
        } else {
          void agentSay(id, t("Got it. I’ll draft this with you. I need two quick things first: the program, and when the role should start."), {
            plan: {
              title: "Plan: open a contract requisition",
              steps: [
                { title: "Capture the role and program", state: "running" },
                { title: "Check rates against the catalog", state: "pending" },
                { title: "Draft the requisition", state: "pending" },
                { title: "Review and submit", state: "pending" },
              ],
            },
            suggest: ["Finance program · starts Jan 12", "Engineering program · starts Feb 2", "Not sure yet"],
          }, "ask");
        }
        return id;
      },

      async send(chatId: string, text: string) {
        const chat = chatOf(chatId);
        if (!chat || !text.trim()) return;
        dispatch({ type: "addMsg", id: chatId, msg: { id: uid(), role: "user", segs: t(text.trim()) } });

        if (chat.kind === "market" && chat.stage === "clarify") {
          const filters: Filters = {
            ...DEFAULT_FILTERS,
            seniority: ENTRY.test(text) ? "Entry level" : MIDDLE.test(text) ? "Mid-level" : "Senior and above",
            location: CITY.test(text) ? "San Francisco (city)" : "SF Bay Area",
          };
          dispatch({ type: "patchChat", id: chatId, patch: { filters, stage: "ready", status: "progress" } });
          await runMarket(chatId, filters);
          return;
        }
        if (chat.kind === "market") {
          const f = chat.filters ?? DEFAULT_FILTERS;
          const m = computeMarket(f);
          const reply = /pay|salary|comp/i.test(text)
            ? `Posted base pay for ${f.role}s in this view centres on $${m.median}k. Only about a fifth of postings list pay, so treat the range as indicative.`
            : /compet|employer|who|hiring/i.test(text)
              ? `${m.employers.map((e) => e.name).join(", ")} lead hiring right now. I can compare them against another city if that helps.`
              : "Noted. I’ve kept your filters in place. Want me to compare this with another city or a different level?";
          await agentSay(chatId, t(reply), { suggest: ["Compare with Seattle", "Show mid-level instead"] }, "reply");
          return;
        }

        if (chat.stage === "clarify") {
          const first = chat.messages.find((m) => m.role === "user")?.segs[0]?.t ?? "";
          const known = ROLES.find((r) => first.toLowerCase().includes(r.toLowerCase()));
          const roleRaw = known ?? first.match(/data analyst|engineer|designer|consultant|manager/i)?.[0] ?? "contract role";
          const role = roleRaw.charAt(0).toUpperCase() + roleRaw.slice(1);
          const program = /program/i.test(text) ? text.split("·")[0].trim().slice(0, 40) : "Technology program";
          const place = first.match(/ in (?:the )?([A-Z][A-Za-z ().]+?)(?: at |\.|$)/)?.[1] ?? "Remote, US";
          const pay = first.match(/\$\d+k–\$\d+k/)?.[0];
          dispatch({ type: "patchChat", id: chatId, patch: { stage: "ready", status: "input" } });
          setPlan(chatId, ["done", "done", "done", "running"]);
          await agentSay(chatId, t("Here’s the draft. Review it before anything is submitted."), {
            task: {
              title: "Drafted the requisition",
              steps: [
                { icon: "search", title: "Looked up rates", detail: `${role} · US` },
                { icon: "file", title: "Checked similar requisitions", detail: "3 found" },
                { icon: "clipboard", title: "Filled in the requisition" },
              ],
            },
            tool: {
              title: "Created draft requisition REQ-DRAFT-0142",
              state: "done",
              input: { role, program, duration: "6 months", location: place },
              output: { id: "REQ-DRAFT-0142", status: "Draft · not submitted", pay: pay ?? "$62–$74 / hr" },
            },
            confirm: {
              question: "Submit this requisition for review?",
              description: "It goes to the program manager. You can still edit it afterwards.",
              state: "pending",
              approvedLabel: "Approved · submitted for review",
              approvedReply: "Submitted. I’ll let you know when the program manager picks it up.",
              notify: { title: "Requisition submitted", body: "REQ-DRAFT-0142 is with the program manager for review." },
            },
          }, "draft");
          return;
        }
        await agentSay(chatId, t("Thanks, I’ve added that to the draft. Nothing is submitted until you review it."), {}, "reply");
      },

      /** Suggestion that changes the filters: adds the user turn, then re-runs the analysis. */
      async askFilters(chatId: string, text: string, filters: Filters) {
        dispatch({ type: "addMsg", id: chatId, msg: { id: uid(), role: "user", segs: t(text) } });
        await api.applyFilters(chatId, filters);
      },

      async applyFilters(chatId: string, filters: Filters) {
        dispatch({ type: "patchChat", id: chatId, patch: { filters, updating: true, analysisReady: false } });
        toast("Filters applied", { tone: "ok" });
        await runMarket(chatId, filters, "Updated for your new filters.");
        dispatch({ type: "patchChat", id: chatId, patch: { updating: false } });
      },

      /** Answer an approval request. Nothing changes until the person approves. */
      async confirm(chatId: string, msgId: string, approved: boolean) {
        const msg = chatOf(chatId)?.messages.find((m) => m.id === msgId);
        const c = msg?.confirm;
        if (!c) return;
        dispatch({ type: "patchMsg", id: chatId, msgId, patch: { confirm: { ...c, state: approved ? "approved" : "denied" } } });
        if (approved) {
          setPlan(chatId, ["done", "done", "done", "done"]);
          dispatch({ type: "patchChat", id: chatId, patch: { status: "idle" } });
          if (c.notify) dispatch({ type: "notify", n: { id: uid(), ...c.notify, time: "now", unread: true, chatId } });
          toast(c.approvedLabel?.split("·").pop()?.trim().replace(/^./, (x) => x.toUpperCase()) ?? "Approved", { tone: "ok" });
          await agentSay(chatId, t(c.approvedReply ?? "Done."), {}, "reply");
        } else {
          dispatch({ type: "patchChat", id: chatId, patch: { status: "progress" } });
          await agentSay(chatId, t("No problem, nothing changed. What would you like to adjust?"), { suggest: ["Shorter duration", "Different program", "Change the rate"] }, "reply");
        }
      },

      rate(chatId: string, msgId: string, rating: "up" | "down") {
        const msg = chatOf(chatId)?.messages.find((m) => m.id === msgId);
        if (!msg) return;
        const next = msg.rating === rating ? undefined : rating;
        dispatch({ type: "patchMsg", id: chatId, msgId, patch: { rating: next } });
        if (next) toast("Thanks for the feedback", { tone: "ok" });
      },

      async regenerate(chatId: string, msgId: string) {
        const msg = chatOf(chatId)?.messages.find((m) => m.id === msgId);
        if (!msg?.market) { toast("Nothing to regenerate here", { tone: "info" }); return; }
        dispatch({ type: "removeMsg", id: chatId, msgId });
        await runMarket(chatId, msg.market);
      },

      /** Called once the last agent message has finished streaming. */
      settle(chatId: string, msgId: string) {
        dispatch({ type: "patchMsg", id: chatId, msgId, patch: { fresh: false } });
        const chat = chatOf(chatId);
        const msg = chat?.messages.find((m) => m.id === msgId);
        if (chat && msg?.market && !chat.analysisReady) {
          dispatch({ type: "patchChat", id: chatId, patch: { analysisReady: true, status: "idle" } });
          dispatch({ type: "notify", n: { id: uid(), title: "Full analysis ready", body: `${msg.market.role} · ${msg.market.location} · 6 sections`, time: "now", unread: true, chatId } });
          toast("Full analysis ready", { tone: "ok" });
        }
      },

      /** Sidebar chat actions. Delete and archive are soft so Undo can restore them. */
      renameChat(id: string, title: string) {
        const v = title.trim();
        if (v) dispatch({ type: "patchChat", id, patch: { title: v } });
      },
      pinChat(id: string) {
        const c = chatOf(id);
        if (!c) return;
        dispatch({ type: "patchChat", id, patch: { pinned: !c.pinned } });
        toast(c.pinned ? "Chat unpinned" : "Chat pinned to the top", { tone: "ok" });
      },
      archiveChat(id: string, archive: boolean) {
        dispatch({ type: "patchChat", id, patch: { archived: archive } });
        toast(archive ? "Chat archived" : "Chat restored", {
          tone: "ok",
          action: archive ? { label: "Undo", run: () => dispatch({ type: "patchChat", id, patch: { archived: false } }) } : undefined,
        });
      },
      deleteChat(id: string) {
        dispatch({ type: "patchChat", id, patch: { deleted: true } });
        toast("Chat deleted", { action: { label: "Undo", run: () => dispatch({ type: "patchChat", id, patch: { deleted: false } }) } });
      },

    };
  }, [agentSay, toast]);

  return { state, api };
}

type Ctx = ReturnType<typeof useAppStore>;
const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const store = useAppStore();
  return <AppCtx.Provider value={store}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside AppProvider");
  return c;
}
