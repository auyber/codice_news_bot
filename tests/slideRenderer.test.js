const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {
  fillTemplate,
  generateSlide,
  generateCarousel,
} = require("../src/services/slideRenderer");

afterEach(() => {
  mock.restoreAll();
});

// A browser that does nothing, so the tests do not need Chromium
const makeFakeBrowser = ({ failOnShot } = {}) => {
  const browser = { pages: 0, closedPages: 0, shots: 0, closed: 0 };

  browser.newPage = async () => {
    browser.pages++;
    return {
      setContent: async () => {},
      evaluate: async () => {},
      screenshot: async () => {
        browser.shots++;
        if (browser.shots === failOnShot) {
          throw new Error("screenshot failed");
        }
      },
      close: async () => {
        browser.closedPages++;
      },
    };
  };
  browser.close = async () => {
    browser.closed++;
  };
  return browser;
};

const articles = [1, 2, 3].map((number) => ({
  title: `Title ${number}`,
  summary: "Summary.",
  source: "Source",
  category: "TECH",
  imageUrl: null,
}));

describe("fillTemplate", () => {
  it("fills the {{fields}} with the data", () => {
    assert.equal(
      fillTemplate("<p>{{title}}</p>", { title: "Hello" }),
      "<p>Hello</p>",
    );
  });

  it("escapes the text, so symbols do not break the slide", () => {
    const html = fillTemplate("<p>{{title}}</p>", { title: '<b>A & "B"</b>' });
    assert.equal(html, "<p>&lt;b&gt;A &amp; &quot;B&quot;&lt;/b&gt;</p>");
  });

  it("leaves a missing field empty", () => {
    assert.equal(fillTemplate("<p>{{missing}}</p>", {}), "<p></p>");
  });
});

describe("generateSlide", () => {
  it("closes the page after the screenshot, but not the browser", async () => {
    const browser = makeFakeBrowser();
    await generateSlide(
      browser,
      "cover",
      { week: "", edition: "01", subtitle: "" },
      "test-slide.png",
    );

    assert.equal(browser.shots, 1);
    assert.equal(browser.closedPages, 1);
    assert.equal(browser.closed, 0);
  });

  it("closes the page even when the screenshot fails", async () => {
    const browser = makeFakeBrowser({ failOnShot: 1 });

    await assert.rejects(
      generateSlide(browser, "cover", {}, "test-slide.png"),
      /screenshot failed/,
    );
    assert.equal(browser.closedPages, 1);
  });
});

describe("generateCarousel", () => {
  it("opens the browser once for all the slides", async () => {
    const browser = makeFakeBrowser();
    const launch = mock.method(chromium, "launch", async () => browser);

    const files = await generateCarousel(articles, {});

    assert.equal(launch.mock.callCount(), 1);
    assert.equal(browser.pages, 5);
    assert.equal(browser.closedPages, 5);
    assert.equal(browser.closed, 1);
    assert.deepEqual(
      files.map((file) => file.split(/[\\/]/).pop()),
      [
        "slide-1.png",
        "slide-2.png",
        "slide-3.png",
        "slide-4.png",
        "slide-5.png",
      ],
    );
  });

  it("closes the browser when a slide fails", async () => {
    const browser = makeFakeBrowser({ failOnShot: 3 });
    mock.method(chromium, "launch", async () => browser);

    await assert.rejects(generateCarousel(articles, {}), /screenshot failed/);
    assert.equal(browser.closed, 1);
  });
});
