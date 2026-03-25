export interface ResearchRequest {
  topic: string;
  maxSources?: number;
  maxQueries?: number;
  outputPath?: string;
}

export interface SearchQuery {
  query: string;
  rationale: string;
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface ExtractedSource {
  url: string;
  title: string;
  content: string;
  fetchedAt: string;
}

export interface ReportSection {
  heading: string;
  content: string;
}

export interface Citation {
  index: number;
  url: string;
  title: string;
  accessDate: string;
}

export interface ResearchReport {
  title: string;
  summary: string;
  sections: ReportSection[];
  citations: Citation[];
  generatedAt: string;
}

export interface PipelineResult {
  report: ResearchReport;
  markdown: string;
  queriesUsed: SearchQuery[];
  sourcesUsed: ExtractedSource[];
}
