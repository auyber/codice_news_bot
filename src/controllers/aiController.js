const config = require("../../config/ai");
const {
  PROVIDERS,
  getStatus,
  rewriteArticles,
  generateCaption,
  curateArticles,
} = require("../services/ai");

const MAX_ARTICLES = 18;
const MAX_CANDIDATES = 60;
const DEFAULT_PICKS = 6;
const INVALID_ITEMS = `Send between 1 and ${MAX_ARTICLES} articles in items, each with id and title.`;
const INVALID_CANDIDATES = `Send between 1 and ${MAX_CANDIDATES} articles in items, each with id and title.`;
const INVALID_COUNT = `Send count as a whole number between 1 and ${MAX_ARTICLES}.`;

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

const hasValidItems = (items, max = MAX_ARTICLES) =>
  Array.isArray(items) &&
  items.length > 0 &&
  items.length <= max &&
  items.every(isValidItem);

const toArticle = (item) => ({
  id: item.id,
  title: item.title.trim(),
  summary: typeof item.summary === "string" ? item.summary.trim() : "",
  source: typeof item.source === "string" ? item.source : "",
  category: item.category,
});

// Returns the provider to use, or answers the request with an error and returns null
const getReadyProvider = async (res, provider = config.provider) => {
  if (!PROVIDERS.includes(provider)) {
    res.status(400).json({ error: `Use one of: ${PROVIDERS.join(", ")}.` });
    return null;
  }

  const aiStatus = await getStatus(provider);
  if (!aiStatus.ready) {
    res.status(409).json({
      error: aiStatus.enabled
        ? "A IA não está pronta."
        : "A IA está desligada.",
      missing: aiStatus.missing,
    });
    return null;
  }
  return provider;
};

const rewrite = async (req, res) => {
  try {
    const { items, provider } = req.body ?? {};

    if (!hasValidItems(items)) {
      return res.status(400).json({ error: INVALID_ITEMS });
    }

    const readyProvider = await getReadyProvider(res, provider);
    if (!readyProvider) {
      return;
    }

    const { improved, failed } = await rewriteArticles(
      items.map(toArticle),
      readyProvider,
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

const caption = async (req, res) => {
  try {
    const { items, provider } = req.body ?? {};

    if (!hasValidItems(items)) {
      return res.status(400).json({ error: INVALID_ITEMS });
    }

    const readyProvider = await getReadyProvider(res, provider);
    if (!readyProvider) {
      return;
    }

    try {
      res.json(await generateCaption(items.map(toArticle), readyProvider));
    } catch (err) {
      console.log("Failed to generate the caption:", err.message);
      res.status(502).json({
        error: "A IA não conseguiu gerar a legenda.",
        details: err.message,
      });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to generate the caption" });
  }
};

const curate = async (req, res) => {
  try {
    const { items, provider, count = DEFAULT_PICKS } = req.body ?? {};

    if (!hasValidItems(items, MAX_CANDIDATES)) {
      return res.status(400).json({ error: INVALID_CANDIDATES });
    }
    if (!Number.isInteger(count) || count < 1 || count > MAX_ARTICLES) {
      return res.status(400).json({ error: INVALID_COUNT });
    }

    const readyProvider = await getReadyProvider(res, provider);
    if (!readyProvider) {
      return;
    }

    try {
      const picks = await curateArticles(
        items.map(toArticle),
        count,
        readyProvider,
      );
      res.json({ picks });
    } catch (err) {
      console.log("Failed to curate the articles:", err.message);
      res.status(502).json({
        error: "A IA não conseguiu sugerir as melhores notícias.",
        details: err.message,
      });
    }
  } catch (err) {
    res.status(500).json({ error: "Failed to curate the articles" });
  }
};

module.exports = { status, rewrite, caption, curate };
