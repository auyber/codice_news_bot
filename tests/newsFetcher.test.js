const {
  describe,
  it,
  before,
  beforeEach,
  afterEach,
  mock,
} = require("node:test");
const assert = require("node:assert/strict");
const Parser = require("rss-parser");
const Article = require("../src/models/Article");
const FEEDS = require("../config/feeds");
const {
  findImageUrl,
  toArticle,
  saveArticles,
  fetchAndSaveAll,
} = require("../src/services/newsFetcher");

before(async () => {
  await Article.sync({ force: true });
});

beforeEach(async () => {
  await Article.destroy({ where: {} });
});

afterEach(() => {
  mock.restoreAll();
});

const makeArticle = (guid, extra = {}) => ({
  guid,
  title: `Title ${guid}`,
  link: `https://example.com/${guid}`,
  summary: "Summary.",
  source: "Source",
  category: "TECH",
  publishedAt: "2026-12-10T10:00:00.000Z",
  imageUrl: null,
  ...extra,
});

describe("findImageUrl", () => {
  it("uses the enclosure when it is an image", () => {
    const item = {
      enclosure: { url: "https://a.com/1.jpg", type: "image/jpeg" },
    };
    assert.equal(findImageUrl(item), "https://a.com/1.jpg");
  });

  it("ignores an enclosure that is not an image", () => {
    const item = {
      enclosure: { url: "https://a.com/1.mp3", type: "audio/mpeg" },
    };
    assert.equal(findImageUrl(item), null);
  });

  it("uses media:content, then media:thumbnail", () => {
    const content = {
      mediaContent: { $: { url: "https://a.com/content.jpg" } },
    };
    const thumbnail = {
      mediaThumbnail: { $: { url: "https://a.com/thumb.jpg" } },
    };
    assert.equal(findImageUrl(content), "https://a.com/content.jpg");
    assert.equal(findImageUrl(thumbnail), "https://a.com/thumb.jpg");
  });

  it("falls back to the first image of the text, skipping theme files", () => {
    const item = {
      "content:encoded":
        '<img src="https://a.com/wp-content/themes/logo.png"><img src="https://a.com/photo.jpg">',
    };
    assert.equal(findImageUrl(item), "https://a.com/photo.jpg");
  });

  it("fixes the encoded & in the address", () => {
    const item = {
      enclosure: { url: "https://a.com/1.jpg?a=1&amp;b=2", type: "image/jpeg" },
    };
    assert.equal(findImageUrl(item), "https://a.com/1.jpg?a=1&b=2");
  });

  it("returns null when there is no image", () => {
    assert.equal(findImageUrl({ content: "<p>only text</p>" }), null);
  });
});

describe("toArticle", () => {
  const feed = { name: "Feed", category: "DEV" };

  it("takes the source and the category from the feed", () => {
    const article = toArticle(
      {
        guid: "g1",
        title: "T",
        link: "https://a.com",
        isoDate: "2026-12-10T10:00:00.000Z",
      },
      feed,
    );
    assert.equal(article.source, "Feed");
    assert.equal(article.category, "DEV");
    assert.equal(article.guid, "g1");
  });

  it("uses the id or the link when there is no guid", () => {
    assert.equal(toArticle({ id: "atom-id", link: "l" }, feed).guid, "atom-id");
    assert.equal(
      toArticle({ link: "https://a.com/x" }, feed).guid,
      "https://a.com/x",
    );
  });

  it("makes the summary with complete sentences", () => {
    const article = toArticle(
      { guid: "g", contentSnippet: "Uma frase. Outra frase. […]" },
      feed,
    );
    assert.equal(article.summary, "Uma frase. Outra frase.");
  });
});

describe("saveArticles", () => {
  it("saves the new articles and counts them", async () => {
    const created = await saveArticles([makeArticle("a"), makeArticle("b")]);
    assert.equal(created, 2);
    assert.equal(await Article.count(), 2);
  });

  it("does not save the same article twice", async () => {
    await saveArticles([makeArticle("a")]);
    const created = await saveArticles([makeArticle("a")]);
    assert.equal(created, 0);
    assert.equal(await Article.count(), 1);
  });

  it("updates the image and the summary of a saved article", async () => {
    await saveArticles([makeArticle("a")]);
    await saveArticles([
      makeArticle("a", { imageUrl: "https://a.com/new.jpg", summary: "New." }),
    ]);

    const saved = await Article.findOne({ where: { guid: "a" } });
    assert.equal(saved.imageUrl, "https://a.com/new.jpg");
    assert.equal(saved.summary, "New.");
  });
});

describe("fetchAndSaveAll", () => {
  it("reads all the feeds and reports the ones that failed", async () => {
    const failing = FEEDS[2].url;

    mock.method(Parser.prototype, "parseURL", async (url) => {
      if (url === failing) {
        throw new Error("Status code 403");
      }
      return {
        items: [
          {
            guid: `guid-${url}`,
            title: "T",
            link: url,
            isoDate: "2026-12-10T10:00:00.000Z",
          },
        ],
      };
    });
    mock.method(console, "log", () => {});

    const result = await fetchAndSaveAll();

    assert.equal(result.created, FEEDS.length - 1);
    assert.deepEqual(result.failed, [FEEDS[2].name]);
    assert.equal(await Article.count(), FEEDS.length - 1);
  });

  it("has valid feeds in the config", () => {
    const categories = ["IA", "DEV", "TECH", "TOOLS", "SEC", "WEB", "NEWS"];
    for (const feed of FEEDS) {
      assert.ok(feed.name);
      assert.match(feed.url, /^https:\/\//);
      assert.ok(categories.includes(feed.category), feed.name);
    }
    assert.equal(new Set(FEEDS.map((feed) => feed.url)).size, FEEDS.length);
  });
});
