/**
 * VORTEX WARP (ItemMacro version)
 * - Teleports allies directly
 * - Enemies get CON save to resist
 * - Shows 90ft range briefly
 * - Requires: Midi-QOL, Sequencer, JB2A, SocketLib
 */

const casterToken = canvas.tokens.get(args[0]?.tokenId);
const item = args[0]?.item;
const target = Array.from(game.user.targets)[0]; // FIXED: use game.user.targets for accurate selection

// Validate caster and target
if (!casterToken || !target) {
  return ui.notifications.warn("Please target one token within 90 feet.");
}

// === AUTO SHOW + DELETE RANGE TEMPLATE (90ft) ===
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

// Auto-delete the range circle after 2.5 seconds
setTimeout(() => {
  if (templateId) canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", [templateId]);
}, 2500);

// === CHECK IF ALLY ===
const isAlly = target.document.disposition === casterToken.document.disposition;

// === RANGE CHECK ===
const distance = canvas.grid.measureDistance(casterToken, target);
if (distance > 90) {
  return ui.notifications.warn(`${target.name} is out of range (90 ft).`);
}

// === CONSTITUTION SAVE FOR ENEMIES ===
if (!isAlly) {
  const dc = item.system.save?.dc ?? 15;
  const save = await target.actor.rollAbilitySave("con", {
    flavor: `${item.name} - Constitution Save`,
    chatMessage: true,
    fastForward: true
  });

  if (save.total >= dc) {
    return ui.notifications.info(`${target.name} succeeded on the save and is not teleported.`);
  }

  ui.notifications.info(`${target.name} failed the save!`);
}

// === CROSSHAIR DESTINATION ===
const cross = await warpgate.crosshairs.show({
  size: 1,
  label: "Vortex Warp Destination",
  tag: "vortex-warp-destination",
  drawIcon: true,
  icon: target.document.texture?.src ?? "icons/magic/air/air-burst-spiral-purple.webp"
});

if (!cross?.x || !cross?.y) return ui.notifications.error("No destination selected.");

// === GRID SNAPPING ===
const gridSize = canvas.grid.size;
const snapped = canvas.grid.getSnappedPosition(cross.x, cross.y, 1);
snapped.x -= (target.document.width * gridSize)+1 / 2;
snapped.y -= (target.document.height * gridSize)+1 / 2;

// === ANIMATION AND TOKEN MOVE ===
await new Sequence()
  .effect()
    .file("jb2a.misty_step.01")
    .tint("#781276")
    .atLocation(target)
    .scaleToObject(1.25)
  .thenDo(async () => {
    await Sequencer.Helpers.wait(350);
    game.modules.get("socketlib-token-mover")?.tokenMoverSocket.executeAsGM("moveTokenAsGM", target.document.uuid, snapped.x,snapped.y);

  })
  .effect()
    .file("jb2a.misty_step.02")
    .tint("#781276")
    .atLocation({ x: cross.x, y: cross.y })
    .scaleToObject(1.25)
  .play();

ui.notifications.info(`${target.name} has been teleported.`);