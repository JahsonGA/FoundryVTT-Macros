// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Booming Blade ===
// Select your token, target one creature within 5 feet, and run this macro.
// Choose an equipped melee weapon and attack with it. On a hit, the target is sheathed in
// booming energy until the start of your next turn: if it moves 5 feet or more of its own
// accord, it takes 1d8 thunder damage, and the energy ends.
// From 5th level the hit deals 1d8 extra thunder damage and the movement damage is 2d8;
// both go up by 1d8 at 11th and 17th level.
// The attack and its damage use dnd5e's chat cards, so apply the damage from the card as usual.
// The GM's client applies the movement damage. A forced move (Foundry's "displace" action,
// as used by SocketLib Token Mover) doesn't trigger it.
// Needs SocketLib Token Mover 1.1 or later, and a GM logged in. Sequencer and JB2A are optional.

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover?.markToken) return ui.notifications.error("Booming Blade needs SocketLib Token Mover 1.1 or later.");

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;

const targets = [...game.user.targets];
if (targets.length !== 1) return ui.notifications.warn("Target exactly one creature.");
const [target] = targets;
const sizes = (Math.max(target.document.width, target.document.height) + Math.max(casterToken.document.width, casterToken.document.height) - 2) / 2;
const reach = 5 + sizes * canvas.dimensions.distance;
if (canvas.grid.measurePath([casterToken.center, target.center]).distance > reach + 0.01) {
  return ui.notifications.warn("Booming Blade needs a target within 5 feet.");
}

// An equipped melee weapon.
const meleeAttack = w => w.system.activities?.find(a => a.type === "attack" && a.attack?.type?.value === "melee");
const weapons = caster.items.filter(i => i.type === "weapon" && i.system.equipped && meleeAttack(i));
if (!weapons.length) return ui.notifications.warn(`${caster.name} has no equipped melee weapon.`);
let weapon = weapons[0];
if (weapons.length > 1) {
  const options = weapons.map(w => `<option value="${w.id}">${foundry.utils.escapeHTML(w.name)}</option>`).join("");
  const id = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Booming Blade" },
    content: `<div class="form-group"><label>Weapon</label><select name="weapon">${options}</select></div>`,
    ok: { label: "Attack", callback: (event, button) => button.form.elements.weapon.value },
    rejectClose: false
  });
  if (!id) return;
  weapon = caster.items.get(id);
}
const activity = meleeAttack(weapon);

const spell = caster.items.getName("Booming Blade");
const level = caster.system.cantripLevel?.(spell) ?? caster.system.details?.level ?? 0;
const extraDice = Math.floor((level + 1) / 6);
const moveDice = extraDice + 1;

await ChatMessage.create({
  speaker: ChatMessage.getSpeaker({ token: casterToken.document }),
  content: `<p>${caster.name} casts <strong>Booming Blade</strong> through their ${foundry.utils.escapeHTML(weapon.name)}.</p>`
});

const [attack] = (await activity.rollAttack({}, { configure: false }, { create: true })) ?? [];
if (!attack) return;
const hit = !attack.isFumble && (attack.isCritical || attack.isSuccess);
if (!hit) return;

// Weapon damage, with the extra thunder dice on the same card.
const addThunder = Hooks.on("dnd5e.preRollDamage", config => {
  if (config.subject !== activity || extraDice < 1) return;
  config.rolls.push({
    parts: [`${extraDice}d8`],
    data: foundry.utils.deepClone(config.rolls[0]?.data ?? activity.getRollData()),
    options: { type: "thunder", types: ["thunder"], properties: [] }
  });
});
try {
  await activity.rollDamage({ isCritical: attack.isCritical }, { configure: false }, { create: true });
} finally {
  Hooks.off("dnd5e.preRollDamage", addThunder);
}

// Booming energy on the target.
const effectName = `BoomingBlade-${target.id}`;
const sparkFile = ["jb2a.static_electricity.01.blue", "jb2a.static_electricity.02.blue"].find(f => globalThis.Sequencer?.Database?.entryExists(f));
if (sparkFile) {
  new Sequence().effect().file(sparkFile).attachTo(target).scaleToObject(1.2).persist().name(effectName).play();
}
await mover.markToken(target, {
  name: "Booming Blade",
  img: spell?.img ?? "icons/magic/sonic/projectile-shock-wave-blue.webp",
  formula: `${moveDice}d8`,
  damageType: "thunder",
  minDistance: 5,
  caster: casterToken,
  effectName
});
}
