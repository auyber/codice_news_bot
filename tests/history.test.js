const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const app = require("../src/app");
const Carousel = require("../src/models/Carousel");
const { HISTORY_DIR, saveCarousel } = require("../src/services/history");
const { startServer } = require("./helpers");

let server;
let sourceDir;

before(async () => {
  await Carousel.sync({ force: true });
  server = await startServer(app);
  sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), "codice-slides-"));
});

after(async () => {
  await server.close();
  fs.rmSync(sourceDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await Carousel.destroy({ where: {} });
});

// Creates fake slides: the content is only a text, not a real image
const makeSlides = (total, text = "slide") =>
  Array.from({ length: total }, (_, index) => {
    const file = path.join(sourceDir, `slide-${index + 1}.png`);
    fs.writeFileSync(file, `${text}-${index + 1}`);
    return file;
  });

const articles = (titles) =>
  titles.map((title) => ({
    title,
    summary: "A summary.",
    category: "TECH",
    source: "Source",
    imageUrl: "https://example.com/not-saved.png",
  }));

describe("saveCarousel", () => {
  it("saves the record and a copy of each slide", async () => {
    const carousel = await saveCarousel({
      files: makeSlides(3),
      articles: articles(["One"]),
      cover: { edition: "7", period: "1 a 7 de dezembro" },
    });

    assert.equal(carousel.edition, "07");
    assert.equal(carousel.period, "1 a 7 de dezembro");
    assert.equal(carousel.slideCount, 3);

    const folder = path.join(HISTORY_DIR, String(carousel.id));
    assert.equal(
      fs.readFileSync(path.join(folder, "slide-2.png"), "utf8"),
      "slide-2",
    );
  });

  it("keeps only the text fields of the articles", async () => {
    const carousel = await saveCarousel({
      files: makeSlides(3),
      articles: articles(["One"]),
    });

    assert.deepEqual(Object.keys(carousel.articles[0]).sort(), [
      "category",
      "source",
      "summary",
      "title",
    ]);
  });

  it("updates the same carousel when it receives its id", async () => {
    const first = await saveCarousel({
      files: makeSlides(4),
      articles: articles(["One", "Two"]),
    });
    const second = await saveCarousel({
      carouselId: first.id,
      files: makeSlides(3, "new"),
      articles: articles(["Edited"]),
    });

    assert.equal(second.id, first.id);
    assert.equal(await Carousel.count(), 1);

    const folder = path.join(HISTORY_DIR, String(first.id));
    assert.deepEqual(fs.readdirSync(folder).sort(), [
      "slide-1.png",
      "slide-2.png",
      "slide-3.png",
    ]);
    assert.equal(
      fs.readFileSync(path.join(folder, "slide-1.png"), "utf8"),
      "new-1",
    );
  });

  it("creates a new carousel when the id does not exist", async () => {
    const carousel = await saveCarousel({
      carouselId: 999,
      files: makeSlides(3),
      articles: articles(["One"]),
    });

    assert.notEqual(carousel.id, 999);
  });
});

describe("GET /api/carousel/history", () => {
  it("lists the carousels from the newest to the oldest", async () => {
    await saveCarousel({ files: makeSlides(3), articles: articles(["A"]) });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await saveCarousel({
      files: makeSlides(4),
      articles: articles(["B", "C"]),
    });

    const response = await fetch(`${server.url}/api/carousel/history`);
    const list = await response.json();

    assert.equal(response.status, 200);
    assert.equal(list.length, 2);
    assert.deepEqual(list[0].titles, ["B", "C"]);
    assert.equal(list[0].slideCount, 4);
    assert.deepEqual(list[1].titles, ["A"]);
  });

  it("answers with an empty list when there is nothing yet", async () => {
    const response = await fetch(`${server.url}/api/carousel/history`);
    assert.deepEqual(await response.json(), []);
  });

  it("serves the saved slides to the panel", async () => {
    const carousel = await saveCarousel({
      files: makeSlides(3),
      articles: articles(["A"]),
    });
    const response = await fetch(
      `${server.url}/output/history/${carousel.id}/slide-1.png`,
    );

    assert.equal(response.status, 200);
    assert.equal(await response.text(), "slide-1");
  });
});

describe("GET /api/carousel/history/:id/download", () => {
  it("sends a ZIP with the saved slides", async () => {
    const carousel = await saveCarousel({
      files: makeSlides(3),
      articles: articles(["A"]),
    });
    const response = await fetch(
      `${server.url}/api/carousel/history/${carousel.id}/download`,
    );
    const bytes = Buffer.from(await response.arrayBuffer());

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/zip");
    assert.match(
      response.headers.get("content-disposition"),
      new RegExp(`carrossel-${carousel.id}\\.zip`),
    );
    // ZIP files start with "PK" and keep the file names as plain text
    assert.equal(bytes.subarray(0, 2).toString(), "PK");
    assert.ok(bytes.includes("slide-01.png"));
    assert.ok(bytes.includes("slide-03.png"));
  });

  it("answers 400 for an invalid id and 404 for an unknown one", async () => {
    const invalid = await fetch(
      `${server.url}/api/carousel/history/abc/download`,
    );
    const unknown = await fetch(
      `${server.url}/api/carousel/history/999/download`,
    );

    assert.equal(invalid.status, 400);
    assert.equal(unknown.status, 404);
  });

  it("answers 404 when the files of the carousel are gone", async () => {
    const carousel = await saveCarousel({
      files: makeSlides(3),
      articles: articles(["A"]),
    });
    fs.rmSync(path.join(HISTORY_DIR, String(carousel.id)), { recursive: true });

    const response = await fetch(
      `${server.url}/api/carousel/history/${carousel.id}/download`,
    );
    assert.equal(response.status, 404);
  });
});
