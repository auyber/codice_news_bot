const Article = require("../models/Article");
const { fetchAndSaveAll } = require("../services/newsFetcher");
const { getScheduleStatus } = require("../services/scheduler");
const { Op } = require("sequelize");

const isInvalidDate = (value) => {
  return value && Number.isNaN(new Date(value).getTime());
};

const getAllArticles = async (req, res) => {
  try {
    const { from, to } = req.query;

    if (isInvalidDate(from) || isInvalidDate(to)) {
      return res.status(400).json({ error: "Invalid date. Use YYYY-MM-DD." });
    }

    const dateRange = {};
    if (from) {
      dateRange[Op.gte] = new Date(from);
    }
    if (to) {
      dateRange[Op.lte] = new Date(`${to}T23:59:59.999Z`);
    }

    const where = {};
    if (from || to) {
      where.publishedAt = dateRange;
    }

    const articles = await Article.findAll({
      where,
      order: [["publishedAt", "DESC"]],
    });
    res.json(articles);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch articles" });
  }
};

const fetchNews = async (req, res) => {
  try {
    const result = await fetchAndSaveAll();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch news" });
  }
};

const getSchedule = (req, res) => {
  res.json(getScheduleStatus());
};

module.exports = { getAllArticles, fetchNews, getSchedule };
