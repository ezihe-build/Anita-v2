const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { getBot } = require("./bots");

class BotManager {
  constructor(logger = console) {
    this.logger = logger;
    this.processes = new Map();
  }

  status(botId) {
    const child = this.processes.get(botId);
    return {
      running: Boolean(child && !child.killed),
      pid: child && !child.killed ? child.pid : null
    };
  }

  start(botId) {
    const bot = getBot(botId);
    if (!bot || !bot.available) {
      throw new Error("This bot is not available yet.");
    }

    const current = this.processes.get(botId);
    if (current && !current.killed) {
      return this.status(botId);
    }

    const entry = path.join(bot.sourceDir, bot.entry);
    if (!fs.existsSync(entry)) {
      throw new Error(`Bot entry point not found: ${entry}`);
    }

    const env = { ...process.env };
    delete env.PORT;

    const child = spawn(process.execPath, [entry], {
      cwd: bot.sourceDir,
      env,
      stdio: ["ignore", "pipe", "pipe"]
    });

    child.stdout.on("data", (chunk) => {
      this.logger.log(`[${bot.id}] ${chunk.toString().trim()}`);
    });
    child.stderr.on("data", (chunk) => {
      this.logger.error(`[${bot.id}] ${chunk.toString().trim()}`);
    });
    child.on("error", (error) => {
      this.logger.error(`[${bot.id}] Failed to start: ${error.message}`);
      this.processes.delete(botId);
    });
    child.on("exit", (code, signal) => {
      this.logger.error(
        `[${bot.id}] Stopped (code=${code ?? "none"}, signal=${signal ?? "none"})`
      );
      this.processes.delete(botId);
    });

    this.processes.set(botId, child);
    return this.status(botId);
  }
}

module.exports = {
  BotManager
};
