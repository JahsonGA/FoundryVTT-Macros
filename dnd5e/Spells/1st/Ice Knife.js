// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Ice Knife AoE Macro ===
// Modified from Crymic | Cleaned & v11-safe
async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Validate args
if (!args[0]?.targets || args[0].targets.length === 0) {
  ui.notifications.warn("No valid Ice Knife target found.");
  return;
}

const caster = game.actors.get(args[0].actor._id);
const item = args[0].item;
const token = canvas.tokens.get(args[0].tokenId);
const spellLevel = Number(args[0].spellLevel ?? 1);
const dc = caster.system.attributes.spelldc ?? 13;
const aoeDamage = spellLevel + 1; // 2d6 at level 1

const targetToken = canvas.tokens.get(args[0].targets[0]._id);
if (!targetToken) return;

const damageRoll = await new Roll(`${aoeDamage}d6`).evaluate();
await game.dice3d?.showForRoll(damageRoll);

// Build AoE target list (within 5 ft = 1 grid space = 9.5 units)
const radius = 9.5;
const targetsInAoE = canvas.tokens.placeables.filter(t => {
  return canvas.grid.measurePath([targetToken.center, t.center]).distance <= radius;
});

// Save + damage loop
const hitTargets = [];
const resultHTML = [];

for (const t of targetsInAoE) {
  const [save] = (await t.actor.rollSavingThrow({ ability: "dex" }, { configure: false }, { create: false })) ?? [];
  const passed = (save?.total ?? 0) >= dc;
  if (!passed) hitTargets.push(t);

  resultHTML.push(`
    <div class="midi-qol-flex-container">
      <div class="midi-qol-target-npc midi-qol-target-name">${t.name}</div>
      <div>${passed ? "saves" : "fails"} with ${save.total}</div>
      <div><img src="${t.document.texture.src}" width="30" height="30" style="border:0px"></div>
    </div>
  `);
}

// Apply Cold Damage to failed saves
new MidiQOL.DamageOnlyWorkflow(
  caster,
  token,
  damageRoll.total,
  "cold",
  hitTargets,
  damageRoll,
  {
    flavor: `${item.name} - Ice Knife Explosion (Cold)`,
    itemCardId: args[0].itemCardId ?? "new",
    itemData: item,
  }
);

// Display results
await wait(500);
const chatMessage = game.messages.get(args[0].itemCardId);
if (chatMessage) {
  const html = foundry.utils.duplicate(chatMessage.content);
  const updateHTML = html.replace(
    '<div class="midi-qol-hits-display"><div class="end-midi-qol-hits-display"></div></div>',
    `<div class="midi-qol-hits-display"><div class="end-midi-qol-hits-display">${resultHTML.join("")}</div></div>`
  );
  await chatMessage.update({ content: updateHTML });
}
}
