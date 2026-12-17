const path = require("path");
const Article = require("../models/Article");
const { generateCarousel } = require("../services/slideRenderer");

// Instagram carousels take up to 20 slides: cover + news + closing
const MAX_ARTICLES = 18;

const EDITABLE_FIELDS = ["title", "summary", "category", "source", "imageUrl"];

// An edited title cannot be empty and an edited image must be a web address
const isInvalidEdit = (edit) =>
  edit?.title === "" ||
  Boolean(edit?.imageUrl && !/^https?:\/\//i.test(edit.imageUrl));

// Edits only change this carousel, the database keeps the original article
const applyEdit = (article, edit) => {
  const edited = { ...article };
  for (const field of EDITABLE_FIELDS) {
    if (typeof edit?.[field] === "string") {
      edited[field] = edit[field];
    }
  }
  return edited;
};

const generate = async (req, res) => {
  try {
    const { articleIds, edits = {}, cover } = req.body;

    if (
      !Array.isArray(articleIds) ||
      articleIds.length === 0 ||
      articleIds.length > MAX_ARTICLES
    ) {
      return res.status(400).json({
        error: `Send between 1 and ${MAX_ARTICLES} article ids in articleIds.`,
      });
    }

    if (Object.values(edits).some(isInvalidEdit)) {
      return res.status(400).json({ error: "Invalid title or image address." });
    }

    const found = await Article.findAll({
      where: { id: articleIds },
      raw: true,
    });

    if (found.length !== articleIds.length) {
      return res.status(404).json({ error: "Some articles were not found." });
    }

    const articles = articleIds.map((id) => {
      const article = found.find((a) => a.id === id);
      return applyEdit(article, edits[id]);
    });
    const files = await generateCarousel(articles, cover);
    const slides = files.map((file) => `/output/${path.basename(file)}`);

    res.json({ slides });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate carousel" });
  }
};

module.exports = { generate };
