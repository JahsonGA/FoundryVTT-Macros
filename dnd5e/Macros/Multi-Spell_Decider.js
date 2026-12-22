// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Multi-Projectile Spell Handler with JB2A + Sound + Crit ===
// Supports Magic Missile, Eldritch Blast, Scorching Ray
// Under On Use sure before attack is rolled or after targeting complete for Magic Missile
//! Known BUG: midi-QoL still runs after decider

const actorToken = canvas.tokens.get(args[0].tokenId);
const actor = actorToken.actor;
const item = actor.items.get(args[0].item._id);
const spellName = item.name;
const spellLevel = args[0].spellLevel ?? item.system.level;

// Initialize logic
let numProjectiles = 0;
let projectileLabel = "projectiles";
let isAutoHit = false;
let animationFile = "";
let soundFile = "";

// Spell-specific configuration
switch (spellName) {
  case "Magic Missile":
    numProjectiles = 3 + (spellLevel - 1);
    projectileLabel = "missiles";
    isAutoHit = true;
    animationFile = "jb2a.magic_missile.purple";
    soundFile = "modules/psfx/library/1st-level-spells/magic-missile/v1/magic-missile-001-30ft.ogg";
    break;
  case "Eldritch Blast":
    const level = actor.system.details.level;
    numProjectiles = level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1;
    projectileLabel = "beams";
    animationFile = "jb2a.eldritch_blast.purple";
    soundFile = "modules/psfx/library/cantrips/eldritch-blast/v1/eldritch-blast-004.ogg";
    break;
  case "Scorching Ray":
    numProjectiles = 3 + (spellLevel - 2);
    projectileLabel = "rays";
    animationFile = "jb2a.scorching_ray.01.orange";
    soundFile = "modules/psfx/library/2nd-level-spells/scorching-ray/v1/scorching-ray-001-30ft.ogg";
    break;
  default:
    return ui.notifications.warn("Only Magic Missile, Eldritch Blast, and Scorching Ray are supported.");
}

// Get selected targets
const targets = Array.from(game.user.targets);
if (targets.length === 0) return ui.notifications.warn("Target at least one creature.");

// Prompt user to assign projectiles to targets
let assignments = {};
let dialogContent = `<p>Assign exactly ${numProjectiles} ${projectileLabel} to your selected targets:</p>`;
for (let t of targets) {
  dialogContent += `<div><label>${t.name}:</label> <input type="number" name="${t.id}" value="0" min="0" max="${numProjectiles}" /></div>`;
}

await Dialog.prompt({
  title: `Assign ${projectileLabel}`,
  content: dialogContent,
  label: "Cast",
  callback: dialogHtml => {
    for (let t of targets) {
      const count = parseInt(dialogHtml.find(`[name="${t.id}"]`).val()) || 0;
      if (count > 0) assignments[t.id] = count;
    }
  }
});

// Validate count
const totalAssigned = Object.values(assignments).reduce((a, b) => a + b, 0);
if (totalAssigned !== numProjectiles) {
  return ui.notifications.error(`You must assign exactly ${numProjectiles} ${projectileLabel}.`);
}

// Fire projectiles
for (let [targetId, count] of Object.entries(assignments)) {
  const target = canvas.tokens.get(targetId);
  if (!target) continue;

  for (let i = 0; i < count; i++) {
    if (isAutoHit) {
      // Auto-hit spells like Magic Missile
      const formula = item.system.damage.parts[0][0];
      const damageType = item.system.damage.parts[0][1];
      const roll = await new Roll(formula).evaluate();
      await game.dice3d?.showForRoll(roll);
      await MidiQOL.applyTokenDamage(
        [{ damage: roll.total, type: damageType }],
        roll.total,
        new Set([target]),
        item,
        new Set()
      );
    } else {
      // Manual attack (EB or Scorching Ray)
      const spellMod = actor.system.abilities[actor.system.attributes.spellcasting].mod;
      const prof = actor.system.attributes.prof;
      const bonus = actor.system.bonuses?.rsak?.attack ?? 0;
      const totalBonus = spellMod + prof + Number(bonus);

      const attackRoll = await new Roll(`1d20 + ${totalBonus}`).evaluate();
      await game.dice3d?.showForRoll(attackRoll);
      const isCrit = attackRoll.terms[0]?.results?.[0]?.result === 20;
      const attackTotal = attackRoll.total;
      const targetAC = target.actor.system.attributes.ac.value;
      const hit = attackTotal >= targetAC;

      ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `${spellName} ${hit ? "hits" : "misses"} ${target.name} (Rolled ${attackTotal} vs AC ${targetAC})`
      });

      if (hit) {
        const [formula, type] = item.system.damage.parts[0];

        // Double dice on crit
        let finalFormula = formula;
        if (isCrit) {
          const match = formula.match(/^(\d+)d(\d+)(.*)?$/i);
          if (match) {
            const numDice = parseInt(match[1]) * 2;
            const die = match[2];
            const mod = match[3] ?? "";
            finalFormula = `${numDice}d${die}${mod}`;
          }
        }

        const dmgRoll = await new Roll(finalFormula).evaluate();
        await game.dice3d?.showForRoll(dmgRoll);
        await MidiQOL.applyTokenDamage(
          [{ damage: dmgRoll.total, type: type }],
          dmgRoll.total,
          new Set([target]),
          item,
          new Set()
        );
      }
    }

    // JB2A + Sound Effect
    new Sequence()
      .effect()
        .file(animationFile)
        .atLocation(actorToken)
        .stretchTo(target)
      .sound()
        .file(soundFile)
        .volume(0.8)
        .playIf(soundFile) // Only try to play if valid
      .play();
  }
}
}
