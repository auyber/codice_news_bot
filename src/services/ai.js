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

// Newer Claude models can "think" before answering, and that thinking counts
// against max_tokens. With a small limit the thinking used it all and the reply
// came back cut or empty, so the limit leaves plenty of room for both
const CLAUDE_MAX_TOKENS = 4096;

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
      max_tokens: CLAUDE_MAX_TOKENS,
      system,
      messages: [{ role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await readJson(response);

  // Only the "text" blocks are the answer: "thinking" blocks are left out
  const text = data.content
    .filter((block) => block.type === "text" || block.type === undefined)
    .map((block) => block.text ?? "")
    .join("");

  // A reply that hit the limit is cut in the middle, so it is not used
  if (data.stop_reason === "max_tokens") {
    throw new Error("A resposta do Claude foi cortada por ser longa demais.");
  }
  return text;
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

// Same categories as the panel's category list
const CATEGORIES = ["IA", "DEV", "TECH", "TOOLS", "SEC", "WEB", "NEWS"];

const REWRITE_SYSTEM =
  "Você é editor de um perfil de Instagram brasileiro sobre tecnologia e programação. " +
  "Reescreve notícias de forma clara, direta e técnica, em português do Brasil. " +
  "NUNCA inventa fatos: usa só o que está no texto. Responde SOMENTE em JSON.";

const buildRewritePrompt = (article) => {
  return [
    "Reescreva esta notícia para um slide de carrossel.",
    `Título original: ${article.title}`,
    `Resumo original: ${article.summary || "(sem resumo)"}`,
    `Fonte: ${article.source}`,
    "",
    "Regras:",
    '- "title": chamada curta e forte, com no máximo 70 caracteres, sem exagero.',
    '- "summary": 1 a 2 frases completas, com no máximo 210 caracteres, terminando com ponto final.',
    `- "category": uma destas: ${CATEGORIES.join(", ")}.`,
    "- Se o texto original estiver em outro idioma, traduza para o português do Brasil.",
    "",
    'Responda em JSON: {"title":"...","summary":"...","category":"..."}',
  ].join("\n");
};

// Models sometimes wrap the JSON in extra text, so it takes what is between { and }
const extractJson = (text) => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) {
    return null;
  }

  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    return null;
  }
};

const rewriteArticle = async (article, provider) => {
  const reply = await chat(REWRITE_SYSTEM, buildRewritePrompt(article), {
    provider,
    json: true,
  });
  const data = extractJson(reply);

  if (!data || typeof data.title !== "string" || data.title.trim() === "") {
    throw new Error("A IA não devolveu um JSON válido.");
  }

  return {
    title: data.title.trim().slice(0, 120),
    summary: String(data.summary ?? article.summary)
      .trim()
      .slice(0, 300),
    category: CATEGORIES.includes(data.category)
      ? data.category
      : article.category,
  };
};

// One article at a time, so a local model is never asked for many answers at once
const rewriteArticles = async (articles, provider) => {
  const improved = [];
  const failed = [];

  for (const article of articles) {
    try {
      const rewritten = await rewriteArticle(article, provider);
      improved.push({ id: article.id, ...rewritten });
    } catch (err) {
      console.log("Failed to rewrite article:", article.id, err.message);
      failed.push({ id: article.id, error: err.message });
    }
  }

  return { improved, failed };
};

const CAPTION_SYSTEM =
  "Você escreve legendas para o Instagram de um perfil brasileiro de tecnologia e programação. " +
  "Tom direto, informativo, com personalidade de dev. Escreve em português do Brasil. " +
  "NUNCA inventa fatos: usa só o que está nas notícias.";

const buildCaptionPrompt = (articles) => {
  const list = articles
    .map((article, index) => {
      return `${index + 1}. ${article.title}. ${article.summary}`.trim();
    })
    .join("\n");

  return [
    'Carrossel "Tech News da Semana". Notícias do post:',
    list,
    "",
    "Escreva a legenda do post: até 500 caracteres, começando com um gancho, " +
      "citando as novidades e terminando chamando para salvar e seguir. Poucos emojis.",
    'Depois, em uma linha separada começando exatamente com "Hashtags:", ' +
      "liste de 10 a 15 hashtags relevantes (com #).",
  ].join("\n");
};

// Splits the reply into [caption text, hashtag text]
const splitHashtags = (text) => {
  const marker = text.match(/hashtags?\s*:/i);
  if (marker) {
    return [
      text.slice(0, marker.index),
      text.slice(marker.index + marker[0].length),
    ];
  }

  // The model forgot the "Hashtags:" line, so it looks for a line full of #
  const lines = text.split("\n");
  const index = lines.findIndex((line) => (line.match(/#/g) ?? []).length >= 3);
  if (index === -1) {
    return [text, ""];
  }
  return [lines.slice(0, index).join("\n"), lines.slice(index).join(" ")];
};

// Removes what models add around the caption: a "Legenda:" label, quotes and
// the "#" left behind when the reply says "#Hashtags:"
const cleanCaption = (text) => {
  let caption = text
    .replace(/^\s*legenda\s*:\s*/i, "")
    .replace(/[\s#]+$/, "")
    .trim();

  if (/^["“]/.test(caption)) {
    caption = caption.replace(/^["“]/, "").replace(/["”]$/, "").trim();
  }
  return caption;
};

const parseCaption = (text) => {
  const [captionText, hashtagText] = splitHashtags(text);
  const hashtags = hashtagText.match(/#[\p{L}\p{N}_]+/gu) ?? [];

  return {
    caption: cleanCaption(captionText).slice(0, 2200),
    hashtags: [...new Set(hashtags)].slice(0, 15),
  };
};

const generateCaption = async (articles, provider) => {
  const reply = await chat(CAPTION_SYSTEM, buildCaptionPrompt(articles), {
    provider,
  });
  const { caption, hashtags } = parseCaption(reply);

  if (!caption) {
    throw new Error("A IA não devolveu uma legenda.");
  }
  return { caption, hashtags };
};

const CURATE_SYSTEM =
  "Você é curador de um perfil brasileiro de tecnologia e programação. " +
  "Escolhe as notícias mais relevantes e interessantes para esse público, " +
  "evitando notícias repetidas ou muito parecidas. Responde SOMENTE em JSON.";

const buildCuratePrompt = (articles, count) => {
  const list = articles
    .map((article) => {
      const source = article.source ? `[${article.source}] ` : "";
      return `${article.id}. ${source}${article.title}`;
    })
    .join("\n");

  return [
    "Notícias disponíveis (id. [fonte] título):",
    list,
    "",
    `Escolha as ${count} melhores e mais variadas para o carrossel "Tech News da Semana".`,
    "Evite duas notícias sobre o mesmo assunto. Use somente ids da lista acima.",
    'Responda em JSON: {"picks":[{"id":123,"reason":"1 frase curta dizendo por que vale a pena"}]}',
  ].join("\n");
};

// Asks the AI for the best articles; only ids that came from the list are kept
const curateArticles = async (articles, count, provider) => {
  const reply = await chat(CURATE_SYSTEM, buildCuratePrompt(articles, count), {
    provider,
    json: true,
  });
  const data = extractJson(reply);

  if (!data || !Array.isArray(data.picks)) {
    throw new Error("A IA não devolveu um JSON válido.");
  }

  const articlesById = new Map(articles.map((a) => [String(a.id), a]));
  const picks = [];

  for (const pick of data.picks) {
    const article = articlesById.get(String(pick?.id));
    if (!article || picks.some((item) => item.id === article.id)) {
      continue;
    }
    picks.push({
      id: article.id,
      reason: typeof pick.reason === "string" ? pick.reason.trim() : "",
    });
  }

  if (picks.length === 0) {
    throw new Error("A IA não escolheu nenhuma notícia da lista.");
  }
  return picks.slice(0, count);
};

module.exports = {
  PROVIDERS,
  getStatus,
  chat,
  rewriteArticles,
  generateCaption,
  curateArticles,
};
