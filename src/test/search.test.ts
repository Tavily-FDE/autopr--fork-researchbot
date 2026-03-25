import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { BraveSearchProvider, setSearchProvider } from "../search.js";

describe("BraveSearchProvider", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restoreAll();
  });

  it("throws if no API key is provided", () => {
    assert.throws(
      () => new BraveSearchProvider(""),
      /BRAVE_SEARCH_API_KEY is required/
    );
  });

  it("parses search results correctly", async () => {
    const mockResponse = {
      web: {
        results: [
          { title: "Result 1", url: "https://example.com/1", description: "Snippet 1" },
          { title: "Result 2", url: "https://example.com/2", description: "Snippet 2" },
        ],
      },
    };

    globalThis.fetch = mock.fn(async () => ({
      ok: true,
      json: async () => mockResponse,
    })) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("test-api-key");
    const results = await provider.search("test query", 5);

    assert.equal(results.length, 2);
    assert.equal(results[0].title, "Result 1");
    assert.equal(results[0].url, "https://example.com/1");
    assert.equal(results[0].snippet, "Snippet 1");
    assert.equal(results[1].title, "Result 2");
  });

  it("sends correct headers and query params", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};

    globalThis.fetch = mock.fn(async (url: string | URL, init?: RequestInit) => {
      capturedUrl = url.toString();
      capturedHeaders = Object.fromEntries(
        Object.entries(init?.headers ?? {})
      );
      return {
        ok: true,
        json: async () => ({ web: { results: [] } }),
      };
    }) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("my-key");
    await provider.search("quantum computing", 3);

    assert.ok(capturedUrl.includes("api.search.brave.com"));
    assert.ok(capturedUrl.includes("q=quantum+computing"));
    assert.ok(capturedUrl.includes("count=3"));
    assert.equal(capturedHeaders["X-Subscription-Token"], "my-key");
    assert.equal(capturedHeaders["Accept"], "application/json");
  });

  it("throws on non-OK non-retryable response", async () => {
    globalThis.fetch = mock.fn(async () => ({
      ok: false,
      status: 400,
      statusText: "Bad Request",
    })) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("test-key");
    await assert.rejects(
      () => provider.search("test", 5),
      /Brave Search API error: 400 Bad Request/
    );
  });

  it("retries on 429 then succeeds", async () => {
    let callCount = 0;
    globalThis.fetch = mock.fn(async () => {
      callCount++;
      if (callCount === 1) {
        return { ok: false, status: 429, statusText: "Too Many Requests" };
      }
      return {
        ok: true,
        json: async () => ({
          web: { results: [{ title: "OK", url: "https://ok.com", description: "ok" }] },
        }),
      };
    }) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("test-key");
    const results = await provider.search("test", 5);
    assert.equal(callCount, 2);
    assert.equal(results.length, 1);
    assert.equal(results[0].title, "OK");
  });

  it("handles empty web results", async () => {
    globalThis.fetch = mock.fn(async () => ({
      ok: true,
      json: async () => ({ web: {} }),
    })) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("test-key");
    const results = await provider.search("test", 5);
    assert.equal(results.length, 0);
  });

  it("handles missing web field", async () => {
    globalThis.fetch = mock.fn(async () => ({
      ok: true,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const provider = new BraveSearchProvider("test-key");
    const results = await provider.search("test", 5);
    assert.equal(results.length, 0);
  });
});
