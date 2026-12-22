// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Disciple of Life: Applies bonus healing (2 + spell level) ===
// Works for all healing spells, even those without dice rolls
// Requires Midi-QOL

const token = canvas.tokens.get(args[0]?.tokenId);
const actor = token?.actor;
const item = actor?.items.get(args[0]?.item?._id);

// Only continue for healing spells
const actionType = item?.system?.actionType;
if (!["heal", "temphp"].includes(actionType)) return;

// Try to detect the spell level
let spellLevel = args[0]?.workflow?.castData?.castLevel ?? args[0]?.spellLevel;

// Ask the user if the level is missing or invalid
if (!spellLevel || spellLevel < 1 || spellLevel > 9) {
  const entered = await Dialog.prompt({
    title: "Disciple of Life",
    content: `<p>Enter the spell level (1–9):</p><input type="number" id="spellLevelInput" value="1" min="1" max="9" style="width: 100%;"/>`,
    label: "Apply",
    callback: html => parseInt(html.find("#spellLevelInput").val())
  });
  if (!entered || isNaN(entered) || entered < 1 || entered > 9) {
    ui.notifications.warn("Invalid spell level. Bonus healing canceled.");
    return;
  }
  spellLevel = entered;
}

// Calculate healing bonus
const bonusHealing = 2 + spellLevel;
console.log(`Disciple of Life: Healing +${bonusHealing} (2 + spell level ${spellLevel}).`);

// Get valid healing targets
const targets = Array.from(game.user.targets);
if (!targets.length) {
  ui.notifications.warn("No targets selected for Disciple of Life healing.");
  return;
}

// Apply healing correctly
for (const target of targets) {
  const targetActor = target.actor;
  const oldHP = targetActor.system.attributes.hp.value;
  const maxHP = targetActor.system.attributes.hp.max;
  const newHP = Math.clamped(oldHP + bonusHealing, 0, maxHP);
  await targetActor.update({ "system.attributes.hp.value": newHP });

  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<b>${actor.name}</b>'s <i>Disciple of Life</i> restores <b>${bonusHealing}</b> HP to <b>${target.name}</b>!`
  });
}
}
