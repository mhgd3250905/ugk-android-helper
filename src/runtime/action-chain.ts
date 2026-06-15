import type { ActionStep } from "../domain/types.js";
import type { StepRunner } from "./step-runner.js";

export class ActionChainRuntime {
  constructor(private readonly runner: StepRunner) {}

  async execute(steps: ActionStep[]): Promise<ActionStep[]> {
    const completed: ActionStep[] = [];
    for (const step of steps) {
      const running: ActionStep = { ...step, status: "running" };
      const result = await this.runner.run(running);
      completed.push(result);
      if (result.status === "fail") break;
    }
    return completed;
  }
}
