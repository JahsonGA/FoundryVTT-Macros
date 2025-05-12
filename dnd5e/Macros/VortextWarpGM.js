/**
 * TELEPORT TARGET (GM MACRO)
 * 
 * Move a targeted token anywhere on the map
 * Uses crosshairs to choose destination
 * Animates with misty step
 * Requires: Sequencer + JB2A
 */

if (!game.user.isGM) {
  return ui.notifications.warn("Only the GM can run this macro.");
}

const target = Array.from(game.user.targets)[0];
if (!target) return ui.notifications.warn("Please target one token to teleport.");

// Get destination via crosshairs
const cross = await warpgate.crosshairs.show({
  size: 1,
  label: "Teleport Destination",
  tag: "teleport-target",
  drawIcon: true,
  icon: target.document.texture?.src ?? "icons/magic/air/air-burst-spiral-purple.webp"
});

if (!cross?.x || !cross?.y) return ui.notifications.error("No destination selected.");

// Snap to grid
const gridSize = canvas.grid.size;
const snapped = await canvas.grid.getSnappedPosition(cross.x, cross.y, 1);
snapped.x -= target.document.width * gridSize+1/2;
snapped.y -= target.document.height * gridSize+1/2;


// Animate and move with Sequencer
await new Sequence()
  .effect()
    .file("jb2a.misty_step.01")
    .atLocation(target)
    .scaleToObject(1.25)
  .thenDo(async () => {
  await Sequencer.Helpers.wait(350); // wait 500ms
  await token.document.update({ x: snapped.x, y: snapped.y }, { animate: false });
  })

  .effect()
    .file("jb2a.misty_step.02")
    .atLocation({ x: cross.x, y: cross.y})
    .scaleToObject(1.25)
  .play();

ui.notifications.info(`Teleported ${target.name}`);