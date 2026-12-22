// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Ignore Allies in an Area ===
// Target everything in an area spell, then run this macro before rolling its damage or saves.
// It untargets goblinoids and the creatures named below, so they aren't caught.
// Edit the two lists to suit your party. No other modules needed.

const excludedSubtypes = ["goblinoid"];   // creature subtypes to leave out
const excludedNames = ["Worg", "Ogre"];   // token names to leave out

const kept = [...game.user.targets].filter(target => {
  const details = target.actor?.system.details ?? {};
  const subtype = String(details.type?.subtype ?? "").toLowerCase();
  const race = String(details.race?.name ?? details.race ?? "").toLowerCase();
  const skip = excludedSubtypes.some(s => subtype.includes(s)) || race.includes("goblin") || excludedNames.includes(target.name);
  if (skip) console.log(`Ignore Allies: leaving out ${target.name}.`);
  return !skip;
});

canvas.tokens.setTargets(kept.map(t => t.id));
}
