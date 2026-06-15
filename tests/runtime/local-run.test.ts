import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runLocalVerification } from "../../src/runtime/local-run.js";

describe("runLocalVerification", () => {
  it("creates run artifacts from a requirement file", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "login.md");
    await writeFile(requirement, "Title is Login\nButton is disabled\n", "utf8");

    const result = await runLocalVerification({
      workspace,
      requirementPath: requirement,
      label: "login"
    });

    expect(result.run.actionChain).toHaveLength(2);
    expect(result.run.actionChain.every((step) => step.status === "unknown")).toBe(true);
    expect(result.run.source.type).toBe("file");
    expect(result.run.deviceId).toBe("not-connected");

    const report = await readFile(result.reportPath, "utf8");
    expect(report).toContain("Android Verification Report");
    expect(report).toContain("Unknown: 2");

    const runJson = await readFile(result.runJsonPath, "utf8");
    const parsed = JSON.parse(runJson);
    expect(parsed.id).toBe(result.run.id);
    expect(parsed.reportPath).toBe(result.reportPath);

    await expect(stat(join(workspace, ".agui", "runs", result.run.id))).resolves.toBeTruthy();
  });

  it("supports inline requirement content", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const result = await runLocalVerification({
      workspace,
      requirementPath: "<inline>",
      content: "Single requirement",
      label: "inline-run"
    });
    expect(result.run.actionChain).toHaveLength(1);
    expect(result.run.source.type).toBe("inline");
    expect(result.run.source.content).toBe("Single requirement");
  });

  it("uses a deterministic run id from the label and timestamp", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const result = await runLocalVerification({
      workspace,
      requirementPath: "<inline>",
      content: "x",
      label: "My Run"
    });
    expect(result.run.id).toMatch(/-my-run$/);
  });
});
