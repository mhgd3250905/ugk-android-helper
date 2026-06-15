import { describe, expect, it } from "vitest";
import {
  appendMessage,
  createInitialAppState,
  setDeviceState,
  updateCurrentStep
} from "../../src/tui/app-state.js";

describe("createInitialAppState", () => {
  it("starts with a workspace and a ready message", () => {
    const state = createInitialAppState("/repo");
    expect(state.workspace).toBe("/repo");
    expect(state.uiSummary).toEqual([]);
    expect(state.messages.at(-1)?.content).toContain("ready");
  });
});

describe("updateCurrentStep", () => {
  it("tracks the current step and appends a tool message", () => {
    const state = createInitialAppState("/repo");
    const next = updateCurrentStep(state, {
      id: "step-1",
      title: "Check title",
      status: "running"
    });
    expect(next.currentStep?.id).toBe("step-1");
    expect(next.messages.at(-1)?.content).toContain("Check title");
  });

  it("does not mutate the previous state", () => {
    const state = createInitialAppState("/repo");
    updateCurrentStep(state, { id: "step-1", title: "Check", status: "running" });
    expect(state.currentStep).toBeUndefined();
    expect(state.messages).toHaveLength(1);
  });
});

describe("appendMessage", () => {
  it("appends a conversation message", () => {
    const state = createInitialAppState("/repo");
    const next = appendMessage(state, { role: "user", content: "verify login" });
    expect(next.messages.at(-1)).toEqual({ role: "user", content: "verify login" });
  });
});

describe("setDeviceState", () => {
  it("sets screenshot, activity, and ui summary", () => {
    const state = createInitialAppState("/repo");
    const next = setDeviceState(state, {
      screenshotPath: "/repo/.agui/runs/r1/evidence/step-001.png",
      activity: "com.app/.MainActivity",
      uiSummary: ["Login", "Password"]
    });
    expect(next.screenshotPath).toContain("step-001.png");
    expect(next.activity).toBe("com.app/.MainActivity");
    expect(next.uiSummary).toEqual(["Login", "Password"]);
  });
});
