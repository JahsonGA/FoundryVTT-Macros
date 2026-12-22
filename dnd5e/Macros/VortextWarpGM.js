/**
 * TELEPORT TARGET
 *
 * Teleport the targeted token anywhere on the map.
 * Click the destination; right-click or Escape cancels.
 * Players can run it too: SocketLib Token Mover moves tokens they don't own.
 * Requires: Sequencer, JB2A, SocketLib, SocketLib Token Mover (1.1 or later)
 */

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover) return ui.notifications.error("This macro needs SocketLib Token Mover 1.1 or later.");

const target = Array.from(game.user.targets)[0];
if (!target) return ui.notifications.warn("Target one token to teleport.");

const spot = await mover.pickLocation({
  size: target.document.width,
  icon: target.document.texture?.src ?? "icons/magic/air/air-burst-spiral-purple.webp",
  label: `Teleport ${target.name}`
});
if (!spot) return ui.notifications.warn("No destination selected.");

await new Sequence()
  .effect()
    .file("jb2a.misty_step.01")
    .atLocation(target)
    .scaleToObject(1.25)
  .thenDo(async () => {
    await Sequencer.Helpers.wait(350);
    await mover.moveToken(target, spot);
  })
  .effect()
    .file("jb2a.misty_step.02")
    .atLocation(spot)
    .scaleToObject(1.25)
  .play();

ui.notifications.info(`Teleported ${target.name}.`);
