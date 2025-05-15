/**
 * VORTEX WARP (ItemMacro version)
 * - Teleports allies directly
 * - Enemies get CON save to resist
 * - Shows 90ft range briefly
 * - Requires: Midi-QOL, Sequencer, JB2A, SocketLib, PSFX
 * - automatomation mod needs to be turned off or there will be two effects
 * - NOTE if target passes save then caster teleports.
 */

const casterToken = canvas.tokens.get(args[0]?.tokenId);
const item = args[0]?.item;

// === Determine teleport target ===
let target = Array.from(args[0].failedSaves || [])[0];

// If no failed enemy, check for allies or default to caster
if (!target && args[0].targets?.size > 0) {
  const possible = Array.from(args[0].targets)[0];
  const isAlly = possible.document?.disposition === casterToken.document.disposition;
  if (isAlly) {
    target = possible;
  } else {
    ui.notifications.info(`${possible.name} succeeded on the save and is not teleported.`);
    return;
  }
}

if (!target) {
  target = casterToken;
  ui.notifications.info("No target selected — teleporting the caster.");
}

// Normalize: ensure target is a Token
if (!(target instanceof Token)) {
  target = canvas.tokens.get(target.id);
}

// === RANGE CHECK ===
const distance = canvas.grid.measureDistance(casterToken, target);
if (distance > 90) {
  return ui.notifications.warn(`${target.name} is out of range (90 ft).`);
}

// === RANGE TEMPLATE (90ft) ===
const rangeTemplateData = {
  t: "circle",
  user: game.user.id,
  x: casterToken.center.x,
  y: casterToken.center.y,
  distance: 90,
  direction: 0,
  angle: 360,
  borderColor: "#781276",
  flags: { vortexWarp: true },
};

const templateDoc = await canvas.scene.createEmbeddedDocuments("MeasuredTemplate", [rangeTemplateData]);
const templateId = templateDoc[0]?.id;

setTimeout(() => {
  if (templateId) canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", [templateId]);
}, 2500);

// === CROSSHAIR DESTINATION ===
const cross = await warpgate.crosshairs.show({
  size: 1,
  label: "Vortex Warp Destination",
  tag: "vortex-warp-destination",
  drawIcon: true,
  icon: target?.document?.texture?.src ?? "icons/magic/air/air-burst-spiral-purple.webp"
});

if (!cross?.x || !cross?.y) return ui.notifications.error("No destination selected.");

// === GRID SNAPPING ===
const gridSize = canvas.grid.size;
const snapped = canvas.grid.getSnappedPosition(cross.x, cross.y, 1);
snapped.x -= (target.document.width * gridSize)+1 / 2;
snapped.y -= (target.document.height * gridSize)+1 / 2;

// === ANIMATION, SOUND, AND MOVE ===
await new Sequence()
  .effect()
    .file("jb2a.misty_step.01")
    .tint("#781276")
    .atLocation(target)
    .scaleToObject(1.25)
  .thenDo(async () => {
    await Sequencer.Helpers.wait(350);
    game.modules.get("socketlib-token-mover")?.tokenMoverSocket.executeAsGM(
      "moveTokenAsGM",
      target.document?.uuid ?? target.uuid,
      snapped.x,
      snapped.y
    );
  })
  .effect()
    .file("jb2a.misty_step.02")
    .tint("#781276")
    .atLocation({ x: cross.x, y: cross.y })
    .scaleToObject(1.25)
  .sound()
        .file("modules/psfx/library/weapon-swooshes/necrotic/v1/group01/meleeattack-swoosh-magicaleffect-group01-necrotic-00.ogg")
        .volume(0.8)
        .playIf("modules/psfx/library/weapon-swooshes/necrotic/v1/group01/meleeattack-swoosh-magicaleffect-group01-necrotic-00.ogg")
  .play();

ui.notifications.info(`${target.name} has been teleported.`);