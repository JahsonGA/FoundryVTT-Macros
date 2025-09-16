// === Healing Spirit Summoning Macro ===
// Spawns a healing spirit token that heals creatures starting/entering its aura
// Modules: Warpgate, Active Auras, DAE, Midi-QOL

const caster = canvas.tokens.get(args[0].tokenId);
const item = args[0].item;
const spellLevel = args[0].spellLevel;
const spellMod = caster.actor.system.abilities[actor.system.attributes.spellcasting].mod;
const maxUses = 1 + spellMod;
const summonName = "Healing Spirit";

// Store remaining uses
await DAE.setFlag(caster.actor, "healingSpiritUses", maxUses);

// === Spawn Token ===
const updates = {
  token: {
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
          const alreadyHealed = getProperty(actor, "flags.healingSpiritLastRound") === game.combat?.round;
          return !alreadyHealed;
        `
      }
    }
  },
  actor: {
    name: summonName
  }
};

const options = { controllingActor: caster.actor };
const { spawned } = await warpgate.spawnAt(caster, summonName, updates, {}, options);
if (!spawned || spawned.length === 0) return;

const spiritToken = canvas.tokens.get(spawned[0]);
const spiritUuid = spiritToken.document.uuid;

// === Hook to apply healing ===
Hooks.once("updateCombat", async (combat, changed) => {
  const current = canvas.tokens.get(combat.current.tokenId);
  if (!current || !spiritToken) return;
  const dist = canvas.grid.measureDistance(current.center, spiritToken.center);
  if (dist > 5) return;

  // Check if already healed this round
  const lastHealed = getProperty(current.actor, "flags.healingSpiritLastRound");
  if (lastHealed === combat.round) return;

  const healRoll = await new Roll(`${spellLevel}d6`).roll({ async: true });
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
  let usesLeft = getProperty(caster.actor, "flags.healingSpiritUses") || 0;
  usesLeft--;
  await caster.actor.setFlag("dae", "healingSpiritUses", usesLeft);
  if (usesLeft <= 0) {
    await warpgate.dismiss(spiritToken.id);
    ui.notifications.info("Healing Spirit has expired (no uses left).");
  }
});
