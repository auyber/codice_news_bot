const express = require("express");
const router = express.Router();
const { getAllArticles } = require("../controllers/newsController");

router.get("/", getAllArticles);

module.exports = router;
