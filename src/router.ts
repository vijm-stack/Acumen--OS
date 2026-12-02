import { useSyncExternalStore } from "react";

export type Route = { name: "login" } | { name: "home" } | { name: "chat"; id: string };

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const snapshot = () => window.location.hash || "#/";

export function parse(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path.startsWith("/login")) return { name: "login" };
  const m = path.match(/^\/chat\/([^/?]+)/);
  if (m) return { name: "chat", id: decodeURIComponent(m[1]) };
  return { name: "home" };
}

export function useRoute(): Route {
  return parse(useSyncExternalStore(subscribe, snapshot, snapshot));
}

export const go = (path: string) => {
  window.location.hash = path;
};
