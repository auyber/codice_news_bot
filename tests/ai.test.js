const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const config = require("../config/ai");
const {
  chat,
  getStatus,
  rewriteArticles,
  generateCaption,
  curateArticles,
} = require("../src/services/ai");
const { jsonResponse, stubFetch } = require("./helpers");

let restoreFetch = () => {};

afterEach(() => {
  restoreFetch();
  mock.restoreAll();
});

// Every AI call answers with this text, and the calls are kept in `calls`
const stubAi = (replyText) => {
  const calls = [];
  restoreFetch = stubFetch(async (url, options) => {
    calls.push({
      url,
      body: JSON.parse(options.body),
      headers: options.headers,
    });
    return jsonResponse({ message: { content: replyText } });
  });
  return calls;
};

describe("chat", () => {
  it("asks Ollama and returns the reply without the extra spaces", async () => {
    const calls = stubAi("  Hello  ");
    const reply = await chat("system text", "user text", {
      provider: "ollama",
      json: true,
    });

    assert.equal(reply, "Hello");
    assert.equal(calls[0].url, "http://ollama.test/api/chat");
    assert.equal(calls[0].body.model, "llama3.1");
    assert.equal(calls[0].body.format, "json");
    assert.deepEqual(calls[0].body.messages, [
      { role: "system", content: "system text" },
      { role: "user", content: "user text" },
    ]);
  });

  it("asks Claude with the key and the system text apart", async () => {
    const calls = [];
    restoreFetch = stubFetch(async (url, options) => {
      calls.push({
        url,
        body: JSON.parse(options.body),
        headers: options.headers,
      });
      return jsonResponse({
        content: [
          { type: "text", text: "Hel" },
          { type: "text", text: "lo" },
        ],
      });
    });

    const reply = await chat("system text", "user text", {
      provider: "claude",
    });

    assert.equal(reply, "Hello");
    assert.equal(calls[0].url, "https://api.anthropic.com/v1/messages");
    assert.equal(calls[0].headers["x-api-key"], "test-anthropic-key");
    assert.equal(calls[0].headers["anthropic-version"], "2023-06-01");
    assert.equal(calls[0].body.model, "claude-test");
    assert.equal(calls[0].body.system, "system text");
    assert.deepEqual(calls[0].body.messages, [
      { role: "user", content: "user text" },
    ]);
  });

  it("ignores the thinking blocks of Claude and keeps only the text", async () => {
    restoreFetch = stubFetch(async () =>
      jsonResponse({
        stop_reason: "end_turn",
        content: [
          { type: "thinking", thinking: "", signature: "abc" },
          { type: "text", text: "Answer" },
        ],
      }),
    );

    const reply = await chat("s", "u", { provider: "claude" });

    assert.equal(reply, "Answer");
  });

  it("gives Claude room to think and still answer", async () => {
    const calls = [];
    restoreFetch = stubFetch(async (url, options) => {
      calls.push(JSON.parse(options.body));
      return jsonResponse({ content: [{ type: "text", text: "ok" }] });
    });

    await chat("s", "u", { provider: "claude" });

    assert.ok(calls[0].max_tokens >= 4096);
  });

  it("fails clearly when the reply of Claude is cut by the limit", async () => {
    restoreFetch = stubFetch(async () =>
      jsonResponse({
        stop_reason: "max_tokens",
        content: [{ type: "text", text: "A cut capt" }],
      }),
    );

    await assert.rejects(
      chat("s", "u", { provider: "claude" }),
      /cortada por ser longa demais/,
    );
  });

  it("asks ChatGPT with the key and asks for JSON when needed", async () => {
    const calls = [];
    restoreFetch = stubFetch(async (url, options) => {
      calls.push({
        url,
        body: JSON.parse(options.body),
        headers: options.headers,
      });
      return jsonResponse({ choices: [{ message: { content: "Hello" } }] });
    });

    const reply = await chat("s", "u", { provider: "chatgpt", json: true });

    assert.equal(reply, "Hello");
    assert.equal(calls[0].url, "https://api.openai.com/v1/chat/completions");
    assert.equal(calls[0].headers.Authorization, "Bearer test-openai-key");
    assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
  });

  it("refuses to work when the AI is off", async () => {
    await assert.rejects(
      chat("s", "u", { provider: "none" }),
      /A IA está desligada/,
    );
  });

  it("explains when the API key is missing", async () => {
    const key = config.claude.apiKey;
    config.claude.apiKey = "";

    try {
      await assert.rejects(
        chat("s", "u", { provider: "claude" }),
        /Falta a chave ANTHROPIC_API_KEY/,
      );
    } finally {
      config.claude.apiKey = key;
    }
  });

  it("throws with the HTTP status when the AI answers with an error", async () => {
    restoreFetch = stubFetch(
      async () => new Response("overloaded", { status: 529 }),
    );
    await assert.rejects(
      chat("s", "u", { provider: "ollama" }),
      /HTTP 529: overloaded/,
    );
  });
});

describe("getStatus", () => {
  it("says the AI is off", async () => {
    assert.deepEqual(await getStatus("none"), {
      provider: "none",
      enabled: false,
      ready: false,
      missing: [],
    });
  });

  it("says what is missing for Claude and ChatGPT", async () => {
    const claudeKey = config.claude.apiKey;
    const openaiKey = config.chatgpt.apiKey;
    config.claude.apiKey = "";
    config.chatgpt.apiKey = "";

    try {
      const claude = await getStatus("claude");
      const chatgpt = await getStatus("chatgpt");
      assert.equal(claude.ready, false);
      assert.match(claude.missing[0], /ANTHROPIC_API_KEY/);
      assert.equal(chatgpt.ready, false);
      assert.match(chatgpt.missing[0], /OPENAI_API_KEY/);
    } finally {
      config.claude.apiKey = claudeKey;
      config.chatgpt.apiKey = openaiKey;
    }
  });

  it("says Claude is ready when the key exists", async () => {
    const status = await getStatus("claude");
    assert.equal(status.ready, true);
    assert.deepEqual(status.missing, []);
  });

  it("says Ollama is ready when the model is installed", async () => {
    restoreFetch = stubFetch(async () =>
      jsonResponse({ models: [{ name: "llama3.1:latest" }] }),
    );
    const status = await getStatus("ollama");
    assert.equal(status.ready, true);
  });

  it("says which model to install when it is missing", async () => {
    restoreFetch = stubFetch(async () =>
      jsonResponse({ models: [{ name: "other:latest" }] }),
    );
    const status = await getStatus("ollama");
    assert.equal(status.ready, false);
    assert.match(status.missing[0], /ollama pull llama3.1/);
  });

  it("says Ollama is closed when it does not answer", async () => {
    restoreFetch = stubFetch(async () => {
      throw new Error("connect ECONNREFUSED");
    });
    const status = await getStatus("ollama");
    assert.equal(status.ready, false);
    assert.match(status.missing[0], /Ollama não respondeu/);
  });
});

describe("rewriteArticles", () => {
  const article = {
    id: 1,
    title: "Old",
    summary: "Old summary",
    source: "S",
    category: "TECH",
  };

  it("returns the new texts", async () => {
    stubAi('{"title":"New title","summary":"New summary.","category":"IA"}');
    const { improved, failed } = await rewriteArticles([article], "ollama");

    assert.deepEqual(improved, [
      { id: 1, title: "New title", summary: "New summary.", category: "IA" },
    ]);
    assert.deepEqual(failed, []);
  });

  it("keeps the old category when the AI invents one", async () => {
    stubAi('{"title":"New","summary":"S.","category":"INVENTED"}');
    const { improved } = await rewriteArticles([article], "ollama");
    assert.equal(improved[0].category, "TECH");
  });

  it("understands a JSON wrapped in extra text", async () => {
    stubAi(
      'Here it is: {"title":"New","summary":"S.","category":"DEV"} Hope it helps!',
    );
    const { improved } = await rewriteArticles([article], "ollama");
    assert.equal(improved[0].title, "New");
  });

  it("reports the article that the AI could not rewrite", async () => {
    mock.method(console, "log", () => {});
    stubAi("not a json");
    const { improved, failed } = await rewriteArticles([article], "ollama");

    assert.deepEqual(improved, []);
    assert.equal(failed[0].id, 1);
  });
});

describe("generateCaption", () => {
  const articles = [{ title: "A", summary: "a." }];

  it("splits the caption and the hashtags", async () => {
    stubAi("Great week in tech!\n\nSave and follow.\nHashtags: #IA #Dev #IA");
    const result = await generateCaption(articles, "ollama");

    assert.equal(result.caption, "Great week in tech!\n\nSave and follow.");
    assert.deepEqual(result.hashtags, ["#IA", "#Dev"]);
  });

  it("removes the label, the quotes and the # left behind", async () => {
    stubAi('Legenda: "Great week in tech!"\n#Hashtags: #IA #Dev');
    const result = await generateCaption(articles, "ollama");

    assert.equal(result.caption, "Great week in tech!");
    assert.deepEqual(result.hashtags, ["#IA", "#Dev"]);
  });

  it("finds the hashtags when the AI forgets the marker", async () => {
    stubAi("Great week in tech!\n#IA #Dev #Node #Tech");
    const result = await generateCaption(articles, "ollama");

    assert.equal(result.caption, "Great week in tech!");
    assert.equal(result.hashtags.length, 4);
  });

  it("returns an empty list when there are no hashtags", async () => {
    stubAi("Just the text.");
    const result = await generateCaption(articles, "ollama");

    assert.equal(result.caption, "Just the text.");
    assert.deepEqual(result.hashtags, []);
  });

  it("keeps at most 15 hashtags", async () => {
    const tags = Array.from({ length: 20 }, (_, index) => `#tag${index}`).join(
      " ",
    );
    stubAi(`Text.\nHashtags: ${tags}`);
    const result = await generateCaption(articles, "ollama");
    assert.equal(result.hashtags.length, 15);
  });

  it("throws when the AI sends only hashtags", async () => {
    stubAi("Hashtags: #IA #Dev");
    await assert.rejects(
      generateCaption(articles, "ollama"),
      /não devolveu uma legenda/,
    );
  });
});

describe("curateArticles", () => {
  const articles = [1, 2, 3, 4].map((id) => ({
    id,
    title: `Title ${id}`,
    source: "S",
  }));

  it("returns the picks with the reason", async () => {
    stubAi(
      '{"picks":[{"id":2,"reason":" Relevant. "},{"id":4,"reason":"Big news."}]}',
    );
    const picks = await curateArticles(articles, 2, "ollama");

    assert.deepEqual(picks, [
      { id: 2, reason: "Relevant." },
      { id: 4, reason: "Big news." },
    ]);
  });

  it("puts the ids and the titles of the list in the prompt", async () => {
    const calls = stubAi('{"picks":[{"id":1}]}');
    await curateArticles(articles, 3, "ollama");

    const prompt = calls[0].body.messages[1].content;
    assert.match(prompt, /1\. \[S\] Title 1/);
    assert.match(prompt, /as 3 melhores/);
  });

  it("accepts ids written as text and drops the repeated ones", async () => {
    stubAi('{"picks":[{"id":"3"},{"id":3},{"id":1}]}');
    const picks = await curateArticles(articles, 5, "ollama");
    assert.deepEqual(
      picks.map((pick) => pick.id),
      [3, 1],
    );
  });

  it("ignores ids that are not in the list", async () => {
    stubAi('{"picks":[{"id":99},{"id":2}]}');
    const picks = await curateArticles(articles, 5, "ollama");
    assert.deepEqual(
      picks.map((pick) => pick.id),
      [2],
    );
  });

  it("returns no more picks than the asked count", async () => {
    stubAi('{"picks":[{"id":1},{"id":2},{"id":3}]}');
    const picks = await curateArticles(articles, 2, "ollama");
    assert.equal(picks.length, 2);
  });

  it("throws when the answer is not valid", async () => {
    stubAi("nothing useful");
    await assert.rejects(curateArticles(articles, 2, "ollama"), /JSON válido/);

    stubAi('{"escolhidas":[]}');
    await assert.rejects(curateArticles(articles, 2, "ollama"), /JSON válido/);
  });

  it("throws when none of the picks is in the list", async () => {
    stubAi('{"picks":[{"id":50}]}');
    await assert.rejects(
      curateArticles(articles, 2, "ollama"),
      /nenhuma notícia da lista/,
    );
  });
});
