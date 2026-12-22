// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Disciple of Life ===
// Run this macro once after you log in (put it on your hotbar). Run it again to turn it off.
// While it's on, when a character with a feature named "Disciple of Life" casts a spell of
// 1st level or higher that restores hit points, the healing roll gets 2 + the spell's level
// added, so each creature it heals regains that much more.
// The bonus shows on dnd5e's healing card; apply the healing from the card as usual.
// It runs in your browser only, so the cleric's player runs it.
// No other modules needed.

const KEY = "fmDiscipleOfLife";
if (globalThis[KEY]) {
  Hooks.off("dnd5e.preRollDamage", globalThis[KEY]);
  delete globalThis[KEY];
  return ui.notifications.info("Disciple of Life is off.");
}

globalThis[KEY] = Hooks.on("dnd5e.preRollDamage", config => {
  const spell = config.subject?.item;
  const actor = spell?.actor;
  if (!actor || spell.type !== "spell") return;
  if (!actor.items.some(i => i.type === "feat" && i.name.toLowerCase() === "disciple of life")) return;
  // The slot level: dnd5e keeps the spell's own level and stores how far it was upcast.
  const level = spell.system.level + (Number(spell.getFlag("dnd5e", "scaling")) || 0);
  if (!(level >= 1)) return;
  const healing = (config.rolls ?? []).find(r => (r.options?.types ?? [r.options?.type]).includes("healing"));
  if (!healing) return;
  healing.parts.push(String(2 + level));
});

ui.notifications.info("Disciple of Life is on.");
}
