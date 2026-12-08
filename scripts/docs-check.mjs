import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = process.cwd();
const files = ["README.md", "SECURITY.md"];

const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith(".md")) files.push(path);
  }
};
walk(join(root, "docs"));

const linkPattern = /\[[^\]]*\]\(([^)\s]+)\)/g;
const errors = [];

for (const file of files) {
  const abs = resolve(root, file);
  const text = readFileSync(abs, "utf8");
  for (const match of text.matchAll(linkPattern)) {
    const target = match[1].split("#")[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    if (!existsSync(resolve(dirname(abs), target))) {
      errors.push(`${file}: enlace roto -> ${match[1]}`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`docs:check OK (${files.length} archivos)`);
