import type { AdbRunner } from "./adb.js";
import { findNode, parseUiHierarchy, type NodeSelector, type UiNode } from "./ui-xml.js";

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
    return this.adb.run([
      "shell",
      "input",
      "swipe",
      String(start[0]),
      String(start[1]),
      String(end[0]),
      String(end[1]),
      String(durationMs)
    ]);
  }

  pressBack() {
    return this.adb.run(["shell", "input", "keyevent", "BACK"]);
  }

  pressHome() {
    return this.adb.run(["shell", "input", "keyevent", "HOME"]);
  }

  launchApp(packageName: string) {
    return this.adb.run([
      "shell",
      "monkey",
      "-p",
      packageName,
      "-c",
      "android.intent.category.LAUNCHER",
      "1"
    ]);
  }

  async tapNode(selector: NodeSelector): Promise<UiNode> {
    const xml = await this.dumpUiHierarchy();
    const node = findNode(parseUiHierarchy(xml), selector);
    if (!node?.bounds) throw new Error(`node not found: ${JSON.stringify(selector)}`);
    const [left, top, right, bottom] = node.bounds;
    await this.tap(Math.round((left + right) / 2), Math.round((top + bottom) / 2));
    return node;
  }
}
