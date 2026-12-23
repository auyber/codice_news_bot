const config = require("../../config/ai");
const { PROVIDERS, getStatus, rewriteArticles } = require("../services/ai");

const MAX_ARTICLES = 18;

const status = async (req, res) => {
  try {
    const { provider } = req.query;

    if (provider && !PROVIDERS.includes(provider)) {
      return res.status(400).json({
        error: `Use one of: ${PROVIDERS.join(", ")}.`,
      });
    }

    res.json(await getStatus(provider));
  } catch (err) {
    res.status(500).json({ error: "Failed to check the AI provider" });
  }
};

const isValidItem = (item) =>
  item?.id !== undefined &&
  item?.id !== null &&
  typeof item.title === "string" &&
  item.title.trim() !== "";

const toArticle = (item) => ({
  id: item.id,
  title: item.title.trim(),
  summary: typeof item.summary === "string" ? item.summary.trim() : "",
  source: typeof item.source === "string" ? item.source : "",
  category: item.category,
});

const rewrite = async (req, res) => {
  try {
    const { items, provider = config.provider } = req.body ?? {};

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > MAX_ARTICLES ||
      !items.every(isValidItem)
    ) {
      return res.status(400).json({
        error: `Send between 1 and ${MAX_ARTICLES} articles in items, each with id and title.`,
      });
    }

    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({
        error: `Use one of: ${PROVIDERS.join(", ")}.`,
      });
    }

    const aiStatus = await getStatus(provider);
    if (!aiStatus.ready) {
      return res.status(409).json({
        error: aiStatus.enabled
          ? "A IA não está pronta."
          : "A IA está desligada.",
        missing: aiStatus.missing,
      });
    }

    const { improved, failed } = await rewriteArticles(
      items.map(toArticle),
      provider,
    );

    if (improved.length === 0) {
      return res.status(502).json({
        error: "A IA não conseguiu melhorar nenhuma notícia.",
        failed,
      });
    }

    res.json({ improved, failed });
  } catch (err) {
    res.status(500).json({ error: "Failed to rewrite the articles" });
  }
};

module.exports = { status, rewrite };
