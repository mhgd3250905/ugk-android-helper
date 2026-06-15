import type { ActionStep } from "../domain/types.js";
import type { StepRunner, StepRunnerResult } from "../runtime/step-runner.js";

export type PiAgentClient = {
  complete(prompt: string): Promise<string>;
};

export function buildStepRunnerPrompt(step: ActionStep) {
  return [
    "Execute exactly one verification step for ugk-android-helper.",
    "Use only the supplied step context and available Android tools.",
    "Do not infer pass or fail without evidence.",
    "If evidence is insufficient, return status unknown.",
    "",
    `Step ID: ${step.id}`,
    `Title: ${step.title}`,
    `Goal: ${step.goal}`,
    `Action: ${step.action}`,
    `Tools: ${step.tools.join(", ")}`,
    `Expected Evidence: ${step.expectedEvidence.join(", ")}`,
    `Pass Criteria: ${step.passCriteria.join("; ")}`,
    "",
    "Return structured JSON with status, evidenceIds, and report."
  ].join("\n");
}

export class PiStepRunner implements StepRunner {
  constructor(private readonly client: PiAgentClient) {}

  async run(step: ActionStep): Promise<StepRunnerResult> {
    const prompt = buildStepRunnerPrompt(step);
    const raw = await this.client.complete(prompt);
    return parseStepRunnerJson(raw, step);
  }
}

type ParsedRunner = {
  status?: unknown;
  evidenceIds?: unknown;
  report?: unknown;
};

export function parseStepRunnerJson(raw: string, step: ActionStep): StepRunnerResult {
  let parsed: ParsedRunner;
  try {
    parsed = JSON.parse(extractJsonObject(raw)) as ParsedRunner;
  } catch {
    return {
      ...step,
      status: "unknown",
      evidenceIds: [],
      report: "Step runner did not return JSON. Marking unknown pending evidence."
    };
  }

  const status =
    parsed.status === "pass" || parsed.status === "fail" || parsed.status === "unknown"
      ? parsed.status
      : "unknown";
  const evidenceIds = Array.isArray(parsed.evidenceIds)
    ? parsed.evidenceIds.filter((item): item is string => typeof item === "string")
    : [];
  const report =
    typeof parsed.report === "string" && parsed.report.length > 0
      ? parsed.report
      : "Step runner returned no report text.";

  return { ...step, status, evidenceIds, report };
}

function extractJsonObject(raw: string) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    throw new Error("no JSON object found");
  }
  return raw.slice(start, end + 1);
}
