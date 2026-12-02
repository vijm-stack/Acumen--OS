import { useEffect, useRef, useState, type RefObject } from "react";
import type { Status } from "./store";

export const asset = (p: string) => `${import.meta.env.BASE_URL}assets/${p}`;

/** Acumen "A" mark used as the agent avatar in chat. */
export function AgentAvatar({ size = 22 }: { size?: number }) {
  return (
    <span className="agent-avatar" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 24 24" width={size * 0.64} height={size * 0.64}>
        <path d="M12 3.2 19.4 20.8h-3.1l-1.5-3.8H9.2l-1.5 3.8H4.6L12 3.2Zm-2 11.1h4l-2-5.1-2 5.1Z" fill="#1f4a8f" />
        <rect x="8.6" y="16.2" width="6.8" height="1.8" rx="0.9" fill="#ef7926" />
      </svg>
    </span>
  );
}

/** Circular progress with a step label, shown while the agent works. */
export function Thinking({ steps }: { steps: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => Math.min(n + 1, steps.length - 1)), 650);
    return () => window.clearInterval(id);
  }, [steps.length]);
  return (
    <div className="thinking" role="status" aria-live="polite">
      <svg className="ring" viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <circle className="ring-track" cx="12" cy="12" r="9" />
        <circle className="ring-arc" cx="12" cy="12" r="9" pathLength={100} />
      </svg>
      <span key={i} className="thinking-label">{steps[i]}</span>
    </div>
  );
}

export function StatusDot({ status }: { status: Status }) {
  return <span className={`status-dot status-${status}`} aria-label={status === "input" ? "Needs your input" : status === "progress" ? "Working" : "Idle"} />;
}

export function useClickOutside(ref: RefObject<HTMLElement | null>, onOut: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOut();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onOut();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [ref, onOut, active]);
}

export function useAutoScroll(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [dep]);
  return ref;
}
