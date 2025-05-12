Hooks.once("ready", () => {
  const api = game.modules.get("socketlib")?.api;
  if (!api) {
    console.error("Vortex Warp Helper: SocketLib not found.");
    return;
  }

  if (!api.socketFunctions?.moveTokenTest) {
    api.registerFunction("moveTokenTest", async (tokenUuid, x, y) => {
      const token = await fromUuid(tokenUuid);
      if (!token) {
        console.warn("Token not found:", tokenUuid);
        return;
      }

      console.log(`Vortex Warp Helper moved ${token.name} to (${x}, ${y})`);
      await token.update({ x, y });
    });
    console.log("Vortex Warp Helper: Registered moveTokenTest");
  }
});
