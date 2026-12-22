// Wrapped in a block so its own actor, token and item names don't clash with the ones Foundry passes to every macro.
{
// === Healing Spirit Heal Macro ===
// Args: [healDice]
const token = canvas.tokens.get(args[0]?.tokenId);
const actor = token?.actor;
const dice = args[1] ?? 1; // Default 1d6

if (!actor || !token) return;

const roll = await new Roll(`${dice}d6`).evaluate();
await game.dice3d?.showForRoll(roll);

await MidiQOL.applyTokenDamage(
  [{ damage: roll.total * -1, type: "healing" }],
  roll.total,
  new Set([token]),
  null,
  new Set()
);
}
