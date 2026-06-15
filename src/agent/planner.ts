import type { ActionStep } from "../domain/types.js";

export interface Planner {
  plan(requirements: string): Promise<ActionStep[]>;
}

export class DeterministicPlanner implements Planner {
  async plan(requirements: string): Promise<ActionStep[]> {
    return requirements
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => ({
        id: `step-${String(index + 1).padStart(3, "0")}`,
        title: line.slice(0, 80),
        goal: line,
        action: "observe and verify",
        tools: ["capture_screen", "dump_ui_hierarchy", "get_current_app"],
        expectedEvidence: ["screenshot", "ui_xml", "activity"],
        passCriteria: [line],
        status: "pending",
        evidenceIds: [],
        report: ""
      }));
  }
}
