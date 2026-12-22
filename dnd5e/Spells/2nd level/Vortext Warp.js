/**
 * VORTEX WARP
 * Select your token, target the creature to teleport (or nothing, to teleport yourself),
 * and run this macro.
 * - If your character has a spell named "Vortex Warp", it is cast first: choose the slot in
 *   dnd5e's dialog. Each slot level above 2nd adds 30 feet to the range.
 * - You, or an ally (a token with your disposition), are teleported without a save.
 * - Any other creature makes a Constitution save against your spell save DC, and is
 *   teleported only if it fails.
 * - Pick the destination within range of you; right-click or Escape cancels.
 * - Requires: Sequencer, JB2A, SocketLib, SocketLib Token Mover (1.1 or later), and a GM logged in
 * - Optional: PSFX for the sound
 * - Turn off Automated Animations for this spell, or the effect plays twice
 */

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover) return ui.notifications.error("Vortex Warp needs SocketLib Token Mover 1.1 or later.");

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;

const targets = [...game.user.targets];
if (targets.length > 1) return ui.notifications.warn("Target one creature, or none to teleport yourself.");
let target = targets[0] ?? casterToken;

// === CAST THE SPELL (uses the slot) ===
const spell = caster.items.find(i => i.type === "spell" && i.name === "Vortex Warp");
let range = 90;
let dc = caster.system.attributes.spell?.dc ?? caster.system.attributes.spelldc ?? 13;
if (spell) {
  const activity = spell.system.activities.find(a => a.type === "save") ?? [...spell.system.activities][0];
  const cast = await activity?.use(
    { subsequentActions: false, create: { measuredTemplate: false } },
    { configure: true },
    { create: true }
  );
  if (!cast) return;
  const level = cast.message?.system?.level ?? spell.system.level;
  range = (spell.system.range?.value || 90) + 30 * Math.max(0, level - spell.system.level);
  dc = activity.save?.dc?.value ?? dc;
}

// === RANGE CHECK ===
if (target !== casterToken && canvas.grid.measurePath([casterToken.center, target.center]).distance > range + 0.01) {
  return ui.notifications.warn(`${target.name} is out of range (${range} ft).`);
}

// === SAVE: only a creature that isn't you or an ally ===
const ally = target === casterToken || target.document.disposition === casterToken.document.disposition;
if (!ally) {
  const rolls = await target.actor.rollSavingThrow(
    { ability: "con", target: dc }, { configure: false },
    { data: { speaker: ChatMessage.getSpeaker({ token: target.document }), flavor: `Vortex Warp: Constitution save (DC ${dc})` } }
  );
  const save = Array.isArray(rolls) ? rolls[0] : rolls;
  if (!save) return;
  if (save.total >= dc) {
    return ui.notifications.info(`${target.name} succeeded on the save and is not teleported.`);
  }
}

// === CHOOSE DESTINATION (within range of the caster) ===
const spot = await mover.pickLocation({
  origin: casterToken.center,
  range,
  size: target.document.width,
  icon: target.document.texture?.src ?? "icons/magic/air/air-burst-spiral-purple.webp",
  label: "Vortex Warp destination"
});
if (!spot) return ui.notifications.warn("No destination selected.");

// === ANIMATION, SOUND, AND MOVE ===
const sound = "modules/psfx/library/weapon-swooshes/necrotic/v1/group01/meleeattack-swoosh-magicaleffect-group01-necrotic-00.ogg";
await new Sequence()
  .effect()
    .file("jb2a.misty_step.01")
    .tint("#781276")
    .atLocation(target)
    .scaleToObject(1.25)
  .thenDo(async () => {
    await Sequencer.Helpers.wait(350);
    await mover.moveToken(target, spot);
  })
  .effect()
    .file("jb2a.misty_step.02")
    .tint("#781276")
    .atLocation(spot)
    .scaleToObject(1.25)
  .sound()
    .file(sound)
    .volume(0.8)
    .playIf(() => game.modules.get("psfx")?.active)
  .play();

ui.notifications.info(`${target.name} has been teleported.`);
