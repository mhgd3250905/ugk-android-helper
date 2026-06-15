#!/usr/bin/env node
import { Command } from "commander";
import { pathToFileURL } from "node:url";
import { startTui } from "./tui/app.js";
import { runLocalVerification } from "./runtime/local-run.js";
import { runDeviceVerification } from "./runtime/device-run.js";

export function createCli() {
  const program = new Command()
    .name("ugk-android-helper")
    .description("Android real-device verification TUI")
    .argument("[workspace]", "workspace path", ".")
    .option("--no-tui", "run a smoke check without opening the TUI")
    .action(async (workspace: string, options: { tui: boolean }) => {
      if (!options.tui) {
        console.log(`ugk-android-helper workspace=${workspace}`);
        return;
      }

      await startTui({ workspace });
    });

  program
    .command("verify")
    .description("run a deterministic local verification and write a report")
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
      console.log(`Run manifest: ${result.runJsonPath}`);
    });

  program
    .command("verify-device")
    .description("verify against a real Android device: capture screenshot/UI/activity evidence per step")
    .argument("<requirementPath>", "requirement markdown file")
    .option("--workspace <path>", "workspace path", ".")
    .option("--label <label>", "run label", "device-verification")
    .action(async (requirementPath: string, options: { workspace: string; label: string }) => {
      const result = await runDeviceVerification({
        workspace: options.workspace,
        requirementPath,
        label: options.label
      });
      console.log(`Device: ${result.run.deviceId}`);
      console.log(`App: ${result.run.app?.packageName}${result.run.app?.activity ? `/${result.run.app.activity}` : ""}`);
      console.log(`Report written: ${result.reportPath}`);
      console.log(`Run manifest: ${result.runJsonPath}`);
    });

  return program;
}

const entrypoint = process.argv[1];

if (entrypoint && import.meta.url === pathToFileURL(entrypoint).href) {
  await createCli().parseAsync(process.argv);
}
