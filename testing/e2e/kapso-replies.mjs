import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPatientReplies } from "./support/operator-chat.mjs";

export async function runKapsoReplies(chat) {
  await checkPatientReplies(chat);
  console.log(
    "Respuestas: paciente separado, deduplicación y consulta WhatsApp verificadas.",
  );
}

// Ejecutar solo con el runner: dos entregas concurrentes del mismo mensaje de prueba.
async function runLabReplies() {
  const {
    TEMPLATE_TEST_BASE_URL: base,
    TEMPLATE_TEST_TOKEN: token,
    KAPSO_WEBHOOK_SECRET: secret,
    KAPSO_TEST_TO: from,
    KAPSO_PHONE_NUMBER_ID: phoneNumberId,
  } = process.env;
  assert.ok(
    base &&
      /^http:\/\/127\.0\.0\.1:\d+$/.test(base) &&
      secret &&
      token &&
      from &&
      phoneNumberId &&
      process.env.TEMPLATE_TEST_MODE === "preview",
    "Usa pnpm e2e --flow kapso-replies",
  );
  const id = randomUUID();
  const timestamp = Math.floor(Date.now() / 1000);
  const body = JSON.stringify({
    phone_number_id: phoneNumberId,
    message: {
      id: `wamid.${id}`,
      timestamp: String(timestamp),
      from,
      type: "text",
      text: { body: "Confirmo" },
      kapso: { direction: "inbound" },
    },
    conversation: { phone_number: from },
  });
  const headers = {
    "content-type": "application/json",
    "x-webhook-event": "whatsapp.message.received",
    "x-webhook-payload-version": "v2",
    "x-idempotency-key": id,
    "x-webhook-signature": createHmac("sha256", secret)
      .update(body)
      .digest("hex"),
  };
  async function deliver() {
    const res = await fetch(`${base}/webhooks/kapso`, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(
      res.status,
      200,
      "La entrega firmada debe poder confirmarse tras persistir",
    );
    return (await res.json()).status;
  }
  assert.deepEqual((await Promise.all([deliver(), deliver()])).sort(), [
    "duplicate",
    "recorded",
  ]);
  const latest = await fetch(`${base}/test-chat/replies/latest`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(latest.status, 200);
  const { reply } = await latest.json();
  assert.deepEqual(Object.keys(reply).sort(), [
    "choice",
    "receivedAt",
    "sentAt",
  ]);
  assert.equal(reply.choice, "confirmo");
  assert.equal(reply.sentAt, new Date(timestamp * 1000).toISOString());
  console.log(
    "Chat de prueba: dos entregas concurrentes, una respuesta confirmo registrada y consultable.",
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await runLabReplies();
