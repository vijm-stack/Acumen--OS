import { useEffect, useState, type ReactNode } from "react";
import {
  Brain, Building2, Calculator, Check, ChevronRight, Circle, CircleAlert, CircleCheck, ClipboardList, Database, FileText, Globe,
  Route, Scale, Search, ShieldCheck, Sparkles, Wrench, X,
} from "lucide-react";
import type {
  ConfirmPart, IconKey, PlanPart, SourcePart, StepState, TaskPart, ThoughtPart, ToolPart, WorkKind,
} from "./agentTypes";

/* ---------- icons ---------- */

const ICONS: Record<IconKey, typeof Search> = {
  search: Search, file: FileText, scale: Scale, building: Building2, clipboard: ClipboardList, calc: Calculator,
  db: Database, globe: Globe, route: Route, brain: Brain, tool: Wrench, shield: ShieldCheck,
};
export const Glyph = ({ k }: { k: IconKey }) => {
  const I = ICONS[k];
  return <I size={15} strokeWidth={1.6} />;
};

function Spinner() {
  return (
    <svg className="ring sm" viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <circle className="ring-track" cx="12" cy="12" r="9" />
      <circle className="ring-arc" cx="12" cy="12" r="9" pathLength={100} />
    </svg>
  );
}

export function StateIcon({ s }: { s: StepState }) {
  if (s === "running") return <Spinner />;
  if (s === "done") return <CircleCheck size={16} strokeWidth={1.75} className="ti ok" />;
  if (s === "error") return <CircleAlert size={16} strokeWidth={1.75} className="ti bad" />;
  return <Circle size={16} strokeWidth={1.5} className="ti dim" />;
}

/* ---------- trace primitives ---------- */

export function Line({ icon, title, desc, running }: { icon: ReactNode; title: ReactNode; desc?: ReactNode; running?: boolean }) {
  return (
    <div className="tline">
      <span className="ticon">{icon}</span>
      <span className={`ttitle ${running ? "shimmer" : ""}`}>{title}</span>
      {desc && <span className="tdesc">{desc}</span>}
    </div>
  );
}

/** A collapsible line. The body animates open and closed. */
export function Collapse({ icon, title, desc, defaultOpen = false, running, children }: {
  icon: ReactNode; title: ReactNode; desc?: ReactNode; defaultOpen?: boolean; running?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`tcol ${open ? "open" : ""}`}>
      <button className="ttrigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Line icon={icon} title={title} desc={desc} running={running} />
        <ChevronRight size={14} strokeWidth={1.75} className="tchev" />
      </button>
      <div className="tbody"><div className="tinner"><div className="trail">{children}</div></div></div>
    </div>
  );
}

/* ---------- live work (what the agent is doing right now) ---------- */

const WORK: Record<WorkKind, { title: string; steps: { doing: string; did: string }[] }> = {
  market: {
    title: "Analyzing the market",
    steps: [
      { doing: "Searching job postings", did: "Searched job postings" },
      { doing: "Reading posted pay", did: "Read posted pay" },
      { doing: "Comparing talent supply", did: "Compared talent supply" },
      { doing: "Ranking employers", did: "Ranked employers" },
    ],
  },
  reply: { title: "Thinking", steps: [{ doing: "Reading your message", did: "Read your message" }] },
  ask: { title: "Preparing a plan", steps: [{ doing: "Reading your request", did: "Read your request" }, { doing: "Checking the rate catalog", did: "Checked the rate catalog" }] },
  draft: {
    title: "Drafting the requisition",
    steps: [
      { doing: "Looking up rates", did: "Looked up rates" },
      { doing: "Checking similar requisitions", did: "Checked similar requisitions" },
      { doing: "Filling in the requisition", did: "Filled in the requisition" },
    ],
  },
};
export const WORK_MS = (k: WorkKind) => 700 * WORK[k].steps.length + 500;

export function Working({ kind }: { kind: WorkKind }) {
  const w = WORK[kind];
  const [n, setN] = useState(1);
  useEffect(() => {
    const id = window.setInterval(() => setN((c) => Math.min(c + 1, w.steps.length)), 700);
    return () => window.clearInterval(id);
  }, [w.steps.length]);
  return (
    <div className="trace" role="status" aria-live="polite">
      <Collapse defaultOpen running icon={<Spinner />} title={w.title}>
        {w.steps.slice(0, n).map((s, i) => (
          <Line key={s.doing} running={i === n - 1} icon={<StateIcon s={i === n - 1 ? "running" : "done"} />} title={i === n - 1 ? s.doing : s.did} />
        ))}
      </Collapse>
    </div>
  );
}

/* ---------- finished elements ---------- */

export function Reasoning({ p }: { p: ThoughtPart }) {
  return (
    <div className="trace">
      <Collapse icon={<Brain size={15} strokeWidth={1.6} />} title={`Thought for ${p.secs}s`}>
        <p className="thought">{p.text}</p>
      </Collapse>
    </div>
  );
}

export function Task({ p }: { p: TaskPart }) {
  return (
    <div className="trace">
      <Collapse icon={<StateIcon s="done" />} title={p.title} desc={`${p.steps.length} steps`}>
        {p.steps.map((s) => <Line key={s.title} icon={<Glyph k={s.icon} />} title={s.title} desc={s.detail} />)}
      </Collapse>
    </div>
  );
}

export function Plan({ p }: { p: PlanPart }) {
  const done = p.steps.filter((s) => s.state === "done").length;
  return (
    <div className="trace">
      <Collapse defaultOpen icon={<Route size={15} strokeWidth={1.6} />} title={p.title} desc={`${done} of ${p.steps.length} done`}>
        {p.steps.map((s) => <Line key={s.title} running={s.state === "running"} icon={<StateIcon s={s.state} />} title={s.title} />)}
      </Collapse>
    </div>
  );
}

export function Tool({ p }: { p: ToolPart }) {
  const rows = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => (
    <div key={k}><span>{k}</span><b>{v}</b></div>
  ));
  return (
    <div className="trace">
      <Collapse icon={p.state === "error" ? <CircleAlert size={15} strokeWidth={1.6} className="ti bad" /> : <Wrench size={15} strokeWidth={1.6} />} title={p.title}>
        <div className="codeblock"><em>Input</em>{rows(p.input)}</div>
        <div className="codeblock"><em>Output</em>{rows(p.output)}</div>
      </Collapse>
    </div>
  );
}

/** Asks for approval before the agent acts. Once answered it becomes a quiet line. */
export function Confirmation({ p, onAnswer }: { p: ConfirmPart; onAnswer: (approved: boolean) => void }) {
  if (p.state !== "pending") {
    const ok = p.state === "approved";
    return (
      <div className="trace">
        <Line icon={ok ? <CircleCheck size={16} className="ti ok" /> : <X size={16} className="ti dim" />} title={ok ? (p.approvedLabel ?? "Approved") : "Denied · nothing changed"} />
      </div>
    );
  }
  return (
    <div className="confirm" role="group" aria-label="Approval needed">
      <span className="confirm-ico"><ShieldCheck size={18} strokeWidth={1.6} /></span>
      <div className="confirm-text"><strong>{p.question}</strong><span>{p.description}</span></div>
      <div className="confirm-actions">
        <button className="btn-secondary" onClick={() => onAnswer(false)}>Deny</button>
        <button className="primary sm" onClick={() => onAnswer(true)}><Check size={14} strokeWidth={2.2} /> Approve</button>
      </div>
    </div>
  );
}

export function Sources({ items }: { items: SourcePart[] }) {
  return (
    <div className="trace">
      <Collapse icon={<Globe size={15} strokeWidth={1.6} />} title={`Used ${items.length} sources`}>
        {items.map((s) => (
          <div key={s.id} className="source">
            <span className="source-n">{s.id}</span>
            <span className="source-t"><b>{s.title}</b><i>{s.meta}</i></span>
          </div>
        ))}
      </Collapse>
    </div>
  );
}

export function Suggestions({ items, onPick }: { items: string[]; onPick: (t: string) => void }) {
  return (
    <div className="suggest" role="group" aria-label="Suggested follow-ups">
      {items.map((t, i) => (
        <button key={t} style={{ animationDelay: `${i * 70}ms` }} onClick={() => onPick(t)}><Sparkles size={13} strokeWidth={1.75} />{t}</button>
      ))}
    </div>
  );
}

/* ---------- inline citations ---------- */

export const CITES = [
  { title: "Job postings index", meta: "Postings by role, place and month" },
  { title: "Posted pay disclosures", meta: "Postings that list base pay" },
  { title: "Candidate supply model", meta: "Active candidates per opening" },
  { title: "Employer rollup", meta: "Top employers by postings" },
];

export function Cite({ n }: { n: number }) {
  const s = CITES[n - 1];
  if (!s) return null;
  return (
    <span className="cite" tabIndex={0}>
      <sup>{n}</sup>
      <span className="cite-pop" role="tooltip"><b>{s.title}</b><i>{s.meta}</i></span>
    </span>
  );
}
