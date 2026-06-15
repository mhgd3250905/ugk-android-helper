import { describe, expect, it } from "vitest";
import { DeterministicPlanner } from "../../src/agent/planner.js";
import { DeterministicStepRunner } from "../../src/runtime/step-runner.js";

describe("DeterministicPlanner", () => {
  it("creates one step per non-empty requirement line", async () => {
    const planner = new DeterministicPlanner();
    const steps = await planner.plan("Title is Login\nButton is disabled");
    expect(steps).toHaveLength(2);
    expect(steps[0].status).toBe("pending");
    expect(steps[0].id).toBe("step-001");
    expect(steps[0].goal).toBe("Title is Login");
  });

  it("ignores blank lines and trims whitespace", async () => {
    const planner = new DeterministicPlanner();
    const steps = await planner.plan("  First  \n\n  \nSecond");
    expect(steps.map((step) => step.goal)).toEqual(["First", "Second"]);
  });

  it("uses the line as pass criteria and assigns default observation tools", async () => {
    const planner = new DeterministicPlanner();
    const [step] = await planner.plan("Title is Login");
    expect(step.passCriteria).toEqual(["Title is Login"]);
    expect(step.tools).toContain("dump_ui_hierarchy");
    expect(step.expectedEvidence).toContain("ui_xml");
  });
});

describe("DeterministicStepRunner", () => {
  it("marks a step unknown when evidence cannot prove it", async () => {
    const runner = new DeterministicStepRunner();
    const result = await runner.run({
      id: "step-1",
      title: "Check title",
      goal: "Title is Login",
      action: "observe",
      tools: ["capture_screen", "dump_ui_hierarchy"],
      expectedEvidence: ["screenshot", "ui_xml"],
      passCriteria: ["Title is Login"],
      status: "pending",
      evidenceIds: [],
      report: ""
    });
    expect(result.status).toBe("unknown");
    expect(result.report).toContain("requires real device evidence");
  });

  it("preserves step id and goal on the result", async () => {
    const runner = new DeterministicStepRunner();
    const result = await runner.run({
      id: "step-9",
      title: "t",
      goal: "g",
      action: "a",
      tools: [],
      expectedEvidence: [],
      passCriteria: [],
      status: "running",
      evidenceIds: [],
      report: ""
    });
    expect(result.id).toBe("step-9");
    expect(result.goal).toBe("g");
  });
});
