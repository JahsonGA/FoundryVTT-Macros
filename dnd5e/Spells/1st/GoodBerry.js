// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Goodberry ===
// Select the token of the creature that gets the berries, and run this macro after casting.
// Adds 10 Goodberries from the world item "Goodberry (Expires in 24h)" (import it from this
// repo's items folder). Each one heals 1 hit point when eaten; dnd5e's own heal activity on
// the item does that. The berries are marked with the in-game time they spoil, and running
// this macro again removes that creature's spoiled berries first.
// No other modules needed.

const holder = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!holder?.actor) return ui.notifications.warn("Select a token to receive the Goodberries.");
const owner = holder.actor;

const berryName = "Goodberry (Expires in 24h)";
const worldItem = game.items.getName(berryName);
if (!worldItem) return ui.notifications.error(`Could not find the world item "${berryName}".`);

const now = game.time.worldTime;
const spoiled = owner.items.filter(i => {
  const at = i.getFlag("world", "goodberrySpoilsAt");
  return Number.isFinite(at) && at <= now;
});
if (spoiled.length) await owner.deleteEmbeddedDocuments("Item", spoiled.map(i => i.id));

const berryData = worldItem.toObject();
delete berryData._id;
berryData.system.quantity = 10;
foundry.utils.setProperty(berryData, "flags.world.goodberrySpoilsAt", now + 24 * 60 * 60);
await owner.createEmbeddedDocuments("Item", [berryData]);

await ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ token: holder.document }),
  content: `<p>${foundry.utils.escapeHTML(owner.name)} receives <strong>10 Goodberries</strong>. Each heals 1 hit point and counts as a day's food. They spoil after 24 in-game hours.`
    + (spoiled.length ? ` (${spoiled.length} spoiled batch${spoiled.length > 1 ? "es" : ""} removed.)` : "") + `</p>`
});
}
