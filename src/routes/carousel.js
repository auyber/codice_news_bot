const express = require("express");
const router = express.Router();
const {
  generate,
  download,
  history,
  downloadHistory,
} = require("../controllers/carouselController");

router.post("/generate", generate);
router.get("/download", download);
router.get("/history", history);
router.get("/history/:id/download", downloadHistory);

module.exports = router;
