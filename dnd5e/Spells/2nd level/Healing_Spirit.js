// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Healing Spirit Summoning Macro ===
// Spawns a healing spirit token that heals creatures starting/entering its aura
// Modules: SocketLib Token Mover (1.1 or later), Active Auras, DAE, Midi-QOL
// Needs an actor named "Healing Spirit" in the world (it is placed as a token)

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover) return ui.notifications.error("Healing Spirit needs SocketLib Token Mover 1.1 or later.");

const caster = canvas.tokens.get(args[0].tokenId);
const item = args[0].item;
const spellLevel = args[0].spellLevel;
const spellMod = caster.actor.system.abilities[caster.actor.system.attributes.spellcasting].mod;
const maxUses = 1 + spellMod;
const summonName = "Healing Spirit";
const spiritActor = game.actors.getName(summonName);
if (!spiritActor) return ui.notifications.error(`Create an actor named "${summonName}" first.`);

// Store remaining uses
await DAE.setFlag(caster.actor, "healingSpiritUses", maxUses);

// === Spawn Token ===
const tokenData = {
    name: summonName,
    disposition: 1,
    vision: false,
    displayName: CONST.TOKEN_DISPLAY_MODES.OWNER_HOVER,
    flags: {
      "activeAuras": {
        isAura: true,
        aura: "Allies",
        radius: 5,
        ignoreSelf: true,
        height: true,
        alignment: "",
        displayTemp: true,
        auraName: "Healing Spirit Aura",
        customCheck: `
          // Prevent multiple heals per turn
          const alreadyHealed = foundry.utils.getProperty(actor, "flags.world.healingSpiritLastRound") === game.combat?.round;
          return !alreadyHealed;
        `
      }
    }
};

// Choose where the spirit appears (within 60 ft of the caster)
const spot = await mover.pickLocation({
  origin: caster.center,
  range: 60,
  icon: spiritActor.prototypeToken.texture.src,
  label: "Healing Spirit location"
});
if (!spot) return;

const spiritUuid = await mover.spawnToken(spiritActor, spot, tokenData);
if (!spiritUuid) return;
const spiritToken = fromUuidSync(spiritUuid)?.object;

// === Hook to apply healing ===
Hooks.once("updateCombat", async (combat, changed) => {
  const current = canvas.tokens.get(combat.current.tokenId);
  if (!current || !spiritToken) return;
  const dist = canvas.grid.measurePath([current.center, spiritToken.center]).distance;
  if (dist > 5) return;

  // Check if already healed this round
  const lastHealed = foundry.utils.getProperty(current.actor, "flags.world.healingSpiritLastRound");
  if (lastHealed === combat.round) return;

  const healRoll = await new Roll(`${spellLevel}d6`).evaluate();
  await game.dice3d?.showForRoll(healRoll);
  await new MidiQOL.DamageOnlyWorkflow(
    caster.actor,
    caster,
    -healRoll.total,
    "healing",
    [current],
    healRoll,
    { flavor: `Healing Spirit restores ${healRoll.total} HP`, itemCardId: args[0].itemCardId }
  );

  await current.actor.setFlag("world", "healingSpiritLastRound", combat.round);

  // Track total uses
  let usesLeft = foundry.utils.getProperty(caster.actor, "flags.dae.healingSpiritUses") || 0;
  usesLeft--;
  await caster.actor.setFlag("dae", "healingSpiritUses", usesLeft);
  if (usesLeft <= 0) {
    await mover.dismissToken(spiritUuid);
    ui.notifications.info("Healing Spirit has expired (no uses left).");
  }
});
}
