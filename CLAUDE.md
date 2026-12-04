# Design parity rules

Figma file: R3vogqzYsTMWHzxZWBEBGv ("Acumen-OS"). Library: "Acumen - IWP Design system".

- Any change to visual style in src/ (colour, radius, shadow, spacing, hover/active state, copy) must be mirrored in the matching Figma component in the same session.
- Any change to a Figma component must be mirrored in src/ before the session ends.
- Before finishing UI work, check the change in the browser and compare it with the Figma component. Report any mismatch.
- Market Intelligence state frames in Figma are static copies. Re-capture them after any change to the chat UI.
- Keep the map below current. If a component has no Figma match, say so.

## Component map

Mapped with Code Connect (React):

| Code | Figma |
|---|---|
| `AgentAvatar` in src/ui.tsx | Agent avatar / Idle (257:11) |
| `FilterBar` in src/Chat.tsx | FilterBar (260:16) |

Not mapped (inline markup, no named component). Match these by class name:

| Class | Where | Figma |
|---|---|---|
| `.example` (Home card) | src/Home.tsx | ExampleCard (165:201), Hover variant 165:189 |
| `.primary` (button) | src/Chat.tsx, src/agent.tsx | Button / Primary (257:12) |
| `.ready` (full analysis bar) | src/Chat.tsx | Analysis status bar (264:39) |
| `.filterbar` popover | src/Chat.tsx | FilterBar / Open (271:69) |

## Source of truth per component

- Filter dropdown (`FilterPopover`, `.filter-pop`): **code is the source of truth.** Figma `FilterBar / Open` (271:69) is built from it: 420px card, ROLE / LOCATION selects, SENIORITY / TIME RANGE chips, Reset and Update analysis footer. Change code first, then update Figma.
- Full analysis bar (`.ready`): redesigned in code (soft rounded card, blue ring loader, shimmer title, skeleton button, blue gradient Open button). Figma Analysis status bar (264:39) mirrors it. Change code first, then update Figma.
- Sidebar background (`.sidebar`): **LOCKED. Do not change in code or Figma.** `linear-gradient(180deg, #051429 0%, #021229 100%)`, top `#051429` to bottom `#021229`, taken from Figma node 285:3665. The Figma `Sidebar` master (166:255) and every Sidebar instance must use exactly this. Never override the fill on a Sidebar instance.
