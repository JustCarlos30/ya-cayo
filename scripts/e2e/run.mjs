import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runBusinessAccess } from "../../testing/e2e/business-access.mjs";
import { runKapsoReplies } from "../../testing/e2e/kapso-replies.mjs";
import { runPreviewTemplates } from "../../testing/e2e/preview-templates.mjs";
import { runPayments } from "../../testing/e2e/support/payments.mjs";
import { flows, getPlan } from "./impact.mjs";

const cwd = fileURLToPath(new URL("../../", import.meta.url));
const args = process.argv.slice(2);
const plan = getPlan(
  args.filter((arg) => arg !== "--plan"),
  cwd,
);
console.log(`Flujos: ${plan.selected.join(", ") || "ninguno"}`);
for (const reason of plan.reasons) console.log(`  ${reason}`);
if (args.includes("--plan") && process.env.GITHUB_OUTPUT) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `required=${plan.selected.length > 0}\n`,
  );
}

if (!args.includes("--plan") && plan.selected.length) {
  try {
    await run();
  } catch (error) {
    console.error(`E2E: ${error.message}`);
    process.exitCode = 1;
  }
}

async function run() {
  const services = [
    ...new Set(
      plan.selected.flatMap((id) => {
        if (!flows[id]) throw new Error(`Flujo desconocido: ${id}`);
        return flows[id].services;
      }),
    ),
  ];
  const replies = plan.selected.includes("kapso-replies");
  const business = plan.selected.includes("business-access");
  const webhook = replies || business;
  const project = `yacayo-e2e-${randomBytes(10).toString("hex")}`;
  // Never inherit application credentials, Compose variables, or Node preload flags.
  const env = Object.fromEntries(
    [
      "PATH",
      "HOME",
      "TMPDIR",
      "DOCKER_HOST",
      "DOCKER_CONTEXT",
      "DOCKER_CONFIG",
      "BUILDX_BUILDER",
      "DOCKER_TLS_VERIFY",
      "DOCKER_CERT_PATH",
      "XDG_RUNTIME_DIR",
    ]
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  );
  const safe = {
    PAYMENTS_ENABLED: business ? "1" : "0",
    PEY_API_KEY_ID: business ? "01AAAAAAAAAAAAAAAAAAAAAAAA" : "",
    PEY_BANK_ACCOUNT_ID: business ? "01BBBBBBBBBBBBBBBBBBBBBBBB" : "",
    PEY_WEBHOOK_SECRET: business
      ? `whsec_${randomBytes(32).toString("base64")}`
      : "",
    PEY_API_KEY: "",
    MONGO_URI: "mongodb://mongo:27017/yacayo?replicaSet=rs0",
    TEMPLATE_TEST_MODE: "preview",
    AUTH_EXCHANGE_PER_PEER: business ? "1" : "10",
    AUTH_EXCHANGE_PER_BUSINESS: "60",
    TEMPLATE_POLL_MS: "100",
    TEMPLATE_TEST_TOKEN: webhook ? randomBytes(32).toString("hex") : "",
    KAPSO_WEBHOOK_SECRET: webhook ? randomBytes(32).toString("hex") : "",
    KAPSO_API_KEY: "",
    KAPSO_PHONE_NUMBER_ID: webhook ? "123456789012345" : "",
    KAPSO_TEST_TO: webhook ? "12025550100" : "",
    BUSINESS_ID: business ? "e2e-business" : "",
    BUSINESS_OPERATOR_PHONES: business ? "12025550199" : "",
    BUSINESS_PUBLIC_ORIGIN: business ? "http://localhost:3000" : "",
    KAPSO_TEMPLATE_LANGUAGE: "es_MX",
    KAPSO_TEMPLATE_RECORDATORIO: "",
    KAPSO_TEMPLATE_CONFIRMACION: "",
  };
  Object.assign(env, safe, { API_PORT: "0" });
  const compose = [
    "compose",
    "--project-name",
    project,
    "--env-file",
    "/dev/null",
    "-f",
    join(cwd, "compose.yaml"),
  ];
  let child;
  let interrupted;
  let cleaning = false;
  const stop = (signal) => {
    interrupted = signal;
    process.exitCode = signal === "SIGINT" ? 130 : 143;
    if (!cleaning) child?.kill("SIGTERM");
  };
  const onInt = () => stop("SIGINT");
  const onTerm = () => stop("SIGTERM");
  process.on("SIGINT", onInt);
  process.on("SIGTERM", onTerm);

  function command(program, argv, { capture = false, cleanup = false } = {}) {
    if (interrupted && !cleanup)
      throw new Error(`Interrumpido (${interrupted})`);
    return new Promise((accept, reject) => {
      let output = "";
      child = spawn(program, argv, {
        cwd,
        env,
        stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"],
      });
      if (capture)
        child.stdout.setEncoding("utf8").on("data", (data) => {
          output += data;
        });
      child.on("error", reject);
      child.on("close", (code, signal) => {
        child = undefined;
        if (code === 0) accept(output.trim());
        else
          reject(new Error(`${program} ${argv[0]} falló (${signal ?? code})`));
      });
    });
  }
  const docker = (argv, options) =>
    command("docker", [...compose, ...argv], options);
  const seconds = (start) =>
    `${((performance.now() - start) / 1000).toFixed(1)} s`;
  let started = false;
  let session;
  try {
    console.log(`Proyecto: ${project}; servicios: ${services.join(", ")}`);
    const start = performance.now();
    started = true;
    try {
      await docker([
        "up",
        "--build",
        "--wait",
        "--wait-timeout",
        "90",
        ...services,
      ]);
    } finally {
      console.log(`Arranque: ${seconds(start)}`);
    }
    const address = await docker(["port", "api", "3000"], { capture: true });
    const port = address.match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!port) throw new Error(`Puerto API inesperado: ${address}`);
    env.TEMPLATE_TEST_BASE_URL = `http://127.0.0.1:${port}`;
    for (const id of plan.selected) {
      const start = performance.now();
      console.log(`Ejecutando ${id}`);
      try {
        if (id === "business-access") {
          session = await runBusinessAccess(env, (operatorId, kind) => {
            if (
              !/^[a-f0-9]{64}$/.test(operatorId) ||
              !["link", "reply"].includes(kind)
            )
              throw new Error("Lectura privada inválida");
            return docker(
              [
                "exec",
                "-T",
                "worker",
                "node",
                "--input-type=module",
                "-e",
                `import { lstat, readFile } from 'node:fs/promises';
                const dir = '/tmp/yacayo-business-preview';
                try {
                  const mounts = await readFile('/proc/mounts', 'utf8');
                  if (!mounts.split('\\n').some(line => line.split(' ')[1] === '/tmp' && line.split(' ')[2] === 'tmpfs')) process.exit(1);
                  const path = dir + '/${operatorId}.${kind}';
                  const directory = await lstat(dir);
                  const file = await lstat(path);
                  if (!directory.isDirectory() || (directory.mode & 0o777) !== 0o700 ||
                      directory.uid !== process.getuid() || file.uid !== directory.uid || file.nlink !== 1 ||
                      !file.isFile() || (file.mode & 0o777) !== 0o600) process.exit(1);
                  process.stdout.write(await readFile(path, 'utf8'));
                } catch (error) {
                  if (error.code !== 'ENOENT') process.exit(1);
                }`,
              ],
              { capture: true },
            );
          });
          await runPayments(env, session.chat);
          await docker([
            "exec",
            "-T",
            "worker",
            "node",
            "--input-type=module",
            "-e",
            readFileSync(
              join(cwd, "testing/e2e/support/payment-store.mjs"),
              "utf8",
            ),
          ]);
        } else if (session && id === "templates") {
          await runPreviewTemplates(session.chat);
        } else if (session && id === "kapso-replies") {
          await runKapsoReplies(session.chat);
        } else {
          await command(process.execPath, [resolve(cwd, flows[id].script)]);
        }
      } catch (error) {
        throw new Error(`Flujo ${id}: ${error.message}`);
      } finally {
        console.log(`${id}: ${seconds(start)}`);
      }
    }
  } finally {
    cleaning = true;
    try {
      try {
        if (session) await session.logout();
      } finally {
        if (started) {
          await docker(
            [
              "down",
              "--volumes",
              "--remove-orphans",
              "--rmi",
              "local",
              "--timeout",
              "10",
            ],
            { cleanup: true },
          );
        }
      }
    } finally {
      process.off("SIGINT", onInt);
      process.off("SIGTERM", onTerm);
    }
  }
}
