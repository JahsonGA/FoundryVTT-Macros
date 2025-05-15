// === Grapple Macro ===
// Requires Monk's TokenBar + DAE (for condition application)

if (canvas.tokens.controlled.length !== 1) {
  return ui.notifications.warn("Select the token initiating the grapple.");
}

const initiator = canvas.tokens.controlled[0];
const target = Array.from(game.user.targets)[0];

if (!target) {
  return ui.notifications.warn("Target a token to grapple.");
}

// Prompt the target to choose Athletics or Acrobatics
const skillChoice = await new Promise((resolve) => {
  new Dialog({
    title: "Choose Skill to Contest Grapple",
    content: "<p>Use Athletics (STR) or Acrobatics (DEX) to contest the grapple?</p>",
    buttons: {
      athletics: {
        label: "Athletics (STR)",
        callback: () => resolve("ath")
      },
      acrobatics: {
        label: "Acrobatics (DEX)",
        callback: () => resolve("acr")
      }
    },
    default: "acrobatics"
  }).render(true);
});

// Perform contested check
const result = await game.MonksTokenBar.requestContestedRoll(
  {
    token: initiator.id,
    request: [{ type: "skill", key: "ath", slug: "skill:ath" }]
  },
  {
    token: target.id,
    request: [{ type: "skill", key: skillChoice, slug: `skill:${skillChoice}` }]
  },
  {
    silent: false,
    fastForward: false,
    rollMode: "roll"
  }
);

// Compare results
if (!result || !result.result) return;

const initiatorRoll = result.result[initiator.id];
const targetRoll = result.result[target.id];

if (!initiatorRoll || !targetRoll) return;

const initiatorTotal = initiatorRoll.total;
const targetTotal = targetRoll.total;

let message = `<b>${initiator.name}</b> attempts to grapple <b>${target.name}</b>!<br>`;
message += `${initiator.name} rolls <b>${initiatorTotal}</b>. ${target.name} rolls <b>${targetTotal}</b>.<br>`;

if (initiatorTotal >= targetTotal) {
  message += `<b>${initiator.name} successfully grapples ${target.name}!</b>`;
  await game.dfreds?.effectInterface?.addEffect({
    effectName: "Grappled",
    uuid: target.actor.uuid
  });
} else {
  message += `${initiator.name} fails to grapple ${target.name}.`;
}

ChatMessage.create({
  content: message,
  speaker: ChatMessage.getSpeaker({ token: initiator })
});