// Comprueba que la documentación siga enlazada al código (ADR 0013):
// enlaces e imágenes, anclas, README por paquete y diagramas Archify con
// SVG, uso en Markdown y `sources` que existen en el árbol actual.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const diagrams = "docs/diagramas";
const errors = [];
const fail = (file, message) => errors.push(`${file}: ${message}`);
const skip = new Set(["node_modules", "dist", ".turbo", ".terraform", ".git"]);

const walk = (dir, accept, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (skip.has(name) || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, accept, out);
    else if (accept(path)) out.push(relative(root, path));
  }
  return out;
};

// Paquetes del workspace (mismas globs que pnpm-workspace.yaml).
const packages = ["apps", "packages", "packages/adapters", "testing"]
  .flatMap((base) =>
    existsSync(base) ? readdirSync(base).map((name) => join(base, name)) : [],
  )
  .filter((dir) => existsSync(join(dir, "package.json")));
for (const dir of packages) {
  if (!existsSync(join(dir, "README.md"))) fail(dir, "paquete sin README.md");
}

const markdown = [
  ...["README.md", "SECURITY.md", "PRODUCT.md"].filter((f) => existsSync(f)),
  ...walk(".github", (p) => p.endsWith(".md")),
  ...walk("docs", (p) => p.endsWith(".md")),
  ...packages.map((dir) => join(dir, "README.md")).filter((f) => existsSync(f)),
];

// Anclas al estilo GitHub.
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
const anchorsCache = new Map();
const anchors = (file) => {
  if (!anchorsCache.has(file)) {
    const seen = new Map();
    const set = new Set();
    let fenced = false;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (/^\s*```/.test(line)) fenced = !fenced;
      const match = !fenced && line.match(/^#{1,6}\s+(.+?)\s*#*$/);
      if (!match) continue;
      const base = slug(match[1]);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      set.add(n === 0 ? base : `${base}-${n}`);
    }
    anchorsCache.set(file, set);
  }
  return anchorsCache.get(file);
};

const linkPattern = /!?\[[^\]]*\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g;
const referenced = new Set();
for (const file of markdown) {
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const match of text.matchAll(linkPattern)) {
    const [target, anchor] = match[1].split("#");
    if (/^[a-z][a-z0-9+.-]*:/i.test(match[1])) continue;
    const abs = target ? resolve(dirname(file), target) : resolve(file);
    if (!existsSync(abs)) {
      fail(file, `enlace roto -> ${match[1]}`);
      continue;
    }
    referenced.add(relative(root, abs));
    if (
      anchor &&
      abs.endsWith(".md") &&
      !anchors(abs).has(decodeURIComponent(anchor).toLowerCase())
    ) {
      fail(file, `ancla inexistente -> ${match[1]}`);
    }
  }
}

// Diagramas: spec ↔ HTML ↔ SVG, uso en Markdown y evidencia vigente.
const lineCount = new Map();
const lines = (path) => {
  if (!lineCount.has(path)) {
    lineCount.set(path, readFileSync(path, "utf8").split("\n").length);
  }
  return lineCount.get(path);
};
const collectSources = (node, out = []) => {
  if (Array.isArray(node)) for (const item of node) collectSources(item, out);
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "sources" && Array.isArray(value)) out.push(...value);
      else collectSources(value, out);
    }
  }
  return out;
};
const collectHrefs = (node, out = []) => {
  if (Array.isArray(node)) for (const item of node) collectHrefs(item, out);
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if ((key === "href" || key === "parentHref") && typeof value === "string")
        out.push(value);
      else collectHrefs(value, out);
    }
  }
  return out;
};

const files = existsSync(diagrams) ? readdirSync(diagrams) : [];
const ids = new Set();
for (const name of files) {
  const match = name.match(/^([\w-]+)\.([a-z]+)\.json$/);
  if (!match || name.endsWith(".delivery.json")) continue;
  const [, id] = match;
  const spec = join(diagrams, name);
  ids.add(id);
  let json;
  try {
    json = JSON.parse(readFileSync(spec, "utf8"));
  } catch (error) {
    fail(spec, `JSON inválido: ${error.message}`);
    continue;
  }
  if (json.meta?.output !== `${diagrams}/${id}.html`) {
    fail(spec, `meta.output debe ser ${diagrams}/${id}.html`);
  }
  for (const ext of ["html", "svg"]) {
    if (!files.includes(`${id}.${ext}`)) fail(spec, `falta ${id}.${ext}`);
  }
  if (!referenced.has(`${diagrams}/${id}.svg`)) {
    fail(spec, `${id}.svg no se usa en ningún Markdown`);
  }
  const sources = collectSources(json);
  if (sources.length === 0) fail(spec, "sin `sources` que lo liguen al código");
  for (const source of sources) {
    const path = source?.path;
    if (typeof path !== "string" || !existsSync(path)) {
      fail(spec, `source inexistente -> ${path}`);
      continue;
    }
    const last = Math.max(source.line ?? 0, source.end_line ?? 0);
    if (statSync(path).isFile() && last > lines(path)) {
      fail(
        spec,
        `source fuera de rango -> ${path}:${last} (${lines(path)} líneas)`,
      );
    }
  }
  for (const href of collectHrefs(json)) {
    const target = href.split(/[?#]/)[0];
    if (target && !files.includes(target)) {
      fail(spec, `href a vista inexistente -> ${href}`);
    }
  }
}
for (const name of files) {
  const match = name.match(/^([\w-]+)\.(html|svg)$/);
  if (match && name !== "index.html" && !ids.has(match[1])) {
    fail(join(diagrams, name), "diagrama sin spec editable");
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\ndocs:check: ${errors.length} problema(s)`);
  process.exit(1);
}
console.log(
  `docs:check OK (${markdown.length} Markdown, ${ids.size} diagramas, ${packages.length} paquetes)`,
);
