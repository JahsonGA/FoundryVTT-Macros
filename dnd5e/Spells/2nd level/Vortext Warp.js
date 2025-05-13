/**
 * TELEPORT TARGET (Crosshair-style)
 * ✅ Select token to teleport
 * ✅ Use crosshairs with token's image
 * ✅ Snap to grid center
 * ✅ Use custom SocketLib module for GM-level movement
 * ✅ Misty step FX (purple)
 * Requires: socketlib-token-mover, JB2A, Sequencer, Warpgate
 */

(async () => {
  // === 0. Requirements ===
  if (game.paused) return ui.notifications.error("⏸️ Game is paused.");
  if (!game.modules.get("socketlib-token-mover")?.active)
    return ui.notifications.error("❌ socketlib-token-mover not active.");
  if (!game.modules.get("sequencer")?.active)
    return ui.notifications.error("❌ Sequencer not active.");
  if (!game.modules.get("warpgate")?.active)
    return ui.notifications.error("❌ Warpgate not active.");

  // === 0a. Wait for socket to initialize ===
  // when disabled, it seems to work but doesn't move the target. I think there is an infinite loop where the socket waits forever
  const moverModule = game.modules.get("socketlib-token-mover");
  const resolvedSocket = await (async () => {
    while (!moverModule?.socket) {
      await new Promise(r => setTimeout(r, 100));
    }
    return moverModule.socket;
  })();

  if (!resolvedSocket?.callAsGM)
    return ui.notifications.error("❌ moveTokenAsGM not available through socketlib-token-mover.");

  // === 1. Get target token ===
  const target = Array.from(game.user.targets)[0];
  if (!target) return ui.notifications.warn("🎯 Please target a token to teleport.");

  const uuid = target.document.uuid;
  const icon = target.document.texture?.src ?? "icons/svg/mystery-man.svg";

  // === 2. Crosshairs for teleport location ===
  const cross = await warpgate.crosshairs.show({
    size: 1,
    icon,
    drawIcon: true,
    label: `Teleport ${target.name}`,
    tag: "teleport-target"
  });

  if (!cross || cross.cancelled || cross.x === undefined) {
    return ui.notifications.warn("❌ No teleport destination selected.");
  }

  // === 3. Snap to grid center ===
  const gridSize = canvas.grid.size;
  const snapped = await canvas.grid.getSnappedPosition(cross.x, cross.y, 1);
  snapped.x -= target.document.width * gridSize / 2;
  snapped.y -= target.document.height * gridSize / 2;

  // === 4. Run FX + move ===
  new Sequence()
    .effect()
      .file("jb2a.misty_step.01")
      .atLocation(target)
      .tint("#5c2b82")
      .scaleToObject(1.25)
    .thenDo(async () => {
      await Sequencer.Helpers.wait(300);
      await resolvedSocket.callAsGM("moveTokenAsGM", uuid, snapped.x, snapped.y);
    })
    .effect()
      .file("jb2a.misty_step.02")
      .atLocation({ x: snapped.x, y: snapped.y })
      .tint("#5c2b82")
      .scaleToObject(1.25)
    .play();

  ui.notifications.info(`✨ Teleported ${target.name}`);
})();
