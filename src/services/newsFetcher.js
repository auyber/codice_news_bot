const Parser = require("rss-parser");
const Article = require("../models/Article");

const parser = new Parser({
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  },
  customFields: {
    item: [["media:content", "mediaContent"]],
  },
});

const FEEDS = [
  {
    name: "TabNews",
    url: "https://www.tabnews.com.br/recentes/rss",
    category: "DEV",
  },
  { name: "Tecnoblog", url: "https://tecnoblog.net/feed/", category: "TECH" },
  {
    name: "Ars Technica",
    url: "https://feeds.arstechnica.com/arstechnica/index",
    category: "TECH",
  },
];

const cleanSummary = (text, title) => {
  if (!text) {
    return "";
  }

  let summary = text.trim();

  if (title && summary.endsWith(title)) {
    summary = summary.slice(0, -title.length);
  }

  return summary.replace(/\s+/g, " ").trim();
};

const toArticle = (item, feed) => {
  return {
    guid: item.guid || item.id || item.link,
    title: item.title,
    link: item.link,
    summary: cleanSummary(item.contentSnippet, item.title),
    source: feed.name,
    category: feed.category,
    publishedAt: item.isoDate,
    imageUrl: item.mediaContent?.$?.url || null,
  };
};

const fetchFeed = async (feed) => {
  const result = await parser.parseURL(feed.url);
  return result.items.map((item) => toArticle(item, feed));
};

const saveArticles = async (articles) => {
  let created = 0;

  for (const article of articles) {
    const [, wasCreated] = await Article.findOrCreate({
      where: { guid: article.guid },
      defaults: article,
    });

    if (wasCreated) {
      created++;
    }
  }

  return created;
};

const fetchAndSaveAll = async () => {
  let created = 0;
  const failed = [];

  for (const feed of FEEDS) {
    try {
      const articles = await fetchFeed(feed);
      created += await saveArticles(articles);
    } catch (err) {
      console.log(`Failed to fetch ${feed.name}:`, err.message);
      failed.push(feed.name);
    }
  }

  return { created, failed };
};

module.exports = { fetchFeed, saveArticles, FEEDS, fetchAndSaveAll };
