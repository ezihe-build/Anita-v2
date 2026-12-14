const path = require("path");

const root = path.resolve(__dirname, "..");

const bots = [
  {
    id: "anita-v2",
    name: "Queen Anita v2",
    description: "The restored original Queen Anita v2 bot.",
    available: true,
    sourceDir: path.join(root, "bots", "anita-v2"),
    entry: "index.js",
    authDir: path.join(root, "bots", "anita-v2", "lib", "Sessions")
  },
  {
    id: "rxhl-v9",
    name: "RxhL V9",
    description: "Safe pairing test build with attack modules disabled.",
    available: true,
    allowRepair: true,
    sourceDir: path.join(root, "bots", "rxhl-v9"),
    entry: "index.js",
    authDir: path.join(root, "bots", "rxhl-v9", "lib", "Sessions")
  },
  {
    id: "sc-bug-v4",
    name: "Sc Bug V4.0",
    description: "Safe pairing test build with attack modules disabled.",
    available: true,
    allowRepair: true,
    sourceDir: path.join(root, "bots", "sc-bug-v4"),
    entry: "index.js",
    authDir: path.join(root, "bots", "sc-bug-v4", "lib", "Sessions")
  },
  {
    id: "venom-2-1",
    name: "Venom 2.1",
    description: "Safe pairing test build with attack modules disabled.",
    available: true,
    allowRepair: true,
    sourceDir: path.join(root, "bots", "venom-2-1"),
    entry: "index.js",
    authDir: path.join(root, "bots", "venom-2-1", "lib", "Sessions")
  }
];

function getBot(botId) {
  return bots.find((bot) => bot.id === botId);
}

function getPublicBots() {
  return bots.map(({ id, name, description, available }) => ({
    id,
    name,
    description,
    available
  }));
}

module.exports = {
  getBot,
  getPublicBots
};
