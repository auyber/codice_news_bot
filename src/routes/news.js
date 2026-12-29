const express = require("express");
const router = express.Router();
const {
  getAllArticles,
  fetchNews,
  getSchedule,
} = require("../controllers/newsController");

router.get("/", getAllArticles);
router.post("/fetch", fetchNews);
router.get("/schedule", getSchedule);

module.exports = router;
