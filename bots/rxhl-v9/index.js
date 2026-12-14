const path = require("path");
const { startSafePairingBot } = require("../../lib/safe-pairing-bot");

startSafePairingBot({
  authDir: path.join(__dirname, "lib", "Sessions"),
  botName: "RxhL V9"
}).catch((error) => {
  console.error(`[RxhL V9] ${error.message}`);
  process.exit(1);
});
