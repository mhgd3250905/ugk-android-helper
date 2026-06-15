import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { WorkspaceStore } from "../../src/storage/workspace-store.js";

describe("WorkspaceStore", () => {
  it("writes run json and evidence files under .agui", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");

    await store.writeJson(runDir, "run.json", { ok: true });
    await store.writeEvidence(runDir, "step-001.xml", "<root />");

    await expect(
      stat(join(workspace, ".agui", "runs", "run-1", "run.json"))
    ).resolves.toBeTruthy();
    await expect(
      readFile(
        join(workspace, ".agui", "runs", "run-1", "evidence", "step-001.xml"),
        "utf8"
      )
    ).resolves.toBe("<root />");
    await expect(
      readFile(join(workspace, ".agui", "runs", "run-1", "run.json"), "utf8")
    ).resolves.toBe('{\n  "ok": true\n}\n');
  });

  it("writes markdown content to the run directory", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");

    await store.writeMarkdown(runDir, "report.md", "# Report\n");

    await expect(
      readFile(join(workspace, ".agui", "runs", "run-1", "report.md"), "utf8")
    ).resolves.toBe("# Report\n");
  });

  it("rejects createRunDir traversal and absolute escaping run ids", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);

    await expect(store.createRunDir("../escape")).rejects.toThrow(
      /refuses to write outside/i
    );
    await expect(
      store.createRunDir(join(workspace, "escaped-run"))
    ).rejects.toThrow(/refuses to write outside/i);
  });

  it("rejects writeJson and writeMarkdown targets outside the run directory", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");

    await expect(store.writeJson(runDir, "../escape.json", { ok: false })).rejects.toThrow(
      /refuses to write outside/i
    );
    await expect(
      store.writeMarkdown(runDir, join(workspace, "escape.md"), "# Escape\n")
    ).rejects.toThrow(/refuses to write outside/i);
  });

  it("rejects writeEvidence traversal and writes Uint8Array evidence", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");
    const bytes = new Uint8Array([0, 1, 2, 255]);

    await expect(store.writeEvidence(runDir, "../escape.bin", bytes)).rejects.toThrow(
      /refuses to write outside/i
    );

    const evidencePath = await store.writeEvidence(runDir, "bytes.bin", bytes);

    await expect(readFile(evidencePath)).resolves.toEqual(Buffer.from(bytes));
  });
});
