import {
  Box,
  Editor,
  Input,
  Key,
  ProcessTerminal,
  TUI,
  Text,
  matchesKey,
  type EditorTheme
} from "@earendil-works/pi-tui";
import { createMainAgentPlanningClient } from "../agent/pi-client.js";
import { MainAgentPlanner } from "../agent/main-agent-planner.js";
import type { Planner } from "../agent/planner.js";
import { createInitialAppState } from "./app-state.js";
import { Columns } from "./columns.js";
import { ProgressController } from "./progress-controller.js";
import { renderLeftPanel, renderMiddlePanel, renderRightPanel } from "./render.js";

export type StartTuiOptions = {
  workspace: string;
  /** Planner to use. Defaults to MainAgentPlanner with the pi-coding-agent SDK. */
  plannerFactory?: () => Planner;
  /** Requirement path passed to verify-device (the run writes evidence here). */
  requirementPath?: string;
};

/**
 * Builds and starts the three-column interactive TUI.
 *
 * Layout:
 *   Columns(left=conversation+chain, middle=screenshot, right=ui tree)
 *   Input (bottom) -- natural-language requirement entry
 *
 * On submit: plan the requirement, then run verify-device, streaming per-step
 * progress into the three columns via the ProgressController.
 */
export async function startTui(options: StartTuiOptions) {
  const { workspace } = options;
  const terminal = new ProcessTerminal();
  const tui = new TUI(terminal);

  // Three panels as Text components, updated as state changes.
  const leftPanel = new Text(renderLeftPanel(createInitialAppState(workspace)));
  const middlePanel = new Text(renderMiddlePanel(createInitialAppState(workspace)));
  const rightPanel = new Text(renderRightPanel(createInitialAppState(workspace)));
  const columns = new Columns({ left: leftPanel, middle: middlePanel, right: rightPanel });
  tui.addChild(columns);

  // Bottom input for the natural-language requirement.
  const input = new Input();
  tui.addChild(input);

  const controller = new ProgressController(workspace);
  const plannerFactory =
    options.plannerFactory ?? (() => new MainAgentPlanner(createMainAgentPlanningClient()));

  function refresh() {
    const state = controller.state;
    leftPanel.setText(renderLeftPanel(state));
    middlePanel.setText(renderMiddlePanel(state));
    rightPanel.setText(renderRightPanel(state));
    columns.invalidate();
    tui.requestRender();
  }

  controller.onStateChange(() => refresh());

  input.onSubmit = async (requirement: string) => {
    if (!requirement.trim()) return;
    // Show the user's message immediately.
    controller.applyUserMessage(requirement);
    refresh();

    try {
      // 1. Plan with the agent.
      controller.applyAgentMessage("Planning verification steps...");
      refresh();
      const planSteps = await plannerFactory().plan(requirement);
      controller.applyPlan(planSteps);
      refresh();

      // 2. Run on the device, streaming progress.
      await controller.run({
        workspace,
        requirementPath: options.requirementPath ?? "<inline>",
        content: requirement,
        label: "tui-run",
        plan: async () => planSteps
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      controller.applyAgentMessage(`Error: ${message}`);
      refresh();
    }
  };

  // Ctrl+C exits; Escape clears the input.
  tui.addInputListener((data: string) => {
    if (matchesKey(data, Key.ctrl("c"))) {
      tui.stop();
      process.exit(0);
    }
    return undefined;
  });

  tui.setFocus(input);
  tui.start();
}

// Re-export for tests / external callers.
export { Box, Editor, Text, type EditorTheme };
