export type StepStatus = "pending" | "running" | "pass" | "fail" | "unknown";

export type EvidenceKind =
  | "screenshot"
  | "ui_xml"
  | "activity"
  | "logcat"
  | "adb_output";

export type Bounds = [number, number, number, number];

export type RelatedNode = {
  text?: string;
  resourceId?: string;
  className?: string;
  contentDesc?: string;
  bounds?: Bounds;
};

export type Evidence = {
  id: string;
  kind: EvidenceKind;
  path?: string;
  summary?: string;
  timestamp: string;
  relatedBounds?: Bounds;
  relatedNode?: RelatedNode;
};

export type ToolCallRecord = {
  id: string;
  tool: string;
  args: unknown;
  ok: boolean;
  summary: string;
  startedAt: string;
  endedAt: string;
};

export type ActionStep = {
  id: string;
  title: string;
  requirementRef?: string;
  goal: string;
  precondition?: string;
  action: string;
  tools: string[];
  expectedEvidence: string[];
  passCriteria: string[];
  status: StepStatus;
  evidenceIds: string[];
  report: string;
};

export type VerificationStep = {
  id: string;
  action: string;
  toolCalls: ToolCallRecord[];
  evidenceIds: string[];
  result: "ok" | "failed" | "skipped";
};

export type RequirementSource =
  | { type: "inline"; content: string }
  | { type: "file"; path: string; content?: string };

export type VerificationRun = {
  id: string;
  createdAt: string;
  workspace: string;
  deviceId: string;
  app?: {
    packageName: string;
    activity?: string;
  };
  source: RequirementSource;
  actionChain: ActionStep[];
  steps: VerificationStep[];
  evidence: Evidence[];
  reportPath?: string;
};
