// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// Macro to filter out goblinoid and specific named targets from AOE effects
// Usage: Select targets, then run this macro before applying AOE damage/effects
// Note this item macro needs to apply for damage rolls start.

const actor = canvas.tokens.get(args[0].tokenId).actor;
const item = args[0].item;

const excludedTypes = ["goblinoid"];        // Add other subtypes if needed   
const excludedNames = ["Worg", "Ogre"];     // Add specific names to exclude

const filteredTargets = new Set();

for (let token of game.user.targets) {
  const type = token.actor.system.details?.type?.value?.toLowerCase() ?? "";
  const subtype = token.actor.system.details?.type?.subtype?.toLowerCase() ?? "";
  const race = token.actor.system.details?.race?.toLowerCase() ?? "";
  const name = token.name;

  // Exclude if subtype or race matches goblinoid
  if (
    excludedTypes.includes(subtype) ||
    race.includes("goblin") ||
    excludedNames.includes(name)
  ) {
    console.log(`Skipping ${name} — excluded due to subtype or name.`);
    continue;
  }

  filteredTargets.add(token);
}

canvas.tokens.setTargets([...filteredTargets].map(t => t.id));
}
