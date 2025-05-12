

(async () => {
  if (game.paused) return ui.notifications.error("Time is frozen. The spell fizzles.");

  const lastArg = args[args.length - 1];
  const caster = canvas.tokens.get(lastArg.tokenId);
  const actorD = caster.actor;

  // === Helper to get a TokenDocument from anything ===
  const toDoc = (t) => t.document ?? t;

  // === 1. Determine target to teleport ===
  let teleportTarget = null;

  // Get any target that failed their save
  const failedDocs = (lastArg.failedSaves ?? []);
  const failedTokens = await Promise.all(failedDocs.map(uuid => fromUuid(uuid)));
  if (failedTokens.length > 0) {
    teleportTarget = toDoc(failedTokens[0]);
  } else {
    // If none failed, check if selected token is an ally
    const selected = Array.from(game.user.targets)[0];
    if (selected && selected.document.disposition === caster.document.disposition) {
      teleportTarget = selected.document;
    }
  }

  // === 2. Get teleport destination ===
  let x, y;
  let template = canvas.templates.get(lastArg.templateId);

  const iconSrc = teleportTarget?.texture?.src ?? caster.document.texture?.src;

  if (template) {
    const snap = await canvas.grid.getSnappedPosition(template.x, template.y, 1);
    x = snap.x;
    y = snap.y;
  } else {
    // Use crosshairs if no template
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

  // === 3. Line of Sight Check ===
  const dest = new PIXI.Point(x, y);
  const gridsize = canvas.grid.size / 2;
  const visible = canvas.sight.testVisibility(dest, { tolerance: gridsize, object: [caster] });
  if (!visible) return ui.notifications.error("You do not have line of sight to that location.");

  // === 4. Animate and teleport ===
  const moveToken = async (tokenDoc) => {
    new Sequence()
      .effect().file("jb2a.misty_step.02.blue").atLocation(tokenDoc).play()
      .thenDo(() => tokenDoc.update({ x, y }))
      .effect().file("jb2a.misty_step.02.blue").atLocation({ x, y }).play()
      .play();
  };

  // === 5. Perform teleport ===
  if (teleportTarget) {
    ui.notifications.info(`Teleporting ${teleportTarget.name}`);
    await moveToken(teleportTarget);
  } else {
    ui.notifications.info(`Teleporting ${caster.name}`);
    await moveToken(caster.document);
  }

  // === 6. Clean up template if needed ===
  if (template) await template.delete();
})();