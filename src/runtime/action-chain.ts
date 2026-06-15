import type { ActionStep } from "../domain/types.js";
import type { StepRunner } from "./step-runner.js";

export type StepEvent = {
  phase: "before" | "after";
  step: ActionStep;
};

export type ExecuteOptions = {
  /** Called before each step starts (step.status === "running") and after it resolves. */
  onStep?: (event: StepEvent) => void;
};

export class ActionChainRuntime {
  constructor(private readonly runner: StepRunner) {}

  async execute(steps: ActionStep[], options?: ExecuteOptions): Promise<ActionStep[]> {
    const onStep = options?.onStep;
    const completed: ActionStep[] = [];
    for (const step of steps) {
      const running: ActionStep = { ...step, status: "running" };
      onStep?.({ phase: "before", step: running });
      const result = await this.runner.run(running);
      onStep?.({ phase: "after", step: result });
      completed.push(result);
      if (result.status === "fail") break;
    }
    return completed;
  }
}
