// === Eldritch Contagion - Save End ===
// Triggered at end of turn via DAE macroRepeat

if (!args?.[0]?.actor || !args?.[0]?.effect) return;

const actor = args[0].actor;
const effect = args[0].effect;

// Get DC from effect flag (fallback 15)
const saveDC = effect.flags["eldritch-contagion"]?.dc ?? 15;

// Roll WIS save to end effect
const save = await actor.rollAbilitySave("wis", {
  flavor: "End of Turn Save: Eldritch Contagion"
});

if (save.total >= saveDC) {
  await actor.deleteEmbeddedDocuments("ActiveEffect", [effect._id]);
  ui.notifications.info(`${actor.name} has resisted the Eldritch Contagion.`);
}
