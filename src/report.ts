import type { ResearchReport } from "./types.js";

/**
 * Format a ResearchReport into clean markdown output.
 */
export function formatReport(report: ResearchReport): string {
  const lines: string[] = [];

  lines.push(`# ${report.title}`);
  lines.push("");
  lines.push(`*Generated: ${report.generatedAt}*`);
  lines.push("");

  lines.push("## Executive Summary");
  lines.push("");
  lines.push(report.summary);
  lines.push("");

  for (const section of report.sections) {
    lines.push(`## ${section.heading}`);
    lines.push("");
    lines.push(section.content);
    lines.push("");
  }

  if (report.citations.length > 0) {
    lines.push("## Sources");
    lines.push("");
    for (const cite of report.citations) {
      lines.push(`${cite.index}. [${cite.title}](${cite.url}) — accessed ${cite.accessDate}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
