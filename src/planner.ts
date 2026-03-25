import Anthropic from "@anthropic-ai/sdk";
import type { SearchQuery } from "./types.js";

const SYSTEM_PROMPT = `You are a research assistant. Given a topic or question, generate targeted search queries that will help gather comprehensive information.

For each query, provide:
- query: the search string to use
- rationale: brief explanation of why this query helps answer the topic

Output ONLY valid JSON in this exact structure:
{
  "queries": [
    { "query": "...", "rationale": "..." }
  ]
}

Do not include markdown fences. Output only the JSON object.`;

let defaultClient: Anthropic | null = null;

function getClient(): Anthropic {
  if (!defaultClient) {
    defaultClient = new Anthropic();
  }
  return defaultClient;
}

export function setClient(client: Anthropic | null): void {
  defaultClient = client;
}

export async function planQueries(
  topic: string,
  maxQueries: number
): Promise<SearchQuery[]> {
  const message = await getClient().messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Generate up to ${maxQueries} search queries for this research topic:\n\n${topic}`,
      },
    ],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const parsed = JSON.parse(raw) as { queries?: SearchQuery[] };
    return (parsed.queries ?? []).slice(0, maxQueries);
  } catch {
    console.error("[planner] Failed to parse query plan:", raw.slice(0, 200));
    return [{ query: topic, rationale: "Fallback: using original topic as search query" }];
  }
}
