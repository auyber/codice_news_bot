import * as THREE from "three";
import { createRain } from "./rain.mjs";
import { buildShape } from "./shapes.mjs";
import {
  SHAPE_BY_CATEGORY,
  SHAPE_DURATION_MS,
  DEFAULT_ACCENT,
  createSpawner,
  easeOutCubic,
  effectsEnabledByDefault,
  hexToRgb,
  lifeEnvelope,
  oppositeSide,
  planPlacement,
  rainBoost,
  screenToWorld,
  unitsPerPixel,
} from "./logic.mjs";

const FOV = 50;
const CAMERA_Z = 10;
const STORAGE_KEY = "codice-effects";

const toggleButton = document.querySelector("#effects-toggle");
const list = document.querySelector("#app");

// localStorage can be blocked: the effects still work, they just forget the choice
const readChoice = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    return null;
  }
};
const saveChoice = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch (err) {
    // nothing to do
  }
};

const loadBrandColor = async () => {
  try {
    const response = await fetch("/api/brand");
    const { accentColor } = await response.json();
    return hexToRgb(accentColor);
  } catch (err) {
    return hexToRgb(DEFAULT_ACCENT);
  }
};

const hasWebGl = () => {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch (err) {
    return false;
  }
};

const start = async () => {
  if (!hasWebGl()) {
    toggleButton.hidden = true;
    return;
  }

  const color = await loadBrandColor();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = effectsEnabledByDefault({
    stored: readChoice(),
    reducedMotion,
  });

  const canvas = document.createElement("canvas");
  canvas.id = "effects-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x0a0d12, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.position.set(0, 0, CAMERA_Z);

  const rain = createRain({ color, fov: FOV });
  scene.add(rain.mesh);

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  // ---- scroll and mouse ----
  let lastScrollY = scrollY;
  let scrollSpeed = 0;
  const mouse = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
  addEventListener(
    "pointermove",
    (event) => {
      mouse.x = (event.clientX / innerWidth) * 2 - 1;
      mouse.y = (event.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  // ---- shapes beside the cards ----
  const spawner = createSpawner({
    maxActive: 2,
    minGapMs: 1800,
    cooldownMs: { SEC: 6000, TECH: 20000 },
  });
  const shapes = [];
  let nextSide = "right";

  const spawnShape = (card, now) => {
    const category = card.dataset.category;
    const side = nextSide;
    const content = list.getBoundingClientRect();
    const placement = planPlacement({
      viewportWidth: innerWidth,
      contentLeft: content.left,
      contentRight: content.right,
      side,
    });
    if (!placement) {
      return;
    }

    const id = spawner.tryStart(category, now);
    if (id === null) {
      return;
    }
    nextSide = oppositeSide(side);

    const built = buildShape(SHAPE_BY_CATEGORY[category], color);
    built.setOpacity(0);
    scene.add(built.group);
    shapes.push({
      id,
      card,
      side,
      placement,
      built,
      startedAt: now,
      leftAt: null,
      y: null,
    });
  };

  const removeShape = (shape) => {
    scene.remove(shape.built.group);
    shape.built.dispose();
    spawner.finish(shape.id);
    shapes.splice(shapes.indexOf(shape), 1);
  };

  const updateShapes = (now) => {
    const upp = unitsPerPixel(innerHeight, FOV, CAMERA_Z);

    [...shapes].forEach((shape) => {
      const elapsed = now - shape.startedAt;
      const rect = shape.card.getBoundingClientRect();
      const onScreen = rect.bottom > 0 && rect.top < innerHeight;
      if (!onScreen && shape.leftAt === null) {
        shape.leftAt = elapsed;
      }

      const envelope = lifeEnvelope(elapsed, SHAPE_DURATION_MS, shape.leftAt);
      if (
        elapsed >= SHAPE_DURATION_MS ||
        (shape.leftAt !== null && envelope === 0)
      ) {
        removeShape(shape);
        return;
      }

      // the shape follows its card while the page scrolls
      const targetY = Math.min(
        Math.max(rect.top + rect.height / 2, 80),
        innerHeight - 80,
      );
      shape.y =
        shape.y === null ? targetY : shape.y + (targetY - shape.y) * 0.12;

      // it comes in from the edge of the screen and goes back the same way
      const slide =
        (1 - easeOutCubic(envelope)) * 140 * (shape.side === "left" ? -1 : 1);
      const world = screenToWorld(
        shape.placement.centerX + slide,
        shape.y,
        innerWidth,
        innerHeight,
        upp,
      );
      const scale = (shape.placement.size * upp) / shape.built.height;

      shape.built.group.position.set(world.x, world.y, 0);
      shape.built.group.scale.setScalar(scale);
      shape.built.update(elapsed / 1000);
      shape.built.setOpacity(envelope);
    });
  };

  // A card that is almost fully visible calls for its shape
  const observer = new IntersectionObserver(
    (entries) => {
      if (!enabled || document.hidden) {
        return;
      }
      const now = performance.now();
      entries
        .filter((entry) => entry.isIntersecting)
        .forEach((entry) => spawnShape(entry.target, now));
    },
    { threshold: 0.9 },
  );

  const watchCards = () => {
    list.querySelectorAll("li[data-category]").forEach((card) => {
      observer.unobserve(card);
      observer.observe(card);
    });
  };
  new MutationObserver(watchCards).observe(list, { childList: true });
  watchCards();

  // ---- loop ----
  let rainClock = Math.random() * 100;
  let lastFrame = performance.now();
  let frameId = 0;

  const frame = (now) => {
    frameId = requestAnimationFrame(frame);
    const delta = Math.min((now - lastFrame) / 1000, 0.1);
    lastFrame = now;

    const instant = delta > 0 ? (scrollY - lastScrollY) / delta : 0;
    lastScrollY = scrollY;
    scrollSpeed += (instant - scrollSpeed) * Math.min(delta * 6, 1);
    rainClock += delta * rainBoost(scrollSpeed);

    mouse.smoothX += (mouse.x - mouse.smoothX) * Math.min(delta * 3, 1);
    mouse.smoothY += (mouse.y - mouse.smoothY) * Math.min(delta * 3, 1);
    camera.position.x = mouse.smoothX * 0.8;
    camera.position.y = -mouse.smoothY * 0.5;
    camera.lookAt(0, 0, 0);

    rain.update({
      time: rainClock,
      scroll: scrollY / innerHeight,
      aspect: camera.aspect,
    });
    updateShapes(now);
    renderer.render(scene, camera);
  };

  const run = () => {
    cancelAnimationFrame(frameId);
    lastFrame = performance.now();
    lastScrollY = scrollY;
    frameId = requestAnimationFrame(frame);
  };

  const stop = () => cancelAnimationFrame(frameId);

  const apply = () => {
    canvas.hidden = !enabled;
    toggleButton.setAttribute("aria-pressed", String(enabled));
    toggleButton.textContent = `Efeitos 3D: ${enabled ? "ligados" : "desligados"}`;
    // without the canvas the page background is the dark color of the CSS
    document.documentElement.classList.toggle("effects-on", enabled);

    if (enabled && !document.hidden) {
      run();
    } else {
      stop();
      [...shapes].forEach(removeShape);
    }
  };

  toggleButton.addEventListener("click", () => {
    enabled = !enabled;
    saveChoice(enabled ? "on" : "off");
    apply();
  });

  // nothing is drawn while the tab is hidden
  document.addEventListener("visibilitychange", apply);

  toggleButton.hidden = false;
  apply();

  // for the tests of the real browser and for curious people
  window.codiceEffects = { rain, shapes, spawner, scene, camera, renderer };
};

start();
