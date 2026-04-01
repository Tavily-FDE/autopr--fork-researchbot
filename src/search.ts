import { tavily } from "@tavily/core";
import { config } from "./config.js";
import type { SearchResult } from "./types.js";

export interface SearchProvider {
  search(query: string, count: number): Promise<SearchResult[]>;
}

export class BraveSearchProvider implements SearchProvider {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? config.braveSearchApiKey;
    if (!this.apiKey) {
      throw new Error("BRAVE_SEARCH_API_KEY is required");
    }
  }

  async search(query: string, count: number): Promise<SearchResult[]> {
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", query);
    url.searchParams.set("count", String(count));

    const maxRetries = 2;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const response = await fetch(url.toString(), {
        headers: {
          Accept: "application/json",
          "X-Subscription-Token": this.apiKey,
        },
      });

      if (response.ok) {
        const data = (await response.json()) as {
          web?: { results?: Array<{ title: string; url: string; description: string }> };
        };

        return (data.web?.results ?? []).map((r) => ({
          title: r.title,
          url: r.url,
          snippet: r.description,
        }));
      }

      if (response.status === 429 && attempt < maxRetries) {
        const backoffMs = 1000 * (attempt + 1);
        console.warn(`[search] Rate limited, retrying in ${backoffMs}ms (attempt ${attempt + 1}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }

      lastError = new Error(`Brave Search API error: ${response.status} ${response.statusText}`);
    }

    throw lastError ?? new Error("Brave Search API error: unknown");
  }
}

export class TavilySearchProvider implements SearchProvider {
  private client: ReturnType<typeof tavily>;

  constructor(apiKey?: string) {
    const key = apiKey ?? config.tavilyApiKey;
    if (!key) {
      throw new Error("TAVILY_API_KEY is required");
    }
    this.client = tavily({ apiKey: key });
  }

  async search(query: string, count: number): Promise<SearchResult[]> {
    const response = await this.client.search(query, {
      maxResults: count,
    });

    return (response.results ?? []).map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.content,
    }));
  }
}

let defaultProvider: SearchProvider | null = null;

export function getSearchProvider(): SearchProvider {
  if (!defaultProvider) {
    const provider = config.searchProvider;
    if (provider === "tavily" || (!config.braveSearchApiKey && config.tavilyApiKey)) {
      defaultProvider = new TavilySearchProvider();
    } else {
      defaultProvider = new BraveSearchProvider();
    }
  }
  return defaultProvider;
}

export function setSearchProvider(provider: SearchProvider): void {
  defaultProvider = provider;
}

export function resetSearchProvider(): void {
  defaultProvider = null;
}
