import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, ChevronDown, ChevronRight, Copy, Paperclip, RefreshCw, SlidersHorizontal, Target, ThumbsDown, ThumbsUp, X } from "lucide-react";
import {
  LOCATIONS, RANGES, ROLES, SENIORITIES, SUPPLY_LABELS, computeMarket, fmtMoney, sameFilters, type Filters, type Seg,
} from "./data";
import { go } from "./router";
import { useApp, type Chat, type Msg } from "./store";
import { AgentAvatar, useAutoScroll, useClickOutside } from "./ui";
import { Cite, Confirmation, Plan, Reasoning, Sources, Suggestions, Task, Tool, Working } from "./agent";

/* ---------- text ---------- */

function Segs({ segs }: { segs: Seg[] }) {
  return <>{segs.map((s, i) => (s.cite ? <Cite key={i} n={s.cite} /> : s.b ? <strong key={i}>{s.t}</strong> : <span key={i}>{s.t}</span>))}</>;
}

/** Reveals words progressively while a message is "fresh", then reports done. */
function Streamed({ segs, fresh, onDone }: { segs: Seg[]; fresh: boolean; onDone: () => void }) {
  const words = useMemo(
    () => segs.flatMap((s): { w: string; b: boolean; cite?: number }[] =>
      s.cite ? [{ w: "", b: false, cite: s.cite }] : s.t.split(/(\s+)/).filter(Boolean).map((w) => ({ w, b: !!s.b }))),
    [segs],
  );
  const [n, setN] = useState(fresh ? 0 : words.length);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!fresh) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(words.length); done.current(); return; }
    const id = window.setInterval(() => {
      setN((c) => {
        if (c + 2 >= words.length) { window.clearInterval(id); queueMicrotask(() => done.current()); return words.length; }
        return c + 2;
      });
    }, 26);
    return () => window.clearInterval(id);
  }, [fresh, words.length]);
  return <>{words.slice(0, n).map((x, i) => (x.cite ? <Cite key={i} n={x.cite} /> : x.b ? <strong key={i}>{x.w}</strong> : <span key={i}>{x.w}</span>))}</>;
}

/* ---------- result cards ---------- */

function Card({ title, chip, headline, children, foot }: { title: string; chip: string; headline: string; children: ReactNode; foot?: string }) {
  return (
    <article className="rcard">
      <header><span>{title}</span><em className="chip">{chip}</em></header>
      <h4>{headline}</h4>
      <div className="rcard-body">{children}</div>
      {foot && <button className="rcard-foot" onClick={(e) => e.preventDefault()}><span>{foot}</span><ChevronRight size={12} strokeWidth={1.5} /></button>}
    </article>
  );
}

function MarketCards({ f }: { f: Filters }) {
  const m = computeMarket(f);
  const span = m.p75 - m.p25 || 1;
  const pos = Math.min(0.92, Math.max(0.04, (m.median - m.p25) / span));
  const maxE = Math.max(...m.employers.map((e) => e.n));
  return (
    <div className="results">
      <Card title="Demand" chip={`${m.trend === "Rising" ? "↗" : m.trend === "Cooling" ? "↘" : "→"} ${m.trend}`}
        headline={`Hiring is ${m.yoy >= 0 ? "up" : "down"} ${Math.abs(m.yoy)}% year on year`} foot={`Based on ${m.postings.toLocaleString("en-US")} job postings`}>
        <div className="big"><b>{m.postings.toLocaleString("en-US")}</b><span>postings, last {m.months} months</span></div>
        <div className="last-month">{m.lastMonth} in {m.endLabel}</div>
        <div className="bars">{m.bars.map((h, i) => <i key={i} className={i === m.bars.length - 1 ? "hot" : ""} style={{ height: `${Math.round(h * 46)}px`, animationDelay: `${i * 35}ms` }} />)}</div>
        <div className="axis"><span>{m.startLabel}</span><span>{m.endLabel}</span></div>
      </Card>

      <Card title="Pay" chip={`Median ${fmtMoney(m.median)}`} headline={`Most roles pay ${fmtMoney(m.p25)} to ${fmtMoney(m.p75)}`} foot={`Based on ${m.withPay} postings that list pay`}>
        <div className="big"><b>{fmtMoney(m.median)}</b><span>typical base pay</span></div>
        <div className="range"><i style={{ left: "18%", width: "64%" }} /><u style={{ left: `calc(${pos * 100}% - 11px)` }} /></div>
        <div className="range-lbl"><span>{fmtMoney(m.p25)}</span><em>middle 50%</em><span>{fmtMoney(m.p75)}</span></div>
      </Card>

      <Card title="Talent supply" chip={SUPPLY_LABELS[m.supplyIdx]} headline={m.supplyIdx === 0 ? "Fewer candidates than openings" : m.supplyIdx === 1 ? "Slightly more candidates than openings" : "More candidates than openings"}>
        <div className="big"><b>{m.supply}</b><span>candidates per opening</span></div>
        <div className="supply">
          {SUPPLY_LABELS.map((l, i) => (
            <div key={l} className={i === m.supplyIdx ? "on" : ""}>
              <i />{i === m.supplyIdx && <u />}<span>{l}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Employers" chip={`Top 3 = ${m.topShare}%`} headline="Three companies lead hiring">
        <ol className="emp">
          {m.employers.map((e, i) => (
            <li key={e.name}>
              <span className="rank">{i + 1}</span><b>{e.name}</b><em>{e.n}</em>
              <i className={i === 0 ? "warm" : ""} style={{ width: `${Math.round((e.n / maxE) * 100)}%` }} />
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

/* ---------- decision: turn the analysis into a choice ---------- */

const FILL_WEEKS = ["7–9 weeks", "5–7 weeks", "4–6 weeks", "3–4 weeks"];

/** Pay range the agent recommends: above the median when supply is short, at the median when it is healthy. */
export function recommendedPay(f: Filters) {
  const m = computeMarket(f);
  const short = m.supplyIdx <= 1;
  return short ? [m.median, Math.round((m.median + m.p75) / 2)] : [Math.round((m.p25 + m.median) / 2), m.median];
}

function Decision({ f, onStart }: { f: Filters; onStart: (f: Filters) => void }) {
  const m = computeMarket(f);
  const [lo, hi] = recommendedPay(f);
  const short = m.supplyIdx <= 1;
  const rows = [
    { k: "Pay", v: `Offer ${fmtMoney(lo)} to ${fmtMoney(hi)}`, why: short ? "At or above the median, so the role stands out while supply is short." : "The median is enough while supply is healthy." },
    { k: "Timeline", v: `Plan for ${FILL_WEEKS[m.supplyIdx]} to fill`, why: `${SUPPLY_LABELS[m.supplyIdx]} supply, about ${m.supply} candidates per opening.` },
    { k: "Competition", v: `${m.employers[0].name} and ${m.employers[1].name}`, why: "They post the most for this role right now." },
  ];
  return (
    <section className="decision" aria-label="Recommendation">
      <header>
        <span className="decision-ico"><Target size={17} strokeWidth={1.75} /></span>
        <div><h4>What this means for your requisition</h4><p>Recommendation from {m.postings.toLocaleString("en-US")} postings, {m.withPay} with pay</p></div>
      </header>
      <dl>
        {rows.map((r) => (
          <div key={r.k}><dt>{r.k}</dt><dd><b>{r.v}</b><span>{r.why}</span></dd></div>
        ))}
      </dl>
      <footer>
        <button className="primary sm" onClick={() => onStart(f)}>Start a request with this pay <ArrowRight size={14} strokeWidth={2} /></button>
        <span>Estimates only. Nothing is submitted without your review.</span>
      </footer>
    </section>
  );
}

/* ---------- messages ---------- */

function Row({ chat, msg, last, decision, onSettle, onChip, onSuggest, onStart }: {
  chat: Chat; msg: Msg; last: boolean; decision: boolean; onSettle: () => void; onChip: (t: string) => void; onSuggest: (t: string) => void; onStart: (f: Filters) => void;
}) {
  const { api } = useApp();
  const text = msg.segs.map((s) => s.t).join("");
  const copy = () => {
    try { void navigator.clipboard?.writeText(text); } catch { /* clipboard can be blocked */ }
    api.toast("Copied to clipboard", { tone: "ok" });
  };

  if (msg.role === "user") {
    return (
      <div className="row user" id={`msg-${msg.id}`}>
        <p className="bubble"><Segs segs={msg.segs} /></p>
      </div>
    );
  }
  const done = !msg.fresh;
  return (
    <div className={`row agent ${last ? "is-last" : ""}`} id={`msg-${msg.id}`}>
      <div className="agent-tag"><AgentAvatar /><span>Acumen agent</span></div>
      {msg.thought && <Reasoning p={msg.thought} />}
      {msg.task && <Task p={msg.task} />}
      <p className="agent-text"><Streamed segs={msg.segs} fresh={!!msg.fresh} onDone={onSettle} /></p>
      {done && msg.market && <MarketCards f={msg.market} />}
      {done && msg.market && decision && <Decision f={msg.market} onStart={onStart} />}
      {done && msg.plan && <Plan p={msg.plan} />}
      {done && msg.tool && <Tool p={msg.tool} />}
      {done && msg.confirm && <Confirmation p={msg.confirm} onAnswer={(ok) => void api.confirm(chat.id, msg.id, ok)} />}
      {done && msg.sources && <Sources items={msg.sources} />}
      {done && last && msg.suggest && !chat.typing && <Suggestions items={msg.suggest} onPick={onSuggest} />}
      {done && (
        <div className="actions">
          <button className="act" onClick={copy}><Copy size={14} strokeWidth={1.6} />Copy</button>
          {msg.market && <button className="act" onClick={() => void api.regenerate(chat.id, msg.id)}><RefreshCw size={14} strokeWidth={1.6} />Regenerate</button>}
          <button className={`act icon ${msg.rating === "up" ? "on" : ""}`} aria-label="Good response" aria-pressed={msg.rating === "up"} onClick={() => api.rate(chat.id, msg.id, "up")}><ThumbsUp size={14} strokeWidth={1.6} /></button>
          <button className={`act icon ${msg.rating === "down" ? "on" : ""}`} aria-label="Bad response" aria-pressed={msg.rating === "down"} onClick={() => api.rate(chat.id, msg.id, "down")}><ThumbsDown size={14} strokeWidth={1.6} /></button>
        </div>
      )}
      {done && last && chat.kind === "market" && chat.stage === "clarify" && (
        <div className="quick">
          {["Senior and above, whole Bay Area.", "Mid-level, whole Bay Area.", "Entry level, city only."].map((c) => (
            <button key={c} onClick={() => onChip(c)}>{c}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- filters ---------- */

function FilterPopover({ value, onApply, onClose }: { value: Filters; onApply: (f: Filters) => void; onClose: () => void }) {
  const [d, setD] = useState<Filters>(value);
  const changed = !sameFilters(d, value);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setD((x) => ({ ...x, [k]: v }));
  return (
    <div className="popover filter-pop" role="dialog" aria-label="Edit filters">
      <label className="f-label" htmlFor="f-role">ROLE</label>
      <div className="select"><select id="f-role" value={d.role} onChange={(e) => set("role", e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select><ChevronDown size={14} /></div>
      <label className="f-label" htmlFor="f-loc">LOCATION</label>
      <div className="select"><select id="f-loc" value={d.location} onChange={(e) => set("location", e.target.value)}>{LOCATIONS.map((r) => <option key={r}>{r}</option>)}</select><ChevronDown size={14} /></div>
      <div className="f-label">SENIORITY</div>
      <div className="chips" role="radiogroup" aria-label="Seniority">
        {SENIORITIES.map((s) => <button key={s} role="radio" aria-checked={d.seniority === s} className={d.seniority === s ? "on" : ""} onClick={() => set("seniority", s)}>{s}</button>)}
      </div>
      <div className="f-label">TIME RANGE</div>
      <div className="chips" role="radiogroup" aria-label="Time range">
        {RANGES.map((s) => <button key={s} role="radio" aria-checked={d.range === s} className={d.range === s ? "on" : ""} onClick={() => set("range", s)}>{s}</button>)}
      </div>
      <div className="f-foot">
        <button className="link-btn dark" onClick={() => setD({ role: "Product Manager", location: "SF Bay Area", seniority: "Senior and above", range: "12 months" })}>Reset</button>
        <button className="primary" disabled={!changed} onClick={() => { onApply(d); onClose(); }}>Update analysis</button>
      </div>
    </div>
  );
}

function FilterBar({ chat }: { chat: Chat }) {
  const { api } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false), open);
  const f = chat.filters!;
  return (
    <div className="filterbar" ref={ref}>
      <button className={`filter-pill ${open ? "open" : ""}`} onClick={() => setOpen((v) => !v)} aria-haspopup="dialog" aria-expanded={open}>
        <span className="fp-ico"><SlidersHorizontal size={15} strokeWidth={1.6} /></span>
        <b>{f.role}</b><i /><b>{f.location}</b><i /><b>{f.seniority}</b><i />
        <span className="fp-range">{f.range}<ChevronDown size={12} strokeWidth={1.5} className={open ? "flip" : ""} /></span>
      </button>
      {open && <FilterPopover value={f} onClose={() => setOpen(false)} onApply={(n) => api.applyFilters(chat.id, n)} />}
    </div>
  );
}

/* ---------- full analysis ---------- */

function Drawer({ f, onClose }: { f: Filters; onClose: () => void }) {
  const m = computeMarket(f);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, onClose, true);
  const sections = [
    ["Summary", m.summary.map((s) => s.t).join("")],
    ["Demand trend", `${m.postings.toLocaleString("en-US")} postings over ${m.months} months, ${m.yoy >= 0 ? "up" : "down"} ${Math.abs(m.yoy)}% on last year. ${m.lastMonth} new postings in ${m.endLabel}.`],
    ["Pay bands", `Median base pay ${fmtMoney(m.median)}. The middle half sits between ${fmtMoney(m.p25)} and ${fmtMoney(m.p75)}, from ${m.withPay} postings that list pay.`],
    ["Talent supply", `About ${m.supply} candidates per opening, which reads as ${SUPPLY_LABELS[m.supplyIdx].toLowerCase()}.`],
    ["Employers", `${m.employers.map((e) => `${e.name} (${e.n})`).join(", ")}. The top three account for ${m.topShare}% of postings.`],
    ["Sources and method", "Synthetic data for this prototype. In the product, every figure cites the postings it was drawn from."],
  ];
  return (
    <div className="scrim">
      <aside className="drawer" ref={ref} role="dialog" aria-label="Full analysis">
        <header>
          <div><h3>Full analysis</h3><p>{f.role} · {f.location} · {f.seniority} · {f.range}</p></div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </header>
        <ol>{sections.map(([t, body], i) => (<li key={t}><span className="rank">{i + 1}</span><div><h4>{t}</h4><p>{body}</p></div></li>))}</ol>
      </aside>
    </div>
  );
}

/* ---------- page ---------- */

export function ChatView({ id }: { id: string }) {
  const { state, api } = useApp();
  const chat = state.chats.find((c) => c.id === id && !c.deleted);
  const [text, setText] = useState("");
  const [drawer, setDrawer] = useState<Filters | null>(null);
  const [away, setAway] = useState(false);
  const scroll = useAutoScroll(`${chat?.messages.length}-${chat?.typing}-${chat?.messages.at(-1)?.fresh}-${chat?.analysisReady}`);

  useEffect(() => { setText(""); setDrawer(null); }, [id]);
  if (!chat) {
    return <div className="empty"><p>That conversation isn’t here.</p><button className="btn-secondary" onClick={() => go("/")}>Back to home</button></div>;
  }
  const busy = chat.typing || chat.messages.some((m) => m.fresh);

  const onSuggest = (txt: string) => {
    const f = chat.filters;
    if (chat.kind === "market" && f) {
      const city = txt.match(/^Compare with (.+)$/)?.[1];
      if (city) return void api.askFilters(chat.id, txt, { ...f, location: city });
      if (/mid-level/i.test(txt)) return void api.askFilters(chat.id, txt, { ...f, seniority: "Mid-level" });
      if (/senior instead/i.test(txt)) return void api.askFilters(chat.id, txt, { ...f, seniority: "Senior and above" });
    }
    void api.send(chat.id, txt);
  };
  const lastMarketId = [...chat.messages].reverse().find((m) => m.market)?.id;
  const startFrom = (f: Filters) => {
    const [lo, hi] = recommendedPay(f);
    const level = f.seniority === "Senior and above" ? "senior" : f.seniority.toLowerCase();
    api.startChat("general", `Open a request for a ${level} ${f.role} in ${f.location === "United States" ? "the United States" : f.location} at ${fmtMoney(lo)}–${fmtMoney(hi)}.`, `${f.role} · ${f.location}`);
  };
  const jumpDown = () => scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const v = text;
    setText("");
    void api.send(chat.id, v);
  };

  return (
    <div className="chat">
      <div className="chat-scroll" ref={scroll} onScroll={(e) => { const el = e.currentTarget; setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 120); }}>
        <div className="sticky-top">
          {chat.filters && <FilterBar chat={chat} />}
        </div>
        <div className={`thread ${chat.updating ? "updating" : ""}`}>
          {chat.messages.map((m, i) => (
            <Row key={m.id} chat={chat} msg={m} last={i === chat.messages.length - 1} decision={m.id === lastMarketId}
              onSettle={() => api.settle(chat.id, m.id)} onChip={(c) => void api.send(chat.id, c)} onSuggest={onSuggest} onStart={startFrom} />
          ))}
          {chat.typing && (
            <div className="row agent">
              <div className="agent-tag"><AgentAvatar /><span>Acumen agent</span></div>
              <Working key={chat.messages.length} kind={chat.work ?? "reply"} />
            </div>
          )}
        </div>
      </div>

      <div className="dock">
        {away && <button className="jump" aria-label="Scroll to latest" onClick={jumpDown}><ArrowDown size={15} strokeWidth={2} /></button>}
        {chat.analysisReady && chat.filters && (
          <div className="ready" role="status">
            <span className="ready-ok"><Check size={14} strokeWidth={2.6} /></span>
            <span className="ready-text"><b>Full analysis ready</b> <em>· 6 sections</em></span>
            <button className="ready-btn" onClick={() => setDrawer(chat.filters)}>View full analysis <ArrowRight size={13} strokeWidth={1.8} /></button>
            <span className="ready-bar"><i /></span>
          </div>
        )}
        <form className={`followup ${chat.analysisReady ? "attached" : ""}`} onSubmit={submit}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a follow-up" aria-label="Ask a follow-up" />
          <button type="button" className="icon-btn round" data-ico="clip" aria-label="Attach a file" onClick={() => api.toast("Attachments aren’t part of this prototype", { tone: "info" })}><Paperclip size={17} strokeWidth={1.5} /></button>
          <button className="send lg" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp size={20} strokeWidth={2} /></button>
        </form>
      </div>
      {drawer && <Drawer f={drawer} onClose={() => setDrawer(null)} />}
    </div>
  );
}
