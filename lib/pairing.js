const pino = require("pino");
const {
  DisconnectReason,
  delay,
  default: makeWASocket,
  fetchLatestBaileysVersion,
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
  constructor({
    botManager,
    logger = console,
    timeoutMs = 120000,
    customPairingCode = process.env.CUSTOM_PAIRING_CODE || "RICHYDEV"
  }) {
    const normalizedPairingCode = String(customPairingCode).trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(normalizedPairingCode)) {
      throw new Error("CUSTOM_PAIRING_CODE must be exactly 8 letters or numbers.");
    }

    this.botManager = botManager;
    this.logger = logger;
    this.timeoutMs = timeoutMs;
    this.customPairingCode = normalizedPairingCode;
    this.sessions = new Map();
    this.results = new Map();
  }

  startPairingCode(botId, rawPhoneNumber) {
    const existing = this.results.get(botId);
    if (existing?.status === "connecting") {
      return existing;
    }

    const initial = {
      status: "connecting",
      code: null
    };
    this.results.set(botId, initial);

    Promise.resolve()
      .then(() => this.requestPairingCode(botId, rawPhoneNumber))
      .then((result) => {
        this.results.set(botId, result);
      })
      .catch((error) => {
        this.results.set(botId, {
          status: "error",
          code: null,
          error: error.message || "Could not create a pairing code."
        });
      });

    return initial;
  }

  getPairingStatus(botId) {
    return this.results.get(botId) || {
      status: "idle",
      code: null
    };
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
    if (state.creds.registered && !bot.allowRepair) {
      this.botManager.start(botId);
      return {
        status: "already-paired",
        code: null
      };
    }

    if (
      bot.allowRepair ||
      state.creds.me ||
      state.creds.pairingCode
    ) {
      state.creds.registered = false;
      state.creds.me = undefined;
      state.creds.pairingCode = undefined;
      await saveCreds();
    }

    let version;
    try {
      ({ version } = await fetchLatestBaileysVersion());
    } catch (error) {
      this.logger.error(
        `[${botId}] Could not fetch the latest WhatsApp version: ${error.message}`
      );
    }

    const socket = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      browser: ["Ubuntu", "Chrome", "20.0.04"],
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
      await delay(3000);
      const code = await Promise.race([
        socket.requestPairingCode(phoneNumber, this.customPairingCode),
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
