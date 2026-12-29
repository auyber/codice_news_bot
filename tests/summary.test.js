const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  cleanSummary,
  summarize,
  makeSummary,
} = require("../src/services/summary");

describe("cleanSummary", () => {
  it("returns an empty text when there is no summary", () => {
    assert.equal(cleanSummary(null, "Title"), "");
    assert.equal(cleanSummary("", "Title"), "");
  });

  it("removes extra spaces and line breaks", () => {
    assert.equal(cleanSummary("  one \n\n two   three ", ""), "one two three");
  });

  it("cuts the title repeated at the end", () => {
    assert.equal(
      cleanSummary("Good text.  My Title", "My Title"),
      "Good text.",
    );
  });

  it("removes what the feeds add at the end", () => {
    assert.equal(
      cleanSummary("Cut in the middle […]", "T"),
      "Cut in the middle",
    );
    assert.equal(
      cleanSummary("Good text. The post My Title appeared first on Blog.", "T"),
      "Good text.",
    );
    assert.equal(
      cleanSummary("Good text. Continue reading →", "T"),
      "Good text.",
    );
    assert.equal(
      cleanSummary("Leia mais sobre isso é útil.", "T"),
      "Leia mais sobre isso é útil.",
    );
  });
});

describe("summarize", () => {
  it("returns an empty text for an empty text", () => {
    assert.equal(summarize(""), "");
  });

  it("keeps a short text as it is", () => {
    assert.equal(summarize("A short sentence."), "A short sentence.");
  });

  it("keeps only the sentences that fit in the limit", () => {
    const text =
      "First sentence here. Second sentence here. Third sentence here.";
    assert.equal(
      summarize(text, 45),
      "First sentence here. Second sentence here.",
    );
    assert.equal(summarize(text, 25), "First sentence here.");
  });

  it("never ends in the middle of a sentence", () => {
    const text =
      "Uma frase completa. " + "outra frase muito longa ".repeat(20) + ".";
    assert.equal(summarize(text, 100), "Uma frase completa.");
  });

  it("cuts at a word and adds an ellipsis when the first sentence is too long", () => {
    const summary = summarize("palavra ".repeat(60).trim() + ".", 50);
    assert.ok(summary.length <= 50);
    assert.ok(summary.endsWith("palavra…"));
  });

  it("drops the last sentence when the feed cut it", () => {
    assert.equal(
      summarize("O plano foi apresentado. Ele inclui três medi..."),
      "O plano foi apresentado.",
    );
  });

  it("does not split at abbreviations, versions and decimals", () => {
    assert.equal(
      summarize("O U.S. Department abriu um processo. Outra frase."),
      "O U.S. Department abriu um processo. Outra frase.",
    );
    assert.equal(
      summarize("O Linux 7.0 chega hoje. Veja o que mudou."),
      "O Linux 7.0 chega hoje. Veja o que mudou.",
    );
  });

  it("understands ? and ! as the end of a sentence", () => {
    assert.equal(
      summarize("Vale a pena? Sim! Veja por quê.", 25),
      "Vale a pena? Sim!",
    );
  });
});

describe("makeSummary", () => {
  it("cleans the text and keeps complete sentences", () => {
    assert.equal(
      makeSummary("Primeira frase. Segunda frase. […]", "Title"),
      "Primeira frase. Segunda frase.",
    );
  });
});
