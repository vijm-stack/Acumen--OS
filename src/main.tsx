import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "./styles.css";
import { ChatView } from "./Chat";
import { Home } from "./Home";
import { Login } from "./Login";
import { Shell } from "./Shell";
import { go, useRoute } from "./router";
import { AppProvider, useApp } from "./store";

function Routes() {
  const route = useRoute();
  const { state } = useApp();
  const authed = !!state.user;

  useEffect(() => {
    if (!authed && route.name !== "login") go("/login");
    if (authed && route.name === "login") go("/");
  }, [authed, route.name]);

  if (!authed || route.name === "login") return <Login />;
  return (
    <Shell>
      {route.name === "chat" ? <ChatView key={route.id} id={route.id} /> : <Home />}
    </Shell>
  );
}

// Reuse the root across hot reloads so dev edits don't mount a second tree.
const container = document.getElementById("root") as HTMLElement & { __root?: ReturnType<typeof createRoot> };
const root = (container.__root ??= createRoot(container));
root.render(
  <StrictMode>
    <AppProvider>
      <Routes />
    </AppProvider>
  </StrictMode>,
);
