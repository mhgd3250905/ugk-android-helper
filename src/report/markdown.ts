import type { StepStatus, VerificationRun } from "../domain/types.js";

type CountedStatus = Extract<StepStatus, "pass" | "fail" | "unknown">;

export function renderReport(run: VerificationRun) {
  const counts = countStatuses(run);
  const evidenceById = new Map(run.evidence.map((item) => [item.id, item]));
  const sourceLabel = run.source.type === "file" ? run.source.path : "inline";

  const lines = [
    "# Android Verification Report",
    "",
    `Run: ${run.id}`,
    `Created: ${run.createdAt}`,
    `Workspace: ${run.workspace}`,
    `Device: ${run.deviceId}`,
    `Requirement Source: ${sourceLabel}`,
    "",
    "## Summary",
    "",
    `- Passed: ${counts.pass}`,
    `- Failed: ${counts.fail}`,
    `- Unknown: ${counts.unknown}`,
    "",
    "## Action Chain",
    ""
  ];

  for (const step of run.actionChain) {
    lines.push(`### ${step.status.toUpperCase()}: ${step.title}`);
    lines.push("");
    lines.push(`Goal: ${step.goal}`);
    lines.push(`Result: ${step.report || "No report text."}`);
    lines.push("");
    lines.push("Evidence:");
    for (const evidenceId of step.evidenceIds) {
      const evidence = evidenceById.get(evidenceId);
      lines.push(`- ${evidence?.kind ?? "unknown"}: ${evidence?.path ?? evidenceId}`);
    }
    lines.push("");
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function countStatuses(run: VerificationRun): Record<CountedStatus, number> {
  return {
    pass: run.actionChain.filter((step) => step.status === "pass").length,
    fail: run.actionChain.filter((step) => step.status === "fail").length,
    unknown: run.actionChain.filter((step) => step.status === "unknown").length
  };
}
