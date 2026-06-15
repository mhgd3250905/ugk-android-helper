import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AndroidStepRunner } from "../../src/runtime/android-step-runner.js";
import type { AndroidTools } from "../../src/android/tools.js";
import { WorkspaceStore } from "../../src/storage/workspace-store.js";
import type { ActionStep } from "../../src/domain/types.js";

type EvidenceTools = Pick<AndroidTools, "captureScreen" | "dumpUiHierarchy" | "getCurrentApp">;

function makeStep(overrides: Partial<ActionStep> = {}): ActionStep {
  return {
    id: "step-001",
    title: "Observe login",
    goal: "Observe login",
    action: "observe",
    tools: ["capture_screen", "dump_ui_hierarchy"],
    expectedEvidence: ["screenshot", "ui_xml"],
    passCriteria: ["evidence exists"],
    status: "running",
    evidenceIds: [],
    report: "",
    ...overrides
  };
}

describe("AndroidStepRunner", () => {
  it("captures screenshot, xml, and activity evidence for a step", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");
    const tools: EvidenceTools = {
      captureScreen: async () => Buffer.from("png"),
      dumpUiHierarchy: async () => "<hierarchy />",
      getCurrentApp: async () => ({ packageName: "com.app", activity: ".MainActivity" })
    };
    const runner = new AndroidStepRunner(tools, store, runDir);

    const result = await runner.run(makeStep());

    expect(result.status).toBe("unknown");
    expect(result.evidenceIds).toEqual(["step-001-screenshot", "step-001-ui", "step-001-activity"]);
    expect(result.report).toContain("screenshot");
    expect(result.report).toContain("Agent judgment");

    await expect(readFile(join(runDir, "evidence", "step-001.png"))).resolves.toEqual(Buffer.from("png"));
    await expect(readFile(join(runDir, "evidence", "step-001.xml"), "utf8")).resolves.toBe("<hierarchy />");
    const activityJson = await readFile(join(runDir, "evidence", "step-001.activity.json"), "utf8");
    expect(JSON.parse(activityJson)).toEqual({ packageName: "com.app", activity: ".MainActivity" });
  });

  it("returns evidence paths relative to the run dir in the report", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-2");
    const tools: EvidenceTools = {
      captureScreen: async () => Buffer.from([1, 2, 3]),
      dumpUiHierarchy: async () => "<root />",
      getCurrentApp: async () => ({ packageName: "x", activity: undefined })
    };
    const runner = new AndroidStepRunner(tools, store, runDir);
    const result = await runner.run(makeStep({ id: "step-007" }));

    expect(result.report).toContain("evidence/step-007.png");
    expect(result.report).toContain("evidence/step-007.xml");
  });
});
