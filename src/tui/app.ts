import { createInitialAppState, type AppState } from "./app-state.js";

export async function startTui(workspace: string) {
  const state = createInitialAppState(workspace);
  renderTextFallback(state);
}

export function renderTextFallback(state: AppState) {
  const divider =
    "+---------------------------+---------------------------+----------------------+";
  console.log(divider);
  console.log("| Agent Conversation        | Device Screenshot         | UI Structure         |");
  console.log(divider);
  console.log(`workspace: ${state.workspace}`);
  console.log("pi-tui interactive rendering is wired in a later pass.");
}
