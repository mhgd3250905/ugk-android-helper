export type ConversationMessage = {
  role: "user" | "agent" | "tool";
  content: string;
};

export type TuiStepSummary = {
  id: string;
  title: string;
  status: string;
};

export type DeviceState = {
  screenshotPath?: string;
  activity?: string;
  uiSummary?: string[];
};

export type AppState = {
  workspace: string;
  messages: ConversationMessage[];
  currentStep?: TuiStepSummary;
  screenshotPath?: string;
  activity?: string;
  uiSummary: string[];
};

export function createInitialAppState(workspace: string): AppState {
  return {
    workspace,
    messages: [{ role: "agent", content: "ugk-android-helper ready." }],
    uiSummary: []
  };
}

export function updateCurrentStep(state: AppState, currentStep: TuiStepSummary): AppState {
  return {
    ...state,
    currentStep,
    messages: [
      ...state.messages,
      { role: "tool", content: `Running ${currentStep.id}: ${currentStep.title}` }
    ]
  };
}

export function appendMessage(state: AppState, message: ConversationMessage): AppState {
  return { ...state, messages: [...state.messages, message] };
}

export function setDeviceState(state: AppState, device: DeviceState): AppState {
  return {
    ...state,
    screenshotPath: device.screenshotPath ?? state.screenshotPath,
    activity: device.activity ?? state.activity,
    uiSummary: device.uiSummary ?? state.uiSummary
  };
}
