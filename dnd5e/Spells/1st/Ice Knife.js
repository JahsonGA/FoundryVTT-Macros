// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Ice Knife ===
// Select your token, target one creature within 60 feet, and run this macro.
// Casts Ice Knife from your spell list (choose the slot in dnd5e's dialog), makes the ranged
// spell attack, and on a hit rolls the 1d10 piercing damage. Hit or miss, the shard explodes:
// every creature within 5 feet of the target, the target included, gets the Dexterity save
// card for 2d6 cold damage, plus 1d6 for each slot level above 1st.
// Saves and damage use dnd5e's chat cards: each creature's owner (or the GM) clicks the save
// button, then apply the cold damage from the damage card.
// Uses the Ice Knife spell from dnd5e's spell compendium (an attack and a save activity).
// No other modules needed.

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;

const spell = caster.items.find(i => i.type === "spell" && i.name === "Ice Knife");
if (!spell) return ui.notifications.warn(`${caster.name} doesn't have Ice Knife.`);
const attackActivity = spell.system.activities.find(a => a.type === "attack");
const saveActivity = spell.system.activities.find(a => a.type === "save");
if (!attackActivity || !saveActivity) {
  return ui.notifications.warn("This Ice Knife needs an attack activity and a save activity, as dnd5e's own spell has.");
}

const targets = [...game.user.targets];
if (targets.length !== 1) return ui.notifications.warn("Target exactly one creature.");
const [target] = targets;
const range = spell.system.range?.value || 60;
if (canvas.grid.measurePath([casterToken.center, target.center]).distance > range + 0.01) {
  return ui.notifications.warn(`Ice Knife has a range of ${range} feet.`);
}

// Cast the spell: dnd5e asks for the slot and uses it.
const cast = await attackActivity.use({ subsequentActions: false }, { configure: true }, { create: true });
if (!cast) return;
const level = cast.message?.system?.level ?? spell.system.level;
const scaling = Math.max(0, level - spell.system.level);

const [attack] = (await attackActivity.rollAttack({}, { configure: false }, { create: true })) ?? [];
if (!attack) return;
if (attack.isSuccess && !attack.isFumble) {
  await attackActivity.rollDamage({ isCritical: attack.isCritical }, { configure: false }, { create: true });
}

// The explosion: everyone within 5 feet of the target, allowing for creature size.
const reachOf = t => (Math.max(t.document.width, t.document.height) - 1) * canvas.dimensions.distance / 2;
const caught = canvas.tokens.placeables.filter(t => {
  if (!t.actor || t.document.hidden) return false;
  if (t === target) return true;
  const gap = canvas.grid.measurePath([target.center, t.center]).distance - reachOf(target) - reachOf(t);
  return gap <= 5 + 0.01;
});

const before = [...game.user.targets].map(t => t.id);
try {
  canvas.tokens.setTargets(caught.map(t => t.id));
  await saveActivity.use(
    // No template to place: the creatures caught are already targeted.
    { consume: false, scaling, subsequentActions: false, create: { measuredTemplate: false } },
    { configure: false },
    { create: true }
  );
  await saveActivity.rollDamage({ scaling }, { configure: false }, { create: true });
} finally {
  canvas.tokens.setTargets(before);
}
}
