// Regenera diagramas Archify: finalize (validate, deliver, check, browser-check) y SVG.
// Uso: ARCHIFY_DIR=/ruta/archify pnpm docs:diagrams [id ...]   (sin ids: todos)
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = "docs/diagramas";
const archify = process.env.ARCHIFY_DIR;
if (!archify || !existsSync(join(archify, "bin/archify.mjs"))) {
  console.error(
    "Define ARCHIFY_DIR con la carpeta `archify` de la release v3.3.5 (ver docs/diagramas/README.md).",
  );
  process.exit(2);
}

const specs = readdirSync(dir)
  .map((name) =>
    name.match(
      /^([\w-]+)\.(architecture|workflow|sequence|dataflow|lifecycle|erd|class|tree|timeline|waterfall)\.json$/,
    ),
  )
  .filter(Boolean)
  .map(([file, id, type]) => ({ file, id, type }));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !specs.some((s) => s.id === id));
if (unknown.length > 0) {
  console.error(`Diagrama desconocido: ${unknown.join(", ")}`);
  process.exit(2);
}

const env = {
  ...process.env,
  ARCHIFY_UPDATE_CHECK_DISABLED: "1",
  ARCHIFY_UPDATE_NOTICE_DISABLED: "1",
};
const run = (args) =>
  spawnSync(process.execPath, args, { stdio: "inherit", env }).status === 0;
const git = (args) =>
  spawnSync("git", args, { stdio: ["ignore", "ignore", "inherit"] }).status ===
  0;

// Archify verifica `sources` contra los bytes de `meta.repository.revision`
// y exige un `origin` igual a `meta.repository.url`. El repo no tiene remote:
// se usa una copia local temporal fijada a esa revisión.
const evidence = new Map();
const repoRoot = ({ revision, url }) => {
  const key = `${revision} ${url}`;
  if (!evidence.has(key)) {
    const clone = mkdtempSync(join(tmpdir(), "archify-evidence-"));
    const ok =
      git(["clone", "--quiet", "--no-checkout", ".", clone]) &&
      git(["-C", clone, "checkout", "--quiet", revision]) &&
      git(["-C", clone, "remote", "set-url", "origin", url]);
    if (!ok) {
      console.error(`No se pudo preparar la evidencia en ${revision}`);
      process.exit(1);
    }
    evidence.set(key, clone);
  }
  return evidence.get(key);
};
process.on("exit", () => {
  for (const clone of evidence.values())
    rmSync(clone, { recursive: true, force: true });
});

let failed = 0;
// Secuencial: Archify bloquea el directorio de entrega.
for (const { file, id, type } of specs.filter(
  (s) => wanted.length === 0 || wanted.includes(s.id),
)) {
  const html = join(dir, `${id}.html`);
  const svg = join(dir, `${id}.svg`);
  const out = mkdtempSync(join(tmpdir(), `archify-${id}-`));
  console.log(`\n▶ ${id} (${type})`);
  const { repository } = JSON.parse(readFileSync(join(dir, file), "utf8")).meta;
  let ok = run([
    join(archify, "bin/archify.mjs"),
    "finalize",
    type,
    join(dir, file),
    html,
    "--repo-root",
    repoRoot(repository),
    "--quality",
    "showcase",
    "--out-dir",
    out,
  ]);
  if (ok) {
    // export-svg se niega a sobrescribir.
    rmSync(svg, { force: true });
    ok = run([join(archify, "bin/export-svg.mjs"), html, svg, "auto"]);
  }
  if (ok) rmSync(out, { recursive: true, force: true });
  else {
    failed++;
    console.error(`✗ ${id}: revisa la evidencia en ${out}`);
  }
}
process.exit(failed > 0 ? 1 : 0);
