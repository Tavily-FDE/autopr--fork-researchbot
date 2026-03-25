import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { planQueries } from "../planner.js";
import { setClient } from "../planner.js";

function makeMockClient(responseText: string): Anthropic {
  return {
    messages: {
      create: async () => ({
        id: "msg_test",
        type: "message" as const,
        role: "assistant" as const,
        model: "claude-haiku-4-5-20251001",
        content: [{ type: "text" as const, text: responseText, citations: null }],
        stop_reason: "end_turn" as const,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      }),
    },
  } as unknown as Anthropic;
}

describe("planQueries", () => {
  afterEach(() => {
    setClient(null);
  });

  it("parses valid query plan from Claude", async () => {
    const json = JSON.stringify({
      queries: [
        { query: "quantum computing 2026", rationale: "Recent advances" },
        { query: "quantum error correction", rationale: "Key challenge" },
      ],
    });
    setClient(makeMockClient(json));

    const result = await planQueries("quantum computing", 3);
    assert.equal(result.length, 2);
    assert.equal(result[0].query, "quantum computing 2026");
    assert.equal(result[1].rationale, "Key challenge");
  });

  it("respects maxQueries limit", async () => {
    const json = JSON.stringify({
      queries: [
        { query: "q1", rationale: "r1" },
        { query: "q2", rationale: "r2" },
        { query: "q3", rationale: "r3" },
        { query: "q4", rationale: "r4" },
      ],
    });
    setClient(makeMockClient(json));

    const result = await planQueries("topic", 2);
    assert.equal(result.length, 2);
  });

  it("falls back to original topic on invalid JSON", async () => {
    setClient(makeMockClient("this is not json"));

    const result = await planQueries("my research topic", 3);
    assert.equal(result.length, 1);
    assert.equal(result[0].query, "my research topic");
    assert.ok(result[0].rationale.includes("Fallback"));
  });

  it("handles empty queries array", async () => {
    setClient(makeMockClient(JSON.stringify({ queries: [] })));

    const result = await planQueries("topic", 3);
    assert.equal(result.length, 0);
  });

  it("handles missing queries field", async () => {
    setClient(makeMockClient(JSON.stringify({ other: "data" })));

    const result = await planQueries("topic", 3);
    assert.equal(result.length, 0);
  });
});
