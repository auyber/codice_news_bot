const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const { startServer } = require("./helpers");

let server;
let logic;

before(async () => {
  server = await startServer(app);
  // the effects are ES modules, so they are loaded with import()
  logic = await import("../src/public/effects/logic.mjs");
});

after(async () => {
  await server.close();
});

describe("hexToRgb", () => {
  it("reads colors with 6 and with 3 digits, from 0 to 1", () => {
    assert.deepEqual(logic.hexToRgb("#ff0000"), { r: 1, g: 0, b: 0 });
    assert.deepEqual(logic.hexToRgb("0f0"), { r: 0, g: 1, b: 0 });
  });

  it("uses the default color when it is not a color", () => {
    const fallback = logic.hexToRgb(logic.DEFAULT_ACCENT);
    assert.deepEqual(logic.hexToRgb("orange"), fallback);
    assert.deepEqual(logic.hexToRgb(undefined), fallback);
  });
});

describe("effectsEnabledByDefault", () => {
  it("starts on, unless the system asks for less motion", () => {
    assert.equal(logic.effectsEnabledByDefault({ reducedMotion: false }), true);
    assert.equal(logic.effectsEnabledByDefault({ reducedMotion: true }), false);
  });

  it("obeys what the person chose with the button", () => {
    const on = { stored: "on", reducedMotion: true };
    const off = { stored: "off", reducedMotion: false };

    assert.equal(logic.effectsEnabledByDefault(on), true);
    assert.equal(logic.effectsEnabledByDefault(off), false);
  });
});

describe("rainBoost", () => {
  it("is 1 when the page is still and grows with the scroll", () => {
    assert.equal(logic.rainBoost(0), 1);
    assert.ok(logic.rainBoost(900) > logic.rainBoost(300));
    assert.equal(logic.rainBoost(-900), logic.rainBoost(900));
  });

  it("has a limit, so a fast scroll does not make a blur", () => {
    assert.equal(logic.rainBoost(1e6), 5);
    assert.equal(logic.rainBoost(1e6, 2), 3);
  });
});

describe("files of the effects", () => {
  it("serves the modules with the JavaScript type", async () => {
    for (const file of ["index", "logic", "rain"]) {
      const response = await fetch(`${server.url}/effects/${file}.mjs`);
      assert.equal(response.status, 200, file);
      assert.match(response.headers.get("content-type"), /javascript/, file);
    }
  });

  it("serves the 3D library from node_modules, with no internet", async () => {
    for (const file of ["three.module.js", "three.core.js"]) {
      const response = await fetch(`${server.url}/vendor/three/${file}`);
      assert.equal(response.status, 200, file);
      assert.match(response.headers.get("content-type"), /javascript/, file);
    }
  });

  it("tells the browser where to find three in the page", async () => {
    const page = await (await fetch(`${server.url}/`)).text();
    assert.match(page, /"three": "\/vendor\/three\/three\.module\.js"/);
    assert.match(page, /src="effects\/index\.mjs"/);
  });
});
