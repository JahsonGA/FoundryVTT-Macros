// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Healing Spirit ===
// Run it after casting Healing Spirit, with the caster's token selected, or as a Midi-QOL On Use macro.
// Places the spirit within 60 feet. An ally who moves into its space, or starts their turn there,
// is healed once per turn: 1d6, plus 1d6 for each slot level above 2nd. Creatures at full health,
// undead and constructs aren't healed. The spirit heals 1 + your spellcasting modifier times
// (at least twice), then fades. It also ends when your concentration does.
// The player who casts it owns the spirit's token and can drag it to move it.
// Needs SocketLib Token Mover 1.1 or later, an actor named "Healing Spirit" in the world,
// and a GM logged in.

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover?.createArea) return ui.notifications.error("Healing Spirit needs SocketLib Token Mover 1.1 or later.");

const midi = args?.[0]?.tokenId ? args[0] : null;
const casterToken = (midi ? canvas.tokens.get(midi.tokenId) : null)
  ?? (typeof token !== "undefined" ? token : null)
  ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select the caster's token first.");
const caster = casterToken.actor;
const given = typeof item !== "undefined" ? item : null;
const spell = (midi?.itemUuid ? await fromUuid(midi.itemUuid) : null)
  ?? (given?.name === "Healing Spirit" ? given : null)
  ?? caster.items.getName("Healing Spirit");

const summonName = "Healing Spirit";
const spiritActor = game.actors.getName(summonName);
if (!spiritActor) return ui.notifications.error(`Create an actor named "${summonName}" first.`);

const areaName = `Healing Spirit (${caster.name})`;
if (mover.findArea(areaName)) return ui.notifications.warn("Your Healing Spirit is already out. Drag its token to move it.");

const concentration = spell && caster.effects.find(e =>
  e.statuses.has("concentrating") && e.getFlag("dnd5e", "item")?.id === spell.id);
if (!concentration && !midi) return ui.notifications.warn("Cast Healing Spirit first, then run this macro.");

const baseLevel = spell?.system.level ?? 2;
const scaling = concentration?.getFlag("dnd5e", "scaling") ?? Math.max(0, (midi?.spellLevel ?? baseLevel) - baseLevel);
const ability = spell?.system.ability || caster.system.attributes.spellcasting || "wis";
const mod = caster.system.abilities?.[ability]?.mod ?? 0;
const uses = Math.max(2, 1 + mod);

const spot = await mover.pickLocation({
  origin: casterToken.center,
  range: 60,
  icon: spiritActor.prototypeToken.texture.src,
  label: "Healing Spirit location"
});
if (!spot) return;

const spiritUuid = await mover.spawnToken(spiritActor, spot, {
  name: summonName,
  disposition: casterToken.document.disposition,
  displayName: CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER
});
if (!spiritUuid) return ui.notifications.error("The spirit couldn't be placed. Is a GM logged in?");

const areaUuid = await mover.createArea({
  kind: "heal",
  name: areaName,
  attachTo: spiritUuid,
  radius: 2.5,
  color: "#5fbf6a",
  triggers: ["enter", "turnStart"],
  formula: `${1 + scaling}d6`,
  uses,
  alliesOnly: true,
  disposition: casterToken.document.disposition,
  concentration: concentration?.uuid,
  endWith: [spiritUuid]
});
if (!areaUuid) {
  await mover.dismissToken(spiritUuid);
  return ui.notifications.error("The healing area couldn't be made.");
}
ui.notifications.info(`Healing Spirit placed. It can heal ${uses} times.`);
}
