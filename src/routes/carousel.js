const express = require("express");
const router = express.Router();
const { generate, download } = require("../controllers/carouselController");

router.post("/generate", generate);
router.get("/download", download);

module.exports = router;
