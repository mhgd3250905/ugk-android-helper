import { createAgentSession, type AgentSessionEvent } from "@earendil-works/pi-coding-agent";
import type { PiAgentClient } from "./pi-agent.js";

type CreateAgentSessionOptions = Parameters<typeof createAgentSession>[0];

/**
 * Wraps the pi-coding-agent SDK behind the narrow PiAgentClient boundary so the
 * Step Runner stays testable without a live agent session.
 *
 * Output is collected from agent events (text deltas / message content) and
 * falls back to session.getLastAssistantText() after the prompt resolves.
 */
export class PiSdkClient implements PiAgentClient {
  private readonly sessionOptions: CreateAgentSessionOptions;

  constructor(sessionOptions?: CreateAgentSessionOptions) {
    this.sessionOptions = sessionOptions ?? {};
  }

  async complete(prompt: string): Promise<string> {
    const { session } = await createAgentSession(this.sessionOptions);
    try {
      let streamed = "";
      const unsubscribe = session.subscribe((event: AgentSessionEvent) => {
        streamed += extractDelta(event) ?? "";
      });
      try {
        await session.prompt(prompt);
      } finally {
        unsubscribe();
      }
      const finalText = session.getLastAssistantText();
      return (finalText && finalText.length > 0 ? finalText : streamed).trim();
    } finally {
      session.dispose();
    }
  }
}

function extractDelta(event: AgentSessionEvent): string | undefined {
  const record = event as unknown as {
    delta?: string;
    text_delta?: string;
    text?: string;
    message?: { content?: string | Array<{ text?: string }> };
  };
  if (typeof record.text_delta === "string") return record.text_delta;
  if (typeof record.delta === "string") return record.delta;
  if (typeof record.text === "string") return record.text;
  const content = record.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("");
  }
  return undefined;
}
