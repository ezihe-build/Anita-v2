# Anita Bot Deployer

A small universal bot launcher with a WhatsApp pairing-code interface. The
original Queen Anita v2 source is preserved in `bots/anita-v2` and is currently
the only bot enabled by the website.

## Run locally

```bash
npm install
npm install --prefix bots/anita-v2 --legacy-peer-deps --ignore-scripts
npm rebuild sharp --prefix bots/anita-v2
npm start
```

Open `http://localhost:3000`, choose Queen Anita v2, enter your WhatsApp number
with its country code, then use the displayed pairing code on WhatsApp.

The old bot's dependencies are installed separately because its source package
is kept unchanged. The pairing credentials are saved under
`bots/anita-v2/lib/Sessions`, which is ignored by Git.

The website uses Baileys 7.2.1 to request pairing codes because that version
waits for WhatsApp to confirm the pairing request. Anita v2 itself keeps its
original 6.6.0 runtime.

RxhL V9, Sc Bug V4.0, and Venom 2.1 are available as safe pairing-test builds.
They connect only after pairing, do not load their original attack modules, and
can be re-paired when an old test session is stale.

## Development

```bash
npm run dev
npm test
```

Set `PORT` in `.env` or your process environment to change the website port.
Set `HUGGING_FACE_TOKEN` if you want to use Anita's image-generation features.
Set `CUSTOM_PAIRING_CODE` to change the exact WhatsApp pairing code. It defaults
to `RICHYDEV`.

## Bot catalog

The website lists all four bots. RxhL V9, Sc Bug V4.0, and Venom 2.1 are
pairing-test builds that intentionally omit their original attack modules.
