# ugk-android-helper Design

## Purpose

`ugk-android-helper` is a local terminal workbench for Android real-device verification. It helps the user validate whether an Android app satisfies written requirements by reading test requirements, decomposing them into an auditable action chain, operating the device through ADB, collecting evidence, and producing an honest report.

The first version is a TUI application, not a web app and not Electron.

## Product Shape

The app starts from a terminal command such as:

```bash
ugk-android-helper .
```

It opens a three-column TUI:

```text
+---------------------------+---------------------------+----------------------+
| Agent Conversation        | Device Screenshot         | UI Structure         |
| user requirements         | current step screenshot   | device/package       |
| main agent plan           | tap/swipe/failure marks   | current activity     |
| action chain              | related bounds overlay    | UI hierarchy tree    |
| step results              |                           | selected node data   |
+---------------------------+---------------------------+----------------------+
| > natural-language input                                                     |
+------------------------------------------------------------------------------+
```

Natural language is the primary interaction model. Slash commands and shortcuts can exist for debugging, but Android verification should be expressible as normal user requests such as "verify the login flow against docs/login.md".

## Recommended Stack

- TypeScript and Node.js
- `@earendil-works/pi-tui` for the terminal UI
- `@earendil-works/pi-coding-agent` SDK for agent sessions and tool calling
- ADB wrappers for Android observation and operation
- Local files under `.agui/` for sessions, runs, screenshots, XML, and reports

## Scope

MVP includes:

- Read requirements from pasted text or workspace files.
- Decompose requirements into an action chain.
- Execute steps serially on one Android device.
- Use clean-context step runner agents for individual steps.
- Operate the app through ADB using tap, input, swipe, back, home, launch, and wait.
- Capture screenshots, UI hierarchy XML, current package/activity, window info, and log snippets.
- Save evidence and generate `run.json` plus `report.md`.

MVP does not include:

- Web UI or Electron UI.
- Automatic code changes.
- Automatic APK build, install, uninstall, or app-data clearing.
- Git operations.
- Parallel device execution.
- Cloud sync or team collaboration.
- Replacing a full Android test framework.

## Core Workflow

```text
1. Main Agent reads requirements.
2. Main Agent decomposes requirements into an Action Chain.
3. Runtime executes the Action Chain step by step.
4. Each step starts a clean-context Step Runner Agent.
5. Step Runner operates the device and collects evidence.
6. Step Runner returns a structured StepResult.
7. Main Agent reviews the StepResult.
8. Runtime continues, replans, retries, or stops.
9. Main Agent produces the final report.
```

The agent must not skip the action chain and jump directly to a final answer. Each conclusion should be tied to evidence. If evidence is insufficient, the result is `unknown`, not guessed.

## Action Chain Runtime

The Android device is a single-threaded execution resource. Even if multiple steps exist, device operations run serially.

Main Agent responsibilities:

- Read the full requirement source.
- Create the action chain.
- Define each step's goal, needed tools, expected evidence, and pass criteria.
- Review each step result.
- Reject or rerun evidence-poor results.
- Produce the final report.

Step Runner responsibilities:

- Execute exactly one step.
- Use only the necessary context for that step.
- Operate the device through approved tools.
- Collect screenshot, UI XML, activity, and other required evidence.
- Return structured output.
- End after the step completes.

Runtime responsibilities:

- Execute steps in order.
- Maintain the current device state summary.
- Save evidence files.
- Pass only necessary prior results into the next step.
- Stop or replan on blocking failures.

## Step Model

```ts
type ActionStep = {
  id: string
  title: string
  requirementRef?: string
  goal: string
  precondition?: string
  action: string
  tools: string[]
  expectedEvidence: string[]
  passCriteria: string[]
  status: "pending" | "running" | "pass" | "fail" | "unknown"
  evidenceIds: string[]
  report: string
}
```

## Verification Run Model

```ts
type VerificationRun = {
  id: string
  createdAt: string
  workspace: string
  deviceId: string
  app?: {
    packageName: string
    activity?: string
  }
  source: {
    type: "inline" | "file"
    content?: string
    path?: string
  }
  actionChain: ActionStep[]
  steps: VerificationStep[]
  reportPath?: string
}

type VerificationStep = {
  id: string
  action: string
  toolCalls: ToolCallRecord[]
  evidenceIds: string[]
  result: "ok" | "failed" | "skipped"
}

type Evidence = {
  id: string
  kind: "screenshot" | "ui_xml" | "activity" | "logcat" | "adb_output"
  path?: string
  summary?: string
  timestamp: string
  relatedBounds?: [number, number, number, number]
  relatedNode?: {
    text?: string
    resourceId?: string
    className?: string
    contentDesc?: string
    bounds?: [number, number, number, number]
  }
}
```

## Android Tool Boundary

Default observation tools:

- `list_devices`
- `get_current_app`
- `capture_screen`
- `dump_ui_hierarchy`
- `get_logcat_snapshot`
- `get_window_info`

Default operation tools:

- `launch_app(packageName)`
- `tap(x, y)`
- `tap_node(selector)`
- `input_text(text)`
- `swipe(start, end, duration)`
- `press_back()`
- `press_home()`
- `wait(ms)`

Requirement and report tools:

- `read_requirement_file(path)`
- `list_workspace_files(pattern)`
- `save_snapshot`
- `save_verification_report`

Controlled ADB escape hatch:

- `run_readonly_adb(command, args, reason)`

Rules for the escape hatch:

- Only allow whitelisted read-only ADB commands.
- The agent must provide a reason.
- Output is recorded in the step log and final report.
- Typical allowed uses include `dumpsys`, `getprop`, `settings get`, `pm list packages`, `wm size`, and `wm density`.

Not default-open:

- raw `adb shell`
- `adb install` or `adb uninstall`
- `pm clear`
- `settings put`
- `adb push`
- sensitive `adb pull`
- host shell execution
- source code edits
- git operations

## Evidence Rules

Each step should collect fresh evidence after it acts. A normal step cycle is:

```text
observe current state
perform action
observe new state
judge against pass criteria
save evidence
return StepResult
```

Judgment should use evidence types appropriate to the requirement:

- Text requirements: UI hierarchy `text` or `content-desc`.
- Position requirements: bounds and screenshot.
- State requirements: `enabled`, `clickable`, `selected`, or observed behavior.
- Visual requirements: screenshot, with uncertainty clearly marked.
- Flow requirements: before/after activity and UI changes.

## Local Files

First version stores all artifacts in the workspace:

```text
.agui/
  config.json
  sessions/
    latest.json
    session-2026-06-15T10-30-22.json
  runs/
    2026-06-15T10-30-22-login/
      run.json
      report.md
      evidence/
        step-001.png
        step-001.xml
        step-001.activity.json
        step-002.png
        step-002.xml
```

`report.md` must be human-readable and independent of the chat transcript. `run.json` is the machine-readable source of truth.

## Report Contents

The report should include:

- Task summary.
- Requirement source.
- Device information.
- Package and activity.
- Action chain summary.
- Step-by-step results.
- Pass/fail/unknown counts.
- Evidence links for each finding.
- Known limitations.

## Safety

The first version may automatically perform normal UI actions, because they match ordinary app usage. It should not automatically perform device-destructive or project-destructive operations.

Allowed automatically:

- tap
- input
- swipe
- back
- home
- launch app
- wait
- screenshot
- UI hierarchy dump
- current activity/package lookup
- readonly ADB whitelist commands

Require future explicit high-permission design:

- app install or uninstall
- app data clearing
- system setting changes
- arbitrary shell commands
- source edits
- git operations

## Success Criteria

The MVP is successful when it can:

- Connect to one Android device.
- Read a local markdown requirement file.
- Decompose it into an action chain.
- Execute 3 to 5 steps serially.
- Use clean-context Step Runner agents for steps.
- Save screenshots and UI XML for each step.
- Generate a report with pass/fail/unknown results.
- Keep the three-column TUI synchronized with the current step.

## Open Design Points

These are intentionally left adjustable while building:

- Exact three-column proportions.
- Screenshot rendering fallback behavior.
- UI tree display depth.
- Report formatting.
- ADB readonly whitelist.
- Step Runner prompt format.
- Whether `unknown` pauses the run or continues by default.
- How much previous-step context a Step Runner receives.
