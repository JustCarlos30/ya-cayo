import assert from "node:assert/strict";
import { connectTemplateStore } from "@yacayo/adapter-mongo";

const mongo = await connectTemplateStore(process.env.MONGO_URI, {
  businessId: "payment-store-fixture",
  mode: "preview",
});
const other = await connectTemplateStore(process.env.MONGO_URI, {
  businessId: "payment-store-other",
  mode: "preview",
});
try {
  const store = await mongo.openPaymentStore();
  const isolated = await other.openPaymentStore();
  const now = new Date();
  const patient = {
    alias: "Synthetic",
    phone: "5512345678",
    consent: true,
    reminders: true,
  };
  const charge = {
    id: "0000000000000001",
    operatorId: "operator",
    patient,
    amountMinor: 100,
    concept: "Synthetic",
    appointmentAt: now.toISOString(),
    createdAt: now.toISOString(),
    draftExpiresAt: new Date(now.getTime() + 60000).toISOString(),
    status: "draft",
    attendance: "scheduled",
  };
  await store.savePatient(patient, "operator", now);
  await store.draft(charge);
  assert.equal(await isolated.get(charge.id), null);
  assert.equal((await isolated.patients(patient.phone)).length, 0);
  assert.equal(await store.approve(charge.id, "wrong-operator", now), null);
  const approved = await Promise.all(
    Array.from({ length: 8 }, () => store.approve(charge.id, "operator", now)),
  );
  assert.equal(approved.filter(Boolean).length, 1);
  const selected = approved.find(Boolean);
  const event = {
    id: "event",
    transactionId: "tx",
    amountMinor: 100,
    chargeId: charge.id,
    apiKeyId: "api",
    bankAccountId: "bank",
    datePaid: Math.floor(now.getTime() / 1000),
  };
  const received = await Promise.all(
    Array.from({ length: 8 }, () => store.receive(event, now)),
  );
  assert.equal(received.filter((v) => v === "queued").length, 1);
  const claims = await Promise.all(
    Array.from({ length: 8 }, () => store.nextEvent(now)),
  );
  assert.equal(claims.filter(Boolean).length, 1);
  assert.equal((await store.findEventCharge(event)).id, charge.id);
  const settled = await Promise.all(
    Array.from({ length: 8 }, () => store.settle(selected, event, now)),
  );
  assert.equal(settled.filter(Boolean).length, 1);
  await store.creationResult(
    charge.id,
    { status: "accepted", transactionId: "tx", codiId: "1" },
    now,
  );
  assert.equal(
    (await store.get(charge.id)).status,
    "verified",
    "late create result cannot downgrade settled payment",
  );
  assert.equal(
    await store.notification(now),
    null,
    "no active grant: no patient data delivered",
  );
  const evidence = {
    sha256: "xml",
    cdaSha256: "signed-content",
    checkedAt: now.toISOString(),
  };
  assert.equal(await store.attachEvidence(charge.id, evidence), "attached");
  const second = { ...charge, id: "0000000000000002" };
  await store.draft(second);
  const approvedSecond = await store.approve(second.id, "operator", now);
  await store.creationResult(
    second.id,
    { status: "accepted", transactionId: "tx2", codiId: "2" },
    now,
  );
  assert.equal(
    await store.scheduleReminder(second.id, now.toISOString()),
    true,
  );
  const reminders = await Promise.all(
    Array.from({ length: 8 }, () => store.claimReminder(second.id, now)),
  );
  assert.equal(reminders.filter(Boolean).length, 1);
  await store.expire(second.id, new Date(now.getTime() + 700000));
  assert.equal((await store.get(second.id)).status, "expired");
  await store.settle(
    approvedSecond,
    { ...event, id: "event2", transactionId: "tx2", chargeId: second.id },
    now,
  );
  assert.equal(
    (await store.get(second.id)).status,
    "verified",
    "late signed payment may settle an expired charge",
  );
  assert.equal(
    await store.attachEvidence(second.id, evidence),
    "duplicate",
    "signed content cannot be reused",
  );
  await store.optOut(patient.phone, now);
  assert.equal((await store.patients(patient.phone))[0].reminders, false);
  console.log(
    "Mongo pagos: aislamiento, CAS concurrente, dedupe, pago tardío y evidencia única verificados.",
  );
} finally {
  await mongo.close();
  await other.close();
}
