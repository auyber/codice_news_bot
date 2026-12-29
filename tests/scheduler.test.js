const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const {
  parseTimes,
  getNextRun,
  startScheduler,
  getScheduleStatus,
} = require("../src/services/scheduler");
const { startServer } = require("./helpers");

// Dates in the computer time zone, so the tests do not depend on where they run
const at = (hours, minutes = 0, day = 23) =>
  new Date(2026, 11, day, hours, minutes, 0, 0);

describe("parseTimes", () => {
  it("reads the times, sorts them and drops repeated ones", () => {
    const result = parseTimes("18:00, 8:30,08:30");
    assert.deepEqual(result, { times: ["08:30", "18:00"], invalid: [] });
  });

  it("turns the schedule off with an empty value or off", () => {
    for (const value of [undefined, "", "   ", "off", "OFF"]) {
      assert.deepEqual(parseTimes(value), { times: [], invalid: [] });
    }
  });

  it("separates what is not a time of the day", () => {
    const result = parseTimes("25:00,12:60,abc,07:15,");
    assert.deepEqual(result.times, ["07:15"]);
    assert.deepEqual(result.invalid, ["25:00", "12:60", "abc", ""]);
  });
});

describe("getNextRun", () => {
  const times = ["08:00", "18:00"];

  it("picks the next time of the same day", () => {
    assert.deepEqual(getNextRun(times, at(7, 59)), at(8));
    assert.deepEqual(getNextRun(times, at(9)), at(18));
  });

  it("goes to the next day after the last time", () => {
    assert.deepEqual(getNextRun(times, at(19)), at(8, 0, 24));
  });

  it("never returns the exact moment it was asked at", () => {
    assert.deepEqual(getNextRun(times, at(8)), at(18));
  });

  it("goes over the end of the month and of the year", () => {
    const result = getNextRun(times, new Date(2026, 11, 31, 20, 0));
    assert.deepEqual(result, new Date(2027, 0, 1, 8, 0));
  });

  it("answers null without times", () => {
    assert.equal(getNextRun([], at(9)), null);
  });
});

describe("startScheduler", () => {
  // A clock and a timer that the test moves by hand
  const makeClock = (start) => {
    const clock = { current: start, calls: [], cleared: 0 };
    clock.now = () => new Date(clock.current);
    clock.setTimer = (callback, delay) => {
      clock.calls.push({ callback, delay });
      return { unref() {} };
    };
    clock.clearTimer = () => {
      clock.cleared += 1;
    };
    return clock;
  };

  it("waits until the next time and runs the task", async () => {
    const clock = makeClock(at(7, 0));
    let runs = 0;
    const scheduler = startScheduler({
      times: ["08:00", "18:00"],
      task: async () => {
        runs += 1;
        return { created: 4, failed: ["Feed"] };
      },
      ...clock,
    });

    assert.equal(clock.calls[0].delay, 60 * 60 * 1000);
    assert.equal(scheduler.getStatus().next, at(8).toISOString());

    clock.current = at(8);
    await clock.calls[0].callback();

    const status = scheduler.getStatus();
    assert.equal(runs, 1);
    assert.deepEqual(status.lastRun, {
      at: at(8).toISOString(),
      created: 4,
      failed: ["Feed"],
    });
    assert.equal(status.next, at(18).toISOString());
    assert.equal(clock.calls.length, 2);
    assert.equal(clock.calls[1].delay, 10 * 60 * 60 * 1000);
  });

  it("does not repeat a time when the timer fires a little early", async () => {
    const clock = makeClock(at(7, 0));
    const scheduler = startScheduler({
      times: ["08:00", "18:00"],
      task: async () => ({ created: 0, failed: [] }),
      ...clock,
    });

    clock.current = new Date(at(8).getTime() - 5);
    await clock.calls[0].callback();

    assert.equal(scheduler.getStatus().next, at(18).toISOString());
  });

  it("keeps going after the task fails", async () => {
    const clock = makeClock(at(7, 0));
    const originalLog = console.log;
    console.log = () => {};

    const scheduler = startScheduler({
      times: ["08:00"],
      task: async () => {
        throw new Error("no network");
      },
      ...clock,
    });

    clock.current = at(8);
    await clock.calls[0].callback();
    console.log = originalLog;

    const status = scheduler.getStatus();
    assert.equal(status.lastRun.error, "no network");
    assert.equal(status.running, false);
    assert.equal(status.next, at(8, 0, 24).toISOString());
  });

  it("skips a run while the previous one has not finished", async () => {
    const clock = makeClock(at(7, 0));
    const originalLog = console.log;
    console.log = () => {};

    let runs = 0;
    let finish;
    startScheduler({
      times: ["08:00", "09:00"],
      task: () => {
        runs += 1;
        return new Promise((resolve) => {
          finish = () => resolve({ created: 0, failed: [] });
        });
      },
      ...clock,
    });

    clock.current = at(8);
    const first = clock.calls[0].callback();
    clock.current = at(9);
    // the second call comes while the first task still runs
    await clock.calls[0].callback();

    assert.equal(runs, 1);
    finish();
    await first;
    console.log = originalLog;
  });

  it("stops the timer", () => {
    const clock = makeClock(at(7, 0));
    const scheduler = startScheduler({
      times: ["08:00"],
      task: async () => ({}),
      ...clock,
    });

    scheduler.stop();
    assert.equal(clock.cleared, 1);
  });
});

describe("GET /api/news/schedule", () => {
  let server;
  before(async () => {
    server = await startServer(app);
  });
  after(async () => {
    await server.close();
  });

  it("answers with the state of the scheduler", async () => {
    const clock = {
      now: () => at(7),
      setTimer: () => ({ unref() {} }),
      clearTimer() {},
    };
    startScheduler({
      times: ["08:00"],
      task: async () => ({ created: 0, failed: [] }),
      ...clock,
    });

    const response = await fetch(`${server.url}/api/news/schedule`);
    const status = await response.json();

    assert.equal(response.status, 200);
    assert.equal(status.enabled, true);
    assert.deepEqual(status.times, ["08:00"]);
    assert.equal(status.next, at(8).toISOString());
    assert.equal(status.lastRun, null);
    assert.deepEqual(status, getScheduleStatus());
  });
});
