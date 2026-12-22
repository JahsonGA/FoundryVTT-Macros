// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Wild Magic Rage Surge ===
// Select your barbarian's token and run this macro when you enter your rage.
// Rolls 1d8 for a wild magic effect and posts it to chat. Effects that last are added to
// your character for 1 minute; the teleport lets you pick a spot within 30 feet.
// Needs SocketLib Token Mover 1.1 or later for the teleport. Dice So Nice is optional.

const barbarianToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!barbarianToken?.actor) return ui.notifications.warn("Select your barbarian's token first.");
const barbarian = barbarianToken.actor;
const rage = barbarian.items.find(i => i.name.toLowerCase() === "rage");

const roll = await new Roll("1d8").evaluate();
await game.dice3d?.showForRoll(roll, game.user, true);

function chat(message) {
  return ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ token: barbarianToken.document }),
    content: `<p><strong>Wild Magic Rage Surge (${roll.total}):</strong> ${message}</p>`
  });
}

function addEffect(name, img, changes) {
  return barbarian.createEmbeddedDocuments("ActiveEffect", [{
    name, img,
    origin: rage?.uuid,
    duration: { value: 10, units: "rounds" },
    system: { changes }
  }]);
}

switch (roll.total) {
  case 1:
    await chat("Each creature of your choice within 30 feet takes <strong>1d6 force damage</strong>.");
    break;

  case 2: {
    await chat("You teleport up to 30 feet to an unoccupied space you can see.");
    const mover = game.modules.get("socketlib-token-mover")?.api;
    if (!mover) {
      ui.notifications.warn("The teleport needs SocketLib Token Mover 1.1 or later.");
      break;
    }
    const spot = await mover.pickLocation({
      origin: barbarianToken.center,
      range: 30,
      size: barbarianToken.document.width,
      icon: barbarianToken.document.texture.src,
      label: "Wild Magic teleport"
    });
    if (spot) await mover.moveToken(barbarianToken, spot);
    break;
  }

  case 3:
    await chat("A spirit appears within 5 feet. Once per turn, one creature you choose gains advantage on attack rolls.");
    break;

  case 4:
    await chat("Magic infuses your weapons. They deal +1 force damage.");
    await addEffect("Wild Magic Weapon Buff", "icons/weapons/swords/sword-runed-glowing.webp", [
      { key: "system.rolls.damage.mwak.bonus", type: "add", value: "+1" },
      { key: "system.rolls.damage.rwak.bonus", type: "add", value: "+1" }
    ]);
    break;

  case 5:
    await chat("Ground within 15 feet becomes <strong>difficult terrain</strong> for enemies.");
    break;

  case 6:
    await chat("Light surrounds you. You shed <strong>bright light in 10 feet</strong>.");
    await barbarianToken.document.update({ light: { bright: 10, dim: 15, color: "#ffffff" } });
    break;

  case 7:
    await chat("You can grant <strong>1d12 temporary hit points</strong> to one creature of your choice at the start of each of your turns.");
    break;

  case 8:
    await chat("Fey spirits surround you. You have <strong>advantage on Charisma checks</strong> until your rage ends.");
    await addEffect("Fey Advantage", "icons/magic/control/fear-fright-monster-green.webp", [
      { key: "system.abilities.cha.check.roll.mode", type: "add", value: "1" }
    ]);
    break;
}
}
