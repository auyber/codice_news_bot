const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const brand = require("../config/brand");
const { startServer } = require("./helpers");

let server;

before(async () => {
  server = await startServer(app);
});

after(async () => {
  await server.close();
});

describe("GET /api/brand", () => {
  it("sends the name, the handle and the accent color of the brand", async () => {
    const response = await fetch(`${server.url}/api/brand`);
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(data, {
      name: brand.name,
      handle: brand.handle,
      accentColor: brand.accentColor,
    });
  });

  it("sends a color that the panel accepts", async () => {
    const data = await (await fetch(`${server.url}/api/brand`)).json();
    assert.match(data.accentColor, /^#[0-9a-f]{3,8}$/i);
  });
});
