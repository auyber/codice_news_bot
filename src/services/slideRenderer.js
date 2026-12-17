const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const brand = require("../../config/brand");

const ROOT_DIR = path.join(__dirname, "../..");
const TEMPLATES_DIR = path.join(__dirname, "../templates");
const OUTPUT_DIR = path.join(ROOT_DIR, "output");

const brandStyle = `<style>
  :root {
    --accent: ${brand.accentColor};
  }
</style>`;

const brandData = {
  brandName: brand.name,
  brandHandle: brand.handle,
};

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fillTemplate = (html, data) =>
  html.replace(/\{\{(\w+)\}\}/g, (match, key) => escapeHtml(data[key] ?? ""));

const generateSlide = async (templateName, data, fileName) => {
  const templatePath = path.join(TEMPLATES_DIR, `${templateName}.html`);
  const template = fs
    .readFileSync(templatePath, "utf-8")
    .replace("</head>", `${brandStyle}</head>`);
  const html = fillTemplate(template, { ...brandData, ...data });

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const filePath = path.join(OUTPUT_DIR, fileName);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 1350 },
    });
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: filePath });
  } finally {
    await browser.close();
  }

  return filePath;
};

const formatDay = (date) =>
  date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Monday to Friday of the current week
const getWeekRange = () => {
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return `${formatDay(monday)} — ${formatDay(friday)}`;
};

const readLogo = () => {
  if (!brand.logo) {
    return "";
  }
  const file = fs.readFileSync(path.join(ROOT_DIR, brand.logo));
  return `data:image/png;base64,${file.toString("base64")}`;
};

const padNumber = (number) => String(number).padStart(2, "0");

const generateCarousel = async (articles, coverEdits = {}) => {
  const files = [];

  // Empty fields fall back to the automatic values
  const edition = String(coverEdits.edition || brand.edition).replace("#", "");

  const cover = {
    week: coverEdits.period || getWeekRange(),
    edition: padNumber(edition),
    subtitle:
      articles.length === 1
        ? "A notícia de tecnologia que importou nesta semana."
        : `As ${articles.length} notícias de tecnologia que importaram nesta semana.`,
  };
  files.push(await generateSlide("cover", cover, "slide-1.png"));

  for (const [index, article] of articles.entries()) {
    const data = {
      ...article,
      number: padNumber(index + 1),
      theme: index % 4,
    };
    const fileName = `slide-${index + 2}.png`;
    files.push(await generateSlide("news", data, fileName));
  }

  const closing = {
    logo: readLogo(),
    closingText: brand.closingText,
  };
  const lastName = `slide-${articles.length + 2}.png`;
  files.push(await generateSlide("closing", closing, lastName));

  return files;
};

module.exports = { fillTemplate, generateSlide, generateCarousel };
