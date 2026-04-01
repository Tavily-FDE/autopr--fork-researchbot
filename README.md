# ResearchBot

AI-powered research assistant that searches the web and generates structured reports with citations.

## Setup

```bash
npm install
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `SEARCH_PROVIDER` | No | Search provider to use: `brave` (default) or `tavily` |
| `BRAVE_SEARCH_API_KEY` | Yes (if using Brave) | Brave Search API key |
| `TAVILY_API_KEY` | Yes (if using Tavily) | Tavily Search API key |
| `PORT` | No | Server port (default 3000) |
| `MAX_SOURCE_TOKENS` | No | Max tokens per source (default 4000) |

## Usage

### CLI

```bash
# Basic research
npx tsx src/cli.ts "What are the latest advances in quantum computing?"

# With options
npx tsx src/cli.ts "topic" --max-sources 8 --max-queries 5 --output report.md
```

### API Server

```bash
# Development
npm run dev

# Production
npm run build && npm start
```

#### Endpoints

- `GET /health` — health check
- `POST /research` — run research pipeline

```bash
curl -X POST http://localhost:3000/research \
  -H "Content-Type: application/json" \
  -d '{"topic": "What are the latest advances in quantum computing?", "maxSources": 5}'
```

## Development

```bash
npm run typecheck    # Type checking
npm test             # Run tests
npm run dev          # Dev server with watch
```

## Architecture

The pipeline flows through these stages:

1. **Query Planning** — Claude decomposes the topic into targeted search queries
2. **Web Search** — Configurable search provider (Brave Search or Tavily) fetches results for each query
3. **Source Extraction** — Top URLs are fetched and text is extracted
4. **Synthesis** — Claude synthesizes sources into a structured report
5. **Report Output** — Formatted markdown with sections and citations
