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

const requireApiKey = (apiKey, variableName) => {
  const [problem] = checkApiKey(apiKey, variableName);
  if (problem) {
    throw new Error(problem);
  }
};

// Returns the answer as an object, or throws with the status of a failed call
const readJson = async (response) => {
  if (!response.ok) {
    const details = (await response.text()).slice(0, 200);
    throw new Error(`HTTP ${response.status}: ${details}`);
  }
  return response.json();
};

// One function per provider: same arguments in, the reply text out
const askOllama = async (system, user, { json, timeoutMs }) => {
  const { host, model } = config.ollama;

  const response = await fetch(`${host}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      format: json ? "json" : undefined,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJson(response);
  return data.message.content;
};

const askClaude = async (system, user, { timeoutMs }) => {
  const { apiKey, model } = config.claude;
  requireApiKey(apiKey, "ANTHROPIC_API_KEY");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      system,
      messages: [{ role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJson(response);
  return data.content.map((block) => block.text ?? "").join("");
};

const askChatgpt = async (system, user, { json, timeoutMs }) => {
  const { apiKey, model } = config.chatgpt;
  requireApiKey(apiKey, "OPENAI_API_KEY");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: json ? { type: "json_object" } : undefined,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJson(response);
  return data.choices[0].message.content;
};

const ASKERS = {
  ollama: askOllama,
  claude: askClaude,
  chatgpt: askChatgpt,
};

// Sends one question to the chosen AI and returns the reply text
const chat = async (system, user, options = {}) => {
  const {
    provider = config.provider,
    json = false,
    timeoutMs = 120000,
  } = options;

  const ask = ASKERS[provider];
  if (!ask) {
    throw new Error("A IA está desligada.");
  }

  const reply = await ask(system, user, { json, timeoutMs });
  return reply.trim();
};

module.exports = { PROVIDERS, getStatus, chat };
