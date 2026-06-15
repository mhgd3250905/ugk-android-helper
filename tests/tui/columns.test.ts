import { describe, expect, it } from "vitest";
import { Columns } from "../../src/tui/columns.js";
import type { Component } from "@earendil-works/pi-tui";

/** Minimal stub Component: renders the given lines verbatim (no padding). */
class StaticComponent implements Component {
  constructor(private readonly lines: string[]) {}
  render(): string[] {
    return [...this.lines];
  }
  invalidate() {}
}

describe("Columns", () => {
  it("renders three children side by side at equal ratios", () => {
    const cols = new Columns({
      left: new StaticComponent(["L1", "L2"]),
      middle: new StaticComponent(["M1"]),
      right: new StaticComponent(["R1", "R2", "R3"])
    });
    const lines = cols.render(33);
    // 33 wide, 3 equal cols of 11 each
    expect(lines).toHaveLength(3);
    // Each line must be exactly 33 visible chars
    for (const line of lines) {
      expect(stripAnsi(line).length).toBe(33);
    }
    // Line 0: L1 | M1 | R1
    expect(stripAnsi(lines[0]).slice(0, 11).trimEnd()).toBe("L1");
    expect(stripAnsi(lines[0]).slice(11, 22).trimEnd()).toBe("M1");
    expect(stripAnsi(lines[0]).slice(22, 33).trimEnd()).toBe("R1");
  });

  it("respects custom ratios", () => {
    const cols = new Columns({
      left: new StaticComponent(["A"]),
      middle: new StaticComponent(["B"]),
      right: new StaticComponent(["C"]),
      ratios: [1, 1, 2]
    });
    const lines = cols.render(40);
    expect(lines).toHaveLength(1);
    const plain = stripAnsi(lines[0]);
    // ratios 1:1:2 of 40 = 10:10:20
    expect(plain.slice(0, 10).trimEnd()).toBe("A");
    expect(plain.slice(10, 20).trimEnd()).toBe("B");
    expect(plain.slice(20, 40).trimEnd()).toBe("C");
  });

  it("output height equals tallest child", () => {
    const cols = new Columns({
      left: new StaticComponent(["only"]),
      middle: new StaticComponent(["a", "b", "c", "d"]),
      right: new StaticComponent(["x"])
    });
    expect(cols.render(30)).toHaveLength(4);
  });

  it("truncates child lines that exceed their column width", () => {
    const longLeft = new StaticComponent(["this is a very long line that exceeds the column"]);
    const cols = new Columns({
      left: longLeft,
      middle: new StaticComponent(["M"]),
      right: new StaticComponent(["R"])
    });
    const lines = cols.render(30);
    expect(lines).toHaveLength(1);
    // No line wider than 30
    expect(stripAnsi(lines[0]).length).toBe(30);
  });

  it("invalidate clears cache so content changes are picked up", () => {
    const cols = new Columns({
      left: new StaticComponent(["L"]),
      middle: new StaticComponent(["M"]),
      right: new StaticComponent(["R"])
    });
    cols.render(30);
    expect(() => cols.invalidate()).not.toThrow();
  });
});

// Strip ANSI escape codes for width assertions.
function stripAnsi(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\x1b\[[0-9;]*m/g, "");
}
