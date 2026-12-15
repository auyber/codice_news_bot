const express = require("express");
const router = express.Router();
const { getAllArticles, fetchNews } = require("../controllers/newsController");

router.get("/", getAllArticles);
router.post("/fetch", fetchNews);

module.exports = router;
