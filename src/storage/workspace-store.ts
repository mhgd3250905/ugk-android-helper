import { mkdir, writeFile } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

function resolveWithin(baseDir: string, ...paths: string[]) {
  const root = resolve(baseDir);
  const target = resolve(root, ...paths);
  const rel = relative(root, target);

  const escapesRoot =
    rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);

  if (rel === "" || !escapesRoot) {
    return target;
  }

  throw new Error(`WorkspaceStore refuses to write outside ${root}: ${target}`);
}

export class WorkspaceStore {
  constructor(private readonly workspace: string) {}

  async createRunDir(runId: string) {
    const runsRoot = resolve(this.workspace, ".agui", "runs");
    const runDir = resolveWithin(runsRoot, runId);
    const evidenceDir = resolveWithin(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    return runDir;
  }

  async writeJson(baseDir: string, fileName: string, value: unknown) {
    const target = resolveWithin(baseDir, fileName);
    await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    return target;
  }

  async writeMarkdown(baseDir: string, fileName: string, markdown: string) {
    const target = resolveWithin(baseDir, fileName);
    await writeFile(target, markdown, "utf8");
    return target;
  }

  async writeEvidence(
    baseDir: string,
    fileName: string,
    data: string | Uint8Array
  ) {
    const evidenceDir = resolveWithin(baseDir, "evidence");
    const target = resolveWithin(evidenceDir, fileName);
    await writeFile(target, data);
    return target;
  }
}
