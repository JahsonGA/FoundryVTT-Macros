// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Grapple ===
// Select your token, target one creature within 5 feet, and run this macro.
// 2024 rules: the target makes a Strength or Dexterity saving throw (whichever is better for
// it) against DC 8 + your Strength modifier + your proficiency bonus.
// 2014 rules: your Athletics check against the target's Athletics or Acrobatics (whichever
// is better for it).
// It follows dnd5e's "Rules Version" setting. The target can be at most one size larger than you.
// If the grapple works, the target gets dnd5e's Grappled condition, through the GM's client,
// until someone removes it (when it escapes or you let go).
// Needs SocketLib Token Mover 1.1 or later, and a GM logged in.

const mover = game.modules.get("socketlib-token-mover")?.api;
if (!mover?.applyEffect) return ui.notifications.error("Grapple needs SocketLib Token Mover 1.1 or later.");

const grabberToken = (typeof token !== "undefined" ? token : null) ?? canvas.tokens.controlled[0];
if (!grabberToken?.actor) return ui.notifications.warn("Select the token making the grapple.");
const grabber = grabberToken.actor;

const targets = [...game.user.targets];
if (targets.length !== 1) return ui.notifications.warn("Target exactly one creature to grapple.");
const [target] = targets;
if (target === grabberToken) return ui.notifications.warn("You can't grapple yourself.");

const sizes = (Math.max(target.document.width, target.document.height) + Math.max(grabberToken.document.width, grabberToken.document.height) - 2) / 2;
if (canvas.grid.measurePath([grabberToken.center, target.center]).distance > 5 + sizes * canvas.dimensions.distance + 0.01) {
  return ui.notifications.warn("The target needs to be within 5 feet.");
}
const order = Object.keys(CONFIG.DND5E.actorSizes);
const sizeOf = a => order.indexOf(a.system.traits?.size ?? "med");
if (sizeOf(target.actor) > sizeOf(grabber) + 1) {
  return ui.notifications.warn(`${target.name} is too large for ${grabber.name} to grapple.`);
}

const speaker = ChatMessage.getSpeaker({ token: grabberToken.document });
const legacy = game.settings.get("dnd5e", "rulesVersion") === "legacy";
const first = r => (Array.isArray(r) ? r[0] : r);
let grabbed = false;
let summary;

if (legacy) {
  const skill = id => target.actor.system.skills?.[id]?.total ?? 0;
  const defence = skill("acr") > skill("ath") ? "acr" : "ath";
  const mine = first(await grabber.rollSkill({ skill: "ath" }, { configure: false }, { data: { speaker, flavor: "Grapple: Athletics" } }));
  const theirs = first(await target.actor.rollSkill(
    { skill: defence }, { configure: false },
    { data: { speaker: ChatMessage.getSpeaker({ token: target.document }), flavor: `Resisting the grapple: ${CONFIG.DND5E.skills[defence].label}` } }
  ));
  if (!mine || !theirs) return;
  grabbed = mine.total >= theirs.total;
  summary = `${grabber.name} rolls ${mine.total}; ${target.name} rolls ${theirs.total}.`;
} else {
  const dc = 8 + (grabber.system.abilities.str?.mod ?? 0) + (grabber.system.attributes.prof ?? 0);
  const saveOf = id => {
    const save = target.actor.system.abilities?.[id]?.save;
    return Number(save?.value ?? save ?? target.actor.system.abilities?.[id]?.mod ?? 0);
  };
  const ability = saveOf("dex") > saveOf("str") ? "dex" : "str";
  const save = first(await target.actor.rollSavingThrow(
    { ability, target: dc }, { configure: false },
    { data: { speaker: ChatMessage.getSpeaker({ token: target.document }), flavor: `Resisting the grapple: ${CONFIG.DND5E.abilities[ability].label} save (DC ${dc})` } }
  ));
  if (!save) return;
  grabbed = save.total < dc;
  summary = `${target.name} rolls ${save.total} against DC ${dc}.`;
}

if (grabbed) {
  await mover.applyEffect(target, {
    name: "Grappled",
    statuses: ["grappled"],
    description: `Grappled by ${grabber.name}.`,
    rounds: 0,
    caster: grabberToken
  });
}
const name = s => foundry.utils.escapeHTML(s);
await ChatMessage.create({
  speaker,
  content: `<p>${name(grabber.name)} tries to grapple ${name(target.name)}. ${name(summary)}</p>`
    + `<p><strong>${grabbed ? `${name(target.name)} is grappled.` : `${name(target.name)} avoids the grapple.`}</strong></p>`
});
}
