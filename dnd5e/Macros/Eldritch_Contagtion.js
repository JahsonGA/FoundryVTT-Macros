// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Eldritch Contagion ===
// Select your token, target one creature, and run this macro.
// If your character has a spell named "Eldritch Contagion", it is cast first (choose the slot
// in dnd5e's dialog). The target makes a Wisdom save against your spell save DC; on a failure
// it gets a random affliction for 1 minute, and repeats the save at the end of each of its
// turns, ending it on a success.
// Needs SocketLib Token Mover 1.1 or later, and a GM logged in, to put the affliction on a
// creature you don't own and to roll the saves to end it.

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover?.applyEffect) return ui.notifications.error("Eldritch Contagion needs SocketLib Token Mover 1.1 or later.");

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;
const targets = [...game.user.targets].filter(t => t.actor);
if (targets.length !== 1) return ui.notifications.warn("Target exactly one creature.");
const [target] = targets;

// The curses, rolled on 1d8. Each lasts 1 minute; the creature repeats the Wisdom save at the
// end of each of its turns and ends the curse on a success. Effects dnd5e can't automate are
// written on the effect for the GM to apply.
const PSYCHIC_BURN = "1d6"; // psychic damage at the start of each of its turns
const CURSES = [
  { name: "Eldritch: Silenced", statuses: ["silenced"], description: "Can't cast spells with verbal components." },
  { name: "Eldritch: Psychic Burn", description: `Takes ${PSYCHIC_BURN} psychic damage at the start of each of its turns.`,
    ongoing: { formula: PSYCHIC_BURN, damageType: "psychic", when: "turnStart" } },
  { name: "Eldritch: Disoriented", statuses: ["prone"], description: "Knocked prone." },
  { name: "Eldritch: Distracted", description: "Disadvantage on attack rolls and Wisdom (Perception) checks.",
    changes: [
      { key: "attack", type: "dnd5e.advantage", value: "-1" },
      { key: "system.skills.prc.roll.mode", type: "add", value: "-1" }
    ] },
  { name: "Eldritch: Unsure", statuses: ["noReactions"], description: "Can't move or take reactions.",
    changes: ["walk", "fly", "swim", "climb", "burrow"].map(m => ({ key: `system.attributes.movement.speeds.${m}`, type: "override", value: "0" })) },
  { name: "Eldritch: Reckless", description: "Advantage on its attack rolls, and attack rolls against it have advantage.",
    changes: [{ key: "attack", type: "dnd5e.advantage", value: "1" }] },
  { name: "Eldritch: Deaf + Nearsighted", statuses: ["deafened"], description: "Deafened, and can't see anything more than 30 feet away." },
  { name: "Eldritch: Frightened of Caster", statuses: ["frightened"], description: "Frightened of the caster." }
];

const dc = caster.system.attributes.spell?.dc ?? caster.system.attributes.spelldc ?? 13;
const spell = caster.items.find(i => i.type === "spell" && i.name === "Eldritch Contagion");
let concentration = null;
if (spell) {
  const activity = spell.system.activities.find(a => a.type === "save") ?? [...spell.system.activities][0];
  const cast = await activity?.use(
    { subsequentActions: false, create: { measuredTemplate: false } },
    { configure: true },
    { create: true }
  );
  if (!cast) return;
  concentration = caster.effects.find(e => e.getFlag("dnd5e", "item.id") === spell.id)?.uuid ?? null;
}

const first = r => (Array.isArray(r) ? r[0] : r);
const save = first(await target.actor.rollSavingThrow(
  { ability: "wis", target: dc }, { configure: false },
  { data: { speaker: ChatMessage.getSpeaker({ token: target.document }), flavor: `Eldritch Contagion: Wisdom save (DC ${dc})` } }
));
if (!save) return;
if (save.total >= dc) {
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: casterToken.document }),
    content: `<p>${foundry.utils.escapeHTML(target.name)} resists the Eldritch Contagion.</p>`
  });
}

const roll = await new Roll("1d8").evaluate();
await game.dice3d?.showForRoll(roll, game.user, true);
const curse = CURSES[roll.total - 1];
await mover.applyEffect(target, {
  ...curse,
  img: curse.statuses ? undefined : "icons/magic/death/hand-undead-skeleton-fire-green.webp",
  rounds: 10,
  caster: casterToken,
  concentration,
  saveEnds: { ability: "wis", dc, when: "turnEnd" }
});
await ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ token: casterToken.document }),
  content: `<p>${foundry.utils.escapeHTML(target.name)} is afflicted by Eldritch Contagion (${roll.total}): <strong>${curse.name.replace("Eldritch: ", "")}</strong>.</p>`
});
}
