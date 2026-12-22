// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Goodberry Macro (Prebuilt Item, Scales with Spell Level) ===

const actorToken = canvas.tokens.controlled[0];
if (!actorToken) return ui.notifications.warn("Select a token to receive the Goodberries.");

const actor = actorToken.actor;
const spellLevel = args[0]?.workflow?.castData?.castLevel ?? 1;
const berryName = "Goodberry (Expires in 24h)";
const berryQuantity = 10 * spellLevel;

// Pull from world items
const worldItem = game.items.getName(berryName);
if (!worldItem) return ui.notifications.error(`Could not find item: ${berryName} in world items.`);

// Duplicate the item
const berryData = foundry.utils.duplicate(worldItem.toObject());
berryData.system.quantity = berryQuantity;

// Set expiration via Foundry core flag (24 in-game hours)
const expireAt = foundry.time.worldTime + (60 * 60 * 24);
berryData.flags = berryData.flags || {};
berryData.flags.core = berryData.flags.core || {};
berryData.flags.core.deleteAtTime = expireAt;

// Ensure Midi-QOL and ItemMacro triggers are intact
berryData.flags["midi-qol"] = berryData.flags["midi-qol"] || {};
berryData.flags["midi-qol"].onUseMacroName = "ItemMacro";

berryData.flags["itemacro"] = berryData.flags["itemacro"] || {};
berryData.flags["itemacro"].macro = berryData.flags["itemacro"].macro || "";

// Add item to actor
const [created] = await actor.createEmbeddedDocuments("Item", [berryData]);

// Chat message
ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ actor }),
  content: `${actor.name} conjures <b>${berryQuantity} Goodberries</b>. Each heals 1 HP and counts as food and water. They spoil after 24 in-game hours.`
});
}
