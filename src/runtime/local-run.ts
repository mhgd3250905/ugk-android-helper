import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import { DeterministicPlanner } from "../agent/planner.js";
import { createRunId } from "../domain/run-id.js";
import type { RequirementSource, VerificationRun } from "../domain/types.js";
import { renderReport } from "../report/markdown.js";
import { WorkspaceStore } from "../storage/workspace-store.js";
import { ActionChainRuntime } from "./action-chain.js";
import { DeterministicStepRunner } from "./step-runner.js";

export type LocalRunOptions = {
  workspace: string;
  requirementPath: string;
  content?: string;
  label?: string;
};

export type LocalRunResult = {
  run: VerificationRun;
  reportPath: string;
  runJsonPath: string;
};

export async function runLocalVerification(options: LocalRunOptions): Promise<LocalRunResult> {
  const content =
    options.content ?? (await readFile(options.requirementPath, "utf8"));

  const source: RequirementSource =
    options.content !== undefined
      ? { type: "inline", content }
      : { type: "file", path: relative(options.workspace, options.requirementPath), content };

  const planner = new DeterministicPlanner();
  const actionChain = await planner.plan(content);
  const runtime = new ActionChainRuntime(new DeterministicStepRunner());
  const completed = await runtime.execute(actionChain);

  const runId = createRunId(new Date(), options.label ?? "verification");
  const store = new WorkspaceStore(options.workspace);
  const runDir = await store.createRunDir(runId);

  const run: VerificationRun = {
    id: runId,
    createdAt: new Date().toISOString(),
    workspace: options.workspace,
    deviceId: "not-connected",
    source,
    actionChain: completed,
    steps: [],
    evidence: []
  };

  const report = renderReport(run);
  const reportPath = await store.writeMarkdown(runDir, "report.md", report);
  const runJsonPath = await store.writeJson(runDir, "run.json", { ...run, reportPath });

  return { run, reportPath, runJsonPath };
}
