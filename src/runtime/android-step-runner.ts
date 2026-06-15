import { relative } from "node:path";
import type { AndroidTools } from "../android/tools.js";
import type { ActionStep } from "../domain/types.js";
import type { WorkspaceStore } from "../storage/workspace-store.js";
import type { StepRunner, StepRunnerResult } from "./step-runner.js";

type EvidenceTools = Pick<AndroidTools, "captureScreen" | "dumpUiHierarchy" | "getCurrentApp">;

export class AndroidStepRunner implements StepRunner {
  constructor(
    private readonly tools: EvidenceTools,
    private readonly store: WorkspaceStore,
    private readonly runDir: string
  ) {}

  async run(step: ActionStep): Promise<StepRunnerResult> {
    const pngPath = await this.store.writeEvidence(this.runDir, `${step.id}.png`, await this.tools.captureScreen());
    const xmlPath = await this.store.writeEvidence(this.runDir, `${step.id}.xml`, await this.tools.dumpUiHierarchy());
    const app = await this.tools.getCurrentApp();
    await this.store.writeEvidence(this.runDir, `${step.id}.activity.json`, `${JSON.stringify(app, null, 2)}\n`);

    return {
      ...step,
      status: "unknown",
      evidenceIds: [`${step.id}-screenshot`, `${step.id}-ui`, `${step.id}-activity`],
      report: [
        `Captured screenshot (${relPath(this.runDir, pngPath)}), UI hierarchy (${relPath(this.runDir, xmlPath)}),`,
        `and current app (${app.packageName}${app.activity ? `/${app.activity}` : ""}).`,
        "Agent judgment is required to evaluate pass criteria."
      ].join(" ")
    };
  }
}

function relPath(runDir: string, absPath: string) {
  const rel = relative(runDir, absPath).replace(/\\/g, "/");
  return rel.length > 0 ? rel : absPath;
}
