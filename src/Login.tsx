import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Lock } from "lucide-react";
import { useApp } from "./store";
import { asset } from "./ui";

type Phase = "idle" | "redirecting" | "verifying" | "done";

const PERSONAL = /^(gmail|yahoo|outlook|hotmail|icloud|proton|aol|live|msn)\./;

function validate(v: string): { ok: true; dom: string } | { ok: false; msg: string } {
  const e = v.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return { ok: false, msg: "Enter a valid email address." };
  const dom = e.split("@")[1];
  if (PERSONAL.test(dom)) return { ok: false, msg: "Use your company email, personal addresses can’t sign in." };
  return { ok: true, dom };
}

/** Animated aurora, stars and cursor-bent ribbons, ported from the approved SSO prototype. */
function useBackdrop(cv: React.RefObject<HTMLCanvasElement | null>, card: React.RefObject<HTMLDivElement | null>, spot: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const canvas = cv.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = { x: -9999, y: -9999, sx: 0, sy: 0, on: false, px: 0, py: 0, w: 1, last: performance.now() };
    let parts: { x: number; y: number; vx: number; vy: number; life: number; o: boolean }[] = [];
    const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random() * 0.8 + 0.2, p: Math.random() * 6.28 }));
    let idleInit = false;
    const t0 = performance.now();
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      m.x = e.clientX; m.y = e.clientY;
      if (!m.on) { m.sx = e.clientX; m.sy = e.clientY; }
      m.on = true; m.last = performance.now();
      const d = Math.hypot(e.clientX - m.px, e.clientY - m.py);
      if (d > 4) for (let i = 0; i < Math.min(3, d / 10 + 1); i++) {
        parts.push({ x: e.clientX + (Math.random() - 0.5) * 8, y: e.clientY + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8 - 0.2, life: 1, o: Math.random() < 0.5 });
      }
      m.px = e.clientX; m.py = e.clientY;
    };
    const onLeave = () => { m.on = false; };
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const r = canvas.getBoundingClientRect();
      if (r.width < 2) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      }
      const W = r.width, H = r.height, ctx = canvas.getContext("2d")!;
      const T = reduce ? 0 : (t - t0) / 1000;
      if (!m.on && !idleInit) { m.sx = W * 0.35; m.sy = H * 0.5; idleInit = true; }
      const hasPos = m.x > -9000, idle = performance.now() - m.last > 2500 || !hasPos;
      m.w += ((idle ? 1 : 0) - m.w) * 0.012;
      const ix = W * 0.5 + Math.sin(T * 0.4) * W * 0.25, iy = H * 0.5 + Math.cos(T * 0.5) * H * 0.18;
      const cx = hasPos ? Math.min(W, Math.max(0, m.x - r.left)) : ix, cy = hasPos ? Math.min(H, Math.max(0, m.y - r.top)) : iy;
      m.sx += (cx + (ix - cx) * m.w - m.sx) * 0.05; m.sy += (cy + (iy - cy) * m.w - m.sy) * 0.05;
      const mx = m.sx, my = m.sy, nx = mx / W - 0.5, ny = my / H - 0.5;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgb(2,16,32)"; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      const g1 = ctx.createRadialGradient(mx, my, 0, mx, my, 420);
      g1.addColorStop(0, "rgba(246,130,31,0.20)"); g1.addColorStop(0.5, "rgba(246,130,31,0.05)"); g1.addColorStop(1, "rgba(246,130,31,0)");
      ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
      const bx = W * 0.8 - nx * 160, by = H * 0.95 - ny * 120;
      const g2 = ctx.createRadialGradient(bx, by, 0, bx, by, 620);
      g2.addColorStop(0, "rgba(6,79,152,0.55)"); g2.addColorStop(1, "rgba(6,79,152,0)");
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);

      for (const s of stars) {
        const a = 0.25 + 0.5 * Math.abs(Math.sin(T * 0.8 + s.p));
        ctx.fillStyle = `rgba(190,215,255,${(a * s.z).toFixed(2)})`;
        ctx.fillRect(s.x * W - nx * 40 * s.z, s.y * H - ny * 40 * s.z, 1.4 * s.z + 0.4, 1.4 * s.z + 0.4);
      }

      const groups = [
        { y: 0.3, c: "90,150,240", amp: 70, f: 0.0042, s: 0.5 },
        { y: 0.5, c: "246,130,31", amp: 90, f: 0.0034, s: 0.38 },
        { y: 0.7, c: "70,130,225", amp: 80, f: 0.0048, s: 0.62 },
      ];
      ctx.lineWidth = 1.1; ctx.lineCap = "round";
      groups.forEach((g, gi) => {
        for (let k = 0; k < 14; k++) {
          const ph = k * 0.16, a = 0.07 + (1 - Math.abs(k - 6.5) / 7) * 0.2;
          ctx.strokeStyle = `rgba(${g.c},${a.toFixed(3)})`;
          ctx.beginPath();
          for (let x = -20; x <= W + 20; x += 14) {
            let y = H * g.y + Math.sin(x * g.f + T * g.s + ph + gi * 2) * g.amp + Math.sin(x * g.f * 2.3 - T * g.s * 1.3 + gi) * g.amp * 0.35 + (k - 7) * 5.5 * (1 + Math.sin(x * 0.003 + T * 0.4 + gi) * 0.6);
            const dx = x - mx, inf = Math.exp(-(dx * dx) / (2 * 230 * 230));
            y += (my - y) * inf * 0.42 + ny * 40 * (gi - 1);
            if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });

      const g3 = ctx.createRadialGradient(mx, my, 0, mx, my, 70);
      g3.addColorStop(0, "rgba(255,200,150,0.55)"); g3.addColorStop(0.4, "rgba(246,130,31,0.18)"); g3.addColorStop(1, "rgba(246,130,31,0)");
      ctx.fillStyle = g3; ctx.beginPath(); ctx.arc(mx, my, 70, 0, 6.2832); ctx.fill();

      parts = parts.filter((p) => p.life > 0);
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.life -= 0.016;
        ctx.fillStyle = `${p.o ? "rgba(255,160,70," : "rgba(140,190,255,"}${(p.life * 0.8).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(p.x - r.left, p.y - r.top, 1 + p.life * 2.6, 0, 6.2832); ctx.fill();
      }

      const c = card.current, sp = spot.current;
      if (c && sp) {
        const cr = c.getBoundingClientRect();
        sp.style.background = m.on ? `radial-gradient(280px circle at ${m.x - cr.left}px ${m.y - cr.top}px, rgba(246,130,31,0.14), rgba(246,130,31,0) 70%)` : "none";
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [cv, card, spot]);
}

export function Login() {
  const { api } = useApp();
  const [email, setEmail] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [err, setErr] = useState("");
  const [shake, setShake] = useState(0);
  const cv = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useBackdrop(cv, card, spot);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const v = validate(email);
  const valid = v.ok;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== "idle") return;
    if (!v.ok) {
      setErr(email.trim() ? v.msg : "Enter your company email to continue.");
      setShake((n) => n + 1);
      return;
    }
    setPhase("redirecting");
    timers.current = [
      window.setTimeout(() => setPhase("verifying"), 1100),
      window.setTimeout(() => setPhase("done"), 2300),
      window.setTimeout(() => api.signIn(email.trim()), 3100),
    ];
  };

  const busy = phase === "redirecting" || phase === "verifying";

  return (
    <div className="login">
      <canvas ref={cv} className="login-cv" aria-hidden />
      <div className="login-vignette" />

      <section className="login-hero">
        <img className="login-logo" src={asset("acumen-logo-login.png")} alt="Acumen" />
        <div className="login-copy">
          <span className="login-pill"><i />Intelligent Workforce Platform</span>
          <h1 className="login-h1">Every role,<br /><span className="sheen">understood.</span></h1>
          <p className="login-sub">Analyse jobs, match occupations and explore workforce markets across regions, grounded in your own data.</p>
        </div>
        <span className="login-by">ALLEGIS GLOBAL SOLUTIONS</span>
      </section>

      <section className="login-side">
        <div className="login-card" ref={card}>
          <div className="login-spot" ref={spot} />
          {phase === "idle" && (
            <>
              <div className="login-head">
                <h2>Welcome back<span>.</span></h2>
                <p>Sign in with your company email to continue to Acumen.</p>
              </div>
              <form onSubmit={submit} noValidate className="login-form">
                <label className="login-field">
                  <span>Work email</span>
                  <div key={shake} className={err ? "shake" : ""}>
                    <input type="email" value={email} placeholder="you@company.com" autoComplete="email" aria-invalid={!!err}
                      className={err ? "bad" : ""} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
                  </div>
                  {err && <em className="login-err" role="alert">{err}</em>}
                  {valid && !err && v.ok && (
                    <em className="login-org"><Check size={14} strokeWidth={2.4} />Single sign-on via {v.dom}</em>
                  )}
                </label>
                <button type="submit" className={`login-btn ${valid ? "ready" : ""}`}
                  onMouseMove={(e) => {
                    if (!valid) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.06}px,${(e.clientY - r.top - r.height / 2) * 0.22}px)`;
                  }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = ""; }}>
                  <Lock size={16} strokeWidth={2} />Continue with SSO
                </button>
              </form>
            </>
          )}
          {busy && (
            <div className="login-state" role="status">
              <span className="spin" />
              <strong>{phase === "redirecting" ? "Redirecting to your company sign-in…" : "Verifying your identity…"}</strong>
              <span className="login-mail">{email}</span>
            </div>
          )}
          {phase === "done" && (
            <div className="login-state" role="status">
              <span className="done"><Check size={28} strokeWidth={2.6} /></span>
              <strong>You’re in</strong>
              <span className="login-mail">Opening your workspace…</span>
            </div>
          )}
        </div>
        <p className="login-help">Need access? Your program team can set you up.</p>
      </section>
    </div>
  );
}
