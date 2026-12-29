const path = require("path");

module.exports = {
  // Where the generated slides go. The tests use a temporary folder instead
  OUTPUT_DIR: process.env.OUTPUT_DIR || path.join(__dirname, "../output"),
};
