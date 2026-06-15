# ugk-android-helper Handoff

## Current State

This workspace is `D:\AII\ugk-and`. It is not a git repository, so no commits have been made. The user asked to stop after the current verified task and prepare a handoff so another agent can continue development.

Do not start Task 4 until the next agent explicitly resumes implementation.

## Product Summary

`ugk-android-helper` is a local terminal TUI workbench for Android real-device verification. It is not a web app and not Electron.

Core concept:

- User interacts through natural-language conversation.
- Main Agent reads requirements and decomposes them into an Action Chain.
- Runtime executes steps serially because the Android UI/device is a single-threaded resource.
- Each step can be handled by a clean-context Step Runner Agent.
- Step Runner operates the device through approved ADB tools and collects evidence.
- Main Agent reviews StepResult objects and produces an evidence-backed report.
- The first version only verifies and reports; it does not edit Android code, build APKs, install/uninstall apps, clear app data, or run arbitrary shell commands.

## Authoritative Docs

Read these before continuing:

- Design spec: `docs/superpowers/specs/2026-06-15-ugk-android-helper-design.md`
- Implementation plan: `docs/superpowers/plans/2026-06-15-ugk-android-helper.md`

The implementation plan is the active task list. Continue from Task 4 only after confirming Task 3 remains verified.

## Important User Decisions

- Tool name: `ugk-android-helper`
- First UI form: terminal TUI, not web, not Electron.
- Layout: three columns.
  - Left: Agent conversation, Action Chain, step results.
  - Middle: device screenshot and visual evidence.
  - Right: UI hierarchy, current activity/package, selected node data.
- Interaction model: natural-language conversation is the main control surface.
- Agent may automatically operate the phone for normal UI actions.
- High-risk operations are excluded from MVP.
- Requirements can come from pasted text or local files.
- First version is verification/report only, no source-code modification.
- Core anti-deception workflow: read requirements -> split action-chain/todolist -> execute each step -> report with evidence.
- Step Runner agents are primarily for clean context and evidence discipline, not parallel device operation.
- Device operations stay serial.

## Skills Recommended For Next Agent

- `subagent-driven-development` if continuing task-by-task execution from the plan.
- `test-driven-development` for implementation tasks.
- `verification-before-completion` before claiming a task is complete.
- `receiving-code-review` when addressing reviewer findings.

## Environment Notes

- Shell: PowerShell on Windows.
- Workspace: `D:\AII\ugk-and`.
- The workspace is not a git repository.
- Several sandboxed shell commands failed with:
  - `windows sandbox: CreateProcessWithLogonW failed: 1327`
- When that happened, successful verification used approved/escalated PowerShell commands such as:
  - `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -Command "npm test"`
  - `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -Command "npm run typecheck"`
  - `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe -Command "npm run build"`
- Current Node reported by earlier subagent: `v22.18.0`.
- `@earendil-works/pi-coding-agent` and `@earendil-works/pi-tui` require Node `>=22.19.0`, so `npm install` produced `EBADENGINE` warnings. Install still succeeded.
- `npm install` also reported 6 transitive vulnerabilities. No dependency audit fix was attempted.

## Completed Work

### Planning and Specs

Created:

- `docs/superpowers/specs/2026-06-15-ugk-android-helper-design.md`
- `docs/superpowers/plans/2026-06-15-ugk-android-helper.md`
- `docs/superpowers/ugk-android-helper-handoff.md`

The design spec was confirmed by the user.

### Task 1: Project Scaffold

Completed and verified.

Files created/modified:

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `tsconfig.build.json`
- `vitest.config.ts`
- `src/index.ts`
- `tests/smoke.test.ts`

Important detail:

- A code review found that the original build emitted `dist/src/index.js` while `package.json` pointed to `dist/index.js`.
- This was fixed by adding `tsconfig.build.json` with `rootDir: "src"` and updating `npm run build` to `tsc -p tsconfig.build.json`.
- `tests/smoke.test.ts` now also covers the `--no-tui` path.
- Pi dependencies were changed from `latest` to `^0.79.4` based on the lockfile.

Verification evidence:

- `npm test` passed: 1 file, 2 tests.
- `npm run typecheck` passed.
- `npm run build` passed.
- `node dist/index.js --no-tui .` printed `ugk-android-helper workspace=.`

### Task 2: Domain Models and Run IDs

Completed and verified.

Files created:

- `src/domain/types.ts`
- `src/domain/run-id.ts`
- `tests/domain/run-id.test.ts`

Important detail:

- `createRunId()` sanitizes labels to ASCII slugs and falls back to timestamp for unsupported/non-ASCII-only labels.
- A review found truncation could leave a trailing hyphen; fixed by trimming again after `slice(0, 40)`.
- The non-ASCII policy is now documented by test using Unicode escapes.

Verification evidence:

- `npm test -- tests/domain/run-id.test.ts` passed: 4 tests.
- `npm run typecheck` passed.

### Task 3: Workspace Store

Completed and verified by local tests/typecheck. Final post-fix reviewer was closed due to user request to stop; do not rely on that unfinished review.

Files created:

- `src/storage/workspace-store.ts`
- `tests/storage/workspace-store.test.ts`

Important detail:

- Initial implementation wrote files with plain `join()`.
- Code quality review found path traversal risk.
- Fixed by adding `resolveWithin()` using `resolve`, `relative`, `isAbsolute`, and `sep`.
- Store now rejects escaping paths for:
  - `createRunDir("../escape")`
  - absolute escaping run ids
  - `writeJson("../escape.json")`
  - absolute escaping markdown paths
  - `writeEvidence("../escape.bin")`
- Tests also cover `Uint8Array` evidence writes.

Verification evidence:

- `npm test -- tests/storage/workspace-store.test.ts` passed: 5 tests.
- `npm run typecheck` passed.

## Current Files Snapshot

Expected created files:

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `tsconfig.build.json`
- `vitest.config.ts`
- `src/index.ts`
- `src/domain/types.ts`
- `src/domain/run-id.ts`
- `src/storage/workspace-store.ts`
- `tests/smoke.test.ts`
- `tests/domain/run-id.test.ts`
- `tests/storage/workspace-store.test.ts`
- `docs/superpowers/specs/2026-06-15-ugk-android-helper-design.md`
- `docs/superpowers/plans/2026-06-15-ugk-android-helper.md`
- `docs/superpowers/ugk-android-helper-handoff.md`

Generated build output may exist under `dist/`. It is not important source state.

## Pending Work

Continue from the implementation plan, starting at Task 4.

### Task 4: UI XML Parser

Planned files:

- `src/android/ui-xml.ts`
- `tests/android/ui-xml.test.ts`

Goal:

- Parse Android `uiautomator dump` XML.
- Flatten nodes.
- Parse bounds like `[64,812][1016,900]` into `[64, 812, 1016, 900]`.
- Support `findNode()` by `resourceId`, `text`, or `contentDesc`.

### Task 5: ADB Runner and Android Tools

Planned files:

- `src/android/adb.ts`
- `src/android/tools.ts`
- `tests/android/tools.test.ts`

Goal:

- Low-level `adb` runner via child process.
- High-level Android tools: `listDevices`, `captureScreen`, `dumpUiHierarchy`, `getCurrentApp`, `tap`, `inputText`, `swipe`, `pressBack`, `pressHome`, `launchApp`, `tapNode`.

### Task 6: Report Renderer

Planned files:

- `src/report/markdown.ts`
- `tests/report/markdown.test.ts`

Goal:

- Render human-readable `report.md` with pass/fail/unknown counts and evidence links.

### Task 7: Deterministic Planner and Step Runner

Planned files:

- `src/agent/planner.ts`
- `src/runtime/step-runner.ts`
- `tests/runtime/step-runner.test.ts`

Goal:

- Deterministic planner and placeholder runner to test the workflow before pi integration.
- Runner should mark steps `unknown` when real evidence is required.

### Task 8: Serial Action Chain Runtime

Planned files:

- `src/runtime/action-chain.ts`
- `tests/runtime/action-chain.test.ts`

Goal:

- Execute action steps serially.
- Stop on `fail`.

### Task 9: TUI State and Three-Column Shell

Planned files:

- `src/tui/app-state.ts`
- `src/tui/app.ts`
- `tests/tui/app-state.test.ts`

Goal:

- First testable TUI state model and text fallback shell.

### Task 10: End-to-End Local Verification Command

Planned files:

- `src/runtime/local-run.ts`
- modify `src/index.ts`
- `tests/runtime/local-run.test.ts`

Goal:

- Add `verify` subcommand that reads a requirement file, plans deterministic steps, runs them, and writes `.agui/runs/<run>/run.json` and `report.md`.

### Task 11: Real Device Evidence Step Runner

Planned files:

- `src/runtime/android-step-runner.ts`
- `tests/runtime/android-step-runner.test.ts`

Goal:

- Capture screenshot/XML/activity evidence through Android tools and store it.

### Task 12: pi Agent Step Runner Boundary

Planned files:

- `src/agent/pi-agent.ts`
- `src/agent/pi-client.ts`
- `tests/agent/pi-agent.test.ts`

Goal:

- Build prompt for one clean-context Step Runner.
- Parse structured JSON status/evidence/report from agent output.
- Wrap pi SDK behind a `PiAgentClient` interface.

### Task 13: Final Verification Pass

Goal:

- Run full tests, typecheck, build, CLI smoke.
- Manual device check if device is available.

## Suggested Resume Procedure

1. Read this handoff.
2. Read the design spec and implementation plan.
3. Inspect current files rather than trusting this handoff blindly.
4. Run:
   - `npm test`
   - `npm run typecheck`
   - `npm run build`
   - `node dist/index.js --no-tui .`
5. If green, continue with Task 4 from the plan.
6. Use subagent-driven development per task if budget allows; otherwise execute inline but keep the review gates.

## Known Cautions

- The project is not in git, so do not promise commits.
- Do not continue into Task 4 unless the user or next session asks to resume implementation.
- Avoid non-ASCII literals in test/source files unless necessary; previous Windows output showed encoding corruption. Unicode escapes are safer.
- Keep source edits scoped to the current task.
- The plan still includes frequent commit language from the generic skill, but commits are not possible until this becomes a git repo.
