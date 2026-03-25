import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { htmlToText, truncateToTokenBudget } from "../extractor.js";

describe("htmlToText", () => {
  it("strips HTML tags", () => {
    const result = htmlToText("<p>Hello <b>world</b></p>");
    assert.equal(result, "Hello world");
  });

  it("removes script and style elements", () => {
    const html = '<div>Content</div><script>alert("x")</script><style>.x{}</style><p>More</p>';
    const result = htmlToText(html);
    assert.ok(!result.includes("alert"));
    assert.ok(!result.includes(".x{}"));
    assert.ok(result.includes("Content"));
    assert.ok(result.includes("More"));
  });

  it("removes nav, footer, and header elements", () => {
    const html = "<nav>Nav</nav><main>Main content</main><footer>Footer</footer>";
    const result = htmlToText(html);
    assert.ok(!result.includes("Nav"));
    assert.ok(!result.includes("Footer"));
    assert.ok(result.includes("Main content"));
  });

  it("decodes HTML entities", () => {
    const result = htmlToText("&amp; &lt; &gt; &quot; &#39;");
    assert.equal(result, '& < > " \'');
  });

  it("collapses whitespace", () => {
    const result = htmlToText("<p>Hello</p>   \n\n   <p>World</p>");
    assert.equal(result, "Hello World");
  });
});

describe("truncateToTokenBudget", () => {
  it("returns short text unchanged", () => {
    const text = "short text";
    assert.equal(truncateToTokenBudget(text, 100), text);
  });

  it("truncates long text", () => {
    const text = "a".repeat(5000);
    const result = truncateToTokenBudget(text, 100); // 100 tokens ≈ 400 chars
    assert.ok(result.length < 5000);
    assert.ok(result.endsWith("[... truncated]"));
  });
});
