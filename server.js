require("dotenv").config();

const express = require("express");
const path = require("path");
const { BotManager } = require("./lib/bot-manager");
const { PairingManager } = require("./lib/pairing");
const { getPublicBots } = require("./lib/bots");

function createApp({ botManager = new BotManager(), pairingManager } = {}) {
  const manager = pairingManager || new PairingManager({ botManager });
  const app = express();

  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });

  app.get("/api/bots", (_request, response) => {
    response.json({
      bots: getPublicBots().map((bot) => ({
        ...bot,
        ...botManager.status(bot.id)
      }))
    });
  });

  app.post("/api/pair", async (request, response) => {
    const { botId, phoneNumber } = request.body || {};

    if (!botId || !phoneNumber) {
      response.status(400).json({
        error: "Choose a bot and enter your WhatsApp number."
      });
      return;
    }

    try {
      const result = manager.startPairingCode(botId, phoneNumber);
      response.status(202).json(result);
    } catch (error) {
      response.status(400).json({
        error: error.message || "Could not create a pairing code."
      });

    }
  });

  app.get("/api/pair/:botId", (request, response) => {
    const status = manager.getPairingStatus(request.params.botId);
    response.json(status);
  });

  app.use((error, _request, response, _next) => {
    console.error(error);
    response.status(500).json({ error: "The server encountered an error." });
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`Anita bot deployer listening on http://localhost:${port}`);
  });
}

module.exports = {
  createApp
};
