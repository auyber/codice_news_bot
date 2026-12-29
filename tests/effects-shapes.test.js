const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const { startServer } = require("./helpers");

let server;
let logic;

before(async () => {
  server = await startServer(app);
  logic = await import("../src/public/effects/logic.mjs");
});

after(async () => {
  await server.close();
});

describe("SHAPE_BY_CATEGORY", () => {
  it("has a shape for each topic, and none for NEWS", () => {
    assert.deepEqual(logic.SHAPE_BY_CATEGORY, {
      SEC: "hacker",
      IA: "network",
      DEV: "brackets",
      WEB: "globe",
      TOOLS: "gear",
      TECH: "chip",
    });
    assert.equal(logic.SHAPE_BY_CATEGORY.NEWS, undefined);
  });
});

describe("unitsPerPixel and screenToWorld", () => {
  it("converts pixels of the screen into units of the 3D world", () => {
    // at 90 degrees the visible height is 2 * distance
    assert.ok(Math.abs(logic.unitsPerPixel(1000, 90, 10) - 0.02) < 1e-9);

    const upp = 0.02;
    assert.deepEqual(logic.screenToWorld(500, 500, 1000, 1000, upp), {
      x: 0,
      y: -0,
    });
    // the top of the screen is up, so y grows when the pixel goes up
    assert.equal(logic.screenToWorld(0, 0, 1000, 1000, upp).y, 10);
    assert.equal(logic.screenToWorld(0, 0, 1000, 1000, upp).x, -10);
  });
});

describe("planPlacement", () => {
  const wide = { viewportWidth: 1440, contentLeft: 150, contentRight: 1290 };

  it("centers the shape in the margin of each side", () => {
    assert.deepEqual(logic.planPlacement({ ...wide, side: "left" }), {
      centerX: 75,
      size: 105,
    });
    assert.deepEqual(logic.planPlacement({ ...wide, side: "right" }), {
      centerX: 1365,
      size: 105,
    });
  });

  it("never makes the shape bigger than the maximum", () => {
    const huge = { viewportWidth: 3000, contentLeft: 1050, contentRight: 1950 };
    const placement = logic.planPlacement({ ...huge, side: "left" });
    assert.equal(placement.size, logic.MAX_SHAPE_PX);
  });

  it("gives up when the margin is too thin", () => {
    const narrow = { viewportWidth: 420, contentLeft: 24, contentRight: 396 };
    assert.equal(logic.planPlacement({ ...narrow, side: "left" }), null);
    assert.equal(logic.planPlacement({ ...narrow, side: "right" }), null);
  });
});

describe("oppositeSide and easeOutCubic", () => {
  it("alternates the sides", () => {
    assert.equal(logic.oppositeSide("left"), "right");
    assert.equal(logic.oppositeSide("right"), "left");
  });

  it("goes from 0 to 1 and stays inside this range", () => {
    assert.equal(logic.easeOutCubic(0), 0);
    assert.equal(logic.easeOutCubic(1), 1);
    assert.equal(logic.easeOutCubic(-5), 0);
    assert.equal(logic.easeOutCubic(5), 1);
    assert.ok(logic.easeOutCubic(0.5) > 0.5);
  });
});

describe("lifeEnvelope", () => {
  const life = 7500;

  it("fades in, stays, and fades out", () => {
    assert.equal(logic.lifeEnvelope(0, life), 0);
    assert.equal(logic.lifeEnvelope(350, life), 0.5);
    assert.equal(logic.lifeEnvelope(3000, life), 1);
    assert.ok(logic.lifeEnvelope(7000, life) < 1);
    assert.equal(logic.lifeEnvelope(life, life), 0);
    assert.equal(logic.lifeEnvelope(life + 500, life), 0);
  });

  it("goes away sooner when its card leaves the screen", () => {
    // the card left at 3 s: at 3.9 s the shape is already gone
    assert.equal(logic.lifeEnvelope(3000, life, 3000), 1);
    assert.equal(logic.lifeEnvelope(3450, life, 3000), 0.5);
    assert.equal(logic.lifeEnvelope(3900, life, 3000), 0);
  });
});

describe("createSpawner", () => {
  it("accepts only the categories that have a shape", () => {
    const spawner = logic.createSpawner();
    assert.equal(spawner.tryStart("NEWS", 0), null);
    assert.equal(spawner.tryStart("INVENTED", 0), null);
    assert.notEqual(spawner.tryStart("SEC", 0), null);
  });

  it("limits how many shapes are on the screen", () => {
    const spawner = logic.createSpawner({ maxActive: 2, minGapMs: 0 });
    const first = spawner.tryStart("SEC", 0);
    const second = spawner.tryStart("IA", 10);

    assert.notEqual(second, null);
    assert.equal(spawner.activeCount, 2);
    assert.equal(spawner.tryStart("DEV", 20), null);

    spawner.finish(first);
    assert.equal(spawner.activeCount, 1);
    assert.notEqual(spawner.tryStart("DEV", 30), null);
  });

  it("waits a minimum time between two shapes", () => {
    const spawner = logic.createSpawner({ minGapMs: 1800 });
    assert.notEqual(spawner.tryStart("SEC", 0), null);
    assert.equal(spawner.tryStart("IA", 1000), null);
    assert.notEqual(spawner.tryStart("IA", 1800), null);
  });

  it("does not repeat the same category before its cooldown", () => {
    const spawner = logic.createSpawner({
      maxActive: 5,
      minGapMs: 0,
      cooldownMs: { SEC: 6000 },
      defaultCooldownMs: 9000,
    });

    const id = spawner.tryStart("SEC", 0);
    spawner.finish(id);
    assert.equal(spawner.tryStart("SEC", 5999), null);
    assert.notEqual(spawner.tryStart("SEC", 6000), null);

    // categories without their own cooldown use the default one
    const web = spawner.tryStart("WEB", 10000);
    spawner.finish(web);
    assert.equal(spawner.tryStart("WEB", 18999), null);
    assert.notEqual(spawner.tryStart("WEB", 19000), null);
  });
});

describe("files of the shapes", () => {
  it("serves the module of the shapes with the JavaScript type", async () => {
    const response = await fetch(`${server.url}/effects/shapes.mjs`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /javascript/);
  });
});
