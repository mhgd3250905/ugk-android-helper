import { describe, expect, it } from "vitest";
import { MainAgentPlanner, buildPlanningPrompt, parsePlanJson, type PlanningClient } from "../../src/agent/main-agent-planner.js";

function fakeClient(reply: string): PlanningClient {
  return {
    async prompt(_text: string): Promise<string> {
      return reply;
    }
  };
}

describe("buildPlanningPrompt", () => {
  it("asks for a JSON plan and echoes the requirement", () => {
    const prompt = buildPlanningPrompt("verify the login button is enabled");
    expect(prompt).toContain("verification plan");
    expect(prompt).toContain("JSON");
    expect(prompt).toContain("verify the login button is enabled");
  });
});

describe("parsePlanJson", () => {
  it("parses a clean steps array into pending ActionSteps", () => {
    const json = JSON.stringify({
      steps: [
        {
          title: "Open app",
          goal: "App is on the home screen",
          action: "launch_app",
          tools: ["launch_app"],
          expectedEvidence: ["screenshot", "activity"],
          passCriteria: ["home activity is visible"]
        },
        {
          title: "Find login button",
          goal: "Login button is present and enabled",
          action: "dump_ui_hierarchy",
          tools: ["dump_ui_hierarchy"],
          expectedEvidence: ["ui_xml"],
          passCriteria: ["login button enabled=true"]
        }
      ]
    });
    const steps = parsePlanJson(json);
    expect(steps).toHaveLength(2);
    expect(steps[0].id).toBe("step-001");
    expect(steps[0].status).toBe("pending");
    expect(steps[0].title).toBe("Open app");
    expect(steps[0].goal).toBe("App is on the home screen");
    expect(steps[0].tools).toEqual(["launch_app"]);
    expect(steps[1].id).toBe("step-002");
  });

  it("extracts JSON embedded in prose and code fences", () => {
    const raw = "Here is the plan:\n```json\n" + JSON.stringify({ steps: [{ title: "T", goal: "G", action: "a", tools: [], expectedEvidence: [], passCriteria: [] }] }) + "\n```";
    const steps = parsePlanJson(raw);
    expect(steps).toHaveLength(1);
    expect(steps[0].title).toBe("T");
  });

  it("coerces missing optional fields to safe defaults", () => {
    const steps = parsePlanJson(JSON.stringify({ steps: [{ title: "Only title" }] }));
    expect(steps).toHaveLength(1);
    expect(steps[0].goal).toBe("Only title");
    expect(steps[0].tools).toEqual([]);
    expect(steps[0].passCriteria).toEqual([]);
    expect(steps[0].expectedEvidence).toEqual([]);
  });

  it("returns a single unknown step when no steps array is present", () => {
    const steps = parsePlanJson('{"note": "could not plan"}');
    expect(steps).toHaveLength(1);
    expect(steps[0].status).toBe("pending");
    expect(steps[0].title.toLowerCase()).toContain("plan");
  });

  it("throws on output that has no JSON object at all", () => {
    expect(() => parsePlanJson("I cannot help with that.")).toThrow(/JSON/);
  });
});

describe("MainAgentPlanner", () => {
  it("plans via the injected client and returns pending steps", async () => {
    const planner = new MainAgentPlanner(
      fakeClient(JSON.stringify({ steps: [{ title: "A", goal: "A", action: "observe", tools: ["capture_screen"], expectedEvidence: ["screenshot"], passCriteria: ["A"] }] }))
    );
    const steps = await planner.plan("do A");
    expect(steps).toHaveLength(1);
    expect(steps[0].status).toBe("pending");
    expect(steps[0].tools).toEqual(["capture_screen"]);
  });

  it("passes the requirement through buildPlanningPrompt", async () => {
    let captured = "";
    const client: PlanningClient = {
      async prompt(text: string) {
        captured = text;
        return JSON.stringify({ steps: [] });
      }
    };
    await new MainAgentPlanner(client).plan("my requirement");
    expect(captured).toContain("my requirement");
  });

  it("returns a fallback plan when the agent returns no steps", async () => {
    const planner = new MainAgentPlanner(fakeClient(JSON.stringify({ steps: [] })));
    const steps = await planner.plan("whatever");
    expect(steps.length).toBeGreaterThanOrEqual(1);
    expect(steps[0].status).toBe("pending");
  });
});
