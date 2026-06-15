# ugk-android-helper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first working terminal TUI for Android real-device requirement verification with serial action-chain execution and evidence-backed reports.

**Architecture:** Start with a testable TypeScript CLI that separates domain models, ADB wrappers, evidence storage, action-chain runtime, and TUI state. The first runnable version uses a deterministic local planner/step runner so the Android workflow can be tested before wiring in `@earendil-works/pi-coding-agent`; the final task replaces the fake runner boundary with pi agent sessions.

**Tech Stack:** TypeScript, Node.js 20+, Vitest, `tsx`, `zod`, `fast-xml-parser`, `commander`, `@earendil-works/pi-tui`, `@earendil-works/pi-coding-agent`, Android `adb`.

---

## File Structure

- Create `package.json`: npm scripts and dependencies.
- Create `tsconfig.json`: strict TypeScript config.
- Create `vitest.config.ts`: test config.
- Create `src/index.ts`: CLI entrypoint.
- Create `src/domain/types.ts`: core `VerificationRun`, `ActionStep`, `Evidence`, and result types.
- Create `src/domain/run-id.ts`: stable run id helper.
- Create `src/storage/workspace-store.ts`: `.agui/` artifact writer.
- Create `src/android/adb.ts`: low-level ADB command runner.
- Create `src/android/tools.ts`: high-level Android verification tools.
- Create `src/android/ui-xml.ts`: UI hierarchy parser and node selectors.
- Create `src/runtime/action-chain.ts`: serial runtime orchestration.
- Create `src/runtime/step-runner.ts`: step runner interface plus deterministic MVP runner.
- Create `src/agent/planner.ts`: planner interface plus deterministic MVP planner.
- Create `src/agent/pi-agent.ts`: pi-backed step runner boundary.
- Create `src/tui/app-state.ts`: renderable TUI state model.
- Create `src/tui/app.ts`: three-column TUI app shell.
- Create `src/report/markdown.ts`: report renderer.
- Create `tests/**`: focused unit tests for each non-UI boundary.

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/index.ts`
- Test: `tests/smoke.test.ts`

- [ ] **Step 1: Create package metadata and scripts**

```json
{
  "name": "ugk-android-helper",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "bin": {
    "ugk-android-helper": "./dist/index.js"
  },
  "scripts": {
    "dev": "tsx src/index.ts",
    "build": "tsc -p tsconfig.json",
    "test": "vitest run",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@earendil-works/pi-coding-agent": "latest",
    "@earendil-works/pi-tui": "latest",
    "commander": "^12.1.0",
    "fast-xml-parser": "^4.5.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Create strict TypeScript config**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": ".",
    "types": ["node", "vitest"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

- [ ] **Step 3: Create Vitest config**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"]
  }
});
```

- [ ] **Step 4: Create CLI smoke entrypoint**

```ts
#!/usr/bin/env node
import { Command } from "commander";

export function createCli() {
  return new Command()
    .name("ugk-android-helper")
    .description("Android real-device verification TUI")
    .argument("[workspace]", "workspace path", ".")
    .option("--no-tui", "run a smoke check without opening the TUI")
    .action((workspace: string, options: { tui: boolean }) => {
      if (!options.tui) {
        console.log(`ugk-android-helper workspace=${workspace}`);
        return;
      }
      console.log("TUI startup is implemented in a later task.");
    });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await createCli().parseAsync(process.argv);
}
```

- [ ] **Step 5: Write smoke test**

```ts
import { describe, expect, it } from "vitest";
import { createCli } from "../src/index.js";

describe("createCli", () => {
  it("creates the ugk-android-helper command", () => {
    const cli = createCli();
    expect(cli.name()).toBe("ugk-android-helper");
  });
});
```

- [ ] **Step 6: Install dependencies**

Run: `npm install`
Expected: `package-lock.json` is created and install exits with code 0.

- [ ] **Step 7: Verify scaffold**

Run: `npm test`
Expected: 1 passing test.

Run: `npm run typecheck`
Expected: typecheck exits with code 0.

## Task 2: Domain Models and Run IDs

**Files:**
- Create: `src/domain/types.ts`
- Create: `src/domain/run-id.ts`
- Test: `tests/domain/run-id.test.ts`

- [ ] **Step 1: Define core domain types**

```ts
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
```

- [ ] **Step 2: Add run id helper**

```ts
export function createRunId(now = new Date(), label = "run") {
  const safeLabel = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return safeLabel ? `${stamp}-${safeLabel}` : stamp;
}
```

- [ ] **Step 3: Test run id sanitization**

```ts
import { describe, expect, it } from "vitest";
import { createRunId } from "../../src/domain/run-id.js";

describe("createRunId", () => {
  it("uses an ISO timestamp and sanitized label", () => {
    const id = createRunId(new Date("2026-06-15T10:30:22.000Z"), "Login Flow!");
    expect(id).toBe("2026-06-15T10-30-22-000Z-login-flow");
  });
});
```

- [ ] **Step 4: Verify domain task**

Run: `npm test -- tests/domain/run-id.test.ts`
Expected: test passes.

## Task 3: Workspace Store

**Files:**
- Create: `src/storage/workspace-store.ts`
- Test: `tests/storage/workspace-store.test.ts`

- [ ] **Step 1: Write store tests**

```ts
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

    await expect(stat(join(workspace, ".agui", "runs", "run-1", "run.json"))).resolves.toBeTruthy();
    await expect(readFile(join(workspace, ".agui", "runs", "run-1", "evidence", "step-001.xml"), "utf8")).resolves.toBe("<root />");
  });
});
```

- [ ] **Step 2: Implement workspace store**

```ts
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export class WorkspaceStore {
  constructor(private readonly workspace: string) {}

  async createRunDir(runId: string) {
    const runDir = join(this.workspace, ".agui", "runs", runId);
    await mkdir(join(runDir, "evidence"), { recursive: true });
    return runDir;
  }

  async writeJson(baseDir: string, fileName: string, value: unknown) {
    const target = join(baseDir, fileName);
    await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    return target;
  }

  async writeMarkdown(baseDir: string, fileName: string, markdown: string) {
    const target = join(baseDir, fileName);
    await writeFile(target, markdown, "utf8");
    return target;
  }

  async writeEvidence(baseDir: string, fileName: string, data: string | Uint8Array) {
    const target = join(baseDir, "evidence", fileName);
    await writeFile(target, data);
    return target;
  }
}
```

- [ ] **Step 3: Verify store**

Run: `npm test -- tests/storage/workspace-store.test.ts`
Expected: test passes.

## Task 4: UI XML Parser

**Files:**
- Create: `src/android/ui-xml.ts`
- Test: `tests/android/ui-xml.test.ts`

- [ ] **Step 1: Write parser tests**

```ts
import { describe, expect, it } from "vitest";
import { findNode, parseUiHierarchy } from "../../src/android/ui-xml.js";

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<hierarchy>
  <node text="" resource-id="root" class="android.widget.FrameLayout" bounds="[0,0][1080,1920]">
    <node text="Login" resource-id="com.app:id/login_button" class="android.widget.Button" clickable="true" enabled="true" bounds="[64,812][1016,900]" />
  </node>
</hierarchy>`;

describe("parseUiHierarchy", () => {
  it("flattens nodes and parses bounds", () => {
    const nodes = parseUiHierarchy(xml);
    expect(nodes).toHaveLength(2);
    expect(nodes[1]).toMatchObject({
      text: "Login",
      resourceId: "com.app:id/login_button",
      className: "android.widget.Button",
      bounds: [64, 812, 1016, 900],
      clickable: true,
      enabled: true
    });
  });

  it("finds nodes by resource id or text", () => {
    const nodes = parseUiHierarchy(xml);
    expect(findNode(nodes, { resourceId: "com.app:id/login_button" })?.text).toBe("Login");
    expect(findNode(nodes, { text: "Login" })?.resourceId).toBe("com.app:id/login_button");
  });
});
```

- [ ] **Step 2: Implement parser**

```ts
import { XMLParser } from "fast-xml-parser";
import type { Bounds } from "../domain/types.js";

export type UiNode = {
  text?: string;
  resourceId?: string;
  className?: string;
  contentDesc?: string;
  bounds?: Bounds;
  clickable: boolean;
  enabled: boolean;
  selected: boolean;
};

export type NodeSelector = {
  text?: string;
  resourceId?: string;
  contentDesc?: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  allowBooleanAttributes: true
});

export function parseBounds(raw?: string): Bounds | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
}

export function parseUiHierarchy(xml: string): UiNode[] {
  const doc = parser.parse(xml);
  const result: UiNode[] = [];
  visit(doc.hierarchy?.node, result);
  return result;
}

function visit(value: unknown, result: UiNode[]) {
  if (!value) return;
  const nodes = Array.isArray(value) ? value : [value];
  for (const raw of nodes) {
    const node = raw as Record<string, unknown>;
    result.push({
      text: stringAttr(node.text),
      resourceId: stringAttr(node["resource-id"]),
      className: stringAttr(node.class),
      contentDesc: stringAttr(node["content-desc"]),
      bounds: parseBounds(stringAttr(node.bounds)),
      clickable: boolAttr(node.clickable),
      enabled: boolAttr(node.enabled),
      selected: boolAttr(node.selected)
    });
    visit(node.node, result);
  }
}

function stringAttr(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function boolAttr(value: unknown) {
  return value === true || value === "true";
}

export function findNode(nodes: UiNode[], selector: NodeSelector) {
  return nodes.find((node) => {
    if (selector.resourceId && node.resourceId !== selector.resourceId) return false;
    if (selector.text && node.text !== selector.text) return false;
    if (selector.contentDesc && node.contentDesc !== selector.contentDesc) return false;
    return true;
  });
}
```

- [ ] **Step 3: Verify parser**

Run: `npm test -- tests/android/ui-xml.test.ts`
Expected: tests pass.

## Task 5: ADB Runner and Android Tools

**Files:**
- Create: `src/android/adb.ts`
- Create: `src/android/tools.ts`
- Test: `tests/android/tools.test.ts`

- [ ] **Step 1: Write Android tool tests with fake ADB**

```ts
import { describe, expect, it } from "vitest";
import { AndroidTools } from "../../src/android/tools.js";
import type { AdbRunner } from "../../src/android/adb.js";

class FakeAdb implements AdbRunner {
  calls: string[][] = [];
  async run(args: string[]) {
    this.calls.push(args);
    if (args.join(" ") === "devices") return "List of devices attached\nabc123\tdevice\n";
    if (args.includes("uiautomator")) return "UI hierchary dumped to: /sdcard/window.xml";
    if (args.join(" ").includes("cat /sdcard/window.xml")) return "<hierarchy />";
    if (args.join(" ").includes("dumpsys window")) return "mCurrentFocus=Window{u0 com.app/.MainActivity}";
    return "";
  }
  async runBinary(args: string[]) {
    this.calls.push(args);
    return Buffer.from("png");
  }
}

describe("AndroidTools", () => {
  it("lists connected devices", async () => {
    const tools = new AndroidTools(new FakeAdb());
    await expect(tools.listDevices()).resolves.toEqual(["abc123"]);
  });

  it("captures screen through exec-out screencap", async () => {
    const fake = new FakeAdb();
    const tools = new AndroidTools(fake);
    await expect(tools.captureScreen()).resolves.toEqual(Buffer.from("png"));
    expect(fake.calls[0]).toEqual(["exec-out", "screencap", "-p"]);
  });
});
```

- [ ] **Step 2: Implement ADB runner**

```ts
import { spawn } from "node:child_process";

export interface AdbRunner {
  run(args: string[]): Promise<string>;
  runBinary(args: string[]): Promise<Buffer>;
}

export class ProcessAdbRunner implements AdbRunner {
  constructor(private readonly adbPath = "adb") {}

  run(args: string[]) {
    return runProcess(this.adbPath, args, "utf8") as Promise<string>;
  }

  runBinary(args: string[]) {
    return runProcess(this.adbPath, args, "buffer") as Promise<Buffer>;
  }
}

function runProcess(command: string, args: string[], mode: "utf8" | "buffer") {
  return new Promise<string | Buffer>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on("data", (chunk) => stdout.push(Buffer.from(chunk)));
    child.stderr.on("data", (chunk) => stderr.push(Buffer.from(chunk)));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        const out = Buffer.concat(stdout);
        resolve(mode === "utf8" ? out.toString("utf8") : out);
        return;
      }
      reject(new Error(`adb ${args.join(" ")} failed with code ${code}: ${Buffer.concat(stderr).toString("utf8")}`));
    });
  });
}
```

- [ ] **Step 3: Implement high-level Android tools**

```ts
import type { AdbRunner } from "./adb.js";
import { findNode, parseUiHierarchy, type NodeSelector } from "./ui-xml.js";

export class AndroidTools {
  constructor(private readonly adb: AdbRunner) {}

  async listDevices() {
    const output = await this.adb.run(["devices"]);
    return output
      .split(/\r?\n/)
      .slice(1)
      .map((line) => line.trim())
      .filter((line) => line.endsWith("\tdevice"))
      .map((line) => line.split(/\s+/)[0]);
  }

  captureScreen() {
    return this.adb.runBinary(["exec-out", "screencap", "-p"]);
  }

  async dumpUiHierarchy() {
    await this.adb.run(["shell", "uiautomator", "dump", "/sdcard/window.xml"]);
    return this.adb.run(["exec-out", "cat", "/sdcard/window.xml"]);
  }

  async getCurrentApp() {
    const output = await this.adb.run(["shell", "dumpsys", "window"]);
    const match = output.match(/mCurrentFocus=.*?\s([A-Za-z0-9_.]+)\/([A-Za-z0-9_.$]+)/);
    return {
      packageName: match?.[1] ?? "unknown",
      activity: match?.[2] ?? undefined
    };
  }

  tap(x: number, y: number) {
    return this.adb.run(["shell", "input", "tap", String(x), String(y)]);
  }

  inputText(text: string) {
    return this.adb.run(["shell", "input", "text", text.replaceAll(" ", "%s")]);
  }

  swipe(start: [number, number], end: [number, number], durationMs: number) {
    return this.adb.run(["shell", "input", "swipe", String(start[0]), String(start[1]), String(end[0]), String(end[1]), String(durationMs)]);
  }

  pressBack() {
    return this.adb.run(["shell", "input", "keyevent", "BACK"]);
  }

  pressHome() {
    return this.adb.run(["shell", "input", "keyevent", "HOME"]);
  }

  launchApp(packageName: string) {
    return this.adb.run(["shell", "monkey", "-p", packageName, "-c", "android.intent.category.LAUNCHER", "1"]);
  }

  async tapNode(selector: NodeSelector) {
    const xml = await this.dumpUiHierarchy();
    const node = findNode(parseUiHierarchy(xml), selector);
    if (!node?.bounds) throw new Error(`node not found: ${JSON.stringify(selector)}`);
    const [left, top, right, bottom] = node.bounds;
    await this.tap(Math.round((left + right) / 2), Math.round((top + bottom) / 2));
    return node;
  }
}
```

- [ ] **Step 4: Verify Android tools**

Run: `npm test -- tests/android/tools.test.ts`
Expected: tests pass.

## Task 6: Report Renderer

**Files:**
- Create: `src/report/markdown.ts`
- Test: `tests/report/markdown.test.ts`

- [ ] **Step 1: Write report test**

```ts
import { describe, expect, it } from "vitest";
import { renderReport } from "../../src/report/markdown.js";
import type { VerificationRun } from "../../src/domain/types.js";

describe("renderReport", () => {
  it("renders counts and evidence links", () => {
    const run: VerificationRun = {
      id: "run-1",
      createdAt: "2026-06-15T10:30:22.000Z",
      workspace: "/repo",
      deviceId: "abc123",
      source: { type: "file", path: "docs/login.md" },
      actionChain: [
        { id: "step-1", title: "Check title", goal: "Title visible", action: "observe", tools: ["dump_ui_hierarchy"], expectedEvidence: ["ui_xml"], passCriteria: ["text exists"], status: "pass", evidenceIds: ["ev-1"], report: "Title exists." },
        { id: "step-2", title: "Check button", goal: "Button disabled", action: "observe", tools: ["capture_screen"], expectedEvidence: ["screenshot"], passCriteria: ["button gray"], status: "fail", evidenceIds: ["ev-2"], report: "Button is blue." }
      ],
      steps: [],
      evidence: [
        { id: "ev-1", kind: "ui_xml", path: "evidence/step-001.xml", timestamp: "2026-06-15T10:30:23.000Z" },
        { id: "ev-2", kind: "screenshot", path: "evidence/step-002.png", timestamp: "2026-06-15T10:30:24.000Z" }
      ]
    };

    const markdown = renderReport(run);
    expect(markdown).toContain("Passed: 1");
    expect(markdown).toContain("Failed: 1");
    expect(markdown).toContain("evidence/step-002.png");
  });
});
```

- [ ] **Step 2: Implement report renderer**

```ts
import type { StepStatus, VerificationRun } from "../domain/types.js";

export function renderReport(run: VerificationRun) {
  const counts = countStatuses(run);
  const evidenceById = new Map(run.evidence.map((item) => [item.id, item]));
  const lines = [
    `# Android Verification Report`,
    ``,
    `Run: ${run.id}`,
    `Created: ${run.createdAt}`,
    `Workspace: ${run.workspace}`,
    `Device: ${run.deviceId}`,
    `Requirement Source: ${run.source.type === "file" ? run.source.path : "inline"}`,
    ``,
    `## Summary`,
    ``,
    `- Passed: ${counts.pass}`,
    `- Failed: ${counts.fail}`,
    `- Unknown: ${counts.unknown}`,
    ``,
    `## Action Chain`,
    ``
  ];

  for (const step of run.actionChain) {
    lines.push(`### ${step.status.toUpperCase()}: ${step.title}`);
    lines.push(``);
    lines.push(`Goal: ${step.goal}`);
    lines.push(`Result: ${step.report || "No report text."}`);
    lines.push(``);
    lines.push(`Evidence:`);
    for (const evidenceId of step.evidenceIds) {
      const evidence = evidenceById.get(evidenceId);
      lines.push(`- ${evidence?.kind ?? "unknown"}: ${evidence?.path ?? evidenceId}`);
    }
    lines.push(``);
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function countStatuses(run: VerificationRun): Record<Extract<StepStatus, "pass" | "fail" | "unknown">, number> {
  return {
    pass: run.actionChain.filter((step) => step.status === "pass").length,
    fail: run.actionChain.filter((step) => step.status === "fail").length,
    unknown: run.actionChain.filter((step) => step.status === "unknown").length
  };
}
```

- [ ] **Step 3: Verify report renderer**

Run: `npm test -- tests/report/markdown.test.ts`
Expected: tests pass.

## Task 7: Deterministic Planner and Step Runner

**Files:**
- Create: `src/agent/planner.ts`
- Create: `src/runtime/step-runner.ts`
- Test: `tests/runtime/step-runner.test.ts`

- [ ] **Step 1: Write planner/runner tests**

```ts
import { describe, expect, it } from "vitest";
import { DeterministicPlanner } from "../../src/agent/planner.js";
import { DeterministicStepRunner } from "../../src/runtime/step-runner.js";

describe("deterministic planner and runner", () => {
  it("creates one step per non-empty requirement line", async () => {
    const planner = new DeterministicPlanner();
    const steps = await planner.plan("Title is Login\nButton is disabled");
    expect(steps).toHaveLength(2);
    expect(steps[0].status).toBe("pending");
  });

  it("marks a step unknown when evidence cannot prove it", async () => {
    const runner = new DeterministicStepRunner();
    const result = await runner.run({
      id: "step-1",
      title: "Check title",
      goal: "Title is Login",
      action: "observe",
      tools: ["capture_screen", "dump_ui_hierarchy"],
      expectedEvidence: ["screenshot", "ui_xml"],
      passCriteria: ["Title is Login"],
      status: "pending",
      evidenceIds: [],
      report: ""
    });
    expect(result.status).toBe("unknown");
    expect(result.report).toContain("requires real device evidence");
  });
});
```

- [ ] **Step 2: Implement deterministic planner**

```ts
import type { ActionStep } from "../domain/types.js";

export interface Planner {
  plan(requirements: string): Promise<ActionStep[]>;
}

export class DeterministicPlanner implements Planner {
  async plan(requirements: string): Promise<ActionStep[]> {
    return requirements
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => ({
        id: `step-${String(index + 1).padStart(3, "0")}`,
        title: line.slice(0, 80),
        goal: line,
        action: "observe and verify",
        tools: ["capture_screen", "dump_ui_hierarchy", "get_current_app"],
        expectedEvidence: ["screenshot", "ui_xml", "activity"],
        passCriteria: [line],
        status: "pending",
        evidenceIds: [],
        report: ""
      }));
  }
}
```

- [ ] **Step 3: Implement deterministic step runner**

```ts
import type { ActionStep } from "../domain/types.js";

export type StepRunnerResult = ActionStep;

export interface StepRunner {
  run(step: ActionStep): Promise<StepRunnerResult>;
}

export class DeterministicStepRunner implements StepRunner {
  async run(step: ActionStep): Promise<StepRunnerResult> {
    return {
      ...step,
      status: "unknown",
      report: "This step requires real device evidence and agent judgment."
    };
  }
}
```

- [ ] **Step 4: Verify deterministic planner/runner**

Run: `npm test -- tests/runtime/step-runner.test.ts`
Expected: tests pass.

## Task 8: Serial Action Chain Runtime

**Files:**
- Create: `src/runtime/action-chain.ts`
- Test: `tests/runtime/action-chain.test.ts`

- [ ] **Step 1: Write serial runtime test**

```ts
import { describe, expect, it } from "vitest";
import { ActionChainRuntime } from "../../src/runtime/action-chain.js";
import type { ActionStep } from "../../src/domain/types.js";
import type { StepRunner } from "../../src/runtime/step-runner.js";

class RecordingRunner implements StepRunner {
  order: string[] = [];
  async run(step: ActionStep) {
    this.order.push(step.id);
    return { ...step, status: "pass" as const, report: `completed ${step.id}` };
  }
}

describe("ActionChainRuntime", () => {
  it("runs steps serially and returns updated steps", async () => {
    const runner = new RecordingRunner();
    const runtime = new ActionChainRuntime(runner);
    const result = await runtime.execute([
      makeStep("step-1"),
      makeStep("step-2")
    ]);
    expect(runner.order).toEqual(["step-1", "step-2"]);
    expect(result.map((step) => step.status)).toEqual(["pass", "pass"]);
  });
});

function makeStep(id: string): ActionStep {
  return {
    id,
    title: id,
    goal: id,
    action: "observe",
    tools: [],
    expectedEvidence: [],
    passCriteria: [],
    status: "pending",
    evidenceIds: [],
    report: ""
  };
}
```

- [ ] **Step 2: Implement runtime**

```ts
import type { ActionStep } from "../domain/types.js";
import type { StepRunner } from "./step-runner.js";

export class ActionChainRuntime {
  constructor(private readonly runner: StepRunner) {}

  async execute(steps: ActionStep[]) {
    const completed: ActionStep[] = [];
    for (const step of steps) {
      const running = { ...step, status: "running" as const };
      const result = await this.runner.run(running);
      completed.push(result);
      if (result.status === "fail") break;
    }
    return completed;
  }
}
```

- [ ] **Step 3: Verify runtime**

Run: `npm test -- tests/runtime/action-chain.test.ts`
Expected: tests pass.

## Task 9: TUI State and Three-Column Shell

**Files:**
- Create: `src/tui/app-state.ts`
- Create: `src/tui/app.ts`
- Test: `tests/tui/app-state.test.ts`

- [ ] **Step 1: Write TUI state test**

```ts
import { describe, expect, it } from "vitest";
import { createInitialAppState, updateCurrentStep } from "../../src/tui/app-state.js";

describe("app state", () => {
  it("tracks current step and panes", () => {
    const state = createInitialAppState("/repo");
    const next = updateCurrentStep(state, {
      id: "step-1",
      title: "Check title",
      status: "running"
    });
    expect(next.workspace).toBe("/repo");
    expect(next.currentStep?.id).toBe("step-1");
    expect(next.messages.at(-1)?.content).toContain("Check title");
  });
});
```

- [ ] **Step 2: Implement TUI state**

```ts
export type ConversationMessage = {
  role: "user" | "agent" | "tool";
  content: string;
};

export type TuiStepSummary = {
  id: string;
  title: string;
  status: string;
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
```

- [ ] **Step 3: Implement minimal TUI app shell**

```ts
import { createInitialAppState, type AppState } from "./app-state.js";

export async function startTui(workspace: string) {
  const state = createInitialAppState(workspace);
  renderTextFallback(state);
}

function renderTextFallback(state: AppState) {
  console.log("+---------------------------+---------------------------+----------------------+");
  console.log("| Agent Conversation        | Device Screenshot         | UI Structure         |");
  console.log("+---------------------------+---------------------------+----------------------+");
  console.log(`workspace: ${state.workspace}`);
  console.log("pi-tui interactive rendering is wired in a later pass.");
}
```

- [ ] **Step 4: Wire CLI to TUI shell**

Modify `src/index.ts` action body:

```ts
import { startTui } from "./tui/app.js";

// inside action:
if (!options.tui) {
  console.log(`ugk-android-helper workspace=${workspace}`);
  return;
}
await startTui(workspace);
```

- [ ] **Step 5: Verify TUI state**

Run: `npm test -- tests/tui/app-state.test.ts`
Expected: test passes.

Run: `npm run dev -- --no-tui .`
Expected: prints `ugk-android-helper workspace=.`

## Task 10: End-to-End Local Verification Command

**Files:**
- Modify: `src/index.ts`
- Create: `src/runtime/local-run.ts`
- Test: `tests/runtime/local-run.test.ts`

- [ ] **Step 1: Write local run test**

```ts
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runLocalVerification } from "../../src/runtime/local-run.js";

describe("runLocalVerification", () => {
  it("creates run artifacts from a requirement file", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const requirement = join(workspace, "login.md");
    await writeFile(requirement, "Title is Login\nButton is disabled\n", "utf8");

    const result = await runLocalVerification({ workspace, requirementPath: requirement, label: "login" });

    expect(result.run.actionChain).toHaveLength(2);
    expect(await readFile(result.reportPath, "utf8")).toContain("Android Verification Report");
  });
});
```

- [ ] **Step 2: Implement local run orchestration**

```ts
import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import { DeterministicPlanner } from "../agent/planner.js";
import { createRunId } from "../domain/run-id.js";
import type { VerificationRun } from "../domain/types.js";
import { renderReport } from "../report/markdown.js";
import { WorkspaceStore } from "../storage/workspace-store.js";
import { ActionChainRuntime } from "./action-chain.js";
import { DeterministicStepRunner } from "./step-runner.js";

export type LocalRunOptions = {
  workspace: string;
  requirementPath: string;
  label?: string;
};

export async function runLocalVerification(options: LocalRunOptions) {
  const requirements = await readFile(options.requirementPath, "utf8");
  const planner = new DeterministicPlanner();
  const actionChain = await planner.plan(requirements);
  const runtime = new ActionChainRuntime(new DeterministicStepRunner());
  const completed = await runtime.execute(actionChain);
  const runId = createRunId(new Date(), options.label ?? "verification");
  const store = new WorkspaceStore(options.workspace);
  const runDir = await store.createRunDir(runId);
  const run: VerificationRun = {
    id: runId,
    createdAt: new Date().toISOString(),
    workspace: options.workspace,
    deviceId: "not-connected",
    source: { type: "file", path: relative(options.workspace, options.requirementPath), content: requirements },
    actionChain: completed,
    steps: [],
    evidence: []
  };
  const report = renderReport(run);
  const reportPath = await store.writeMarkdown(runDir, "report.md", report);
  await store.writeJson(runDir, "run.json", { ...run, reportPath });
  return { run, reportPath };
}
```

- [ ] **Step 3: Add `verify` subcommand**

Modify `src/index.ts`:

```ts
import { runLocalVerification } from "./runtime/local-run.js";

// before default action:
.command("verify")
.argument("<requirementPath>", "requirement markdown file")
.option("--workspace <path>", "workspace path", ".")
.option("--label <label>", "run label", "verification")
.action(async (requirementPath: string, options: { workspace: string; label: string }) => {
  const result = await runLocalVerification({
    workspace: options.workspace,
    requirementPath,
    label: options.label
  });
  console.log(`Report written: ${result.reportPath}`);
});
```

- [ ] **Step 4: Verify local command**

Run: `npm test -- tests/runtime/local-run.test.ts`
Expected: test passes.

Run: `npm run dev -- verify docs/superpowers/specs/2026-06-15-ugk-android-helper-design.md --workspace . --label smoke`
Expected: writes `.agui/runs/<timestamp>-smoke/report.md`.

## Task 11: Real Device Evidence Step Runner

**Files:**
- Create: `src/runtime/android-step-runner.ts`
- Test: `tests/runtime/android-step-runner.test.ts`

- [ ] **Step 1: Write fake-device evidence test**

```ts
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AndroidStepRunner } from "../../src/runtime/android-step-runner.js";
import type { AndroidTools } from "../../src/android/tools.js";
import { WorkspaceStore } from "../../src/storage/workspace-store.js";

describe("AndroidStepRunner", () => {
  it("captures screenshot and xml evidence for a step", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ugk-"));
    const store = new WorkspaceStore(workspace);
    const runDir = await store.createRunDir("run-1");
    const tools = {
      captureScreen: async () => Buffer.from("png"),
      dumpUiHierarchy: async () => "<hierarchy />",
      getCurrentApp: async () => ({ packageName: "com.app", activity: ".MainActivity" })
    } as Pick<AndroidTools, "captureScreen" | "dumpUiHierarchy" | "getCurrentApp">;
    const runner = new AndroidStepRunner(tools, store, runDir);
    const result = await runner.run({
      id: "step-001",
      title: "Observe login",
      goal: "Observe login",
      action: "observe",
      tools: ["capture_screen", "dump_ui_hierarchy"],
      expectedEvidence: ["screenshot", "ui_xml"],
      passCriteria: ["evidence exists"],
      status: "running",
      evidenceIds: [],
      report: ""
    });
    expect(result.status).toBe("unknown");
    expect(result.evidenceIds).toEqual(["step-001-screenshot", "step-001-ui"]);
  });
});
```

- [ ] **Step 2: Implement Android evidence runner**

```ts
import type { AndroidTools } from "../android/tools.js";
import type { ActionStep } from "../domain/types.js";
import type { WorkspaceStore } from "../storage/workspace-store.js";
import type { StepRunnerResult } from "./step-runner.js";

type EvidenceTools = Pick<AndroidTools, "captureScreen" | "dumpUiHierarchy" | "getCurrentApp">;

export class AndroidStepRunner {
  constructor(
    private readonly tools: EvidenceTools,
    private readonly store: WorkspaceStore,
    private readonly runDir: string
  ) {}

  async run(step: ActionStep): Promise<StepRunnerResult> {
    const screenshotPath = await this.store.writeEvidence(this.runDir, `${step.id}.png`, await this.tools.captureScreen());
    const xmlPath = await this.store.writeEvidence(this.runDir, `${step.id}.xml`, await this.tools.dumpUiHierarchy());
    const app = await this.tools.getCurrentApp();
    await this.store.writeEvidence(this.runDir, `${step.id}.activity.json`, `${JSON.stringify(app, null, 2)}\n`);

    return {
      ...step,
      status: "unknown",
      evidenceIds: [`${step.id}-screenshot`, `${step.id}-ui`],
      report: `Captured screenshot and UI hierarchy. Screenshot: ${screenshotPath}. UI XML: ${xmlPath}. Agent judgment is required.`
    };
  }
}
```

- [ ] **Step 3: Verify Android evidence runner**

Run: `npm test -- tests/runtime/android-step-runner.test.ts`
Expected: test passes.

Manual with device:
Run: `adb devices`
Expected: one device in `device` state.

## Task 12: pi Agent Step Runner Boundary

**Files:**
- Create: `src/agent/pi-agent.ts`
- Test: `tests/agent/pi-agent.test.ts`

- [ ] **Step 1: Write adapter prompt-shape test**

```ts
import { describe, expect, it } from "vitest";
import { PiStepRunner, buildStepRunnerPrompt, parseStepRunnerJson } from "../../src/agent/pi-agent.js";

describe("buildStepRunnerPrompt", () => {
  it("limits context to one step and evidence rules", () => {
    const prompt = buildStepRunnerPrompt({
      id: "step-001",
      title: "Check login title",
      goal: "Title is Login",
      action: "observe",
      tools: ["capture_screen"],
      expectedEvidence: ["screenshot"],
      passCriteria: ["Title text exists"],
      status: "running",
      evidenceIds: [],
      report: ""
    });
    expect(prompt).toContain("Execute exactly one verification step");
    expect(prompt).toContain("Title is Login");
    expect(prompt).toContain("unknown");
  });

  it("parses structured step runner json", () => {
    const result = parseStepRunnerJson(
      `{"status":"pass","evidenceIds":["ev-1"],"report":"Title exists."}`,
      {
        id: "step-001",
        title: "Check login title",
        goal: "Title is Login",
        action: "observe",
        tools: ["capture_screen"],
        expectedEvidence: ["screenshot"],
        passCriteria: ["Title text exists"],
        status: "running",
        evidenceIds: [],
        report: ""
      }
    );
    expect(result.status).toBe("pass");
    expect(result.evidenceIds).toEqual(["ev-1"]);
  });

  it("runs through an injected pi client", async () => {
    const runner = new PiStepRunner({
      complete: async () => `{"status":"unknown","evidenceIds":[],"report":"Evidence is insufficient."}`
    });
    const result = await runner.run({
      id: "step-001",
      title: "Check login title",
      goal: "Title is Login",
      action: "observe",
      tools: ["capture_screen"],
      expectedEvidence: ["screenshot"],
      passCriteria: ["Title text exists"],
      status: "running",
      evidenceIds: [],
      report: ""
    });
    expect(result.status).toBe("unknown");
    expect(result.report).toContain("insufficient");
  });
});
```

- [ ] **Step 2: Implement pi-backed runner boundary**

```ts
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

export function parseStepRunnerJson(raw: string, step: ActionStep): StepRunnerResult {
  const parsed = JSON.parse(extractJsonObject(raw)) as {
    status?: unknown;
    evidenceIds?: unknown;
    report?: unknown;
  };
  const status = parsed.status === "pass" || parsed.status === "fail" || parsed.status === "unknown"
    ? parsed.status
    : "unknown";
  const evidenceIds = Array.isArray(parsed.evidenceIds)
    ? parsed.evidenceIds.filter((item): item is string => typeof item === "string")
    : [];
  const report = typeof parsed.report === "string" && parsed.report.length > 0
    ? parsed.report
    : "Step runner returned no report text.";
  return { ...step, status, evidenceIds, report };
}

function extractJsonObject(raw: string) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) {
    return `{"status":"unknown","evidenceIds":[],"report":"Step runner did not return JSON."}`;
  }
  return raw.slice(start, end + 1);
}
```

- [ ] **Step 3: Add SDK client wrapper**

Create `src/agent/pi-client.ts`:

```ts
import { createAgentSession } from "@earendil-works/pi-coding-agent";
import type { PiAgentClient } from "./pi-agent.js";

type AgentEvent = {
  type?: string;
  delta?: string;
  text_delta?: string;
  message?: {
    content?: string;
  };
};

export class PiSdkClient implements PiAgentClient {
  async complete(prompt: string): Promise<string> {
    const session = await createAgentSession();
    let text = "";
    session.on("message_update", (event: AgentEvent) => {
      text += event.text_delta ?? event.delta ?? event.message?.content ?? "";
    });
    await session.prompt(prompt);
    return text;
  }
}
```

- [ ] **Step 4: Verify pi runner boundary**

Run: `npm test -- tests/agent/pi-agent.test.ts`
Expected: test passes.

## Task 13: Final Verification Pass

**Files:**
- Modify only files created by earlier tasks if verification exposes defects.

- [ ] **Step 1: Run full automated checks**

Run: `npm test`
Expected: all tests pass.

Run: `npm run typecheck`
Expected: typecheck exits with code 0.

Run: `npm run build`
Expected: `dist/index.js` is created.

- [ ] **Step 2: Run CLI smoke checks**

Run: `node dist/index.js --no-tui .`
Expected: prints `ugk-android-helper workspace=.`

Run: `node dist/index.js verify docs/superpowers/specs/2026-06-15-ugk-android-helper-design.md --workspace . --label final-smoke`
Expected: prints `Report written: ...report.md` and creates `.agui/runs/*final-smoke*/report.md`.

- [ ] **Step 3: Manual device check**

Run: `adb devices`
Expected: exactly one target device is listed as `device`.

Run the future real-device command once the Android runner is wired into CLI:
`node dist/index.js verify-device docs/login.md --workspace . --label login`
Expected: creates screenshot, XML, activity JSON, `run.json`, and `report.md`.

## Self-Review

- Spec coverage: covered TUI shape, no Web/Electron, local `.agui/` files, action chain, serial runtime, clean Step Runner boundary, ADB tools, evidence rules, and report output.
- Intentional gap: full interactive `pi-tui` rendering is staged after the tested text fallback; this keeps MVP testable before terminal rendering details are finalized.
- pi integration: `PiStepRunner` is testable through an injected `PiAgentClient`, while `PiSdkClient` keeps SDK-specific event handling isolated.
- Placeholder scan: no unresolved placeholder markers are used.
- Type consistency: `ActionStep`, `VerificationRun`, `Evidence`, `StepRunner`, and `Planner` names match across tasks.
