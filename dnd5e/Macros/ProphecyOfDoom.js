// === Prophecy of Doom ===
// Applies one random effect to each target that failed their save (1 minute duration)

if (!args || !args[0]?.tokenId || !args[0]?.failedSaves) {
  return ui.notifications.error("This macro must be triggered by a Midi-QOL workflow.");
}

const lastArg = args[args.length - 1];
const casterToken = canvas.tokens.get(args[0].tokenId);
const casterActor = casterToken?.actor;
const failedTargets = args[0].failedSaves;
const spellDC = casterActor.system.attributes.spelldc ?? 15;

if (!failedTargets.length) {
  return ui.notifications.info("All targets succeeded on their saving throw.");
}

// Define all debuff options
const effectTable = [
  {
    label: "Eldritch: Silenced",
    changes: [
      { key: "flags.midi-qol.fail.spell.v", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" }
    ]
  },
  {
    label: "Eldritch: Psychic Burn",
    changes: [
      { key: "macro.itemMacro", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "Eldritch Contagion - Psychic Damage" }
    ]
  },
  {
    label: "Eldritch: Disoriented",
    changes: [],
    flags: { statuses: ["Prone"] }
  },
  {
    label: "Eldritch: Distracted",
    changes: [
      { key: "flags.midi-qol.disadvantage.attack.all", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" },
      { key: "flags.midi-qol.disadvantage.skill.per", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" }
    ]
  },
  {
    label: "Eldritch: Unsure",
    changes: [
      { key: "flags.midi-qol.noReactions", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" },
      { key: "flags.dae.movementDisabled", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" }
    ]
  },
  {
    label: "Eldritch: Reckless",
    changes: [
      { key: "flags.midi-qol.advantage.attack.all", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" },
      { key: "flags.midi-qol.grants.advantage.attack.all", mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM, value: "1" }
    ]
  },
  {
    label: "Eldritch: Deaf + Nearsighted",
    changes: [
      { key: "flags.midi-qol.visionLimit", mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE, value: "30" }
    ],
    flags: { statuses: ["Deafened"] }
  },
  {
    label: "Eldritch: Frightened of Caster",
    changes: [],
    flags: { statuses: ["Frightened"] }
  }
];

// === Process each failed target ===
for (let targetToken of failedTargets) {
  const targetActor = targetToken.actor;

  const roll = await new Roll("1d8").evaluate();
  await game.dice3d?.showForRoll(roll);

  const effectData = effectTable[roll.total - 1];
  if (!effectData) continue;

  // Build Active Effect
  const effect = {
    name: effectData.label,
    img: "icons/magic/death/hand-zombie-undead-green.webp",
    origin: lastArg.itemUuid,
    duration: {
      rounds: 10,
      startRound: game.combat?.round,
      startTime: game.time.worldTime
    },
    changes: effectData.changes,
    flags: foundry.utils.mergeObject({
      dae: {
        macroRepeat: "endEveryTurn",
        stackable: false
      },
      core: { overlay: true },
      "eldritch-contagion": { dc: spellDC }
    }, effectData.flags || {}, { inplace: false })
  };

  // Apply effect as GM
  await MidiQOL.socket().executeAsGM("createEffects", {
    actorUuid: targetActor.uuid,
    effects: [effect]
  });

  ui.notifications.info(`${targetToken.name} is afflicted by ${effect.label}`);
  
}

setTimeout(async () => {
  const template = canvas.templates.placeables.findLast(t => t.user.id === game.user.id);
  if (template) await template.delete();
}, 3000); // 3 seconds