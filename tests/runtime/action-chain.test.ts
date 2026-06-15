import { describe, expect, it } from "vitest";
import { ActionChainRuntime } from "../../src/runtime/action-chain.js";
import type { ActionStep } from "../../src/domain/types.js";
import type { StepRunner } from "../../src/runtime/step-runner.js";

function makeStep(id: string, status: ActionStep["status"] = "pending"): ActionStep {
  return {
    id,
    title: id,
    goal: id,
    action: "observe",
    tools: [],
    expectedEvidence: [],
    passCriteria: [],
    status,
    evidenceIds: [],
    report: ""
  };
}

class RecordingRunner implements StepRunner {
  order: string[] = [];
  constructor(private readonly statusFor: (id: string) => ActionStep["status"] = () => "pass") {}
  async run(step: ActionStep) {
    this.order.push(step.id);
    return { ...step, status: this.statusFor(step.id), report: `completed ${step.id}` };
  }
}

describe("ActionChainRuntime", () => {
  it("runs steps serially and returns updated steps", async () => {
    const runner = new RecordingRunner();
    const runtime = new ActionChainRuntime(runner);
    const result = await runtime.execute([makeStep("step-1"), makeStep("step-2")]);
    expect(runner.order).toEqual(["step-1", "step-2"]);
    expect(result.map((step) => step.status)).toEqual(["pass", "pass"]);
  });

  it("marks each step running before delegating to the runner", async () => {
    const seen: ActionStep["status"][] = [];
    const runner: StepRunner = {
      async run(step) {
        seen.push(step.status);
        return { ...step, status: "pass" };
      }
    };
    await new ActionChainRuntime(runner).execute([makeStep("step-1")]);
    expect(seen).toEqual(["running"]);
  });

  it("stops on the first failing step and does not run later steps", async () => {
    const runner = new RecordingRunner((id) => (id === "step-2" ? "fail" : "pass"));
    const runtime = new ActionChainRuntime(runner);
    const result = await runtime.execute([makeStep("step-1"), makeStep("step-2"), makeStep("step-3")]);
    expect(runner.order).toEqual(["step-1", "step-2"]);
    expect(result.map((step) => step.status)).toEqual(["pass", "fail"]);
  });

  it("continues past unknown steps", async () => {
    const runner = new RecordingRunner(() => "unknown");
    const runtime = new ActionChainRuntime(runner);
    const result = await runtime.execute([makeStep("step-1"), makeStep("step-2")]);
    expect(runner.order).toEqual(["step-1", "step-2"]);
    expect(result.map((step) => step.status)).toEqual(["unknown", "unknown"]);
  });

  it("returns an empty array for an empty action chain", async () => {
    const runner = new RecordingRunner();
    const result = await new ActionChainRuntime(runner).execute([]);
    expect(result).toEqual([]);
    expect(runner.order).toEqual([]);
  });

  describe("onStep callback", () => {
    it("emits a before event (status running) and after event per step", async () => {
      const runner = new RecordingRunner((id) => (id === "step-2" ? "pass" : "pass"));
      const events: { phase: string; id: string; status: string }[] = [];
      const runtime = new ActionChainRuntime(runner);
      await runtime.execute([makeStep("step-1"), makeStep("step-2")], {
        onStep: (event) => events.push({ phase: event.phase, id: event.step.id, status: event.step.status })
      });
      expect(events).toEqual([
        { phase: "before", id: "step-1", status: "running" },
        { phase: "after", id: "step-1", status: "pass" },
        { phase: "before", id: "step-2", status: "running" },
        { phase: "after", id: "step-2", status: "pass" }
      ]);
    });

    it("does not emit after for steps that never run (stop on fail)", async () => {
      const runner = new RecordingRunner((id) => (id === "step-1" ? "fail" : "pass"));
      const events: string[] = [];
      const runtime = new ActionChainRuntime(runner);
      await runtime.execute([makeStep("step-1"), makeStep("step-2")], {
        onStep: (event) => events.push(`${event.phase}:${event.step.id}:${event.step.status}`)
      });
      expect(events).toEqual(["before:step-1:running", "after:step-1:fail"]);
    });

    it("omits callbacks entirely when not provided (backward compatible)", async () => {
      const runner = new RecordingRunner();
      const result = await new ActionChainRuntime(runner).execute([makeStep("step-1")]);
      expect(result.map((s) => s.status)).toEqual(["pass"]);
    });
  });
});
