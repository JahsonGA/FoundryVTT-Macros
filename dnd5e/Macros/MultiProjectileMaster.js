// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Multi-Projectile Spell Dispatcher (Manual Trigger) ===
// Supports: Magic Missile, Eldritch Blast, Scorching Ray
// Animates projectiles and delegates each one to Midi-QOL per target

const actorToken = canvas.tokens.controlled[0];
if (!actorToken) return ui.notifications.error("Please select your token first.");
const actor = actorToken.actor;

// Find the active spell on the actor (assumes exact name match)
const SPELL_NAME = "Scorching Ray"; // Change this to "Eldritch Blast" or "Magic Missile" as needed
const item = actor.items.find(i => i.name === SPELL_NAME);
if (!item) return ui.notifications.warn(`${SPELL_NAME} not found on ${actor.name}`);
const spellLevel = item.system.level;

// === Spell-specific setup ===
let numProjectiles = 0;
let projectileLabel = "projectiles";
let animationFile = "";
let soundFile = "";

switch (SPELL_NAME) {
  case "Magic Missile":
    numProjectiles = 3 + (spellLevel - 1);
    projectileLabel = "missiles";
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
    return ui.notifications.warn("Unsupported spell.");
}

// === Target assignment ===
const targets = Array.from(game.user.targets);
if (targets.length === 0) return ui.notifications.warn("Please target at least one creature.");

let assignments = {};
let html = `<p>Assign ${numProjectiles} ${projectileLabel}:</p>`;
for (let t of targets) {
  html += `<div><label>${t.name}:</label> <input type="number" name="${t.id}" value="0" min="0" max="${numProjectiles}"/></div>`;
}
await Dialog.prompt({
  title: `Assign ${projectileLabel}`,
  content: html,
  label: "Cast",
  callback: html => {
    for (let t of targets) {
      const count = parseInt(html.find(`[name="${t.id}"]`).val()) || 0;
      if (count > 0) assignments[t.id] = count;
    }
  }
});

const totalAssigned = Object.values(assignments).reduce((a, b) => a + b, 0);
if (totalAssigned !== numProjectiles) {
  return ui.notifications.error(`You must assign exactly ${numProjectiles} ${projectileLabel}.`);
}

// === Dispatch projectiles with animations ===
for (let [targetId, count] of Object.entries(assignments)) {
  const target = canvas.tokens.get(targetId);
  if (!target) continue;

  for (let i = 0; i < count; i++) {
    // ✨ Animate
    new Sequence()
      .effect()
        .file(animationFile)
        .atLocation(actorToken)
        .stretchTo(target)
      .sound()
        .file(soundFile)
        .volume(0.8)
        .playIf(soundFile)
      .play();

    // 🧠 Clone and fire using full Midi-QOL workflow
    const itemClone = new CONFIG.Item.documentClass(foundry.utils.duplicate(item), { parent: actor });
    await itemClone.use({ targetUuids: [target.document.uuid], configureDialog: false });
  }
}
}
