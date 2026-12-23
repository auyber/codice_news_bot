const express = require("express");
const router = express.Router();
const { status, rewrite, caption } = require("../controllers/aiController");

router.get("/status", status);
router.post("/rewrite", rewrite);
router.post("/caption", caption);

module.exports = router;
