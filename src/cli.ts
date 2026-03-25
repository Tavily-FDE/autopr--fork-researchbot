#!/usr/bin/env node

import { program } from "commander";
import { writeFileSync } from "node:fs";
import { runPipeline } from "./pipeline.js";

program
  .name("researchbot")
  .description("AI-powered research assistant")
  .version("0.1.0")
  .argument("<topic>", "Research topic or question")
  .option("-s, --max-sources <n>", "Maximum number of sources to use", "5")
  .option("-q, --max-queries <n>", "Maximum number of search queries", "3")
  .option("-o, --output <path>", "Write report to file instead of stdout")
  .action(async (topic: string, opts: { maxSources: string; maxQueries: string; output?: string }) => {
    try {
      const result = await runPipeline({
        topic,
        maxSources: parseInt(opts.maxSources, 10),
        maxQueries: parseInt(opts.maxQueries, 10),
      });

      if (opts.output) {
        writeFileSync(opts.output, result.markdown, "utf-8");
        console.log(`Report written to ${opts.output}`);
      } else {
        console.log(result.markdown);
      }
    } catch (err) {
      console.error("Research failed:", err);
      process.exit(1);
    }
  });

program.parse();
