import Anthropic from "@anthropic-ai/sdk";
import type { ExtractedSource, ResearchReport } from "./types.js";

const SYSTEM_PROMPT = `You are a research analyst. Given a set of source materials about a topic, synthesize them into a structured research report.

Your report must include:
- title: a clear, descriptive title for the report
- summary: 2-3 sentence executive summary of key findings
- sections: array of report sections, each with a heading and markdown content
- citations: array of sources used, each with index (1-based), url, title, and accessDate

Use numbered citations [1], [2], etc. in the section content to reference sources. Every factual claim should cite its source.

Output ONLY valid JSON in this exact structure:
{
  "title": "...",
  "summary": "...",
  "sections": [
    { "heading": "...", "content": "..." }
  ],
  "citations": [
    { "index": 1, "url": "...", "title": "...", "accessDate": "..." }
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

function buildSourceContext(sources: ExtractedSource[]): string {
  return sources
    .map(
      (s, i) =>
        `--- Source ${i + 1}: ${s.title} ---\nURL: ${s.url}\nFetched: ${s.fetchedAt}\n\n${s.content}\n`
    )
    .join("\n\n");
}

export async function synthesize(
  topic: string,
  sources: ExtractedSource[]
): Promise<ResearchReport> {
  const sourceContext = buildSourceContext(sources);

  const message = await getClient().messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: `Research topic: ${topic}\n\nSources:\n\n${sourceContext}`,
      },
    ],
  });

  const raw = message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const parsed = JSON.parse(raw) as Omit<ResearchReport, "generatedAt">;
    return {
      ...parsed,
      generatedAt: new Date().toISOString(),
    };
  } catch {
    console.error("[synthesizer] Failed to parse synthesis:", raw.slice(0, 200));
    return {
      title: `Research: ${topic}`,
      summary: "Synthesis failed — raw source data was collected but could not be structured.",
      sections: [{ heading: "Raw Sources", content: sourceContext.slice(0, 2000) }],
      citations: sources.map((s, i) => ({
        index: i + 1,
        url: s.url,
        title: s.title,
        accessDate: s.fetchedAt,
      })),
      generatedAt: new Date().toISOString(),
    };
  }
}
