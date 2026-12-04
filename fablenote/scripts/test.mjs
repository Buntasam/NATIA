// Lance Vitest : `npm test` (arguments transmis, par exemple `npm test -- src/lib`).
//
// Sous Windows, lancé depuis « c:\… » (terminal de VS Code) au lieu de « C:\… », Vitest 5 charge
// deux copies de lui-même et aucun test ne démarre (« Cannot read properties of undefined
// (reading 'config') »). On le relance donc depuis le même dossier, lettre du lecteur en majuscule.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const fix = (p) => (process.platform === "win32" && /^[a-z]:/.test(p) ? p[0].toUpperCase() + p.slice(1) : p);
const root = fix(join(dirname(fileURLToPath(import.meta.url)), ".."));
const cli = join(dirname(createRequire(join(root, "package.json")).resolve("vitest/package.json")), "vitest.mjs");

const args = process.argv.slice(2);
const { status } = spawnSync(process.execPath, [fix(cli), ...(args.length ? args : ["run"])], { cwd: root, stdio: "inherit" });
process.exit(status ?? 1);
