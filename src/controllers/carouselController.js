const path = require("path");
const Article = require("../models/Article");
const { generateCarousel } = require("../services/slideRenderer");

const generate = async (req, res) => {
  try {
    const { articleIds } = req.body;

    if (!Array.isArray(articleIds) || articleIds.length !== 4) {
      return res
        .status(400)
        .json({ error: "Send exactly 4 article ids in articleIds." });
    }

    const found = await Article.findAll({
      where: { id: articleIds },
      raw: true,
    });

    if (found.length !== 4) {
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
