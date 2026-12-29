const fs = require("fs");
const path = require("path");

// Loads the .env file, when it exists, into process.env. Every config file that
// reads process.env requires this one first
const envPath = path.join(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}
