const path = require("path");
const Article = require("../models/Article");
const { generateCarousel } = require("../services/slideRenderer");

// Instagram carousels take up to 20 slides: cover + news + closing
const MAX_ARTICLES = 18;

const generate = async (req, res) => {
  try {
    const { articleIds } = req.body;

    if (
      !Array.isArray(articleIds) ||
      articleIds.length === 0 ||
      articleIds.length > MAX_ARTICLES
    ) {
      return res.status(400).json({
        error: `Send between 1 and ${MAX_ARTICLES} article ids in articleIds.`,
      });
    }

    const found = await Article.findAll({
      where: { id: articleIds },
      raw: true,
    });

    if (found.length !== articleIds.length) {
      return res.status(404).json({ error: "Some articles were not found." });
    }

    const articles = articleIds.map((id) => found.find((a) => a.id === id));
    const files = await generateCarousel(articles);
    const slides = files.map((file) => `/output/${path.basename(file)}`);

    res.json({ slides });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate carousel" });
  }
};

module.exports = { generate };
