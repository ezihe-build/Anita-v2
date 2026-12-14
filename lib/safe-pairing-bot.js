const pino = require("pino");
const {
  DisconnectReason,
  delay,
  default: makeWASocket,
  fetchLatestBaileysVersion,
  useMultiFileAuthState
} = require("@whiskeysockets/baileys");

async function startSafePairingBot({ authDir, botName }) {
  const { state, saveCreds } = await useMultiFileAuthState(authDir);

  if (!state.creds.registered) {
    throw new Error(`${botName} credentials are not registered.`);
  }

  let version;
  try {
    ({ version } = await fetchLatestBaileysVersion());
  } catch (error) {
    console.error(`[${botName}] Could not fetch latest WhatsApp version: ${error.message}`);
  }

  let socket;
  let reconnectTimer;

  const connect = () => {
    socket = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      browser: ["Ubuntu", "Chrome", "20.0.04"],
      printQRInTerminal: false,
      logger: pino({ level: "silent" })
    });

    socket.ev.on("creds.update", saveCreds);
    socket.ev.on("connection.update", (update) => {
      if (update.connection === "open") {
        console.log(`[${botName}] Pairing test bot connected.`);
      }

      if (update.connection !== "close") {
        return;
      }

      const statusCode =
        update.lastDisconnect?.error?.output?.statusCode ??
        update.lastDisconnect?.error?.statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        console.error(`[${botName}] WhatsApp logged out. Remove credentials to pair again.`);
        process.exit(1);
      }

      console.error(
        `[${botName}] Connection closed (status=${statusCode ?? "unknown"}); reconnecting.`
      );
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(connect, 3000);
    });
  };

  connect();

  process.on("SIGTERM", async () => {
    clearTimeout(reconnectTimer);
    if (socket?.end) {
      socket.end(new Error("Safe pairing test bot stopped."));
    }
    await delay(100);
    process.exit(0);
  });
}

module.exports = {
  startSafePairingBot
};
