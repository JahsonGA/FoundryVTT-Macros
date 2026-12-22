// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Blessed Healer ===
// Run this macro once after you log in (put it on your hotbar). Run it again to turn it off.
// While it's on, when a character with a feature named "Blessed Healer" rolls healing for a
// spell of 1st level or higher, and a creature other than themselves is targeted, they regain
// 2 + the spell's level hit points straight away, with a chat message.
// It runs in your browser only, so the cleric's player runs it.
// No other modules needed.

const KEY = "fmBlessedHealer";
if (globalThis[KEY]) {
  Hooks.off("dnd5e.rollDamageV2", globalThis[KEY]);
  delete globalThis[KEY];
  return ui.notifications.info("Blessed Healer is off.");
}

globalThis[KEY] = Hooks.on("dnd5e.rollDamageV2", async (rolls, data) => {
  const spell = data?.subject?.item;
  const actor = spell?.actor;
  if (!actor?.isOwner || spell.type !== "spell") return;
  if (!actor.items.some(i => i.type === "feat" && i.name.toLowerCase() === "blessed healer")) return;
  // The slot level: dnd5e keeps the spell's own level and stores how far it was upcast.
  const level = spell.system.level + (Number(spell.getFlag("dnd5e", "scaling")) || 0);
  if (!(level >= 1)) return;
  if (!rolls.some(r => (r.options?.types ?? [r.options?.type]).includes("healing"))) return;
  const others = [...game.user.targets].filter(t => t.actor && t.actor !== actor);
  if (!others.length) return;
  const amount = 2 + level;
  await actor.applyDamage([{ value: amount, type: "healing" }]);
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<p>${foundry.utils.escapeHTML(actor.name)}'s <strong>Blessed Healer</strong> restores ${amount} hit points to them.</p>`
  });
});

ui.notifications.info("Blessed Healer is on.");
}
