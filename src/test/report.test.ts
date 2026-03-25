import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatReport } from "../report.js";
import type { ResearchReport } from "../types.js";

describe("formatReport", () => {
  it("formats a complete report with citations", () => {
    const report: ResearchReport = {
      title: "Test Report",
      summary: "This is a test summary.",
      sections: [
        { heading: "Introduction", content: "Some intro text [1]." },
        { heading: "Findings", content: "Key finding here [2]." },
      ],
      citations: [
        { index: 1, url: "https://example.com/a", title: "Source A", accessDate: "2026-03-25" },
        { index: 2, url: "https://example.com/b", title: "Source B", accessDate: "2026-03-25" },
      ],
      generatedAt: "2026-03-25T12:00:00.000Z",
    };

    const md = formatReport(report);

    assert.ok(md.includes("# Test Report"));
    assert.ok(md.includes("## Executive Summary"));
    assert.ok(md.includes("This is a test summary."));
    assert.ok(md.includes("## Introduction"));
    assert.ok(md.includes("## Findings"));
    assert.ok(md.includes("## Sources"));
    assert.ok(md.includes("[Source A](https://example.com/a)"));
    assert.ok(md.includes("[Source B](https://example.com/b)"));
  });

  it("handles report with no citations", () => {
    const report: ResearchReport = {
      title: "Empty Report",
      summary: "No sources found.",
      sections: [{ heading: "Result", content: "No data available." }],
      citations: [],
      generatedAt: "2026-03-25T12:00:00.000Z",
    };

    const md = formatReport(report);

    assert.ok(md.includes("# Empty Report"));
    assert.ok(!md.includes("## Sources"));
  });
});
