import { describe, expect, it } from "vitest";
import { createRunId } from "../../src/domain/run-id.js";

describe("createRunId", () => {
  it("uses an ISO timestamp and sanitized label", () => {
    const id = createRunId(
      new Date("2026-06-15T10:30:22.000Z"),
      "Login Flow!"
    );

    expect(id).toBe("2026-06-15T10-30-22-000Z-login-flow");
  });

  it("returns only the timestamp when the label sanitizes to empty", () => {
    const id = createRunId(new Date("2026-06-15T10:30:22.000Z"), "!!!");

    expect(id).toBe("2026-06-15T10-30-22-000Z");
  });

  it("trims edge hyphens after truncating the sanitized label", () => {
    const id = createRunId(
      new Date("2026-06-15T10:30:22.000Z"),
      `${"a".repeat(39)} b`
    );

    expect(id).toBe(`2026-06-15T10-30-22-000Z-${"a".repeat(39)}`);
  });

  it("keeps ASCII-only slug behavior for non-ASCII labels", () => {
    const id = createRunId(
      new Date("2026-06-15T10:30:22.000Z"),
      "\u767b\u5f55\u6d41\u7a0b"
    );

    expect(id).toBe("2026-06-15T10-30-22-000Z");
  });
});
