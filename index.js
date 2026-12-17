const express = require("express");
const app = express();
const newsRouter = require("./src/routes/news");
const carouselRouter = require("./src/routes/carousel");
const Article = require("./src/models/Article");
const path = require("path");

app.get("/", (req, res) => {
  res.send("Hello World!");
});

app.use(express.json());
app.use("/output", express.static(path.join(__dirname, "output")));
app.use("/api/news", newsRouter);
app.use("/api/carousel", carouselRouter);
Article.sync()
  .then(() => console.log("Article Synchronized"))
  .catch((err) => console.log("Connection error: ", err));

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
