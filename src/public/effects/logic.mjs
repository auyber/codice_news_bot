// The rules of the visual effects, with no browser and no 3D library, so they
// can be tested with `npm test`

// The shape of each topic. NEWS has none on purpose
export const SHAPE_BY_CATEGORY = {
  SEC: "hacker",
  IA: "network",
  DEV: "brackets",
  WEB: "globe",
  TOOLS: "gear",
  TECH: "chip",
};

// The shapes come one after the other, in this order, and then start again
export const SHAPE_ORDER = Object.keys(SHAPE_BY_CATEGORY);

export const DEFAULT_ACCENT = "#E05A2B";

// The margin beside the list must have at least this width to hold a shape
export const MIN_MARGIN_PX = 120;
export const MAX_SHAPE_PX = 170;

export const SHAPE_DURATION_MS = 7500;
// Pause between a shape going away and the next one coming
export const SHAPE_GAP_MS = 1200;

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

export const easeOutCubic = (t) => 1 - (1 - Math.min(Math.max(t, 0), 1)) ** 3;

// 0 to 1 over the life of a shape: fades in, stays, fades out
export const lifeEnvelope = (elapsedMs, durationMs) => {
  const appear = elapsedMs / FADE_IN_MS;
  const vanish = (durationMs - elapsedMs) / FADE_OUT_MS;

  return Math.min(Math.max(Math.min(appear, vanish), 0), 1);
};

// The next position of the sequence, going back to the first after the last
export const nextShapeIndex = (index, total = SHAPE_ORDER.length) =>
  (index + 1) % total;

// The rain falls faster while the page scrolls: 1 when still, up to 1 + max
export const rainBoost = (scrollSpeedPxPerSecond, max = 4) =>
  1 + Math.min(Math.abs(scrollSpeedPxPerSecond) / 900, max);
