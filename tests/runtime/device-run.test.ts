import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runDeviceVerification } from "../../src/runtime/device-run.js";

describe("runDeviceVerification", () => {
  it("plans, runs on a fake device, and writes report + evidence + run.json", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "login.md");
    await writeFile(requirement, "Glucose value visible\nBolus button exists\n", "utf8");

    const fakeAdb = {
      calls: [] as string[][],
      async run(args: string[]): Promise<string> {
        this.calls.push(args);
        if (args.join(" ") === "devices") {
          return "List of devices attached\nFAKE001\tdevice\n";
        }
        if (args.includes("uiautomator")) return "dumped";
        if (args.join(" ").includes("cat /sdcard/window.xml")) {
          return `<?xml version="1.0" encoding="UTF-8"?><hierarchy><node text="Bolus" resource-id="com.app:id/btn" class="android.widget.Button" bounds="[270,2138][540,2274]" /></hierarchy>`;
        }
        if (args.join(" ").includes("dumpsys window")) {
          return "mCurrentFocus=Window{u0 com.app/.MainActivity}";
        }
        return "";
      },
      async runBinary(): Promise<Buffer> {
        return Buffer.from([0x89, 0x50, 0x4e, 0x47]);
      }
    };

    const result = await runDeviceVerification({
      workspace,
      requirementPath: requirement,
      label: "device-smoke",
      createAdbRunner: () => fakeAdb
    });

    expect(result.run.deviceId).toBe("FAKE001");
    expect(result.run.app?.packageName).toBe("com.app");
    expect(result.run.actionChain).toHaveLength(2);
    // AndroidStepRunner marks every step unknown pending agent judgment.
    expect(result.run.actionChain.every((s) => s.status === "unknown")).toBe(true);

    // Each step captured three evidence ids.
    expect(result.run.actionChain[0].evidenceIds).toEqual([
      "step-001-screenshot",
      "step-001-ui",
      "step-001-activity"
    ]);

    // Evidence files landed under .agui/runs/<id>/evidence/.
    const evidenceDir = join(workspace, ".agui", "runs", result.run.id, "evidence");
    await expect(stat(join(evidenceDir, "step-001.png"))).resolves.toBeTruthy();
    await expect(stat(join(evidenceDir, "step-001.xml"))).resolves.toBeTruthy();
    await expect(stat(join(evidenceDir, "step-001.activity.json"))).resolves.toBeTruthy();
    await expect(stat(join(evidenceDir, "step-002.png"))).resolves.toBeTruthy();

    const report = await readFile(result.reportPath, "utf8");
    expect(report).toContain("Android Verification Report");
    expect(report).toContain("Device: FAKE001");
    expect(report).toContain("evidence/step-001.png");

    const runJson = JSON.parse(await readFile(result.runJsonPath, "utf8"));
    expect(runJson.app.packageName).toBe("com.app");
  });

  it("throws when no device is connected", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "x.md");
    await writeFile(requirement, "one line\n", "utf8");

    await expect(
      runDeviceVerification({
        workspace,
        requirementPath: requirement,
        createAdbRunner: () => ({
          calls: [],
          async run(args: string[]) {
            return args.join(" ") === "devices" ? "List of devices attached\n" : "";
          },
          async runBinary() {
            return Buffer.alloc(0);
          }
        })
      })
    ).rejects.toThrow(/no android device/i);
  });

  it("emits phase events in order: device, app, plan, steps, report", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "two.md");
    await writeFile(requirement, "First check\nSecond check\n", "utf8");

    const fakeAdb = {
      calls: [] as string[][],
      async run(args: string[]): Promise<string> {
        if (args.join(" ") === "devices") return "List of devices attached\nDEV1\tdevice\n";
        if (args.includes("uiautomator")) return "dumped";
        if (args.join(" ").includes("cat /sdcard/window.xml")) return "<hierarchy />";
        if (args.join(" ").includes("dumpsys window"))
          return "mCurrentFocus=Window{u0 com.app/.Main}";
        return "";
      },
      async runBinary(): Promise<Buffer> {
        return Buffer.from("png");
      }
    };

    const events: string[] = [];
    const result = await runDeviceVerification({
      workspace,
      requirementPath: requirement,
      label: "events",
      createAdbRunner: () => fakeAdb,
      onEvent: (e) => {
        if (e.phase === "step") {
          events.push(`step:${e.stepPhase}:${e.step.id}:${e.step.status}`);
        } else {
          events.push(e.phase);
        }
      }
    });

    expect(events).toEqual([
      "device",
      "app",
      "plan",
      "step:before:step-001:running",
      "step:after:step-001:unknown",
      "step:before:step-002:running",
      "step:after:step-002:unknown",
      "report"
    ]);
    expect(result.run.deviceId).toBe("DEV1");
  });
});
