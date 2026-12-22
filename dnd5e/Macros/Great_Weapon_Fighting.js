// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Great Weapon Fighting ===
// Run this macro once after you log in (put it on your hotbar). Run it again to turn it off.
// While it's on, damage you roll for a melee weapon attack with a Two-Handed weapon, or a
// Versatile one used with two hands, follows Great Weapon Fighting:
//   2024 rules: any 1 or 2 on a damage die counts as a 3.
//   2014 rules: 1s and 2s on damage dice are rerolled once.
// It follows dnd5e's "Rules Version" setting, and only applies to characters with a feature
// named "Great Weapon Fighting".
// It runs in your browser only, so each player who has the feature runs it for themselves.
// No other modules needed.

const KEY = "fmGreatWeaponFighting";
if (globalThis[KEY]) {
  Hooks.off("dnd5e.preRollDamage", globalThis[KEY]);
  delete globalThis[KEY];
  return ui.notifications.info("Great Weapon Fighting is off.");
}

const legacy = game.settings.get("dnd5e", "rulesVersion") === "legacy";
const modifier = legacy ? "r<3" : "min3";

globalThis[KEY] = Hooks.on("dnd5e.preRollDamage", config => {
  const activity = config.subject;
  const weapon = activity?.item;
  const actor = weapon?.actor;
  if (!actor || weapon.type !== "weapon" || activity.type !== "attack") return;
  if (activity.attack?.type?.value !== "melee") return;
  if (!actor.items.some(i => i.type === "feat" && i.name.toLowerCase() === "great weapon fighting")) return;
  const properties = weapon.system.properties;
  const twoHands = properties.has("two") || (properties.has("ver") && config.attackMode === "twoHanded");
  if (!twoHands) return;
  // Add the modifier to every die that doesn't have one yet, such as 2d6 -> 2d6min3.
  for (const roll of config.rolls ?? []) {
    roll.parts = roll.parts.map(part => String(part).replace(/(\d*d\d+)(?![\dmrkx])/gi, `$1${modifier}`));
  }
});

ui.notifications.info(`Great Weapon Fighting is on (${legacy ? "2014 rules: reroll 1s and 2s" : "2024 rules: 1s and 2s count as 3"}).`);
}
