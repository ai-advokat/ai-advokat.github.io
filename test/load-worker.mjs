// Loads the Worker (src/*.js, authored as ES modules for Wrangler) under Node's test
// runner without adding dependencies: the sources are copied into a temp directory
// marked "type":"module" and imported from there.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function loadWorker() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-advokat-worker-"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ type: "module" }));
  // Preserve production directory topology: the historical metadata asset is
  // a shared, immutable ES module imported by both the Worker and the browser.
  const sourceDir=path.join(dir,"src"), assetDir=path.join(dir,"assets");
  fs.mkdirSync(sourceDir);fs.mkdirSync(assetDir);
  for (const file of fs.readdirSync("src").filter((f) => f.endsWith(".js"))) {
    fs.copyFileSync(path.join("src", file), path.join(sourceDir, file));
  }
  for(const file of ["gazette-snapshot-lookup.mjs","gazette-metadata-snapshot.mjs","gazette-2026-listing-r92.mjs"]){
    fs.copyFileSync(path.join("assets",file),path.join(assetDir,file));
  }
  const worker = await import(pathToFileURL(path.join(sourceDir, "index.js")).href);
  const security = await import(pathToFileURL(path.join(sourceDir, "security.js")).href);
  return { worker: worker.default, workerModule: worker, security };
}
