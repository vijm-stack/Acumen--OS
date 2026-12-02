// Shapes for the agent elements. Modelled on the shadcn AI elements (Task, Plan, Reasoning, Sources, Tool, Confirmation).

export type StepState = "done" | "running" | "pending" | "error";
export type IconKey = "search" | "file" | "scale" | "building" | "clipboard" | "calc" | "db" | "globe" | "route" | "brain" | "tool" | "shield";
export type WorkKind = "market" | "reply" | "ask" | "draft";

/** A step the agent took, shown under a finished Task. */
export interface TaskStep { icon: IconKey; title: string; detail?: string }
export interface TaskPart { title: string; steps: TaskStep[] }

/** A step the agent plans to take, with progress. */
export interface PlanStep { title: string; state: StepState }
export interface PlanPart { title: string; steps: PlanStep[] }

export interface ToolPart { title: string; input: Record<string, string>; output: Record<string, string>; state: "done" | "error" }
export interface ConfirmPart {
  question: string;
  description: string;
  state: "pending" | "approved" | "denied";
  approvedLabel?: string; // the quiet line shown once approved
  approvedReply?: string; // what the agent says next
  notify?: { title: string; body: string };
}
export interface ThoughtPart { secs: number; text: string }
export interface SourcePart { id: number; title: string; meta: string }
