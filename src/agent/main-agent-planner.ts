import type { ActionStep } from "../domain/types.js";
import type { Planner } from "./planner.js";

/** Minimal client used to obtain the agent's plan text. Injected for tests. */
export type PlanningClient = {
  prompt(text: string): Promise<string>;
};

export function buildPlanningPrompt(requirement: string): string {
  return [
    "You are the Main Agent for ugk-android-helper, an Android real-device verification tool.",
    "Decompose the user's requirement into a serial verification plan.",
    "",
    "Rules:",
    "- Each step verifies one small, observable thing on the device screen.",
    "- Use only these observation/operation tools:",
    "  capture_screen, dump_ui_hierarchy, get_current_app, list_devices,",
    "  launch_app(packageName), tap(x, y), tap_node(selector), input_text(text),",
    "  swipe(start, end, duration), press_back, press_home, wait(ms).",
    "- Do NOT include app install, uninstall, data clearing, or code edits.",
    "- Prefer 3 to 6 steps. Keep goals concrete and evidence-based.",
    "",
    "Requirement:",
    requirement,
    "",
    'Respond with ONLY a JSON object of shape {"steps":[{title, goal, action, tools[], expectedEvidence[], passCriteria[]}]}.',
    "Do not add any prose outside the JSON."
  ].join("\n");
}

type RawStep = {
  title?: unknown;
  goal?: unknown;
  action?: unknown;
  tools?: unknown;
  expectedEvidence?: unknown;
  passCriteria?: unknown;
};

export function parsePlanJson(raw: string): ActionStep[] {
  const parsed = JSON.parse(extractJsonObject(raw)) as { steps?: unknown };
  const rawSteps = Array.isArray(parsed.steps) ? (parsed.steps as RawStep[]) : [];

  if (rawSteps.length === 0) {
    return [fallbackStep("Plan could not be decomposed; please rephrase the requirement.")];
  }

  return rawSteps.map((raw, index) => toActionStep(raw, index));
}

function toActionStep(raw: RawStep, index: number): ActionStep {
  const title = strOrDefault(raw.title, `Step ${index + 1}`);
  return {
    id: `step-${String(index + 1).padStart(3, "0")}`,
    title,
    goal: strOrDefault(raw.goal, title),
    action: strOrDefault(raw.action, "observe and verify"),
    tools: strArray(raw.tools),
    expectedEvidence: strArray(raw.expectedEvidence),
    passCriteria: strArray(raw.passCriteria),
    status: "pending",
    evidenceIds: [],
    report: ""
  };
}

function fallbackStep(goal: string): ActionStep {
  return {
    id: "step-001",
    title: "Review plan manually",
    goal,
    action: "observe",
    tools: ["capture_screen", "dump_ui_hierarchy"],
    expectedEvidence: ["screenshot", "ui_xml"],
    passCriteria: [goal],
    status: "pending",
    evidenceIds: [],
    report: ""
  };
}

function strOrDefault(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function strArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
}

function extractJsonObject(raw: string): string {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Planning output did not contain a JSON object.");
  }
  return raw.slice(start, end + 1);
}

export class MainAgentPlanner implements Planner {
  constructor(private readonly client: PlanningClient) {}

  async plan(requirement: string): Promise<ActionStep[]> {
    const raw = await this.client.prompt(buildPlanningPrompt(requirement));
    const steps = parsePlanJson(raw);
    return steps.length > 0 ? steps : [fallbackStep(requirement)];
  }
}
