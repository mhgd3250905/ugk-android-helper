import { describe, expect, it } from "vitest";
import {
  PiStepRunner,
  buildStepRunnerPrompt,
  parseStepRunnerJson
} from "../../src/agent/pi-agent.js";
import type { ActionStep } from "../../src/domain/types.js";

function makeStep(overrides: Partial<ActionStep> = {}): ActionStep {
  return {
    id: "step-001",
    title: "Check login title",
    goal: "Title is Login",
    action: "observe",
    tools: ["capture_screen"],
    expectedEvidence: ["screenshot"],
    passCriteria: ["Title text exists"],
    status: "running",
    evidenceIds: [],
    report: "",
    ...overrides
  };
}

describe("buildStepRunnerPrompt", () => {
  it("limits context to one step and evidence rules", () => {
    const prompt = buildStepRunnerPrompt(makeStep());
    expect(prompt).toContain("Execute exactly one verification step");
    expect(prompt).toContain("Title is Login");
    expect(prompt).toContain("unknown");
    expect(prompt).toContain("Title text exists");
  });

  it("includes the tool list and expected evidence", () => {
    const prompt = buildStepRunnerPrompt(
      makeStep({ tools: ["capture_screen", "tap_node"], expectedEvidence: ["screenshot", "ui_xml"] })
    );
    expect(prompt).toContain("capture_screen");
    expect(prompt).toContain("tap_node");
    expect(prompt).toContain("screenshot");
  });
});

describe("parseStepRunnerJson", () => {
  it("parses structured step runner json", () => {
    const result = parseStepRunnerJson(
      `{"status":"pass","evidenceIds":["ev-1"],"report":"Title exists."}`,
      makeStep()
    );
    expect(result.status).toBe("pass");
    expect(result.evidenceIds).toEqual(["ev-1"]);
    expect(result.report).toBe("Title exists.");
  });

  it("extracts json embedded in surrounding prose", () => {
    const result = parseStepRunnerJson(
      `Sure! Here is the result:\n\`\`\`json\n{"status":"fail","evidenceIds":[],"report":"No title."}\n\`\`\``,
      makeStep()
    );
    expect(result.status).toBe("fail");
    expect(result.report).toBe("No title.");
  });

  it("falls back to unknown when status is missing or invalid", () => {
    const result = parseStepRunnerJson(`{"report":"maybe"}`, makeStep());
    expect(result.status).toBe("unknown");
  });

  it("coerces non-array evidenceIds to empty", () => {
    const result = parseStepRunnerJson(`{"status":"pass","evidenceIds":"ev-1"}`, makeStep());
    expect(result.evidenceIds).toEqual([]);
  });

  it("uses a default report when none provided", () => {
    const result = parseStepRunnerJson(`{"status":"pass"}`, makeStep());
    expect(result.report.length).toBeGreaterThan(0);
  });

  it("returns unknown with a diagnostic when output has no JSON object", () => {
    const result = parseStepRunnerJson("I cannot help with that.", makeStep());
    expect(result.status).toBe("unknown");
    expect(result.report).toContain("did not return JSON");
  });
});

describe("PiStepRunner", () => {
  it("runs through an injected pi client and parses the response", async () => {
    const runner = new PiStepRunner({
      complete: async () => `{"status":"unknown","evidenceIds":[],"report":"Evidence is insufficient."}`
    });
    const result = await runner.run(makeStep());
    expect(result.status).toBe("unknown");
    expect(result.report).toContain("insufficient");
    expect(result.id).toBe("step-001");
  });

  it("preserves the original step id and goal on the result", async () => {
    const runner = new PiStepRunner({
      complete: async () => `{"status":"pass","evidenceIds":["ev-9"],"report":"ok"}`
    });
    const result = await runner.run(makeStep({ id: "step-9", goal: "login works" }));
    expect(result.id).toBe("step-9");
    expect(result.goal).toBe("login works");
    expect(result.evidenceIds).toEqual(["ev-9"]);
  });
});
