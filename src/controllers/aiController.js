const { PROVIDERS, getStatus } = require("../services/ai");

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

module.exports = { status };
