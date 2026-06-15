import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import { DeterministicPlanner } from "../agent/planner.js";
import { ProcessAdbRunner, type AdbRunner } from "../android/adb.js";
import { AndroidTools } from "../android/tools.js";
import { createRunId } from "../domain/run-id.js";
import type { ActionStep, Evidence, RequirementSource, VerificationRun } from "../domain/types.js";
import { renderReport } from "../report/markdown.js";
import { WorkspaceStore } from "../storage/workspace-store.js";
import { ActionChainRuntime } from "./action-chain.js";
import { AndroidStepRunner } from "./android-step-runner.js";

export type DeviceRunEvent =
  | { phase: "device"; deviceId: string }
  | { phase: "app"; app: { packageName: string; activity?: string } }
  | { phase: "plan"; steps: ActionStep[] }
  | { phase: "step"; stepPhase: "before" | "after"; step: ActionStep }
  | { phase: "report"; reportPath: string };

export type DeviceRunOptions = {
  workspace: string;
  requirementPath: string;
  content?: string;
  label?: string;
  /** Planner used to decompose requirements. Defaults to DeterministicPlanner. */
  plan?: (content: string) => Promise<ActionStep[]>;
  /** Defaults to a ProcessAdbRunner("adb"). Injected for tests. */
  createAdbRunner?: () => AdbRunner;
  /** Optional progress stream for live UI updates. */
  onEvent?: (event: DeviceRunEvent) => void;
};

export type DeviceRunResult = {
  run: VerificationRun;
  reportPath: string;
  runJsonPath: string;
};

export async function runDeviceVerification(options: DeviceRunOptions): Promise<DeviceRunResult> {
  const adb = options.createAdbRunner?.() ?? new ProcessAdbRunner("adb");
  const tools = new AndroidTools(adb);
  const emit = options.onEvent ?? (() => {});

  const devices = await tools.listDevices();
  if (devices.length === 0) {
    throw new Error("No Android device connected. Run `adb devices` to verify.");
  }
  const deviceId = devices[0];
  emit({ phase: "device", deviceId });

  const app = await tools.getCurrentApp();
  emit({ phase: "app", app });

  const content =
    options.content ?? (await readFile(options.requirementPath, "utf8"));
  const source: RequirementSource =
    options.content !== undefined
      ? { type: "inline", content }
      : { type: "file", path: relative(options.workspace, options.requirementPath), content };

  const planSteps = options.plan ?? ((c: string) => new DeterministicPlanner().plan(c));
  const actionChain = await planSteps(content);
  emit({ phase: "plan", steps: actionChain });

  const runId = createRunId(new Date(), options.label ?? "device-verification");
  const store = new WorkspaceStore(options.workspace);
  const runDir = await store.createRunDir(runId);

  const runtime = new ActionChainRuntime(new AndroidStepRunner(tools, store, runDir));
  const completed = await runtime.execute(actionChain, {
    onStep: (event) => emit({ phase: "step", stepPhase: event.phase, step: event.step })
  });

  // Collect evidence records for every captured artifact so the report links them.
  const evidence: Evidence[] = [];
  for (const step of completed) {
    for (const evidenceId of step.evidenceIds) {
      if (evidenceId.endsWith("-screenshot")) {
        evidence.push({
          id: evidenceId,
          kind: "screenshot",
          path: `evidence/${step.id}.png`,
          timestamp: new Date().toISOString()
        });
      } else if (evidenceId.endsWith("-ui")) {
        evidence.push({
          id: evidenceId,
          kind: "ui_xml",
          path: `evidence/${step.id}.xml`,
          timestamp: new Date().toISOString()
        });
      } else if (evidenceId.endsWith("-activity")) {
        evidence.push({
          id: evidenceId,
          kind: "activity",
          path: `evidence/${step.id}.activity.json`,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  const run: VerificationRun = {
    id: runId,
    createdAt: new Date().toISOString(),
    workspace: options.workspace,
    deviceId,
    app,
    source,
    actionChain: completed,
    steps: [],
    evidence
  };

  const report = renderReport(run);
  const reportPath = await store.writeMarkdown(runDir, "report.md", report);
  const runJsonPath = await store.writeJson(runDir, "run.json", { ...run, reportPath });
  emit({ phase: "report", reportPath });

  return { run, reportPath, runJsonPath };
}
