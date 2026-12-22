// === Eldritch Contagion ===
// Usage: Must be triggered by Midi-QOL OnUse
// Applies a random condition (on failed WIS save) for 1 min, save ends

if (!args || !args[0]?.tokenId) {
  ui.notifications.error("This macro must be triggered by a Midi-QOL workflow.");
  return;
}

const lastArg = args[args.length - 1];
const casterToken = canvas.tokens.get(args[0].tokenId);
const casterActor = casterToken?.actor;
const target = Array.from(args[0].targets ?? [])[0];
if (!target) return ui.notifications.warn("No target selected.");

const saveDC = casterActor.system.attributes.spelldc ?? 15;
const [save] = (await target.actor.rollSavingThrow({ ability: "wis" }, { configure: false })) ?? [];
if (!save) return;
if (save.total >= saveDC) {
  ui.notifications.info(`${target.name} resisted the Eldritch Contagion.`);
  return;
}

// === Roll on the Eldritch Table ===
const roll = await new Roll("1d8").evaluate();
await game.dice3d?.showForRoll(roll);
const effectIndex = roll.total;

// === Base effect data ===
const baseEffect = {
  name: "Eldritch Contagion",
  img: "modules/dnd5e-classes/Images/Cleric/Contagion_5e.webp",
  origin: lastArg.itemUuid,
  duration: {
    rounds: 10,
    startRound: game.combat?.round,
    startTime: game.time.worldTime
  },
  changes: [],
  flags: {
    dae: {
      specialDuration: ["turnEnd"]
    },
    "core": { overlay: true }
  }
};

// === Define effects by roll ===
switch (effectIndex) {
  case 1:
    baseEffect.label = "Eldritch: Silenced";
    baseEffect.changes.push({
      key: "flags.midi-qol.fail.spell.v",
      mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
      value: "1"
    });
    break;

  case 2:
    baseEffect.label = "Eldritch: Psychic Burn";
    baseEffect.changes.push({
      key: "macro.itemMacro",
      mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
      value: "Eldritch Contagion - Psychic Damage"
    });
    baseEffect.flags.dae.specialDuration = ["turnStart"];
    break;

  case 3:
    baseEffect.label = "Eldritch: Disoriented";
    baseEffect.flags.statuses = ["Prone"];
    break;

  case 4:
    baseEffect.label = "Eldritch: Distracted";
    baseEffect.changes.push(
      {
        key: "flags.midi-qol.disadvantage.attack.all",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      },
      {
        key: "flags.midi-qol.disadvantage.skill.per",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      }
    );
    break;

  case 5:
    baseEffect.label = "Eldritch: Unsure";
    baseEffect.changes.push(
      {
        key: "flags.midi-qol.noReactions",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      },
      {
        key: "flags.dae.movementDisabled",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      }
    );
    break;

  case 6:
    baseEffect.label = "Eldritch: Reckless";
    baseEffect.changes.push(
      {
        key: "flags.midi-qol.advantage.attack.all",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      },
      {
        key: "flags.midi-qol.grants.advantage.attack.all",
        mode: CONST.ACTIVE_EFFECT_MODES.CUSTOM,
        value: "1"
      }
    );
    break;

  case 7:
    baseEffect.label = "Eldritch: Deaf + Nearsighted";
    baseEffect.flags.statuses = ["Deafened"];
    baseEffect.changes.push({
      key: "flags.midi-qol.visionLimit",
      mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE,
      value: "30"
    });
    break;

  case 8:
    baseEffect.label = "Eldritch: Frightened of Caster";
    baseEffect.flags.statuses = ["Frightened"];
    break;

  default:
    ui.notifications.warn("Invalid effect roll.");
    return;
}

// === Apply the effect ===
await MidiQOL.socket().executeAsGM("createEffects", {
  actorUuid: target.actor.uuid,
  effects: [baseEffect]
});

ui.notifications.info(`${target.name} is afflicted by: ${baseEffect.label}`);
