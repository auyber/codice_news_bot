// The rules of the visual effects, with no browser and no 3D library, so they
// can be tested with `npm test`

// Which shape appears for each category. NEWS has none on purpose
export const SHAPE_BY_CATEGORY = {
  SEC: "hacker",
  IA: "network",
  DEV: "brackets",
  WEB: "globe",
  TOOLS: "gear",
  TECH: "chip",
};

export const DEFAULT_ACCENT = "#E05A2B";

// The margins beside the list must have at least this width to hold a shape
export const MIN_MARGIN_PX = 120;
export const MAX_SHAPE_PX = 170;

export const SHAPE_DURATION_MS = 7500;

const FADE_IN_MS = 700;
const FADE_OUT_MS = 900;

// "#abc" or "#aabbcc" into { r, g, b } from 0 to 1. Anything else, the default
export const hexToRgb = (hex, fallback = DEFAULT_ACCENT) => {
  const read = (value) => {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim());
    if (!match) {
      return null;
    }
    const digits =
      match[1].length === 3
        ? [...match[1]].map((digit) => digit + digit).join("")
        : match[1];
    const number = parseInt(digits, 16);
    return {
      r: ((number >> 16) & 255) / 255,
      g: ((number >> 8) & 255) / 255,
      b: (number & 255) / 255,
    };
  };

  return read(hex) ?? read(fallback);
};

// The effects start on, unless the system asks for less motion. A choice made
// with the button ("on" or "off") wins over the system
export const effectsEnabledByDefault = ({ stored, reducedMotion }) => {
  if (stored === "on") {
    return true;
  }
  if (stored === "off") {
    return false;
  }
  return !reducedMotion;
};

// How many world units one pixel is worth on the plane at `distance` from the camera
export const unitsPerPixel = (viewportHeight, fovDegrees, distance) =>
  (2 * Math.tan((fovDegrees * Math.PI) / 360) * distance) / viewportHeight;

// A point of the screen (pixels) into the world of the plane in front of the camera
export const screenToWorld = (x, y, viewportWidth, viewportHeight, upp) => ({
  x: (x - viewportWidth / 2) * upp,
  y: -(y - viewportHeight / 2) * upp,
});

// Where a shape goes in the margin of the list, or null when the margin is too thin
export const planPlacement = ({
  viewportWidth,
  contentLeft,
  contentRight,
  side,
}) => {
  const margin = side === "left" ? contentLeft : viewportWidth - contentRight;
  if (margin < MIN_MARGIN_PX) {
    return null;
  }

  return {
    centerX: side === "left" ? margin / 2 : viewportWidth - margin / 2,
    size: Math.min(MAX_SHAPE_PX, margin * 0.7),
  };
};

export const oppositeSide = (side) => (side === "left" ? "right" : "left");

export const easeOutCubic = (t) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

// 0 to 1 over the life of a shape: fades in, stays, fades out.
// `leftAt` is the moment (ms since it started) its card left the screen: the
// shape then goes away earlier instead of staying beside nothing
export const lifeEnvelope = (elapsedMs, durationMs, leftAt = null) => {
  const endAt =
    leftAt === null ? durationMs : Math.min(durationMs, leftAt + FADE_OUT_MS);
  const appear = elapsedMs / FADE_IN_MS;
  const vanish = (endAt - elapsedMs) / FADE_OUT_MS;

  return Math.min(Math.max(Math.min(appear, vanish), 0), 1);
};

// The rain falls faster while the page scrolls: 1 when still, up to 1 + max
export const rainBoost = (scrollSpeedPxPerSecond, max = 4) =>
  1 + Math.min(Math.abs(scrollSpeedPxPerSecond) / 900, max);

// Decides when a shape can appear, so the screen never fills up
export const createSpawner = ({
  maxActive = 2,
  minGapMs = 1800,
  cooldownMs = {},
  defaultCooldownMs = 9000,
} = {}) => {
  const active = new Set();
  const lastByCategory = new Map();
  let lastStart = -Infinity;
  let counter = 0;

  return {
    // Returns an id when the shape can appear now, or null
    tryStart(category, now) {
      if (!SHAPE_BY_CATEGORY[category]) {
        return null;
      }
      if (active.size >= maxActive || now - lastStart < minGapMs) {
        return null;
      }
      const cooldown = cooldownMs[category] ?? defaultCooldownMs;
      if (now - (lastByCategory.get(category) ?? -Infinity) < cooldown) {
        return null;
      }

      counter += 1;
      active.add(counter);
      lastStart = now;
      lastByCategory.set(category, now);
      return counter;
    },
    finish(id) {
      active.delete(id);
    },
    get activeCount() {
      return active.size;
    },
  };
};
