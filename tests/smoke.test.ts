import { afterEach, describe, expect, it, vi } from "vitest";
import { createCli } from "../src/index.js";

describe("createCli", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates the ugk-android-helper command", () => {
    const cli = createCli();
    expect(cli.name()).toBe("ugk-android-helper");
  });

  it("prints the smoke-check output when run with --no-tui", async () => {
    const cli = createCli();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    await cli.parseAsync(["--no-tui", "."], { from: "user" });

    expect(log).toHaveBeenCalledWith("ugk-android-helper workspace=.");
  });
});
