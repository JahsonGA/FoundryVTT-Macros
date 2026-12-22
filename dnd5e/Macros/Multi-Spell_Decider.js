// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Multi-Projectile Spells: Magic Missile, Scorching Ray, Eldritch Blast ===
// Select your token, target one or more creatures, and run this macro.
// It casts the spell through dnd5e (choose the slot level in dnd5e's dialog), then asks how many
// missiles, rays or beams go to each target. Each ray or beam rolls its own attack against its
// target; each missile rolls its own damage. The rolls use dnd5e's chat cards, so apply the
// damage from the cards as usual.
// Missiles: 3, plus 1 for each slot level above 1st. Rays: 3, plus 1 for each slot level above 2nd.
// Beams: 1, then 2 at 5th level, 3 at 11th and 4 at 17th.
// Sequencer with JB2A, and the PSFX sound module, are optional.

const SPELLS = {
  "Magic Missile": {
    label: "missiles", count: level => 3 + (level - 1),
    animation: ["jb2a.magic_missile.purple", "jb2a.magic_missile"],
    sound: "modules/psfx/library/1st-level-spells/magic-missile/v1/magic-missile-001-30ft.ogg"
  },
  "Scorching Ray": {
    label: "rays", count: level => 3 + (level - 2),
    animation: ["jb2a.scorching_ray.01.orange", "jb2a.scorching_ray.orange"],
    sound: "modules/psfx/library/2nd-level-spells/scorching-ray/v1/scorching-ray-001-30ft.ogg"
  },
  "Eldritch Blast": {
    label: "beams", count: (level, cantrip) => (cantrip >= 17 ? 4 : cantrip >= 11 ? 3 : cantrip >= 5 ? 2 : 1),
    animation: ["jb2a.eldritch_blast.purple", "jb2a.eldritch_blast.dark_purple"],
    sound: "modules/psfx/library/cantrips/eldritch-blast/v1/eldritch-blast-004.ogg"
  }
};
const escape = foundry.utils.escapeHTML;
const { DialogV2 } = foundry.applications.api;

const casterToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!casterToken?.actor) return ui.notifications.warn("Select your token first.");
const caster = casterToken.actor;

const targets = [...game.user.targets];
if (!targets.length) return ui.notifications.warn("Target at least one creature.");

// Which spell.
const given = typeof item !== "undefined" ? item : null;
const known = caster.items.filter(i => i.type === "spell" && SPELLS[i.name]);
let spell = given && SPELLS[given.name] ? given : null;
if (!spell) {
  if (!known.length) return ui.notifications.warn(`${caster.name} has none of: ${Object.keys(SPELLS).join(", ")}.`);
  if (known.length === 1) spell = known[0];
  else {
    const options = known.map(s => `<option value="${s.id}">${escape(s.name)}</option>`).join("");
    const id = await DialogV2.prompt({
      window: { title: "Cast which spell?" },
      content: `<div class="form-group"><label>Spell</label><select name="spell">${options}</select></div>`,
      ok: { label: "Cast", callback: (event, button) => button.form.elements.spell.value },
      rejectClose: false
    });
    if (!id) return;
    spell = caster.items.get(id);
  }
}
const config = SPELLS[spell.name];
const activity = spell.system.activities?.find(a => a.type === "attack") ?? spell.system.activities?.find(a => a.type === "damage");
if (!activity) return ui.notifications.warn(`${spell.name} has no attack or damage activity.`);

// Cast it: dnd5e asks for the slot level and uses up the slot. subsequentActions: false stops
// dnd5e from opening its own attack or damage roll, since this macro rolls each one itself.
const cast = await activity.use({ subsequentActions: false }, { configure: spell.system.level > 0 }, { create: true });
if (!cast) return;
const level = cast.message?.system?.level ?? spell.system.level;
const cantrip = caster.system.cantripLevel?.(spell) ?? caster.system.details?.level ?? 0;
const count = config.count(level, cantrip);

// How many go to each target.
let assignments = null;
if (targets.length === 1) assignments = { [targets[0].id]: count };
while (!assignments) {
  const rows = targets.map(t => `
    <div class="form-group">
      <label>${escape(t.name)}</label>
      <input type="number" name="${t.id}" value="${targets.length === 1 ? count : 0}" min="0" max="${count}" step="1">
    </div>`).join("");
  const values = await DialogV2.prompt({
    window: { title: `${spell.name}: ${count} ${config.label}` },
    content: `<p>Share out ${count} ${config.label} between your targets.</p>${rows}`,
    ok: {
      label: "Fire",
      callback: (event, button) => Object.fromEntries(targets.map(t => [t.id, Number(button.form.elements[t.id].value) || 0]))
    },
    rejectClose: false
  });
  if (!values) return;
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  if (total === count) assignments = values;
  else ui.notifications.warn(`That's ${total} ${config.label}. Share out exactly ${count}.`);
}

const animation = config.animation.find(f => globalThis.Sequencer?.Database?.entryExists(f));
const sound = game.modules.get("psfx")?.active ? config.sound : null;
function play(target) {
  if (!animation && !sound) return;
  const sequence = new Sequence();
  if (animation) sequence.effect().file(animation).atLocation(casterToken).stretchTo(target);
  if (sound) sequence.sound().file(sound).volume(0.8);
  sequence.play();
}

// Fire each one at its target, with that target alone targeted so the cards show it.
const previous = targets.map(t => t.id);
try {
  for (const target of targets) {
    for (let i = 0; i < (assignments[target.id] ?? 0); i++) {
      canvas.tokens.setTargets([target.id]);
      play(target);
      if (activity.type === "attack") {
        const [attack] = (await activity.rollAttack({}, { configure: false }, { create: true })) ?? [];
        const hit = attack && !attack.isFumble && (attack.isCritical || attack.isSuccess);
        if (hit) await activity.rollDamage({ isCritical: attack.isCritical }, { configure: false }, { create: true });
      } else {
        await activity.rollDamage({}, { configure: false }, { create: true });
      }
    }
  }
} finally {
  canvas.tokens.setTargets(previous);
}
}
