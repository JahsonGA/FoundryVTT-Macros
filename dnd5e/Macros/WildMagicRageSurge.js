// === Wild Magic Barbarian Rage Surge ===
// Triggers a random magical effect when the barbarian enters rage.
// Should be called as an OnUse macro tied to the "Rage" feature.

if (!args || !args[0]?.tokenId) return ui.notifications.error("This macro must be triggered by Midi-QOL workflow.");

const token = canvas.tokens.get(args[0].tokenId);
const actor = token.actor;

// Roll 1d8 for wild magic effect
const roll = await new Roll("1d8").roll({ async: true });
await game.dice3d?.showForRoll(roll);
const effectIndex = roll.total;

// Helper for applying chat message
function chat(msg) {
  ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<strong>Wild Magic Rage Surge:</strong> ${msg}`
  });
}

switch (effectIndex) {
  case 1:
    chat("Each creature of your choice within 30 feet takes <strong>1d6 force damage</strong>.");
    // You could implement damage targeting here if desired
    break;

  case 2:
    chat("You teleport up to 30 feet to an unoccupied space you can see.");
    const crosshairs = await warpgate.crosshairs.show({
      size: 1,
      icon: token.document.texture.src,
      label: "Wild Magic Teleport"
    });
    if (crosshairs?.x && crosshairs?.y) {
      await token.document.update({ x: crosshairs.x, y: crosshairs.y });
    }
    break;

  case 3:
    chat("A spirit appears within 5 ft. Once per turn, one creature you choose gains advantage on attack rolls.");
    // Could spawn a token using warpgate as a spirit
    break;

  case 4:
    chat("Magic infuses your weapons. They deal +1 force damage.");
    await actor.createEmbeddedDocuments("ActiveEffect", [{
      label: "Wild Magic Weapon Buff",
      icon: "icons/magic/fire/elemental-blade-fire.webp",
      origin: args[0].itemUuid,
      duration: { rounds: 10 },
      changes: [
        { key: "system.bonuses.mwak.damage", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "+1" },
        { key: "system.bonuses.rwak.damage", mode: CONST.ACTIVE_EFFECT_MODES.ADD, value: "+1" }
      ]
    }]);
    break;

  case 5:
    chat("Ground within 15 feet becomes <strong>difficult terrain</strong> for enemies.");
    // Optional: use a tile or terrain tool to mark it
    break;

  case 6:
    chat("Light surrounds you. You shed <strong>bright light in 10 feet</strong>.");
    await token.document.update({ light: { bright: 10, dim: 15, color: "#ffffff" } });
    break;

  case 7:
    chat("You can grant <strong>1d12 temp HP</strong> to one creature of your choice at the start of each of your turns.");
    // You could apply DAE or handle with reminder note
    break;

  case 8:
    chat("Fey spirits surround you. You have <strong>advantage on Charisma checks</strong> until rage ends.");
    await actor.createEmbeddedDocuments("ActiveEffect", [{
      label: "Fey Advantage",
      icon: "icons/magic/control/fear-fright-monster-purple.webp",
      origin: args[0].itemUuid,
      duration: { rounds: 10 },
      changes: [
        { key: "flags.midi-qol.advantage.ability.cha", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" }
      ]
    }]);
    break;
}
