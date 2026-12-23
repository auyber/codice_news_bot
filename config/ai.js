const fs = require("fs");
const path = require("path");

// Loads the .env file, when it exists, into process.env
const envPath = path.join(__dirname, "../.env");
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

module.exports = {
  // "ollama" (default), "claude", "chatgpt" or "none" to turn the AI off
  provider: process.env.AI_PROVIDER || "ollama",

  ollama: {
    host: process.env.OLLAMA_HOST || "http://localhost:11434",
    model: process.env.OLLAMA_MODEL || "llama3.1",
  },

  claude: {
    apiKey: process.env.ANTHROPIC_API_KEY || "",
    model: process.env.CLAUDE_MODEL || "claude-haiku-5-5",
  },

  chatgpt: {
    apiKey: process.env.OPENAI_API_KEY || "",
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
  },
};
