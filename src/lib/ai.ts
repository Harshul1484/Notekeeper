import { aiEnabled, useSettings } from "./settings";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class AIDisabledError extends Error {
  constructor() {
    super("Enable AI in Settings → Bring your own AI to use this feature.");
    this.name = "AIDisabledError";
  }
}

export const aiAvailable = () => aiEnabled(useSettings.getState());

/**
 * Streams an OpenAI-compatible chat completion from the configured endpoint.
 * Resolves with the full reply; `onToken` receives each delta as it arrives.
 */
export async function streamChat(messages: ChatMessage[], onToken?: (delta: string, soFar: string) => void, signal?: AbortSignal): Promise<string> {
  const s = useSettings.getState();
  if (!aiEnabled(s)) throw new AIDisabledError();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (s.aiApiKey) headers.Authorization = `Bearer ${s.aiApiKey}`;
  const res = await fetch(s.localAIEndpoint, {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ model: s.localAIModel, messages, stream: true }),
  });
  if (!res.ok || !res.body) throw new Error(`AI request failed (${res.status} ${res.statusText})`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const delta of parseSSELines(lines)) {
      text += delta;
      onToken?.(delta, text);
    }
  }
  for (const delta of parseSSELines([buffer])) {
    text += delta;
    onToken?.(delta, text);
  }
  return text;
}

/** Content deltas from `data:` lines of an OpenAI-style stream (ignores `[DONE]` and blanks). */
export function parseSSELines(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const json = JSON.parse(payload);
      const delta = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.message?.content ?? json.message?.content ?? "";
      if (delta) out.push(delta);
    } catch {
      /* partial JSON: wait for more */
    }
  }
  return out;
}

/** Non-streaming convenience for short jobs (summaries, titles). */
export const chat = (messages: ChatMessage[], signal?: AbortSignal) => streamChat(messages, undefined, signal);
