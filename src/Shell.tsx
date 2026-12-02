import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Archive, ArchiveRestore, Bell, BookOpen, Check, ChevronDown, Flag, Globe, LogOut, MessageCircle, MoreHorizontal, PanelLeft,
  Pencil, Pin, PinOff, Plus, Search, SquareCheck, Tag, Trash2, X,
} from "lucide-react";
import { go, useRoute } from "./router";
import { useApp, type Chat } from "./store";
import { StatusDot, asset, useClickOutside } from "./ui";

/* ---------- one recent chat row with its action menu ---------- */

function RecentRow({ chat, active }: { chat: Chat; active: boolean }) {
  const { api } = useApp();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(chat.title);
  const [pos, setPos] = useState<{ top: number; left: number }>();
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useClickOutside(wrap, () => setMenu(false), menu);
  useEffect(() => { if (editing) input.current?.select(); }, [editing]);

  const leave = () => { if (active) go("/"); };
  const commit = () => { api.renameChat(chat.id, draft); setEditing(false); };

  return (
    <div className={`recent-wrap ${menu ? "menu-open" : ""}`} ref={wrap}>
      {editing ? (
        <div className="recent editing">
          <StatusDot status={chat.status} />
          <input ref={input} value={draft} aria-label="Rename chat" maxLength={60}
            onChange={(e) => setDraft(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(chat.title); setEditing(false); } }} />
        </div>
      ) : (
        <button className={`recent ${active ? "active" : ""}`} onClick={() => go(`/chat/${chat.id}`)} title={chat.title}>
          <StatusDot status={chat.status} />
          <span className="recent-title">{chat.title}</span>
          {chat.pinned && <Pin className="recent-pin" size={11} strokeWidth={2} aria-label="Pinned" />}
          <span className="recent-time">{chat.time}</span>
        </button>
      )}
      {!editing && (
        <button className="more" aria-label={`Actions for ${chat.title}`} aria-haspopup="menu" aria-expanded={menu}
          onClick={(e) => {
            e.stopPropagation();
            const r = wrap.current?.getBoundingClientRect();
            if (r) {
              const h = 176; // approximate menu height
              setPos({ top: r.bottom + 4 + h > window.innerHeight ? r.top - h - 4 : r.bottom + 4, left: r.left + 20 });
            }
            setMenu((v) => !v);
          }}>
          <MoreHorizontal size={16} strokeWidth={1.75} />
        </button>
      )}
      {menu && (
        <div className="chat-menu" role="menu" style={pos}>
          {!chat.archived && (
            <button role="menuitem" onClick={() => { setMenu(false); api.pinChat(chat.id); }}>
              {chat.pinned ? <PinOff size={14} /> : <Pin size={14} />}{chat.pinned ? "Unpin" : "Pin"}
            </button>
          )}
          <button role="menuitem" onClick={() => { setMenu(false); setDraft(chat.title); setEditing(true); }}><Pencil size={14} />Rename</button>
          <button role="menuitem" onClick={() => { setMenu(false); api.archiveChat(chat.id, !chat.archived); if (!chat.archived) leave(); }}>
            {chat.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}{chat.archived ? "Unarchive" : "Archive"}
          </button>
          <div className="menu-sep" />
          <button role="menuitem" className="danger" onClick={() => { setMenu(false); api.deleteChat(chat.id); leave(); }}><Trash2 size={14} />Delete</button>
        </div>
      )}
    </div>
  );
}

/* ---------- sidebar ---------- */

function Sidebar() {
  const { state, api } = useApp();
  const route = useRoute();
  const [menu, setMenu] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useClickOutside(menuRef, () => setMenu(false), menu);

  const unread = state.chats.filter((c) => c.status === "input" && !c.deleted).length;
  const activeChat = route.name === "chat" ? route.id : null;
  const inMarket = state.chats.find((c) => c.id === activeChat)?.kind === "market";
  const live = state.chats.filter((c) => !c.deleted && !c.archived);
  const pinned = live.filter((c) => c.pinned);
  const recent = live.filter((c) => !c.pinned);
  const shownRecent = showAll ? recent : recent.slice(0, 4);
  const archived = state.chats.filter((c) => !c.deleted && c.archived);

  const soon = (label: string) => () => api.toast(`${label} isn’t part of this prototype yet`, { tone: "info" });

  return (
    <aside className="sidebar" aria-label="Sidebar">
      <button className="brand" onClick={() => go("/")} aria-label="Acumen home">
        <img src={asset("acumen-logo.png")} alt="Acumen — Intelligent Workforce Platform" width={137} height={38} />
      </button>

      <button className="new-chat" onClick={() => go("/")}>
        <span className="new-chat-tile"><Plus size={16} strokeWidth={1.75} /></span>
        <span className="new-chat-label">New chat</span>
      </button>

      <nav className="nav" aria-label="Main navigation">
        <button className="nav-item" data-ico="search" onClick={soon("Search")}><Search size={16} strokeWidth={1.5} /><span>Search</span></button>
        <button className="nav-item" data-ico="requests" onClick={soon("My requests")}>
          <SquareCheck size={16} strokeWidth={1.5} /><span>My requests</span>
          {unread > 0 && <span className="badge">{unread}</span>}
        </button>

        <div className="section-label">Resources</div>
        <button className={`nav-item ${inMarket ? "active" : ""}`} data-ico="globe" onClick={() => go("/")}>
          <Globe size={16} strokeWidth={1.5} /><span>Market intelligence</span>
        </button>
        <button className="nav-item" data-ico="book" onClick={soon("Library")}><BookOpen size={16} strokeWidth={1.5} /><span>Library</span></button>
        <button className="nav-item" data-ico="tag" onClick={soon("Rate catalog")}><Tag size={16} strokeWidth={1.5} /><span>Rate catalog</span></button>

        {pinned.length > 0 && (
          <>
            <div className="section-label">Pinned</div>
            <div className="recents">{pinned.map((c) => <RecentRow key={c.id} chat={c} active={activeChat === c.id} />)}</div>
          </>
        )}

        <div className="section-label">Recent</div>
        <div className="recents">
          {shownRecent.map((c) => <RecentRow key={c.id} chat={c} active={activeChat === c.id} />)}
          {recent.length === 0 && <p className="recents-empty">No chats yet</p>}
        </div>
        {recent.length > 4 && (
          <button className="archived-toggle" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
            {showAll ? "Show less" : `Show ${recent.length - 4} more`}
            <ChevronDown size={12} className={showAll ? "flip" : ""} />
          </button>
        )}

        {archived.length > 0 && (
          <>
            <button className="archived-toggle" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
              <Archive size={12} strokeWidth={1.75} /> Archived · {archived.length}
              <ChevronDown size={12} className={showArchived ? "flip" : ""} />
            </button>
            {showArchived && <div className="recents">{archived.map((c) => <RecentRow key={c.id} chat={c} active={activeChat === c.id} />)}</div>}
          </>
        )}
      </nav>

      <div className="sidebar-foot">
        <button className="nav-item" data-ico="flag" onClick={soon("Roadmap")}><Flag size={16} strokeWidth={1.5} /><span>Roadmap</span></button>
        <button className="nav-item" data-ico="msg" onClick={soon("Feedback")}><MessageCircle size={16} strokeWidth={1.5} /><span>Feedback</span></button>
        <div className="user-wrap" ref={menuRef}>
          {menu && (
            <div className="user-menu" role="menu">
              <button role="menuitem" onClick={() => { setMenu(false); api.signOut(); }}><LogOut size={14} /> Sign out</button>
            </div>
          )}
          <button className="user-row" onClick={() => setMenu((v) => !v)} aria-haspopup="menu" aria-expanded={menu}>
            <span className="avatar">{state.user?.name[0] ?? "M"}</span>
            <span className="user-text">
              <span className="user-name">{state.user?.name ?? "Michael"}</span>
              <span className="user-role">Hiring manager · US</span>
            </span>
            <ChevronDown size={12} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function Bell_() {
  const { state, api } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setOpen(false), open);
  const unread = state.notifs.some((n) => n.unread);
  return (
    <div className="bell-wrap" ref={ref}>
      <button className="icon-btn" data-ico="bell" aria-label={unread ? "Notifications, new" : "Notifications"} aria-expanded={open}
        onClick={() => { setOpen((v) => !v); if (!open) api.readNotifs(); }}>
        <Bell size={16} strokeWidth={1.5} />
        {unread && <span className="notif-dot" />}
      </button>
      {open && (
        <div className="popover notif-pop" role="dialog" aria-label="Notifications">
          <div className="pop-title">Notifications</div>
          {state.notifs.map((n) => (
            <button key={n.id} className="notif-row" onClick={() => { setOpen(false); n.chatId && go(`/chat/${n.chatId}`); }}>
              <span className="notif-icon"><Check size={12} strokeWidth={2.2} /></span>
              <span className="notif-body"><strong>{n.title}</strong><span>{n.body}</span></span>
              <span className="notif-time">{n.time}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const { state, api } = useApp();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {state.toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone ?? ""}`}>
          {t.tone === "ok" && <span className="toast-ok"><Check size={12} strokeWidth={2.4} /></span>}
          <span>{t.text}</span>
          {t.action && <button className="toast-act" onClick={() => { t.action!.run(); api.dismissToast(t.id); }}>{t.action.label}</button>}
          <button className="toast-x" aria-label="Dismiss" onClick={() => api.dismissToast(t.id)}><X size={12} /></button>
        </div>
      ))}
    </div>
  );
}

export function Shell({ children, aurora = true }: { children: ReactNode; aurora?: boolean }) {
  const { state, api } = useApp();
  return (
    <div className={`app ${state.sidebarOpen ? "" : "collapsed"}`}>
      <Sidebar />
      <main className="main">
        {aurora && (
          <div className="aurora-wrap" aria-hidden>
            <img className="aurora cool" src={asset("aurora-cool.svg")} alt="" />
            <img className="aurora warm" src={asset("aurora-warm.svg")} alt="" />
          </div>
        )}
        <header className="topbar">
          <button className="icon-btn" data-ico="panel" aria-label={state.sidebarOpen ? "Collapse sidebar" : "Expand sidebar"} onClick={api.toggleSidebar}>
            <PanelLeft size={16} strokeWidth={1.5} />
          </button>
          <Bell_ />
        </header>
        {children}
      </main>
      <Toasts />
    </div>
  );
}
