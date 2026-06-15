import { describe, expect, it } from "vitest";
import { renderReport } from "../../src/report/markdown.js";
import type { VerificationRun } from "../../src/domain/types.js";

function makeRun(overrides: Partial<VerificationRun> = {}): VerificationRun {
  return {
    id: "run-1",
    createdAt: "2026-06-15T10:30:22.000Z",
    workspace: "/repo",
    deviceId: "abc123",
    source: { type: "file", path: "docs/login.md" },
    actionChain: [
      {
        id: "step-1",
        title: "Check title",
        goal: "Title visible",
        action: "observe",
        tools: ["dump_ui_hierarchy"],
        expectedEvidence: ["ui_xml"],
        passCriteria: ["text exists"],
        status: "pass",
        evidenceIds: ["ev-1"],
        report: "Title exists."
      },
      {
        id: "step-2",
        title: "Check button",
        goal: "Button disabled",
        action: "observe",
        tools: ["capture_screen"],
        expectedEvidence: ["screenshot"],
        passCriteria: ["button gray"],
        status: "fail",
        evidenceIds: ["ev-2"],
        report: "Button is blue."
      }
    ],
    steps: [],
    evidence: [
      { id: "ev-1", kind: "ui_xml", path: "evidence/step-001.xml", timestamp: "2026-06-15T10:30:23.000Z" },
      { id: "ev-2", kind: "screenshot", path: "evidence/step-002.png", timestamp: "2026-06-15T10:30:24.000Z" }
    ],
    ...overrides
  };
}

describe("renderReport", () => {
  it("renders counts and evidence links", () => {
    const markdown = renderReport(makeRun());
    expect(markdown).toContain("Passed: 1");
    expect(markdown).toContain("Failed: 1");
    expect(markdown).toContain("evidence/step-002.png");
  });

  it("includes run metadata header", () => {
    const markdown = renderReport(makeRun());
    expect(markdown).toContain("Run: run-1");
    expect(markdown).toContain("Workspace: /repo");
    expect(markdown).toContain("Device: abc123");
    expect(markdown).toContain("docs/login.md");
  });

  it("renders each step title, status, goal, and report", () => {
    const markdown = renderReport(makeRun());
    expect(markdown).toContain("PASS: Check title");
    expect(markdown).toContain("FAIL: Check button");
    expect(markdown).toContain("Goal: Title visible");
    expect(markdown).toContain("Button is blue.");
  });

  it("reports unknown counts and inline source", () => {
    const markdown = renderReport(
      makeRun({
        source: { type: "inline", content: "pasted requirement" }
      })
    );
    expect(markdown).toContain("Unknown: 0");
    expect(markdown).toContain("Requirement Source: inline");
  });
});
