const fs = require("fs");
const path = require("path");
const archiver = require("archiver");
const Article = require("../models/Article");
const { OUTPUT_DIR } = require("../../config/paths");
const { generateCarousel } = require("../services/slideRenderer");
const {
  saveCarousel,
  listCarousels,
  getSlideFiles,
} = require("../services/history");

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
    const { articleIds, edits = {}, cover, carouselId } = req.body;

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

    // carouselId makes "update slides" replace the saved carousel
    const saved = await saveCarousel({
      carouselId: Number.isInteger(carouselId) ? carouselId : null,
      files,
      articles,
      cover,
    });

    res.json({ id: saved.id, slides });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate carousel" });
  }
};

// Sends the files as a ZIP; two digits keep slide 10 after slide 9
const sendZip = (res, files, name) => {
  res.attachment(`${name}.zip`);

  const archive = archiver("zip");
  archive.on("error", () => res.destroy());
  archive.pipe(res);
  files.forEach((file, index) => {
    const number = String(index + 1).padStart(2, "0");
    archive.file(file, { name: `slide-${number}.png` });
  });
  archive.finalize();
};

// The output folder can keep old slides, so only the last generated ones are zipped
const download = (req, res) => {
  const total = Number(req.query.total);

  // cover + news + closing
  if (!Number.isInteger(total) || total < 3 || total > MAX_ARTICLES + 2) {
    return res.status(400).json({ error: "Invalid number of slides." });
  }

  const files = Array.from({ length: total }, (_, index) =>
    path.join(OUTPUT_DIR, `slide-${index + 1}.png`),
  );

  if (!files.every((file) => fs.existsSync(file))) {
    return res.status(404).json({ error: "Slides not found." });
  }

  sendZip(res, files, `carrossel-${new Date().toLocaleDateString("sv-SE")}`);
};

const history = async (req, res) => {
  try {
    res.json(await listCarousels());
  } catch (err) {
    res.status(500).json({ error: "Failed to load the history." });
  }
};

const downloadHistory = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: "Invalid carousel id." });
  }

  try {
    const files = await getSlideFiles(id);
    if (!files) {
      return res.status(404).json({ error: "Carousel not found." });
    }
    sendZip(res, files, `carrossel-${id}`);
  } catch (err) {
    res.status(500).json({ error: "Failed to download the carousel." });
  }
};

module.exports = { generate, download, history, downloadHistory };
