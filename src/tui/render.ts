import type { AppState } from "./app-state.js";

const SEP = "─";

export function renderLeftPanel(state: AppState): string {
  const lines = ["Agent Conversation", SEP, ""];
  for (const message of state.messages) {
    const prefix = message.role === "user" ? "you" : message.role === "tool" ? "tool" : "agent";
    lines.push(`[${prefix}] ${message.content}`);
  }
  if (state.currentStep) {
    lines.push("", "Current step:", `${state.currentStep.id}: ${state.currentStep.title} (${state.currentStep.status})`);
  }
  return lines.join("\n");
}

export function renderMiddlePanel(state: AppState): string {
  const lines = ["Device Screenshot", SEP, ""];
  if (state.screenshotPath) {
    const name = state.screenshotPath.split(/[\\/]/).pop() ?? state.screenshotPath;
    lines.push("[screenshot placeholder]", name, "", `path: ${state.screenshotPath}`);
    if (state.currentStep) {
      lines.push("", `step: ${state.currentStep.id} (${state.currentStep.status})`);
    }
  } else {
    lines.push("No screenshot yet.", "Submit a requirement to start.");
  }
  return lines.join("\n");
}

export function renderRightPanel(state: AppState): string {
  const lines = ["UI Structure", SEP, ""];
  lines.push("activity:");
  lines.push(state.activity ?? "(unknown)");
  lines.push("", "ui summary:");
  if (state.uiSummary.length > 0) {
    lines.push(...state.uiSummary.map((item) => `- ${item}`));
  } else {
    lines.push("(not captured yet)");
  }
  return lines.join("\n");
}
