const botList = document.querySelector("#bot-list");
const pairForm = document.querySelector("#pair-form");
const phoneNumber = document.querySelector("#phone-number");
const pairButton = document.querySelector("#pair-button");
const result = document.querySelector("#result");

let selectedBotId = "anita-v2";

function renderBots(bots) {
  botList.replaceChildren();

  for (const bot of bots) {
    const card = document.createElement("article");
    card.className = "bot-card";
    card.dataset.botId = bot.id;

    const title = document.createElement("h3");
    title.textContent = bot.name;

    const description = document.createElement("p");
    description.textContent = bot.description;

    const status = document.createElement("span");
    status.className = bot.available ? "status available" : "status";
    status.textContent = bot.available ? "Available" : "Coming soon";

    card.append(title, description, status);

    if (bot.available) {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-pressed", bot.id === selectedBotId ? "true" : "false");
      card.addEventListener("click", () => selectBot(bot.id));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectBot(bot.id);
        }
      });
    } else {
      card.setAttribute("aria-disabled", "true");
    }

    botList.append(card);
  }

  selectBot(selectedBotId);
}

function selectBot(botId) {
  selectedBotId = botId;
  for (const card of botList.querySelectorAll(".bot-card")) {
    const selected = card.dataset.botId === botId;
    card.classList.toggle("selected", selected);
    card.setAttribute("aria-pressed", selected ? "true" : "false");
  }
}

async function loadBots() {
  try {
    const response = await fetch("/api/bots");
    if (!response.ok) {
      throw new Error("Could not load bots.");
    }
    const data = await response.json();
    renderBots(data.bots);
  } catch (error) {
    botList.textContent = error.message;
  }
}

pairForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  pairButton.disabled = true;
  pairButton.textContent = "Creating code...";
  result.className = "result";
  result.textContent = "";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch("/api/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        botId: selectedBotId,
        phoneNumber: phoneNumber.value
      })
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not create a pairing code.");
    }

    if (data.status !== "connecting") {
      throw new Error(data.error || "Could not start pairing.");
    }

    result.className = "result";
    result.textContent = "Waiting for WhatsApp...";

    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const statusResponse = await fetch(`/api/pair/${encodeURIComponent(selectedBotId)}`);
      const status = await statusResponse.json();

      if (status.status === "code-ready") {
        const label = document.createElement("span");
        label.textContent = "Your pairing code";
        const code = document.createElement("strong");
        code.textContent = status.code;
        result.className = "result success";
        result.replaceChildren(label, code);
        return;
      }

      if (status.status === "already-paired") {
        result.className = "result success";
        result.textContent = "This bot is already paired and is starting.";
        return;
      }

      if (status.status === "error") {
        throw new Error(status.error);
      }
    }

    throw new Error("WhatsApp did not respond. Please try again.");
  } catch (error) {
    result.className = "result error";
    result.textContent =
      error.name === "AbortError"
        ? "WhatsApp did not respond. Please try again."
        : error.message;
  } finally {
    clearTimeout(timeout);
    pairButton.disabled = false;
    pairButton.textContent = "Get pairing code";
  }
});

loadBots();
