const { createServer, getData } = require("../server");
const fs = require("node:fs/promises");

async function main() {
  await require("../server").loadStore();
  const { expireListings, saveStore } = require("../server");
  const changed = expireListings();
  if (changed) await saveStore();
  console.log(changed ? "Vencimientos actualizados." : "No había vencimientos pendientes.");
}

main().catch(error => { console.error(error); process.exit(1); });
