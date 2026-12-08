import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

const hash = (...parts) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");
export const catalog = {
  recordatorio:
    "PRUEBA: Te recordamos tu cita. Este mensaje es solo de prueba.",
  confirmacion:
    "PRUEBA: Tu cita está confirmada. Este mensaje es solo de prueba.",
};

// No response bodies, identities or session material may enter diagnostics.
export function createOperatorChat(env, readPrivate) {
  assert.ok(
    /^http:\/\/127\.0\.0\.1:\d+$/.test(env.TEMPLATE_TEST_BASE_URL ?? "") &&
      env.TEMPLATE_TEST_MODE === "preview" &&
      !env.KAPSO_API_KEY &&
      env.BUSINESS_ID &&
      env.BUSINESS_OPERATOR_PHONES === "12025550199" &&
      env.KAPSO_TEST_TO === "12025550100" &&
      env.KAPSO_PHONE_NUMBER_ID === "123456789012345" &&
      env.KAPSO_WEBHOOK_SECRET &&
      typeof readPrivate === "function",
    "Se requiere el runner aislado con fixtures conocidos",
  );
  const operatorId = hash(
    "kapso.business.operator.v1",
    env.BUSINESS_ID,
    env.KAPSO_PHONE_NUMBER_ID,
    env.BUSINESS_OPERATOR_PHONES,
  );
  async function request(path, status, options = {}) {
    let response;
    try {
      response = await fetch(new URL(path, env.TEMPLATE_TEST_BASE_URL), {
        signal: AbortSignal.timeout(5000),
        redirect: "error",
        ...options,
      });
    } catch {
      throw new Error("No se pudo completar la petición E2E");
    }
    assert.ok(
      (Array.isArray(status) ? status : [status]).includes(response.status),
      `Estado HTTP inesperado: ${response.status}`,
    );
    return response;
  }
  function message(text, patient = false) {
    const from = patient ? env.KAPSO_TEST_TO : env.BUSINESS_OPERATOR_PHONES;
    const delivery = randomUUID();
    const providerId = `wamid.${randomUUID()}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const scope = hash(
      "kapso.receiver.v1",
      env.KAPSO_PHONE_NUMBER_ID,
      from,
      "preview",
    );
    const body = JSON.stringify({
      phone_number_id: env.KAPSO_PHONE_NUMBER_ID,
      message: {
        id: providerId,
        timestamp: String(timestamp),
        from,
        type: "text",
        text: { body: text },
        kapso: { direction: "inbound" },
      },
      conversation: { phone_number: from },
    });
    return {
      id: hash("kapso.message.v1", scope, providerId),
      timestamp,
      options: {
        method: "POST",
        body,
        headers: {
          "content-type": "application/json",
          "x-webhook-event": "whatsapp.message.received",
          "x-webhook-payload-version": "v2",
          "x-idempotency-key": delivery,
          "x-webhook-signature": createHmac("sha256", env.KAPSO_WEBHOOK_SECRET)
            .update(body)
            .digest("hex"),
        },
      },
    };
  }
  async function deliver(item, allowed = ["queued", "duplicate"]) {
    const res = await request("/webhooks/kapso", 200, item.options);
    const ack = await res.json();
    assert.ok(
      Object.keys(ack).length === 1 && allowed.includes(ack.status),
      "ACK del webhook inesperado",
    );
    return ack.status;
  }
  async function waitReply(id) {
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const raw = await readPrivate(operatorId, "reply");
      if (raw) {
        let reply;
        try {
          reply = JSON.parse(raw);
        } catch {
          /* writer may be truncating */
        }
        if (reply?.id === id && typeof reply.text === "string") {
          assert.ok(
            Object.keys(reply).sort().join(",") === "id,text",
            "Formato del buzón privado",
          );
          return reply.text;
        }
      }
      await sleep(100);
    }
    throw new Error(
      "El worker no escribió la respuesta correlacionada en 30 s",
    );
  }
  async function send(text) {
    const item = message(text);
    await deliver(item, ["queued"]);
    return waitReply(item.id);
  }
  async function usage() {
    const text = await send("Uso");
    const match =
      /^Solicitudes: (\d+)\. Aceptadas por Kapso: (\d+)\. Respuestas únicas: (\d+)\.$/.exec(
        text,
      );
    assert.ok(match, "Uso debe respetar el texto acordado");
    const values = match.slice(1).map(Number);
    assert.ok(values.every(Number.isSafeInteger), "Contadores válidos");
    return values;
  }
  async function denied(command) {
    const text = await send(command);
    assert.ok(
      /entrar/i.test(text) &&
        !/Solicitudes:|PRUEBA|Última respuesta:|confirmo/i.test(text),
      "Sin sesión solo se debe invitar a escribir Entrar",
    );
  }
  async function absent(cookie) {
    for (const headers of [
      {},
      { authorization: `Bearer ${env.TEMPLATE_TEST_TOKEN}` },
      ...(cookie ? [{ cookie }] : []),
    ]) {
      for (const path of [
        "/empresa/uso",
        "/templates",
        "/template-tests",
        "/template-tests/e2e-missing",
        "/test-chat/replies/latest",
      ]) {
        await request(path, 404, { headers });
      }
      await request("/template-tests", 404, {
        method: "POST",
        headers: {
          ...headers,
          origin: env.BUSINESS_PUBLIC_ORIGIN,
          "content-type": "application/json",
        },
        body: JSON.stringify({ template: "recordatorio", mode: "preview" }),
      });
    }
  }
  return {
    request,
    message,
    deliver,
    waitReply,
    send,
    usage,
    denied,
    absent,
    readLink: () => readPrivate(operatorId, "link"),
  };
}

export async function checkTemplates(chat) {
  const before = await chat.usage();
  for (const [name, command] of [
    ["recordatorio", "Recordatorio"],
    ["confirmacion", "Confirmación"],
  ]) {
    const text = await chat.send(command);
    assert.ok(
      text.includes("PRUEBA") && text.includes(catalog[name]),
      "Preview de chat coincide con catálogo",
    );
  }
  const after = await chat.usage();
  assert.deepEqual(
    after,
    [before[0] + 2, before[1], before[2]],
    "Dos previews sin envíos reales",
  );
}

export async function checkPatientReplies(chat) {
  const before = await chat.usage();
  const item = chat.message("Confirmo", true);
  const statuses = await Promise.all([
    chat.deliver(item, ["recorded", "duplicate"]),
    chat.deliver(item, ["recorded", "duplicate"]),
  ]);
  assert.deepEqual(statuses.sort(), ["duplicate", "recorded"]);
  assert.ok(
    /^Última respuesta: confirmo/.test(await chat.send("Última respuesta")),
    "La respuesta del paciente debe consultarse por chat operador",
  );
  assert.deepEqual(
    await chat.usage(),
    [before[0], before[1], before[2] + 1],
    "Una sola respuesta del paciente, independiente del operador",
  );
}
