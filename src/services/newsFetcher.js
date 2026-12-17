const Parser = require("rss-parser");
const Article = require("../models/Article");

const parser = new Parser({
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  },
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
    ],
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

// Each feed sends the image in a different field, so we try them in order
const findImageUrl = (item) => {
  const { enclosure } = item;
  const enclosureUrl = enclosure?.type?.startsWith("image/")
    ? enclosure.url
    : null;
  const html = item["content:encoded"] || item.content || "";
  // Theme files are store logos and icons, not the news photo
  const htmlImage = [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .find((src) => !src.includes("/wp-content/themes/"));

  const url =
    enclosureUrl ||
    item.mediaContent?.$?.url ||
    item.mediaThumbnail?.$?.url ||
    htmlImage;

  return url ? url.replace(/&amp;|&#038;/g, "&") : null;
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
    imageUrl: findImageUrl(item),
  };
};

const fetchFeed = async (feed) => {
  const result = await parser.parseURL(feed.url);
  return result.items.map((item) => toArticle(item, feed));
};

const saveArticles = async (articles) => {
  let created = 0;

  for (const article of articles) {
    const [saved, wasCreated] = await Article.findOrCreate({
      where: { guid: article.guid },
      defaults: article,
    });

    if (wasCreated) {
      created++;
    } else if (saved.imageUrl !== article.imageUrl) {
      await saved.update({ imageUrl: article.imageUrl });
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
