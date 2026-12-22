Hooks.on("updateToken", async (doc, changes, options, userId) => {
  // Check if token was moved
  const moved = "x" in changes || "y" in changes;
  if (!moved) return;

  // Get the token object
  const token = canvas.tokens.get(doc.id);
  if (!token) return;

  // Find the Moonbeam template (adjust condition if needed)
  const moonbeamTemplate = canvas.templates.placeables.find(t => {
    return t.document.flags.dnd5e?.origin?.includes("Moonbeam") || t.texture?.src?.includes("moonbeam");
  });

  if (!moonbeamTemplate) return;

  // Measure distance from Moonbeam center to moved token
  const dist = canvas.grid.measurePath([token.center, moonbeamTemplate.center]).distance;
  if (dist > 5) return; // Not inside Moonbeam

  // === Moonbeam triggered! Launch Midi-QOL damage workflow ===

  // Find caster and Moonbeam item (adjust actor name and item as needed)
  const caster = game.actors.getName("Druid")?.getActiveTokens()[0]; // OR use token/UUID flag
  if (!caster) return ui.notifications.warn("Moonbeam caster not found.");

  const item = caster.actor.items.find(i => i.name === "Moonbeam");
  if (!item) return ui.notifications.warn("Moonbeam item not found on caster.");

  // Call Midi-QOL full workflow with auto-processing
  await MidiQOL.completeItemUse(item, {
    showFullCard: false,
    createWorkflow: true,
    configureDialog: false
  }, {
    targetUuids: [token.document.uuid],
    workflowOptions: {
      autoRollAttack: false,
      autoFastAttack: true,
      autoRollDamage: "always",
      autoFastDamage: true,
      lateTargeting: false
    }
  });
});


if (args[0].macroPass === "preActiveEffects" || args[0].tag === "OnUse") {
  return await game.modules.get("ActiveAuras").api.AAHelpers.applyTemplate(args);
}