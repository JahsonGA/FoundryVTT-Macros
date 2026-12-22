// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Green-Flame Blade ===
// Select your token, target one creature within 5 feet, and run this macro.
// Choose an equipped melee weapon and attack with it. On a hit, green fire leaps from the
// target to another creature within 5 feet of it, for fire damage equal to your spellcasting
// modifier. From 5th level the hit deals 1d8 extra fire damage and the leap deals 1d8 plus your
// modifier; both go up by 1d8 at 11th and 17th level.
// The attack and both damage rolls use dnd5e's chat cards, so apply the damage from the cards as usual.

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;

const targets = [...game.user.targets];
if (targets.length !== 1) return ui.notifications.warn("Target exactly one creature.");
const [target] = targets;
const within5 = (a, b) => {
  const sizes = (Math.max(a.document.width, a.document.height) + Math.max(b.document.width, b.document.height) - 2) / 2;
  return canvas.grid.measurePath([a.center, b.center]).distance <= 5 + sizes * canvas.dimensions.distance + 0.01;
};
if (!within5(casterToken, target)) return ui.notifications.warn("Green-Flame Blade needs a target within 5 feet.");

const escape = foundry.utils.escapeHTML;
const choose = async (title, label, name, items) => {
  if (items.length === 1) return items[0].id;
  const options = items.map(i => `<option value="${i.id}">${escape(i.name)}</option>`).join("");
  return foundry.applications.api.DialogV2.prompt({
    window: { title },
    content: `<div class="form-group"><label>${label}</label><select name="${name}">${options}</select></div>`,
    ok: { label: "OK", callback: (event, button) => button.form.elements[name].value },
    rejectClose: false
  });
};

// An equipped melee weapon.
const meleeAttack = w => w.system.activities?.find(a => a.type === "attack" && a.attack?.type?.value === "melee");
const weapons = caster.items.filter(i => i.type === "weapon" && i.system.equipped && meleeAttack(i));
if (!weapons.length) return ui.notifications.warn(`${caster.name} has no equipped melee weapon.`);
const weaponId = await choose("Green-Flame Blade", "Weapon", "weapon", weapons);
if (!weaponId) return;
const weapon = caster.items.get(weaponId);
const activity = meleeAttack(weapon);

const spell = caster.items.getName("Green-Flame Blade");
const level = caster.system.cantripLevel?.(spell) ?? caster.system.details?.level ?? 0;
const dice = Math.floor((level + 1) / 6);
const ability = spell?.system.ability || caster.system.attributes.spellcasting || "int";
const mod = caster.system.abilities?.[ability]?.mod ?? 0;

await ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ token: casterToken.document }),
  content: `<p>${caster.name} casts <strong>Green-Flame Blade</strong> through their ${escape(weapon.name)}.</p>`
});

const [attack] = (await activity.rollAttack({}, { configure: false }, { create: true })) ?? [];
if (!attack) return;
const hit = !attack.isFumble && (attack.isCritical || attack.isSuccess);
if (!hit) return;

// Roll this activity's damage with some changes, on a dnd5e damage card.
async function rollWith(change, { flavor, isCritical = attack.isCritical } = {}) {
  const hook = Hooks.on("dnd5e.preRollDamage", config => {
    if (config.subject === activity) change(config);
  });
  try {
    return await activity.rollDamage({ isCritical }, { configure: false }, { create: true, data: flavor ? { flavor } : {} });
  } finally {
    Hooks.off("dnd5e.preRollDamage", hook);
  }
}
const fireRoll = (config, parts) => ({
  parts,
  data: foundry.utils.deepClone(config.rolls[0]?.data ?? activity.getRollData()),
  options: { type: "fire", types: ["fire"], properties: [] }
});

// Weapon damage, with the extra fire dice on the same card.
await rollWith(config => {
  if (dice > 0) config.rolls.push(fireRoll(config, [`${dice}d8`]));
});

// The leap: another creature within 5 feet of the target.
const nearby = canvas.tokens.placeables.filter(t =>
  t !== target && t !== casterToken && t.actor && !t.document.hidden && within5(t, target));
if (!nearby.length) return ui.notifications.info("No other creature is within 5 feet of the target for the fire to leap to.");
const leapId = await choose("Green-Flame Blade", "The fire leaps to", "leap", nearby);
if (!leapId) return;
const leap = canvas.tokens.get(leapId);

const previous = [...game.user.targets].map(t => t.id);
canvas.tokens.setTargets([leap.id]);
try {
  const parts = dice > 0 ? [`${dice}d8`, `${mod}`] : [`${mod}`];
  // The leap isn't part of the attack, so a critical hit doesn't double it.
  await rollWith(config => {
    config.rolls.splice(0, config.rolls.length, fireRoll(config, parts));
  }, { flavor: `Green-Flame Blade: the fire leaps to ${leap.name}`, isCritical: false });
} finally {
  canvas.tokens.setTargets(previous);
}

const leapFile = ["jb2a.fire_bolt.green", "jb2a.fire_bolt.orange"].find(f => globalThis.Sequencer?.Database?.entryExists(f));
if (leapFile) new Sequence().effect().file(leapFile).atLocation(target).stretchTo(leap).play();
}
