// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Moonbeam ===
// Run it after casting Moonbeam, with the caster's token selected, or as a Midi-QOL On Use macro.
// The first run places the beam. Running it again while you concentrate moves the beam up to 60 feet.
// Creatures make the save when the beam appears on them, moves onto them, when they enter it,
// and when they end their turn in it (start their turn, under the 2014 rules), once per turn.
// The beam ends when your concentration does.
// Needs SocketLib Token Mover 1.1 or later, and a GM logged in.

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover?.createArea) return ui.notifications.error("Moonbeam needs SocketLib Token Mover 1.1 or later.");

const midi = args?.[0]?.tokenId ? args[0] : null;
const casterToken = (midi ? canvas.tokens.get(midi.tokenId) : null)
  ?? (typeof token !== "undefined" ? token : null)
  ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select the caster's token first.");
const caster = casterToken.actor;
const given = typeof item !== "undefined" ? item : null;
const spell = (midi?.itemUuid ? await fromUuid(midi.itemUuid) : null)
  ?? (given?.name === "Moonbeam" ? given : null)
  ?? caster.items.getName("Moonbeam");
if (!spell) return ui.notifications.warn(`${caster.name} doesn't have Moonbeam.`);

const areaName = `Moonbeam (${caster.name})`;
const concentration = caster.effects.find(e =>
  e.statuses.has("concentrating") && e.getFlag("dnd5e", "item")?.id === spell.id);

// Already shining: move it.
const existing = mover.findArea(areaName);
if (existing) {
  const [shape] = existing.shapes;
  const spot = await mover.pickLocation({
    origin: { x: shape.x, y: shape.y }, range: 60, size: 2, icon: spell.img, label: "Move Moonbeam"
  });
  if (spot) await mover.moveArea(existing.uuid, spot);
  return;
}

if (!concentration && !midi) return ui.notifications.warn("Cast Moonbeam first, then run this macro.");

// Spell level, DC and damage come from the spell as cast.
const baseLevel = spell.system.level ?? 2;
const scaling = concentration?.getFlag("dnd5e", "scaling") ?? Math.max(0, (midi?.spellLevel ?? baseLevel) - baseLevel);
const activity = spell.system.activities?.find(a => a.type === "save");
const part = activity?.damage?.parts?.[0];
const formula = part?.scaledFormula?.(scaling) || `${2 + scaling}d10`;
const dc = activity?.save?.dc?.value ?? caster.system.attributes.spell?.dc ?? 13;
const ability = activity?.save?.ability?.first?.() ?? [...(activity?.save?.ability ?? [])][0] ?? "con";
const damageType = part?.types?.first?.() ?? [...(part?.types ?? [])][0] ?? "radiant";
const modern = game.settings.get("dnd5e", "rulesVersion") === "modern";

const spot = await mover.pickLocation({
  origin: casterToken.center,
  range: spell.system.range?.value || 120,
  size: 2,
  icon: spell.img,
  label: "Moonbeam"
});
if (!spot) return;

const areaUuid = await mover.createArea({
  kind: "save-damage",
  name: areaName,
  center: spot,
  radius: 5,
  top: 40,
  color: "#cfe3ff",
  triggers: ["enter", modern ? "turnEnd" : "turnStart"],
  ability, dc, formula, damageType, onSave: "half",
  concentration: concentration?.uuid
});
if (!areaUuid) ui.notifications.error("Moonbeam couldn't be placed. Is a GM logged in?");
}
