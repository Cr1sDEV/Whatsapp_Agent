import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const dir = join(homedir(), ".mostrador");
const file = join(dir, "clave-panel.txt");
const key = randomBytes(32).toString("base64url");
mkdirSync(dir, { mode: 0o700, recursive: true });
try {
  writeFileSync(file, key + "\n", { mode: 0o600, flag: "wx" });
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  console.error(`Ya hay una clave en ${file}. Guárdala en un lugar seguro y cambia el nombre del archivo antes de generar otra.`);
  process.exit(1);
}
console.log(`La clave privada se guardó en ${file}.`);
console.log(`ADMIN_KEY_SHA256=${createHash("sha256").update(key).digest("hex")}`);
