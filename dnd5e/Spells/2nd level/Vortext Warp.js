/**
 * VORTEX WARP (Foundry VTT ItemMacro)
 * 
 * Allows GM to teleport a creature that failed a save, or an ally
 * Plays animated teleport (jb2a.misty_step.02) with purple/black tint
 * Uses template if placed, otherwise prompts for crosshair
 * Enforces line-of-sight from caster
 * Only requires Sequencer + JB2A
 * No need for SocketLib
 * 
 * SETUP:
 * - Add this macro to Vortex Warp’s "On Use" field in ItemMacro
 * - Set "Midi-QOL → On Use → After Saving Throw"
 * - Enable "Auto-fail saves for allies" in Midi-QOL
 * - Requires: JB2A, Sequencer
 *
 * NOTES:
 * - Will not work on any target just the caster.
 */

(async () => {
  if (game.paused) return ui.notifications.error("⏸️ Time is frozen. The spell fizzles.");

  const lastArg = args[args.length - 1];
  const caster = canvas.tokens.get(lastArg.tokenId);

  // === 1. Determine who to teleport
  const toDoc = (t) => t.document ?? t;
  let teleportTarget = null;

  const failedDocs = lastArg.failedSaves ?? [];
  const failedTokens = await Promise.all(failedDocs.map(uuid => fromUuid(uuid)));

  if (failedTokens.length > 0) {
    teleportTarget = toDoc(failedTokens[0]);
  } else {
    const selected = Array.from(game.user.targets)[0];
    if (selected && selected.document.disposition === caster.document.disposition) {
      teleportTarget = selected.document;
    }
  }

  // === 2. Determine teleport icon (for crosshairs)
  const iconSrc = teleportTarget?.texture?.src ?? caster.document.texture?.src;

  // === 3. Destination selection (template or fallback to crosshairs)
  let x, y;
  const template = canvas.templates.get(lastArg.templateId);

  if (template) {
    const snap = await canvas.grid.getSnappedPosition(template.x, template.y, 1);
    x = snap.x;
    y = snap.y;
  } else {
    ui.notifications.warn("No template found. Please select teleport destination.");
    const cross = await warpgate.crosshairs.show({
      size: 1,
      label: "Teleport Destination",
      tag: "vortex-warp",
      drawIcon: true,
      icon: iconSrc
    });
    if (!cross?.x || !cross?.y) return ui.notifications.error("No destination selected.");
    x = cross.x;
    y = cross.y;
  }

  // === 4. Line of sight check from caster to destination
  const dest = new PIXI.Point(x, y);
  const gridsize = canvas.grid.size / 2;
  const visible = canvas.sight.testVisibility(dest, { tolerance: gridsize, object: [caster] });
  if (!visible) return ui.notifications.error("You do not have line of sight to that location.");

  // === 5. Move and animate with Sequencer (purple/black tint)
  const moveWithSequencer = async (tokenDoc, x, y) => {
    new Sequence()
      .effect()
        .file("jb2a.misty_step.01")
        .atLocation(tokenDoc)
        .scaleToObject(1.25)
      .thenDo(() => tokenDoc.update({ x, y }))
      .effect()
        .file("jb2a.misty_step.02")
        .atLocation({ x, y })
        .scaleToObject(1.25)
      .play();
  };

  // === 6. Perform teleport
  const destination = teleportTarget ?? caster.document;
  ui.notifications.info(`✨ Teleporting ${destination.name}`);
  await moveWithSequencer(destination, x, y);

  // === 7. Cleanup template
  if (template) await template.delete();
})();