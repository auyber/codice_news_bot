const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const TEMPLATES_DIR = path.join(__dirname, "../templates");
const OUTPUT_DIR = path.join(__dirname, "../../output");

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const fillTemplate = (html, data) =>
  html.replace(/\{\{(\w+)\}\}/g, (match, key) => escapeHtml(data[key] ?? ""));

const generateSlide = async (templateName, data, fileName) => {
  const templatePath = path.join(TEMPLATES_DIR, `${templateName}.html`);
  const template = fs.readFileSync(templatePath, "utf-8");
  const html = fillTemplate(template, data);

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const filePath = path.join(OUTPUT_DIR, fileName);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 1350 },
    });
    await page.setContent(html);
    await page.screenshot({ path: filePath });
  } finally {
    await browser.close();
  }

  return filePath;
};

const generateCarousel = async (articles) => {
  const files = [];

  const today = new Date().toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
  });
  const cover = {
    title: "Tech News da Semana",
    subtitle: `Semana de ${today}`,
  };
  files.push(await generateSlide("cover", cover, "slide-1.png"));

  for (const [index, article] of articles.entries()) {
    const fileName = `slide-${index + 2}.png`;
    files.push(await generateSlide("news", article, fileName));
  }

  const closing = {
    title: "Gostou?",
    subtitle: "Siga @codicegenesini para a próxima edição",
  };
  const lastName = `slide-${articles.length + 2}.png`;
  files.push(await generateSlide("cover", closing, lastName));

  return files;
};

module.exports = { fillTemplate, generateSlide, generateCarousel };
