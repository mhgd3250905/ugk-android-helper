import { describe, expect, it } from "vitest";
import { AndroidTools } from "../../src/android/tools.js";
import type { AdbRunner } from "../../src/android/adb.js";

class FakeAdb implements AdbRunner {
  calls: string[][] = [];
  async run(args: string[]): Promise<string> {
    this.calls.push(args);
    if (args.join(" ") === "devices") return "List of devices attached\nabc123\tdevice\n";
    if (args.includes("uiautomator")) return "UI hierarchy dumped to: /sdcard/window.xml";
    if (args.join(" ").includes("cat /sdcard/window.xml")) return "<hierarchy />";
    if (args.join(" ").includes("dumpsys window")) return "mCurrentFocus=Window{u0 com.app/.MainActivity}";
    return "";
  }
  async runBinary(args: string[]): Promise<Buffer> {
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

  it("dumps UI hierarchy via uiautomator and reads it back", async () => {
    const fake = new FakeAdb();
    const tools = new AndroidTools(fake);
    await expect(tools.dumpUiHierarchy()).resolves.toBe("<hierarchy />");
  });

  it("parses current package and activity from dumpsys window", async () => {
    const tools = new AndroidTools(new FakeAdb());
    await expect(tools.getCurrentApp()).resolves.toEqual({
      packageName: "com.app",
      activity: ".MainActivity"
    });
  });

  it("taps a node by selector using parsed bounds center", async () => {
    const fake = new FakeAdb();
    const tools = new AndroidTools(fake);
    // Override dumpUiHierarchy via a FakeAdb variant that returns real XML.
    const xmlAdb = new (class extends FakeAdb {
      async run(args: string[]) {
        this.calls.push(args);
        if (args.join(" ").includes("cat /sdcard/window.xml")) {
          return `<?xml version="1.0" encoding="UTF-8"?><hierarchy><node text="Login" resource-id="com.app:id/login_button" class="android.widget.Button" bounds="[64,812][1016,900]" /></hierarchy>`;
        }
        return super.run(args);
      }
    })();
    const toolsWithXml = new AndroidTools(xmlAdb);
    const node = await toolsWithXml.tapNode({ resourceId: "com.app:id/login_button" });
    expect(node.text).toBe("Login");
    // center of [64,812][1016,900] = (540, 856)
    expect(xmlAdb.calls.at(-1)).toEqual(["shell", "input", "tap", "540", "856"]);
  });

  it("throws when a tap selector matches no node", async () => {
    const xmlAdb = new (class extends FakeAdb {
      async run(args: string[]) {
        this.calls.push(args);
        if (args.join(" ").includes("cat /sdcard/window.xml")) {
          return `<?xml version="1.0" encoding="UTF-8"?><hierarchy><node text="" resource-id="root" bounds="[0,0][100,100]" /></hierarchy>`;
        }
        return super.run(args);
      }
    })();
    const tools = new AndroidTools(xmlAdb);
    await expect(tools.tapNode({ text: "Missing" })).rejects.toThrow(/node not found/);
  });

  it("encodes spaces in input text as %s", async () => {
    const fake = new FakeAdb();
    const tools = new AndroidTools(fake);
    await tools.inputText("hello world");
    expect(fake.calls.at(-1)).toEqual(["shell", "input", "text", "hello%sworld"]);
  });

  it("builds a swipe command with duration", async () => {
    const fake = new FakeAdb();
    const tools = new AndroidTools(fake);
    await tools.swipe([100, 200], [100, 800], 300);
    expect(fake.calls.at(-1)).toEqual(["shell", "input", "swipe", "100", "200", "100", "800", "300"]);
  });

  it("uses fake instance without touching tools variable", () => {
    // sanity: tools constructed above use FakeAdb; keep reference used.
    void new AndroidTools(new FakeAdb());
  });
});
