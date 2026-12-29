const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

// "18:0" is not accepted, so every time has two digits
const normalize = (hours, minutes) =>
  `${String(hours).padStart(2, "0")}:${minutes}`;

// Reads "08:00, 18:00" into a sorted list without repeated times.
// Anything that is not a time of the day goes to `invalid`
const parseTimes = (value = "") => {
  const text = String(value).trim();
  if (text === "" || text.toLowerCase() === "off") {
    return { times: [], invalid: [] };
  }

  const times = new Set();
  const invalid = [];

  for (const part of text.split(",")) {
    const match = TIME_PATTERN.exec(part.trim());
    if (match) {
      times.add(normalize(match[1], match[2]));
    } else {
      invalid.push(part.trim());
    }
  }

  return { times: [...times].sort(), invalid };
};

// The first of the times that comes after `now`, today or tomorrow
const getNextRun = (times, now = new Date()) => {
  if (times.length === 0) {
    return null;
  }

  for (const dayOffset of [0, 1]) {
    for (const time of times) {
      const [hours, minutes] = time.split(":").map(Number);
      const candidate = new Date(now);
      candidate.setDate(candidate.getDate() + dayOffset);
      candidate.setHours(hours, minutes, 0, 0);

      if (candidate > now) {
        return candidate;
      }
    }
  }

  return null;
};

let current = null;

// Runs `task` at each time of the day. The timer is a single setTimeout that
// schedules the next one, so nothing needs to be installed.
// `now`, `setTimer` and `clearTimer` can be replaced, which is how the tests
// control the clock
const startScheduler = ({
  times,
  task,
  now = () => new Date(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) => {
  let timer = null;
  let next = null;
  let running = false;
  let lastRun = null;

  const schedule = (from) => {
    next = getNextRun(times, from);
    if (!next) {
      return;
    }

    timer = setTimer(run, Math.max(next - now(), 0));
    // The timer alone must not keep the server alive
    timer?.unref?.();
  };

  async function run() {
    const planned = next;
    // The timer can fire a few milliseconds early: never pick the same time again
    const from = new Date(Math.max(now().getTime(), planned.getTime()));

    if (running) {
      console.log("Scheduled fetch skipped: the last one is still running.");
    } else {
      running = true;
      const startedAt = now();
      try {
        const result = await task();
        lastRun = { at: startedAt.toISOString(), ...result };
      } catch (err) {
        console.log("Scheduled fetch failed:", err.message);
        lastRun = { at: startedAt.toISOString(), error: err.message };
      } finally {
        running = false;
      }
    }

    schedule(from);
  }

  const stop = () => {
    clearTimer(timer);
    timer = null;
  };

  const getStatus = () => ({
    enabled: times.length > 0,
    times,
    next: next ? next.toISOString() : null,
    running,
    lastRun,
  });

  schedule(now());
  current = { stop, getStatus };
  return current;
};

const getScheduleStatus = () =>
  current
    ? current.getStatus()
    : { enabled: false, times: [], next: null, running: false, lastRun: null };

module.exports = { parseTimes, getNextRun, startScheduler, getScheduleStatus };
