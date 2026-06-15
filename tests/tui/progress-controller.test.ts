import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ProgressController } from "../../src/tui/progress-controller.js";
import type { DeviceRunEvent } from "../../src/runtime/device-run.js";

function fakeAdbFactory(deviceId = "DEV1") {
  return () => ({
    calls: [] as string[][],
    async run(args: string[]): Promise<string> {
      if (args.join(" ") === "devices")
        return `List of devices attached\n${deviceId}\tdevice\n`;
      if (args.includes("uiautomator")) return "dumped";
      if (args.join(" ").includes("cat /sdcard/window.xml")) return "<hierarchy />";
      if (args.join(" ").includes("dumpsys window"))
        return "mCurrentFocus=Window{u0 com.app/.Main}";
      return "";
    },
    async runBinary(): Promise<Buffer> {
      return Buffer.from("png");
    }
  });
}

describe("ProgressController", () => {
  it("emits an AppState for each phase and ends with the report path", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "req.md");
    await writeFile(requirement, "Check one\nCheck two\n", "utf8");

    const controller = new ProgressController();
    const snapshots: string[] = [];
    controller.onStateChange((state) => {
      const last = state.messages.at(-1)?.content ?? "";
      snapshots.push(`${state.currentStep?.status ?? "-"}|${last.slice(0, 24)}`);
    });

    const result = await controller.run({
      workspace,
      requirementPath: requirement,
      label: "pc",
      createAdbRunner: fakeAdbFactory()
    });

    // First non-greeting message should mention the device resolved.
    expect(snapshots.length).toBeGreaterThan(3);
    expect(result.run.deviceId).toBe("DEV1");
    expect(result.run.app?.packageName).toBe("com.app");
    // Last snapshot reflects the final reported state.
    expect(snapshots.at(-1)).toContain("Report written");
  });

  it("exposes the final reportPath after run completes", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "r.md");
    await writeFile(requirement, "Only one\n", "utf8");
    const controller = new ProgressController();
    const result = await controller.run({
      workspace,
      requirementPath: requirement,
      label: "single",
      createAdbRunner: fakeAdbFactory("DEV2")
    });
    expect(result.reportPath).toContain("report.md");
    expect(result.run.deviceId).toBe("DEV2");
  });

  it("updateFromEvent maps a step event into currentStep + a tool message", () => {
    const controller = new ProgressController();
    const before = controller.state;
    const event: DeviceRunEvent = {
      phase: "step",
      stepPhase: "before",
      step: {
        id: "step-001",
        title: "Check title",
        goal: "Check title",
        action: "observe",
        tools: [],
        expectedEvidence: [],
        passCriteria: [],
        status: "running",
        evidenceIds: [],
        report: ""
      }
    };
    const next = controller.applyEvent(event);
    expect(next.currentStep?.id).toBe("step-001");
    expect(next.currentStep?.status).toBe("running");
    expect(next.messages.length).toBe(before.messages.length + 1);
    expect(next.messages.at(-1)?.content).toContain("step-001");
  });
});
