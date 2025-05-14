// ItemMacro before start

// ======================= CONFIG ========================
const spellName = args[0].item.name;
const actor = canvas.tokens.get(args[0].tokenId).actor;
const item = args[0].item;
const workflow = args[0].workflow;
const spellLevel = args[0].spellLevel ?? item.system.level;
const maxRays = (spellName === "Eldritch Blast") ? Math.floor((actor.system.details.level + 1) / 6)
              : (spellName === "Scorching Ray") ? 2 + (spellLevel - 2)
              : (spellName === "Magic Missile") ? 3 + (spellLevel - 1)
              : 1;
// Allow the user to select targets manually
const targets = Array.from(game.user.targets);
if (targets.length === 0) return ui.notifications.warn("Please target at least one creature.");

// Prompt user to assign rays to each target
let assignments = {};
let html = `<p>Assign ${maxRays} ${spellName.includes("Missile") ? "missiles" : "rays"} to targets:</p>`;
for (let t of targets) {
  html += `<div><label>${t.name}:</label> <input type="number" name="${t.id}" value="0" min="0" max="${maxRays}" /></div>`;
}

let confirmed = await Dialog.prompt({
  title: `Assign Projectiles: ${spellName}`,
  content: html,
  label: "Confirm",
  callback: (html) => {
    for (let t of targets) {
      let count = parseInt(html.find(`[name="${t.id}"]`).val()) || 0;
      if (count > 0) assignments[t.id] = count;
    }
  }
});

// Validate total assigned projectiles
let totalAssigned = Object.values(assignments).reduce((a, b) => a + b, 0);
if (totalAssigned !== maxRays) {
  return ui.notifications.error(`You must assign exactly ${maxRays} projectiles.`);
}

// ===================== PER TARGET ======================
for (let [targetId, count] of Object.entries(assignments)) {
  const targetToken = canvas.tokens.get(targetId);
  if (!targetToken) continue;

  for (let i = 0; i < count; i++) {
    if (spellName === "Magic Missile") {
      // Auto-hit, roll damage
      const damageRoll = await new Roll(item.system.damage.parts[0][0]).roll({async: true});
      await MidiQOL.applyTokenDamage([{damage: damageRoll.total, type: item.system.damage.parts[0][1]}], damageRoll.total, new Set([targetToken]), item, new Set());
    } else {
      // Roll attack
      const attackWorkflow = await MidiQOL.completeItemUse(item, {}, {targetUuids: [targetToken.document.uuid]});
    }
  }
}
