import { config } from "./config.js";
import { planQueries } from "./planner.js";
import { getSearchProvider } from "./search.js";
import { extractSources } from "./extractor.js";
import { synthesize } from "./synthesizer.js";
import { formatReport } from "./report.js";
import type { ResearchRequest, PipelineResult, SearchResult } from "./types.js";

/**
 * Run the full research pipeline: plan queries → search → extract → synthesize → format.
 */
export async function runPipeline(request: ResearchRequest): Promise<PipelineResult> {
  const maxSources = request.maxSources ?? config.defaults.maxSources;
  const maxQueries = request.maxQueries ?? config.defaults.maxQueries;

  // 1. Plan search queries
  console.log(`[pipeline] Planning queries for: ${request.topic}`);
  const queries = await planQueries(request.topic, maxQueries);
  console.log(`[pipeline] Generated ${queries.length} search queries`);

  // 2. Execute searches
  const provider = getSearchProvider();
  const allResults: SearchResult[] = [];
  const seen = new Set<string>();

  for (const q of queries) {
    console.log(`[pipeline] Searching: ${q.query}`);
    try {
      const results = await provider.search(q.query, maxSources);
      for (const r of results) {
        if (!seen.has(r.url)) {
          seen.add(r.url);
          allResults.push(r);
        }
      }
    } catch (err) {
      console.error(`[pipeline] Search failed for "${q.query}":`, err);
    }
  }
  console.log(`[pipeline] Found ${allResults.length} unique results`);

  // 3. Extract source content
  console.log("[pipeline] Extracting sources...");
  const sources = await extractSources(allResults, maxSources);
  console.log(`[pipeline] Extracted ${sources.length} sources`);

  if (sources.length === 0) {
    throw new Error("No sources could be extracted. Check search API key and network connectivity.");
  }

  // 4. Synthesize report
  console.log("[pipeline] Synthesizing report...");
  const report = await synthesize(request.topic, sources);

  // 5. Format
  const markdown = formatReport(report);

  return {
    report,
    markdown,
    queriesUsed: queries,
    sourcesUsed: sources,
  };
}
