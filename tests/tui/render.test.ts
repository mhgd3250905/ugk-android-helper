import { describe, expect, it } from "vitest";
import { renderLeftPanel, renderMiddlePanel, renderRightPanel } from "../../src/tui/render.js";
import { createInitialAppState, updateCurrentStep, appendMessage, setDeviceState } from "../../src/tui/app-state.js";

describe("panel renderers", () => {
  it("renderLeftPanel shows header and conversation messages", () => {
    let state = createInitialAppState("/repo");
    state = appendMessage(state, { role: "user", content: "verify login" });
    state = appendMessage(state, { role: "agent", content: "Planned 2 steps" });
    const text = renderLeftPanel(state);
    expect(text).toContain("Agent Conversation");
    expect(text).toContain("verify login");
    expect(text).toContain("Planned 2 steps");
  });

  it("renderMiddlePanel shows placeholder + path when a screenshot exists", () => {
    let state = createInitialAppState("/repo");
    state = setDeviceState(state, { screenshotPath: "/repo/.agui/runs/r/step-001.png" });
    const text = renderMiddlePanel(state);
    expect(text).toContain("Device Screenshot");
    expect(text).toContain("step-001.png");
    expect(text.toLowerCase()).toContain("placeholder") ;
  });

  it("renderMiddlePanel shows a hint when no screenshot yet", () => {
    const state = createInitialAppState("/repo");
    expect(renderMiddlePanel(state)).toContain("No screenshot yet");
  });

  it("renderRightPanel shows activity and ui summary", () => {
    let state = createInitialAppState("/repo");
    state = setDeviceState(state, {
      activity: "com.app/.MainActivity",
      uiSummary: ["Login", "Password"]
    });
    const text = renderRightPanel(state);
    expect(text).toContain("UI Structure");
    expect(text).toContain("com.app/.MainActivity");
    expect(text).toContain("Login");
  });

  it("renderLeftPanel includes the current step status when set", () => {
    let state = createInitialAppState("/repo");
    state = updateCurrentStep(state, { id: "step-002", title: "Check button", status: "running" });
    expect(renderLeftPanel(state)).toContain("step-002");
    expect(renderLeftPanel(state)).toContain("running");
  });
});
