import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

export async function runPayments(env, chat) {
  assert.equal(env.PAYMENTS_ENABLED, "1");
  assert.equal(env.TEMPLATE_TEST_MODE, "preview");
  assert.ok(!env.PEY_API_KEY);
  const day = new Date().toISOString().slice(0, 10);
  assert.match(
    await chat.send("Paciente Prueba | 5512345678 | si"),
    /guardado/,
  );
  const proposed = await chat.send(
    `Cobrar Prueba | 500.25 | ${day}T10:00-06:00 | Consulta; Prueba | 600 | ${day}T11:00-06:00 | Consulta`,
  );
  const ids = [...proposed.matchAll(/([a-f0-9]{16}):/g)].map((m) => m[1]);
  assert.equal(ids.length, 2);
  assert.match(proposed, /SIMULACIÓN/);
  assert.match(await chat.send(`Cancelar ${ids[1]}`), /propuesta cancelada/);
  assert.match(
    await chat.send(`Aprobar ${ids[0]}`),
    /Le mandé a \*Prueba\* la solicitud/,
  );
  assert.match(await chat.send(`Aprobar ${ids[0]}`), /ya se procesó/);
  const at = new Date(Date.now() + 60000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
  assert.match(await chat.send(`Recordar ${ids[0]} | ${at}`), /programado/);
  assert.match(await chat.send(`Estado ${ids[0]}`), /pending/);
  const transactionId = createHash("sha256")
    .update(ids[0])
    .digest("hex")
    .slice(0, 26)
    .toUpperCase();
  const event = JSON.stringify({
    type: "codi.pn.payment_received",
    apiKeyId: env.PEY_API_KEY_ID,
    bankAccountId: env.PEY_BANK_ACCOUNT_ID,
    transactionId,
    amount: 500.25,
    datePaid: Math.floor(Date.now() / 1000),
    metadata: { externalMetadata: { chargeId: ids[0] } },
  });
  const id = randomUUID();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac(
    "sha256",
    Buffer.from(env.PEY_WEBHOOK_SECRET.slice(6), "base64"),
  )
    .update(`${id}.${timestamp}.${event}`)
    .digest("base64");
  const options = {
    method: "POST",
    body: event,
    headers: {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${signature}`,
    },
  };
  await chat.request("/webhooks/pey", 401, { ...options, body: `${event} ` });
  await chat.request("/webhooks/pey", 200, options);
  const notice = await chat.waitReply(ids[0]);
  assert.match(notice, /SIMULACIÓN: ¡Ya cayó!/);
  const replay = await (
    await chat.request("/webhooks/pey", 200, options)
  ).json();
  assert.equal(replay.status, "duplicate");
  assert.match(await chat.send(`Estado ${ids[0]}`), /verified; aviso accepted/);
  assert.match(await chat.send(`Agenda ${day}`), /1 de 1 pagos verificados/);
  assert.match(
    await chat.send(`Asistencia ${ids[0]} | asistio`),
    /estado del pago no cambia/,
  );
  assert.match(await chat.send("Historial Prueba"), /1 pagos verificados/);
  assert.match(await chat.send(`Verificar ${ids[0]}`), /No se creó ni repitió/);
  // Patient BAJA is signed and scoped, independent of the operator's grant.
  const delivery = chat.message("BAJA");
  const payload = JSON.parse(delivery.options.body);
  payload.message.from = "525512345678";
  payload.conversation.phone_number = payload.message.from;
  const body = JSON.stringify(payload);
  await chat.request("/webhooks/kapso", 200, {
    ...delivery.options,
    body,
    headers: {
      ...delivery.options.headers,
      "x-webhook-signature": createHmac("sha256", env.KAPSO_WEBHOOK_SECRET)
        .update(body)
        .digest("hex"),
    },
  });
  assert.match(
    await chat.send(`Cobrar Prueba | 10 | ${day}T12:00-06:00 | Consulta`),
    /Falta consentimiento/,
  );
  await sleep(150);
  console.log(
    "Pagos: propuestas, aprobación única, cancelación, webhook firmado, conciliación, aviso, agenda, historial, asistencia, recordatorio y BAJA verificados sin proveedores reales.",
  );
}
