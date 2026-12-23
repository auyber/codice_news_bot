const express = require("express");
const router = express.Router();
const { status, rewrite } = require("../controllers/aiController");

router.get("/status", status);
router.post("/rewrite", rewrite);

module.exports = router;
