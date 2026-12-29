// The rules of the visual effects, with no browser and no 3D library, so they
// can be tested with `npm test`

export const DEFAULT_ACCENT = "#E05A2B";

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

// The rain falls faster while the page scrolls: 1 when still, up to 1 + max
export const rainBoost = (scrollSpeedPxPerSecond, max = 4) =>
  1 + Math.min(Math.abs(scrollSpeedPxPerSecond) / 900, max);
