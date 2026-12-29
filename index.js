const app = require("./src/app");
const Article = require("./src/models/Article");
const Carousel = require("./src/models/Carousel");
const { fetchTimes } = require("./config/schedule");
const { fetchAndSaveAll } = require("./src/services/newsFetcher");
const { parseTimes, startScheduler } = require("./src/services/scheduler");

Promise.all([Article.sync(), Carousel.sync()])
  .then(() => console.log("Tables synchronized"))
  .catch((err) => console.log("Connection error: ", err));

const { times, invalid } = parseTimes(fetchTimes);
if (invalid.length > 0) {
  console.log(`Ignored FETCH_TIMES values (use HH:MM): ${invalid.join(", ")}`);
}
if (times.length > 0) {
  startScheduler({ times, task: fetchAndSaveAll });
  console.log(`Automatic fetch at ${times.join(", ")}`);
}

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
