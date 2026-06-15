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
