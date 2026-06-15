import type { ActionStep } from "../domain/types.js";
import type { DeviceRunEvent, DeviceRunOptions, DeviceRunResult } from "../runtime/device-run.js";
import { runDeviceVerification } from "../runtime/device-run.js";
import {
  appendMessage,
  createInitialAppState,
  updateCurrentStep,
  type AppState
} from "./app-state.js";

type StateListener = (state: AppState) => void;

/**
 * Bridges the device-run event stream into the TUI's AppState.
 *
 * Each DeviceRunEvent is mapped to an immutable AppState update (reusing the
 * app-state reducers). Listeners are notified on every state change so the TUI
 * can re-render. The controller does not render itself; it only manages state.
 */
export class ProgressController {
  private _state: AppState;
  private readonly listeners = new Set<StateListener>();

  constructor(workspace = ".") {
    this._state = createInitialAppState(workspace);
  }

  get state(): AppState {
    return this._state;
  }

  onStateChange(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Pure mapping from one event to the next state. Does not notify. */
  applyEvent(event: DeviceRunEvent): AppState {
    switch (event.phase) {
      case "device":
        return appendMessage(this._state, {
          role: "tool",
          content: `Device connected: ${event.deviceId}`
        });
      case "app":
        return appendMessage(this._state, {
          role: "tool",
          content: `Current app: ${event.app.packageName}${
            event.app.activity ? `/${event.app.activity}` : ""
          }`
        });
      case "plan":
        return appendMessage(this._state, {
          role: "agent",
          content: `Planned ${event.steps.length} step${event.steps.length === 1 ? "" : "s"}: ${event.steps
            .map((s) => s.title)
            .join(" | ")}`
        });
      case "step":
        return updateCurrentStep(this._state, {
          id: event.step.id,
          title: event.step.title,
          status: event.step.status
        });
      case "report":
        return appendMessage(this._state, {
          role: "agent",
          content: `Report written: ${event.reportPath}`
        });
    }
  }

  /** Apply an event, store it, and notify listeners. */
  private handle(event: DeviceRunEvent) {
    this._state = this.applyEvent(event);
    for (const listener of this.listeners) listener(this._state);
  }

  /** Record a user-submitted requirement message. */
  applyUserMessage(content: string): void {
    this._state = appendMessage(this._state, { role: "user", content });
    for (const listener of this.listeners) listener(this._state);
  }

  /** Record an agent status message (e.g. "Planning..."). */
  applyAgentMessage(content: string): void {
    this._state = appendMessage(this._state, { role: "agent", content });
    for (const listener of this.listeners) listener(this._state);
  }

  /** Record a planned action chain as an agent message. */
  applyPlan(steps: ActionStep[]): void {
    this._state = appendMessage(this._state, {
      role: "agent",
      content: `Plan (${steps.length} step${steps.length === 1 ? "" : "s"}): ${steps
        .map((s, i) => `${i + 1}. ${s.title}`)
        .join(" | ")}`
    });
    for (const listener of this.listeners) listener(this._state);
  }

  async run(options: Omit<DeviceRunOptions, "onEvent">): Promise<DeviceRunResult> {
    return runDeviceVerification({ ...options, onEvent: (e) => this.handle(e) });
  }
}
