import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { synthesize } from "../synthesizer.js";
import { setClient } from "../synthesizer.js";
import type { ExtractedSource } from "../types.js";

function makeMockClient(responseText: string): Anthropic {
  return {
    messages: {
      create: async () => ({
        id: "msg_test",
        type: "message" as const,
        role: "assistant" as const,
        model: "claude-sonnet-4-6",
        content: [{ type: "text" as const, text: responseText, citations: null }],
        stop_reason: "end_turn" as const,
        stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      }),
    },
  } as unknown as Anthropic;
}

const testSources: ExtractedSource[] = [
  {
    url: "https://example.com/a",
    title: "Source A",
    content: "Content about quantum computing advances.",
    fetchedAt: "2026-03-25T10:00:00.000Z",
  },
  {
    url: "https://example.com/b",
    title: "Source B",
    content: "Content about quantum error correction.",
    fetchedAt: "2026-03-25T10:01:00.000Z",
  },
];

describe("synthesize", () => {
  afterEach(() => {
    setClient(null);
  });

  it("parses valid synthesis response", async () => {
    const reportJson = JSON.stringify({
      title: "Quantum Computing Report",
      summary: "Key findings about quantum computing.",
      sections: [
        { heading: "Overview", content: "Quantum computing has advanced [1]." },
        { heading: "Error Correction", content: "New approaches to QEC [2]." },
      ],
      citations: [
        { index: 1, url: "https://example.com/a", title: "Source A", accessDate: "2026-03-25" },
        { index: 2, url: "https://example.com/b", title: "Source B", accessDate: "2026-03-25" },
      ],
    });

    setClient(makeMockClient(reportJson));

    const result = await synthesize("quantum computing", testSources);
    assert.equal(result.title, "Quantum Computing Report");
    assert.equal(result.sections.length, 2);
    assert.equal(result.citations.length, 2);
    assert.ok(result.generatedAt); // auto-added
  });

  it("falls back gracefully on invalid JSON", async () => {
    setClient(makeMockClient("not valid json at all"));

    const result = await synthesize("quantum computing", testSources);
    assert.equal(result.title, "Research: quantum computing");
    assert.ok(result.summary.includes("Synthesis failed"));
    assert.equal(result.sections.length, 1);
    assert.equal(result.sections[0].heading, "Raw Sources");
    assert.equal(result.citations.length, 2);
    assert.equal(result.citations[0].url, "https://example.com/a");
    assert.equal(result.citations[1].url, "https://example.com/b");
    assert.ok(result.generatedAt);
  });

  it("includes generatedAt timestamp", async () => {
    const reportJson = JSON.stringify({
      title: "Test",
      summary: "Test summary.",
      sections: [],
      citations: [],
    });
    setClient(makeMockClient(reportJson));

    const before = new Date().toISOString();
    const result = await synthesize("topic", []);
    const after = new Date().toISOString();

    assert.ok(result.generatedAt >= before);
    assert.ok(result.generatedAt <= after);
  });

  it("handles empty sources", async () => {
    setClient(makeMockClient("not json"));

    const result = await synthesize("topic", []);
    assert.equal(result.citations.length, 0);
    assert.equal(result.sections.length, 1);
  });
});
