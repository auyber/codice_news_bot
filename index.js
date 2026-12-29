const app = require("./src/app");
const Article = require("./src/models/Article");
const Carousel = require("./src/models/Carousel");

Promise.all([Article.sync(), Carousel.sync()])
  .then(() => console.log("Tables synchronized"))
  .catch((err) => console.log("Connection error: ", err));

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
