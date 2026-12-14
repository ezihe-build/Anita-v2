const path = require("path");
const { startSafePairingBot } = require("../../lib/safe-pairing-bot");

startSafePairingBot({
  authDir: path.join(__dirname, "lib", "Sessions"),
  botName: "Venom 2.1"
}).catch((error) => {
  console.error(`[Venom 2.1] ${error.message}`);
  process.exit(1);
});
