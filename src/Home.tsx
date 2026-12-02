import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ArrowUp, Briefcase, ChevronDown, CircleHelp, FileText, Globe, Paperclip, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { go } from "./router";
import { useApp } from "./store";

const SUGGESTION = "Replace a departing data analyst on the finance team";
const MARKET_RE = /market|demand|supply|salary|pay\b|hiring|talent/i;

const EXAMPLES = [
  { icon: Briefcase, title: "Open a request", sub: "Draft a contract requisition", prompt: "Open a request for a contract data analyst on the finance team.", kind: "general" as const },
  { icon: Globe, title: "Explore a market", sub: "View supply, demand, & cost", prompt: "What’s the market look like for Product Managers in San Francisco?", kind: "market" as const },
  { icon: FileText, title: "Analyze a job", sub: "Review & update skills and requirements", prompt: "Analyze this job description and flag skills that look off for the level.", kind: "general" as const },
  { icon: CircleHelp, title: "Find an answer", sub: "Search knowledge base", prompt: "What’s our policy on converting a contractor to full time?", kind: "general" as const },
];

/** In-progress work, one per feature. The pill names the feature so people know what they are resuming. */
const RESUME = [
  { chatId: "seed-cloud", icon: Briefcase, title: "Cloud technology consultant · Columbus", pill: "Open a request", next: "Confirm required skills and experience" },
  { chatId: "seed-market", icon: Globe, title: "Cloud technology consultant · United States", pill: "Explore a market", next: "Decide the pay range for the requisition" },
  { chatId: "seed-job", icon: FileText, title: "Cloud technology consultant", pill: "Analyze a job", next: "Approve 3 suggested skill edits" },
];

/** Prototype-only: `#/?cards=1..4&resume=0..3` previews how Home looks when a client has fewer features or no open work. */
function previewCounts() {
  const q = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
  const n = (k: string, max: number, def: number) => {
    const v = Number(q.get(k));
    return q.has(k) && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : def;
  };
  return { cards: Math.max(1, n("cards", 4, 4)), resume: n("resume", 3, 3) };
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function Home() {
  const { state, api } = useApp();
  const [text, setText] = useState("");
  const [mode, setMode] = useState(false);
  const [modeVal, setModeVal] = useState("Auto");
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ta.current?.focus(); }, []);

  const counts = previewCounts();
  const examples = EXAMPLES.slice(0, counts.cards);
  const live = new Set(state.chats.filter((c) => !c.deleted && !c.archived).map((c) => c.id));
  const resume = RESUME.filter((r) => live.has(r.chatId)).slice(0, counts.resume);

  const submit = (value: string) => {
    const v = value.trim();
    if (!v) return;
    api.startChat(MARKET_RE.test(v) ? "market" : "general", v);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab" && !text) { e.preventDefault(); setText(SUGGESTION); }
    else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(text); }
  };

  return (
    <div className="home">
      <div className="home-col">
        <div className="greet">
          <h1>{greeting()}, <span className="grad">{state.user?.name ?? "Michael"}.</span></h1>
          <p>What can Acumen help you accomplish?</p>
        </div>

        <div className="composer-hero" onClick={() => ta.current?.focus()}>
          <div className="composer-row">
            <textarea ref={ta} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
              placeholder={SUGGESTION} rows={2} aria-label="Your prompt" />
            {!text && <span className="tab-hint"><kbd>Tab</kbd> to use</span>}
          </div>
          <div className="composer-foot">
            <div className="mode-wrap">
              <button className="mode" onClick={(e) => { e.stopPropagation(); setMode((v) => !v); }} aria-haspopup="menu" aria-expanded={mode}>
                <SlidersHorizontal size={16} strokeWidth={1.5} /><span>{modeVal}</span><ChevronDown size={12} strokeWidth={1.5} />
              </button>
              {mode && (
                <div className="popover mode-pop" role="menu">
                  {["Auto", "Requisition", "Market", "Job analysis"].map((m) => (
                    <button key={m} role="menuitemradio" aria-checked={m === modeVal} className={m === modeVal ? "on" : ""}
                      onClick={(e) => { e.stopPropagation(); setModeVal(m); setMode(false); }}>{m}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="composer-actions">
              <button className="icon-btn round" data-ico="clip" aria-label="Attach a file" onClick={(e) => { e.stopPropagation(); api.toast("Attachments aren’t part of this prototype", { tone: "info" }); }}>
                <Paperclip size={16} strokeWidth={1.5} />
              </button>
              <button className="send" aria-label="Send" disabled={!text.trim()} onClick={(e) => { e.stopPropagation(); submit(text); }}>
                <ArrowUp size={16} strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>

        <section className="panel">
          <h2 className="label">Get started</h2>
          <div className="examples" data-count={examples.length}>
            {examples.map((x) => (
              <button key={x.title} className="example" onClick={() => api.startChat(x.kind, x.prompt)}>
                <span className="example-ico"><x.icon size={16} strokeWidth={1.5} /></span>
                <span className="example-text"><strong>{x.title}</strong><span>{x.sub}</span></span>
                <span className="example-go">{examples.length === 1 && <em>Start</em>}<ArrowRight size={16} strokeWidth={1.5} /></span>
              </button>
            ))}
          </div>
        </section>

        {resume.length > 0 && (
          <section className="panel">
            <h2 className="label">Pick up where you left off</h2>
            <div className="resume-list">
              {resume.map((r) => (
                <div key={r.chatId} className="resume">
                  <span className="resume-ico"><r.icon size={17} strokeWidth={1.75} /></span>
                  <span className="resume-text">
                    <strong>{r.title}</strong>
                    <span><em className="tag">{r.pill}</em> Next: {r.next}</span>
                  </span>
                  <button className="btn-secondary" onClick={() => go(`/chat/${r.chatId}`)}>Continue <ArrowRight size={12} strokeWidth={1.5} /></button>
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="disclaimer"><ShieldCheck size={16} strokeWidth={1.5} /> Acumen cites its sources. Nothing is submitted without your review.</p>
      </div>
    </div>
  );
}
