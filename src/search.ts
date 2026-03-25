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

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "X-Subscription-Token": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Brave Search API error: ${response.status} ${response.statusText}`);
    }

    const data = (await response.json()) as {
      web?: { results?: Array<{ title: string; url: string; description: string }> };
    };

    return (data.web?.results ?? []).map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.description,
    }));
  }
}

let defaultProvider: SearchProvider | null = null;

export function getSearchProvider(): SearchProvider {
  if (!defaultProvider) {
    defaultProvider = new BraveSearchProvider();
  }
  return defaultProvider;
}

export function setSearchProvider(provider: SearchProvider): void {
  defaultProvider = provider;
}
