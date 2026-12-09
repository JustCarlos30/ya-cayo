// Comprueba que la documentación siga enlazada al código (ADR 0013):
// enlaces e imágenes, anclas, README por paquete y diagramas Archify con
// SVG, uso en Markdown y `sources` que existen y no derivaron respecto de la
// revisión fijada en cada spec.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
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

// Deriva contra la revisión fijada en `meta.repository.revision`.
// `--fix` re-ancla bloques que solo se movieron y fija la revisión en HEAD;
// un bloque cuyo texto cambió exige revisar el diagrama a mano.
// Si la revisión ya no existe (un squash merge descarta los commits de la
// rama), la referencia es el último commit que tocó el spec: ahí el spec y
// el código citado entraron juntos y ya pasaron este mismo check en el PR.
const fix = process.argv.includes("--fix");
const pendingWrites = new Map();
const review = [];
const anchored = new Set();
const gitCache = new Map();
const git = (...args) => {
  const key = args.join("\0");
  if (!gitCache.has(key)) {
    const result = spawnSync("git", args, { encoding: "utf8" });
    gitCache.set(key, result.status === 0 ? result.stdout : null);
  }
  return gitCache.get(key);
};
const baselineFor = (spec, revision) => {
  if (revision && git("cat-file", "-e", `${revision}^{commit}`) !== null)
    return revision;
  return git("log", "-1", "--format=%H", "--", spec)?.trim() || null;
};
const current = new Map();
const currentLines = (path) => {
  if (!current.has(path))
    current.set(path, readFileSync(path, "utf8").split("\n"));
  return current.get(path);
};
const head = git("rev-parse", "HEAD")?.trim();
function checkDrift(revision, source) {
  if (!revision) return { status: "unavailable" };
  const before = git("show", `${revision}:${source.path}`);
  if (before === null) return { status: "unavailable" };
  const start = source.line - 1;
  const length = (source.end_line ?? source.line) - source.line + 1;
  const block = before.split("\n").slice(start, start + length);
  const now = currentLines(source.path);
  const same = (at) => block.every((text, i) => now[at + i] === text);
  if (same(start)) {
    // En --fix la revisión pasa a HEAD: el bloque debe coincidir también ahí.
    return { status: "ok" };
  }
  let best = -1;
  for (let at = 0; at + length <= now.length; at++)
    if (same(at) && (best < 0 || Math.abs(at - start) < Math.abs(best - start)))
      best = at;
  if (best >= 0)
    return { status: "moved", line: best + 1, endLine: best + length };
  // Contenido distinto: sigue las líneas con el diff de git (como GitHub con
  // los comentarios de un PR). Siempre requiere revisión humana.
  const map = lineMap(revision, source.path);
  if (!map) return { status: "changed" };
  const line = map(source.line, "start");
  const endLine = Math.max(line, map(source.end_line ?? source.line, "end"));
  return { status: "changed", line, endLine };
}

// Traduce una línea de la revisión a la versión actual con `git diff -U0`.
// Una línea dentro de un bloque cambiado va al inicio o al final del bloque
// nuevo, según sea el inicio o el final de la cita.
function lineMap(revision, path) {
  const diff = git("diff", "-U0", "--no-color", revision, "--", path);
  if (diff === null) return null;
  const hunks = [
    ...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm),
  ].map((m) => ({
    a: Number(m[1]),
    b: m[2] === undefined ? 1 : Number(m[2]),
    c: Number(m[3]),
    d: m[4] === undefined ? 1 : Number(m[4]),
  }));
  return (n, side) => {
    let offset = 0;
    for (const { a, b, c, d } of hunks) {
      // b = 0: inserción después de la línea a.
      const firstOld = b === 0 ? a + 1 : a;
      if (n < firstOld) break;
      if (b > 0 && n <= a + b - 1) {
        if (d === 0) return side === "start" ? c + 1 : c;
        return side === "start" ? c : c + d - 1;
      }
      offset += d - b;
    }
    return n + offset;
  };
}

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
  const revision = baselineFor(spec, json.meta?.repository?.revision);
  let moved = false;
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
      continue;
    }
    if (!source.line || !statSync(path).isFile()) continue;
    // Deriva: el bloque citado debe ser el mismo que en la revisión del spec.
    const drift = checkDrift(revision, source);
    if (drift.status === "ok") continue;
    const where = `${path}:${source.line}-${source.end_line ?? source.line} [${source.label ?? ""}]`;
    if (fix && drift.line) {
      if (drift.status === "changed")
        review.push(
          `${spec}: ${where} -> ${drift.line}-${drift.endLine}; el texto cambió, confirma que el nodo siga siendo cierto`,
        );
      source.line = drift.line;
      if (source.end_line || drift.endLine !== drift.line)
        source.end_line = drift.endLine;
      moved = true;
      anchored.add(path);
      continue;
    }
    fail(
      spec,
      drift.status === "moved"
        ? `cita desplazada -> ${where} ahora está en ${drift.line}-${drift.endLine} (pnpm docs:check --fix)`
        : drift.status === "changed"
          ? `el código citado cambió -> ${where}; revisa el diagrama y re-ancla${drift.line ? " (pnpm docs:check --fix propone)" : " a mano"}`
          : `revisión ${revision} no disponible para ${path}`,
    );
  }
  if (moved) pendingWrites.set(spec, json);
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

if (fix && pendingWrites.size > 0) {
  const dirty = git("status", "--porcelain", "--", ...anchored);
  if (dirty === null || dirty.trim() !== "" || !head) {
    console.error(
      "docs:check --fix: haz commit del código primero; la revisión del spec debe apuntar a un commit con esas líneas.",
    );
    process.exit(1);
  }
  for (const [spec, json] of pendingWrites) {
    json.meta.repository.revision = head;
    writeFileSync(spec, `${JSON.stringify(json, null, 2)}\n`);
    console.log(`re-anclado: ${spec} @ ${head.slice(0, 7)}`);
  }
  if (review.length > 0)
    console.log(`\nRevisa a mano (${review.length}):\n${review.join("\n")}`);
  console.log("Regenera HTML y SVG con: pnpm docs:diagrams <id>");
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\ndocs:check: ${errors.length} problema(s)`);
  process.exit(1);
}
console.log(
  `docs:check OK (${markdown.length} Markdown, ${ids.size} diagramas, ${packages.length} paquetes)`,
);
