const {
  describe,
  it,
  before,
  after,
  beforeEach,
  afterEach,
} = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const Article = require("../src/models/Article");
const { startServer, jsonResponse, stubFetch, postJson } = require("./helpers");

let server;
let restoreFetch = () => {};

before(async () => {
  await Article.sync({ force: true });
  server = await startServer(app);
});

after(async () => {
  await server.close();
});

beforeEach(async () => {
  await Article.destroy({ where: {} });
});

afterEach(() => {
  restoreFetch();
});

const get = (path) => fetch(`${server.url}${path}`);
const post = (path, body) => postJson(`${server.url}${path}`, body);

// Ollama answers the status check and the chat with what the test needs
const stubOllama = (replyText) => {
  restoreFetch = stubFetch(async (url) => {
    if (url.endsWith("/api/tags")) {
      return jsonResponse({ models: [{ name: "llama3.1:latest" }] });
    }
    return jsonResponse({ message: { content: replyText } });
  });
};

describe("panel", () => {
  it("serves the panel page", async () => {
    const response = await get("/");
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Codice News Bot/);
  });
});

describe("GET /api/news", () => {
  const seed = () =>
    Article.bulkCreate([
      {
        guid: "old",
        title: "Old",
        link: "l1",
        publishedAt: "2026-12-01T12:00:00.000Z",
      },
      {
        guid: "mid",
        title: "Mid",
        link: "l2",
        publishedAt: "2026-12-10T12:00:00.000Z",
      },
      {
        guid: "new",
        title: "New",
        link: "l3",
        publishedAt: "2026-12-20T12:00:00.000Z",
      },
    ]);

  it("lists the articles from the newest to the oldest", async () => {
    await seed();
    const articles = await (await get("/api/news")).json();
    assert.deepEqual(
      articles.map((a) => a.title),
      ["New", "Mid", "Old"],
    );
  });

  it("filters by date, including the whole last day", async () => {
    await seed();
    const articles = await (
      await get("/api/news?from=2026-12-05&to=2026-12-10")
    ).json();
    assert.deepEqual(
      articles.map((a) => a.title),
      ["Mid"],
    );
  });

  it("answers 400 for an invalid date", async () => {
    const response = await get("/api/news?from=not-a-date");
    assert.equal(response.status, 400);
  });
});

describe("POST /api/carousel/generate", () => {
  it("answers 400 without ids or with too many ids", async () => {
    assert.equal((await post("/api/carousel/generate", {})).status, 400);
    assert.equal(
      (await post("/api/carousel/generate", { articleIds: [] })).status,
      400,
    );

    const tooMany = Array.from({ length: 19 }, (_, index) => index + 1);
    assert.equal(
      (await post("/api/carousel/generate", { articleIds: tooMany })).status,
      400,
    );
  });

  it("answers 400 for an empty title or an image that is not a web address", async () => {
    const emptyTitle = { articleIds: [1], edits: { 1: { title: "" } } };
    const badImage = {
      articleIds: [1],
      edits: { 1: { imageUrl: "file:///x.png" } },
    };

    assert.equal(
      (await post("/api/carousel/generate", emptyTitle)).status,
      400,
    );
    assert.equal((await post("/api/carousel/generate", badImage)).status, 400);
  });

  it("answers 404 when an article does not exist", async () => {
    const response = await post("/api/carousel/generate", {
      articleIds: [999],
    });
    assert.equal(response.status, 404);
  });
});

describe("GET /api/carousel/download", () => {
  it("answers 400 for an invalid number of slides", async () => {
    for (const total of ["", "abc", "2", "21"]) {
      const response = await get(`/api/carousel/download?total=${total}`);
      assert.equal(response.status, 400, `total=${total}`);
    }
  });
});

describe("GET /api/ai/status", () => {
  it("checks the default provider", async () => {
    stubOllama("");
    const status = await (await get("/api/ai/status")).json();

    assert.equal(status.provider, "ollama");
    assert.equal(status.ready, true);
  });

  it("checks the provider chosen in the query", async () => {
    const status = await (await get("/api/ai/status?provider=none")).json();

    assert.equal(status.enabled, false);
    assert.equal(status.ready, false);
  });

  it("answers 400 for an unknown provider", async () => {
    assert.equal((await get("/api/ai/status?provider=gemini")).status, 400);
  });
});

describe("POST /api/ai/curate", () => {
  const items = [
    { id: 1, title: "One", source: "S" },
    { id: 2, title: "Two", source: "S" },
  ];

  it("returns the picks", async () => {
    stubOllama('{"picks":[{"id":2,"reason":"Good one."}]}');
    const response = await post("/api/ai/curate", { items, count: 1 });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      picks: [{ id: 2, reason: "Good one." }],
    });
  });

  it("answers 400 for a body that is not valid", async () => {
    assert.equal((await post("/api/ai/curate", {})).status, 400);
    assert.equal((await post("/api/ai/curate", { items: [] })).status, 400);
    assert.equal(
      (await post("/api/ai/curate", { items: [{ id: 1 }] })).status,
      400,
    );

    const tooMany = Array.from({ length: 61 }, (_, index) => ({
      id: index,
      title: "T",
    }));
    assert.equal(
      (await post("/api/ai/curate", { items: tooMany })).status,
      400,
    );
  });

  it("answers 400 for a count that is not valid", async () => {
    for (const count of [0, 19, "3", 1.5]) {
      const response = await post("/api/ai/curate", { items, count });
      assert.equal(response.status, 400, `count=${count}`);
    }
  });

  it("answers 400 for an unknown provider", async () => {
    const response = await post("/api/ai/curate", {
      items,
      provider: "gemini",
    });
    assert.equal(response.status, 400);
  });

  it("answers 409 when the AI is off", async () => {
    const response = await post("/api/ai/curate", { items, provider: "none" });
    const data = await response.json();

    assert.equal(response.status, 409);
    assert.equal(data.error, "A IA está desligada.");
  });

  it("answers 502 when the AI sends something useless", async () => {
    stubOllama("nothing useful");
    const response = await post("/api/ai/curate", { items });
    const data = await response.json();

    assert.equal(response.status, 502);
    assert.match(data.details, /JSON válido/);
  });
});

describe("POST /api/ai/rewrite", () => {
  const items = [
    {
      id: 1,
      title: "Old title",
      summary: "Old.",
      source: "S",
      category: "TECH",
    },
  ];

  it("returns the new texts", async () => {
    stubOllama('{"title":"New title","summary":"New.","category":"DEV"}');
    const data = await (await post("/api/ai/rewrite", { items })).json();

    assert.equal(data.improved[0].title, "New title");
    assert.deepEqual(data.failed, []);
  });

  it("answers 400 without articles and 409 when the AI is off", async () => {
    assert.equal((await post("/api/ai/rewrite", { items: [] })).status, 400);
    assert.equal(
      (await post("/api/ai/rewrite", { items, provider: "none" })).status,
      409,
    );
  });

  it("answers 502 when no article could be improved", async () => {
    stubOllama("nothing useful");
    const response = await post("/api/ai/rewrite", { items });

    assert.equal(response.status, 502);
    assert.equal((await response.json()).failed.length, 1);
  });
});

describe("POST /api/ai/caption", () => {
  const items = [{ id: 1, title: "A title", summary: "A summary." }];

  it("returns the caption and the hashtags", async () => {
    stubOllama("Nice week!\nHashtags: #IA #Dev");
    const data = await (await post("/api/ai/caption", { items })).json();

    assert.equal(data.caption, "Nice week!");
    assert.deepEqual(data.hashtags, ["#IA", "#Dev"]);
  });

  it("answers 400 without articles and 409 when the AI is off", async () => {
    assert.equal((await post("/api/ai/caption", {})).status, 400);
    assert.equal(
      (await post("/api/ai/caption", { items, provider: "none" })).status,
      409,
    );
  });

  it("answers 502 when the AI sends only hashtags", async () => {
    stubOllama("Hashtags: #IA #Dev");
    assert.equal((await post("/api/ai/caption", { items })).status, 502);
  });
});
