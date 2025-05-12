// Green-Flame Blade — Midi-QOL OnUse, after active effect, or after roll complete (*)
const lastArg = args[args.length - 1];
const tokenD = canvas.tokens.get(lastArg.tokenId);
const actorD = tokenD.actor;
const primaryTarget = lastArg.hitTargets[0];
if (!primaryTarget) return;

const level = actorD.system.details.level ?? actorD.system.details.cr;
const cantripDice = 1 + Math.floor((level + 1) / 6);
const damageType = "fire";

// Find nearby secondary target within 5 ft of primary target
const nearby = MidiQOL.findNearby(null, primaryTarget, 5)
  .filter(t => t.id !== primaryTarget.id && t.id !== tokenD.id);

if (nearby.length === 0) {
  ui.notifications.info("No nearby targets for Green-Flame Blade secondary damage.");
  return;
}

// Ask which nearby enemy should take the fire damage
const options = nearby.map(t => `<option value="${t.id}">${t.name}</option>`).join("");
const content = `
  <div class="form-group">
    <label>Choose secondary target for fire jump:</label>
    <select id="gfb-secondary">${options}</select>
  </div>`;

new Dialog({
  title: "Green-Flame Blade",
  content,
  buttons: {
    ok: {
      label: "Apply Fire Damage",
      callback: async (html) => {
        const targetId = html.find("#gfb-secondary")[0].value;
        const secondaryTarget = canvas.tokens.get(targetId);

        const mod = actorD.system.abilities.int.mod; // or change to your spellcasting mod
        const formula = `${cantripDice - 1}d8 + ${mod}`;
        const damageRoll = await new Roll(formula).roll({ async: true });
        await game.dice3d?.showForRoll(damageRoll);

        new MidiQOL.DamageOnlyWorkflow(
          actorD,
          tokenD,
          damageRoll.total,
          damageType,
          [secondaryTarget],
          damageRoll,
          {
            flavor: `Green-Flame Blade secondary fire (${damageType})`,
            itemCardId: lastArg.itemCardId,
            isCritical: false
          }
        );
      }
    }
  }
}).render(true);