// === Beam Executor Macro ===
// Let Midi-QOL handle this beam normally.
// This file is attached to the item as an ItemMacro.

const itemName = args[0]?.item?.name;
const target = [...game.user.targets][0];

if (!target) {
  return ui.notifications.warn(`${itemName} failed — no target found.`);
}

// No logic needed — Midi-QOL will run the workflow.
return;
