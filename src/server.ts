import { Hono } from "hono";
import { z } from "zod";
import { config } from "./config.js";
import { runPipeline } from "./pipeline.js";

const app = new Hono();

const ResearchRequestSchema = z.object({
  topic: z.string().min(1, "topic is required"),
  maxSources: z.number().int().min(1).max(20).optional(),
  maxQueries: z.number().int().min(1).max(10).optional(),
});

app.get("/health", (c) => c.json({ status: "ok" }));

app.post("/research", async (c) => {
  const body = await c.req.json();
  const parsed = ResearchRequestSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: parsed.error.flatten() }, 400);
  }

  try {
    const result = await runPipeline(parsed.data);
    return c.json({
      report: result.report,
      markdown: result.markdown,
    });
  } catch (err) {
    console.error("[server] Research pipeline error:", err);
    return c.json({ error: "Research pipeline failed" }, 500);
  }
});

console.log(`ResearchBot API listening on port ${config.port}`);

export default {
  port: config.port,
  fetch: app.fetch,
};
