const express = require("express");
const brand = require("../../config/brand");

const router = express.Router();

// Only what the panel needs to match the slides: the name and the colors
router.get("/", (req, res) => {
  res.json({
    name: brand.name,
    handle: brand.handle,
    accentColor: brand.accentColor,
  });
});

module.exports = router;
