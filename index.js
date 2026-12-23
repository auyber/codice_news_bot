const express = require("express");
const app = express();
const newsRouter = require("./src/routes/news");
const carouselRouter = require("./src/routes/carousel");
const Article = require("./src/models/Article");
const path = require("path");
const aiRouter = require("./src/routes/ai");

app.use(express.json());
app.use("/output", express.static(path.join(__dirname, "output")));
app.use(express.static(path.join(__dirname, "src/public")));
app.use("/api/news", newsRouter);
app.use("/api/carousel", carouselRouter);
app.use("/api/ai", aiRouter);
Article.sync()
  .then(() => console.log("Article Synchronized"))
  .catch((err) => console.log("Connection error: ", err));

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
