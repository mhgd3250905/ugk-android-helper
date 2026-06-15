import { describe, expect, it } from "vitest";
import { findNode, parseBounds, parseUiHierarchy } from "../../src/android/ui-xml.js";

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<hierarchy>
  <node text="" resource-id="root" class="android.widget.FrameLayout" bounds="[0,0][1080,1920]">
    <node text="Login" resource-id="com.app:id/login_button" class="android.widget.Button" clickable="true" enabled="true" bounds="[64,812][1016,900]" />
  </node>
</hierarchy>`;

describe("parseBounds", () => {
  it("parses [left,top][right,bottom] into a Bounds tuple", () => {
    expect(parseBounds("[64,812][1016,900]")).toEqual([64, 812, 1016, 900]);
  });

  it("returns undefined for missing or malformed bounds", () => {
    expect(parseBounds(undefined)).toBeUndefined();
    expect(parseBounds("not-a-bound")).toBeUndefined();
  });
});

describe("parseUiHierarchy", () => {
  it("flattens nodes and parses bounds and flags", () => {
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

  it("finds nodes by resource id, text, or content-desc", () => {
    const nodes = parseUiHierarchy(xml);
    expect(findNode(nodes, { resourceId: "com.app:id/login_button" })?.text).toBe("Login");
    expect(findNode(nodes, { text: "Login" })?.resourceId).toBe("com.app:id/login_button");
  });
});
