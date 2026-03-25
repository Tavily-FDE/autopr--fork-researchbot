import { config } from "./config.js";
import type { ExtractedSource, SearchResult } from "./types.js";

/**
 * Strip HTML tags and collapse whitespace to extract readable text.
 */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Truncate text to approximately maxTokens (rough estimate: 1 token ≈ 4 chars).
 */
export function truncateToTokenBudget(text: string, maxTokens: number): string {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;
  return text.slice(0, maxChars) + "\n\n[... truncated]";
}

/**
 * Fetch a URL and extract its text content.
 */
export async function extractSource(result: SearchResult): Promise<ExtractedSource | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(result.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ResearchBot/0.1 (research assistant)",
      },
    });
    clearTimeout(timeout);

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      return null;
    }

    const html = await response.text();
    const text = htmlToText(html);
    const content = truncateToTokenBudget(text, config.maxSourceTokens);

    return {
      url: result.url,
      title: result.title,
      content,
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error(`[extractor] Failed to fetch ${result.url}:`, err);
    return null;
  }
}

/**
 * Extract text from multiple search results, returning successfully fetched sources.
 */
export async function extractSources(
  results: SearchResult[],
  maxSources: number
): Promise<ExtractedSource[]> {
  const fetches = results.slice(0, maxSources + 2).map(extractSource);
  const settled = await Promise.allSettled(fetches);

  const sources: ExtractedSource[] = [];
  for (const result of settled) {
    if (result.status === "fulfilled" && result.value) {
      sources.push(result.value);
      if (sources.length >= maxSources) break;
    }
  }

  return sources;
}
