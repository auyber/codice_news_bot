const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const TEMPLATE_PATH = path.join(__dirname, "../templates/slide.html");
const OUTPUT_DIR = path.join(__dirname, "../../output");

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const fillTemplate = (html, data) =>
  html.replace(/\{\{(\w+)\}\}/g, (match, key) => escapeHtml(data[key] ?? ""));

const generateSlide = async (article, fileName) => {
  const template = fs.readFileSync(TEMPLATE_PATH, "utf-8");
  const html = fillTemplate(template, article);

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

module.exports = { fillTemplate, generateSlide };