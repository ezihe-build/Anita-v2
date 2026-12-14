const path = require("path");
const { startSafePairingBot } = require("../../lib/safe-pairing-bot");

startSafePairingBot({
  authDir: path.join(__dirname, "lib", "Sessions"),
  botName: "Sc Bug V4.0"
}).catch((error) => {
  console.error(`[Sc Bug V4.0] ${error.message}`);
  process.exit(1);
});
