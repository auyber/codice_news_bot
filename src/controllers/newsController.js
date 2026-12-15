const req = require("express/lib/request");
const Article = require("../models/Article");
const { fetchAndSaveAll } = require("../services/newsFetcher");

const getAllArticles = async (req, res) => {
  try {
    const articles = await Article.findAll();
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch articles" });
  }
};

const fetchNews = async (req, res) => {
  try {
    const created = await fetchAndSaveAll();
    res.json({ created });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch news" });
  }
};

module.exports = { getAllArticles, fetchNews };
