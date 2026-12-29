// Runs before every test file. It keeps the tests away from the real .env and
// from the real database, and nothing here depends on the computer they run on
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.NODE_ENV = "test";
process.env.DB_STORAGE = ":memory:";
process.env.AI_PROVIDER = "ollama";
process.env.OLLAMA_HOST = "http://ollama.test";
process.env.OLLAMA_MODEL = "llama3.1";
process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
process.env.CLAUDE_MODEL = "claude-test";
process.env.OPENAI_API_KEY = "test-openai-key";
process.env.OPENAI_MODEL = "gpt-test";

// The slides of the tests go to a temporary folder, never to the real output
const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), "codice-tests-"));
process.env.OUTPUT_DIR = outputDir;
process.on("exit", () =>
  fs.rmSync(outputDir, { recursive: true, force: true }),
);
