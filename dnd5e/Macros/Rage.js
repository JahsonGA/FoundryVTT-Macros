// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Rage Damage Bonus Macro ===
// Adds +2 bonus to melee weapon damage rolls while raging
// Attach as ItemMacro to the Rage class feature or rage item activation

// Make sure we are in a workflow (MidiQOL)
if (!args || !args[0]) return;

// Only apply on damage rolls
if (args[0].macroPass !== "DamageBonus") return;

// Grab the item and token
const item = args[0].item;
const actor = item?.actor;

// Only apply to melee weapon attacks
const isMelee = item.system.actionType === "mwak";
if (!isMelee) return;

// Check if actor has the Rage effect active
const isRaging = actor.effects.find(eff => eff.label.toLowerCase().includes("rage"));
if (!isRaging) return;

// Return the extra damage
return {
  damageRoll: "2",
  flavor: "Rage Damage Bonus"
};
}
