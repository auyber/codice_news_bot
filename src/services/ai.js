const config = require("../../config/ai");

const PROVIDERS = ["ollama", "claude", "chatgpt", "none"];

// Asks Ollama for its installed models and returns what is missing
const checkOllama = async () => {
  const { host, model } = config.ollama;

  try {
    const response = await fetch(`${host}/api/tags`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const { models } = await response.json();

    const isInstalled = models.some(
      (item) => item.name === model || item.name.startsWith(`${model}:`),
    );
    return isInstalled
      ? []
      : [`O modelo "${model}" não está instalado. Rode: ollama pull ${model}`];
  } catch (err) {
    return [`O Ollama não respondeu em ${host}. Ele está aberto?`];
  }
};

// Claude and ChatGPT only need an API key in the .env file
const checkApiKey = (apiKey, variableName) => {
  return apiKey ? [] : [`Falta a chave ${variableName} no arquivo .env`];
};

const CHECKS = {
  ollama: checkOllama,
  claude: () => checkApiKey(config.claude.apiKey, "ANTHROPIC_API_KEY"),
  chatgpt: () => checkApiKey(config.chatgpt.apiKey, "OPENAI_API_KEY"),
  none: () => [],
};

const getStatus = async (provider = config.provider) => {
  const missing = await CHECKS[provider]();

  return {
    provider,
    enabled: provider !== "none",
    ready: provider !== "none" && missing.length === 0,
    missing,
  };
};

module.exports = { PROVIDERS, getStatus };
