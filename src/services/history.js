const fs = require("fs");
const path = require("path");
const Carousel = require("../models/Carousel");
const brand = require("../../config/brand");
const { OUTPUT_DIR } = require("../../config/paths");
const { getWeekRange } = require("./slideRenderer");

const HISTORY_DIR = path.join(OUTPUT_DIR, "history");
const MAX_LISTED = 50;

const getFolder = (id) => path.join(HISTORY_DIR, String(id));

const padNumber = (number) => String(number).padStart(2, "0");

// Saves the carousel and a copy of its slides. With a carouselId, it replaces
// that carousel instead, so updating the slides does not fill the history
const saveCarousel = async ({ carouselId, files, articles, cover = {} }) => {
  const data = {
    edition: padNumber(String(cover.edition || brand.edition).replace("#", "")),
    period: cover.period || getWeekRange(),
    slideCount: files.length,
    articles: articles.map((article) => ({
      title: article.title,
      summary: article.summary,
      category: article.category,
      source: article.source,
    })),
  };

  let carousel = carouselId ? await Carousel.findByPk(carouselId) : null;
  if (carousel) {
    await carousel.update(data);
  } else {
    carousel = await Carousel.create(data);
  }

  const folder = getFolder(carousel.id);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  files.forEach((file, index) => {
    fs.copyFileSync(file, path.join(folder, `slide-${index + 1}.png`));
  });

  return carousel;
};

const toListItem = (carousel) => ({
  id: carousel.id,
  createdAt: carousel.createdAt,
  updatedAt: carousel.updatedAt,
  edition: carousel.edition,
  period: carousel.period,
  slideCount: carousel.slideCount,
  titles: carousel.articles.map((article) => article.title),
});

const listCarousels = async () => {
  const carousels = await Carousel.findAll({
    order: [["createdAt", "DESC"]],
    limit: MAX_LISTED,
  });
  return carousels.map(toListItem);
};

// The saved slides of a carousel, or null when it or its files do not exist
const getSlideFiles = async (id) => {
  const carousel = await Carousel.findByPk(id);
  if (!carousel) {
    return null;
  }

  const files = Array.from({ length: carousel.slideCount }, (_, index) =>
    path.join(getFolder(carousel.id), `slide-${index + 1}.png`),
  );
  return files.every((file) => fs.existsSync(file)) ? files : null;
};

module.exports = { HISTORY_DIR, saveCarousel, listCarousels, getSlideFiles };
