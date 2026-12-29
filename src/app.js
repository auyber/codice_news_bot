const express = require("express");
const path = require("path");
const newsRouter = require("./routes/news");
const carouselRouter = require("./routes/carousel");
const aiRouter = require("./routes/ai");
const brandRouter = require("./routes/brand");
const { OUTPUT_DIR } = require("../config/paths");

// The app is built here, without starting the server, so the tests can use it
const app = express();

app.use(express.json());
app.use("/output", express.static(OUTPUT_DIR));
app.use(express.static(path.join(__dirname, "public")));
// The 3D library comes from node_modules, so the panel works without internet
app.use(
  "/vendor/three",
  express.static(path.join(__dirname, "../node_modules/three/build")),
);
app.use("/api/news", newsRouter);
app.use("/api/carousel", carouselRouter);
app.use("/api/ai", aiRouter);
app.use("/api/brand", brandRouter);

module.exports = app;
