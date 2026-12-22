// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Great Weapon Fighting Style Macro ===
// Triggers on weapon damage; rerolls 1s and 2s on damage dice for 2H weapons
// Attach to Global DamageBonus or as ItemMacro on the Great Weapon Fighting feature

if (!args || args[0].macroPass !== "DamageBonus") return;

const workflow = args[0];
const item = workflow.item;
const actor = workflow.actor;

// Only apply to melee weapon attacks
if (item.system.actionType !== "mwak") return;

// Check if weapon is two-handed or versatile AND being used with two hands
const isTwoHanded = item.system.properties.two || item.system.properties.ver;
if (!isTwoHanded) return;

// Check if actor has the Great Weapon Fighting feature
const hasGWF = actor.items.find(i => i.name.toLowerCase() === "great weapon fighting" && i.type === "feat");
if (!hasGWF) return;

// === Apply reroll ===
// Reroll 1s and 2s on damage dice; only applies to weapon damage parts
const newDamage = item.system.damage.parts.map(([formula, type]) => {
  // Replace damage dice like "2d6" → "2d6r<3" to reroll 1s and 2s
  const rerollFormula = formula.replace(/(\d+)d(\d+)/g, "$1d$2r<3");
  return [rerollFormula, type];
});

// Return new damage parts
return {
  damageRoll: undefined,  // Keep roll logic automatic
  damageParts: newDamage,
  flavor: "Great Weapon Fighting reroll applied"
};
}
