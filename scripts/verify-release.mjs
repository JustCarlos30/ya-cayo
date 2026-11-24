import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Evidencia real requerida para un release. Los fixtures no la sustituyen.
const required = [
  "evidence/kapso-coexistence.md",
  "evidence/pey-payment.md",
  "evidence/e2e-report.json",
];

const missing = required.filter((p) => !existsSync(resolve(process.cwd(), p)));

if (missing.length > 0) {
  console.error("verify:release falla; evidencia real ausente:");
  for (const p of missing) console.error(`- ${p}`);
  process.exit(1);
}
console.log("verify:release OK");
