import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { runPipeline } from "../pipeline.js";
import { setClient as setPlannerClient } from "../planner.js";
import { setClient as setSynthesizerClient } from "../synthesizer.js";
import { setSearchProvider } from "../search.js";
import type { SearchProvider } from "../search.js";
import type { SearchResult } from "../types.js";

// Planner mock: returns canned queries
function makePlannerClient(queries: Array<{ query: string; rationale: string }>): Anthropic {
  return {
    messages: {
      create: async () => ({
        id: "msg_plan",
        type: "message" as const,
        role: "assistant" as const,
        model: "claude-haiku-4-5-20251001",
        content: [{ type: "text" as const, text: JSON.stringify({ queries }), citations: null }],
        stop_reason: "end_turn" as const,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      }),
    },
  } as unknown as Anthropic;
}

// Synthesizer mock: returns canned report
function makeSynthesizerClient(): Anthropic {
  return {
    messages: {
      create: async () => ({
        id: "msg_synth",
        type: "message" as const,
        role: "assistant" as const,
        model: "claude-sonnet-4-6",
        content: [{
          type: "text" as const,
          citations: null,
          text: JSON.stringify({
            title: "Test Report",
            summary: "Summary of findings.",
            sections: [{ heading: "Overview", content: "Key findings [1]." }],
            citations: [{ index: 1, url: "https://example.com/page", title: "Example", accessDate: "2026-03-25" }],
          }),
        }],
        stop_reason: "end_turn" as const,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      }),
    },
  } as unknown as Anthropic;
}

// Mock search provider
function makeMockSearchProvider(results: SearchResult[]): SearchProvider {
  return {
    search: async () => results,
  };
}

// Mock fetch for extractor
function mockFetchForExtractor(): void {
  globalThis.fetch = mock.fn(async (url: string | URL) => ({
    ok: true,
    headers: new Headers({ "content-type": "text/html" }),
    text: async () => `<html><body><p>Content from ${url}</p></body></html>`,
  })) as unknown as typeof fetch;
}

const originalFetch = globalThis.fetch;

describe("runPipeline", () => {
  afterEach(() => {
    setPlannerClient(null);
    setSynthesizerClient(null);
    setSearchProvider(null as unknown as import("../search.js").SearchProvider);
    globalThis.fetch = originalFetch;
    mock.restoreAll();
  });

  it("runs end-to-end with mocked dependencies", async () => {
    setPlannerClient(makePlannerClient([
      { query: "test query 1", rationale: "r1" },
    ]));
    setSynthesizerClient(makeSynthesizerClient());
    setSearchProvider(makeMockSearchProvider([
      { title: "Example Page", url: "https://example.com/page", snippet: "A test page." },
    ]));
    mockFetchForExtractor();

    const result = await runPipeline({ topic: "test topic" });

    assert.equal(result.report.title, "Test Report");
    assert.equal(result.queriesUsed.length, 1);
    assert.equal(result.sourcesUsed.length, 1);
    assert.ok(result.markdown.includes("# Test Report"));
  });

  it("deduplicates URLs across queries", async () => {
    setPlannerClient(makePlannerClient([
      { query: "query 1", rationale: "r1" },
      { query: "query 2", rationale: "r2" },
    ]));
    setSynthesizerClient(makeSynthesizerClient());

    // Both queries return the same URL
    let callCount = 0;
    setSearchProvider({
      search: async () => {
        callCount++;
        return [
          { title: "Same Page", url: "https://example.com/same", snippet: "Same." },
          { title: `Unique ${callCount}`, url: `https://example.com/unique-${callCount}`, snippet: "Unique." },
        ];
      },
    });
    mockFetchForExtractor();

    const result = await runPipeline({ topic: "dedup test" });

    // Should have 3 unique URLs, not 4
    assert.equal(result.queriesUsed.length, 2);
    assert.ok(result.sourcesUsed.length <= 3);
  });

  it("throws when no sources can be extracted", async () => {
    setPlannerClient(makePlannerClient([
      { query: "test", rationale: "r" },
    ]));
    setSearchProvider(makeMockSearchProvider([
      { title: "Bad Page", url: "https://example.com/bad", snippet: "Bad." },
    ]));

    // Fetch returns non-HTML content type
    globalThis.fetch = mock.fn(async () => ({
      ok: true,
      headers: new Headers({ "content-type": "application/pdf" }),
      text: async () => "binary data",
    })) as unknown as typeof fetch;

    await assert.rejects(
      () => runPipeline({ topic: "no sources" }),
      /No sources could be extracted/
    );
  });

  it("respects maxSources and maxQueries options", async () => {
    let plannerMaxQueries = 0;
    const plannerClient = {
      messages: {
        create: async (params: { messages: Array<{ content: string }> }) => {
          const match = params.messages[0].content.match(/up to (\d+)/);
          plannerMaxQueries = match ? parseInt(match[1], 10) : 0;
          return {
            id: "msg_plan",
            type: "message" as const,
            role: "assistant" as const,
            model: "claude-haiku-4-5-20251001",
            content: [{
              type: "text" as const,
              citations: null,
              text: JSON.stringify({ queries: [{ query: "q", rationale: "r" }] }),
            }],
            stop_reason: "end_turn" as const,
            stop_sequence: null,
            usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
          };
        },
      },
    } as unknown as Anthropic;

    setPlannerClient(plannerClient);
    setSynthesizerClient(makeSynthesizerClient());
    setSearchProvider(makeMockSearchProvider([
      { title: "P1", url: "https://example.com/1", snippet: "s1" },
      { title: "P2", url: "https://example.com/2", snippet: "s2" },
      { title: "P3", url: "https://example.com/3", snippet: "s3" },
    ]));
    mockFetchForExtractor();

    const result = await runPipeline({
      topic: "test",
      maxSources: 2,
      maxQueries: 7,
    });

    assert.equal(plannerMaxQueries, 7);
    assert.ok(result.sourcesUsed.length <= 2);
  });
});
