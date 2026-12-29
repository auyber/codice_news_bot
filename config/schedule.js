require("./env");

module.exports = {
  // Times of the day (24h, computer time zone) to fetch the news by itself,
  // like "08:00,18:00". Empty or "off" keeps the automatic fetch turned off
  fetchTimes: process.env.FETCH_TIMES || "",
};
