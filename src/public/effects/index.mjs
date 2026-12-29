import * as THREE from "three";
import { createRain } from "./rain.mjs";
import {
  DEFAULT_ACCENT,
  effectsEnabledByDefault,
  hexToRgb,
  rainBoost,
} from "./logic.mjs";

const FOV = 50;
const CAMERA_Z = 10;
const STORAGE_KEY = "codice-effects";

const toggleButton = document.querySelector("#effects-toggle");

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
  window.codiceEffects = { rain, scene, camera, renderer };
};

start();
