import assert from "node:assert/strict";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { checkTemplates } from "./support/operator-chat.mjs";

export async function runPreviewTemplates(chat) {
  await checkTemplates(chat);
  console.log(
    "Plantillas: previews del catálogo y uso verificados por WhatsApp.",
  );
}

// Ejecutar contra Compose ya arrancado. Este ensayo solo puede solicitar previews.
async function runLabPreview() {
  const base = process.env.TEMPLATE_TEST_BASE_URL ?? "http://127.0.0.1:3000";
  async function request(path, status, options = {}) {
    const res = await fetch(new URL(path, base), {
      signal: AbortSignal.timeout(5000),
      ...options,
    });
    assert.equal(
      res.status,
      status,
      `${path}: HTTP ${res.status}; se requiere modo preview`,
    );
    return res.json();
  }
  const { templates } = await request("/templates", 200);
  for (const template of ["recordatorio", "confirmacion"]) {
    const example = templates.find((item) => item.template === template);
    assert.ok(example?.preview, `Falta ${template} en el catálogo`);
    const { id } = await request("/template-tests", 202, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template, mode: "preview" }),
    });
    const deadline = Date.now() + 30000;
    while (true) {
      const job = await request(
        `/template-tests/${encodeURIComponent(id)}`,
        200,
      );
      if (job.status === "previewed") {
        assert.equal(job.template, template);
        assert.equal(job.preview, example.preview);
        console.log(`${template} [${job.status}]: ${job.preview}`);
        break;
      }
      assert.ok(
        ["queued", "processing"].includes(job.status),
        `Estado inesperado: ${job.status}`,
      );
      assert.ok(Date.now() < deadline, `El worker no terminó ${id} en 30 s`);
      await sleep(250);
    }
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await runLabPreview();
