const express = require("express");
const router = express.Router();
const {
  status,
  rewrite,
  caption,
  curate,
} = require("../controllers/aiController");

router.get("/status", status);
router.post("/rewrite", rewrite);
router.post("/caption", caption);
router.post("/curate", curate);

module.exports = router;
