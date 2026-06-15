import type { ActionStep } from "../domain/types.js";

export type StepRunnerResult = ActionStep;

export interface StepRunner {
  run(step: ActionStep): Promise<StepRunnerResult>;
}

export class DeterministicStepRunner implements StepRunner {
  async run(step: ActionStep): Promise<StepRunnerResult> {
    return {
      ...step,
      status: "unknown",
      report: "This step requires real device evidence and agent judgment."
    };
  }
}
