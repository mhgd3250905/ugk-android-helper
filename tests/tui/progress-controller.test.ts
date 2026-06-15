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

  it("applyUserMessage / applyAgentMessage / applyPlan append messages and notify", () => {
    const controller = new ProgressController();
    const notified: number[] = [];
    controller.onStateChange((s) => notified.push(s.messages.length));

    controller.applyUserMessage("verify login");
    controller.applyAgentMessage("Planning...");
    controller.applyPlan([
      {
        id: "step-001",
        title: "Open app",
        goal: "Open app",
        action: "launch_app",
        tools: ["launch_app"],
        expectedEvidence: ["screenshot"],
        passCriteria: ["home visible"],
        status: "pending",
        evidenceIds: [],
        report: ""
      }
    ]);

    const msgs = controller.state.messages.map((m) => m.content);
    expect(msgs).toContain("verify login");
    expect(msgs).toContain("Planning...");
    expect(msgs.some((m) => m.startsWith("Plan (1 step") && m.includes("Open app"))).toBe(true);
    // Notified on each of the 3 manual updates.
    expect(notified.length).toBeGreaterThanOrEqual(3);
  });
});
