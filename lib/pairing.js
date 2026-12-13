const pino = require("pino");
const {
  Browsers,
  DisconnectReason,
  delay,
  default: makeWASocket,
  useMultiFileAuthState
} = require("@whiskeysockets/baileys");
const { getBot } = require("./bots");

function normalizePhoneNumber(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const normalized = digits.startsWith("00") ? digits.slice(2) : digits;

  if (normalized.length < 8 || normalized.length > 15) {
    throw new Error("Enter a valid WhatsApp number with its country code.");
  }

  return normalized;
}

class PairingManager {
  constructor({ botManager, logger = console, timeoutMs = 120000 }) {
    this.botManager = botManager;
    this.logger = logger;
    this.timeoutMs = timeoutMs;
    this.sessions = new Map();
  }

  async requestPairingCode(botId, rawPhoneNumber) {
    const bot = getBot(botId);
    if (!bot || !bot.available) {
      throw new Error("This bot is not available yet.");
    }

    const phoneNumber = normalizePhoneNumber(rawPhoneNumber);
    const current = this.sessions.get(botId);

    if (current && current.status === "connecting") {
      throw new Error("A pairing code is already being created.");
    }

    if (current && current.status === "waiting") {
      if (current.phoneNumber !== phoneNumber) {
        throw new Error("A pairing request is already in progress for this bot.");
      }
      return {
        status: "code-ready",
        code: current.code
      };
    }

    const { state, saveCreds } = await useMultiFileAuthState(bot.authDir);
    if (state.creds.registered) {
      this.botManager.start(botId);
      return {
        status: "already-paired",
        code: null
      };
    }

    if (state.creds.me || state.creds.pairingCode) {
      state.creds.me = undefined;
      state.creds.pairingCode = undefined;
      await saveCreds();
    }

    const socket = makeWASocket({
      auth: state,
      browser: Browsers.windows("Chrome"),
      printQRInTerminal: false,
      logger: pino({ level: "silent" })
    });

    const session = {
      botId,
      phoneNumber,
      code: null,
      status: "connecting",
      socket,
      timer: null
    };
    this.sessions.set(botId, session);

    let pendingCredsSave = Promise.resolve();
    socket.ev.on("creds.update", () => {
      pendingCredsSave = saveCreds();
    });
    socket.ev.on("connection.update", async (update) => {
      if (update.connection === "open") {
        session.status = "paired";
        try {
          await pendingCredsSave;
          this.botManager.start(botId);
        } catch (error) {
          this.logger.error(
            `[${botId}] Pairing succeeded but the bot failed to start: ${error.message}`
          );
        }
        this.closeSession(botId, session);
      }

      if (update.connection === "close") {
        const statusCode =
          update.lastDisconnect?.error?.output?.statusCode ??
          update.lastDisconnect?.error?.statusCode;
        if (statusCode !== DisconnectReason.loggedOut) {
          this.logger.error(
            `[${botId}] Pairing connection closed (status=${statusCode ?? "unknown"}).`
          );
        }
        this.closeSession(botId, session);
      }
    });

    try {
      await delay(1500);
      const code = await Promise.race([
        socket.requestPairingCode(phoneNumber),
        new Promise((_, reject) => {
          setTimeout(
            () => reject(new Error("WhatsApp did not respond. Please try again.")),
            30000
          );
        })
      ]);
      session.code = code;
      session.status = "waiting";
      session.timer = setTimeout(() => {
        this.closeSession(botId, session);
      }, this.timeoutMs);

      return {
        status: "code-ready",
        code
      };
    } catch (error) {
      this.closeSession(botId, session);
      throw error;
    }
  }

  closeSession(botId, session) {
    if (session.timer) {
      clearTimeout(session.timer);
    }

    if (session.socket?.end) {
      try {
        session.socket.end(new Error("Pairing session closed."));
      } catch (error) {
        this.logger.error(
          `[${botId}] Failed to close the pairing socket: ${error.message}`
        );
      }
    }

    if (this.sessions.get(botId) === session) {
      this.sessions.delete(botId);
    }
  }
}

module.exports = {
  PairingManager,
  normalizePhoneNumber
};
