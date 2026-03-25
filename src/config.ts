export const config = {
  port: parseInt(process.env.PORT ?? "3000", 10),
  braveSearchApiKey: process.env.BRAVE_SEARCH_API_KEY ?? "",
  maxSourceTokens: parseInt(process.env.MAX_SOURCE_TOKENS ?? "4000", 10),
  defaults: {
    maxSources: 5,
    maxQueries: 3,
  },
} as const;
