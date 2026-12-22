/**
 * VORTEX WARP (ItemMacro version)
 * - Teleports allies directly
 * - Enemies get a CON save to resist; on a failed save they are teleported
 * - With no other target, the caster is teleported
 * - Shows the 90 ft range while you choose the destination
 * - Requires: Midi-QOL, Sequencer, JB2A, SocketLib, SocketLib Token Mover (1.1 or later)
 * - Optional: PSFX for the sound
 * - Turn off Automated Animations for this spell, or the effect plays twice
 *
 * SETUP: Item Macro on the Vortex Warp spell, Midi-QOL On Use: "After Saving Throws".
 */

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover) return ui.notifications.error("Vortex Warp needs SocketLib Token Mover 1.1 or later.");

const casterToken = canvas.tokens.get(args[0]?.tokenId);
if (!casterToken) return;

// === Determine teleport target ===
let target = Array.from(args[0].failedSaves || [])[0];

// If no enemy failed, an ally target is teleported; an enemy that saved is not
const targets = Array.from(args[0].targets || []);
if (!target && targets.length > 0) {
  const possible = targets[0];
  const isAlly = (possible.document ?? possible).disposition === casterToken.document.disposition;
  if (isAlly) {
    target = possible;
  } else {
    ui.notifications.info(`${possible.name} succeeded on the save and is not teleported.`);
    return;
  }
}

if (!target) {
  target = casterToken;
  ui.notifications.info("No target selected, so the caster is teleported.");
}

// Midi can pass a TokenDocument; we need the Token on the canvas
target = target.object ?? canvas.tokens.get(target.id) ?? target;

// === RANGE CHECK ===
const distance = canvas.grid.measurePath([casterToken.center, target.center]).distance;
if (distance > 90) {
  return ui.notifications.warn(`${target.name} is out of range (90 ft).`);
}

// === CHOOSE DESTINATION (within 90 ft of the caster) ===
const spot = await mover.pickLocation({
  origin: casterToken.center,
  range: 90,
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
