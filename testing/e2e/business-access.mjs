import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { catalog, createOperatorChat } from "./support/operator-chat.mjs";

export async function runBusinessAccess(env, readPrivate) {
  const chat = createOperatorChat(env, readPrivate);
  const { request } = chat;
  const origin = env.BUSINESS_PUBLIC_ORIGIN;
  assert.ok(origin === "http://localhost:3000", "Origen preview conocido");
  const post = (body) => ({
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
  let active = false;
  // «Entrar» firmado por WhatsApp abre la sesión del chat y contesta la Ayuda:
  // ya no hay enlace web de un uso (ADR 0020).
  async function login() {
    const help = await chat.send("Entrar");
    assert.ok(
      ["Uso", "Salir"].every((text) => help.includes(text)) &&
        !help.includes("/acceso") &&
        !/#[A-Za-z0-9_-]{43}/.test(help),
      "Entrar contesta la Ayuda, sin enlace web",
    );
    active = true;
  }
  // This cleanup is shared with the runner and can only revoke once.
  async function logout() {
    if (!active) return;
    active = false;
    assert.match(await chat.send("Salir"), /sesión cerrada/i);
    await request("/auth/me", 401);
    await chat.absent();
    await chat.denied("Uso");
    console.log("Empresa: Salir desde WhatsApp revoca la sesión.");
  }
  try {
    await chat.absent();
    await request("/auth/me", 401);
    await request("/auth/me", 401, {
      headers: { authorization: `Bearer ${env.TEMPLATE_TEST_TOKEN}` },
    });
    await chat.denied("Recordatorio");
    // El magic link web ya no existe: ni la página ni su canje.
    await request("/acceso", 404);
    await request("/auth/exchange", 404, post({ token: "x".repeat(43) }));
    await login();
    await request("/auth/me", 401);
    await chat.absent();
    // WhatsApp delivers whole seconds. Use the first unambiguously post-login
    // timestamp; the delayed pre-login case is covered in the Mongo contract.
    await sleep(1005 - (Date.now() % 1000));
    const before = await chat.usage();
    assert.deepEqual(before, [0, 0, 0], "Stack nuevo sin actividad previa");
    assert.ok(
      /^Todavía no hay respuestas/.test(await chat.send("Última respuesta")),
      "Sin respuestas de paciente",
    );
    const help = await chat.send("Ayuda");
    assert.ok(
      // Ayuda en lenguaje natural: ejemplos, confirmación con Sí/No y los fijos.
      ["Uso", "Salir", "*Sí*", "*No*", "¿Qué tengo hoy?"].every((text) =>
        help.includes(text),
      ),
      "Ayuda explica cómo pedir y confirmar",
    );
    const reminder = chat.message("Recordatorio");
    await chat.deliver(reminder, ["queued"]);
    const preview = await chat.waitReply(reminder.id);
    assert.ok(
      preview.includes("PRUEBA") && preview.includes(catalog.recordatorio),
      "Preview del catálogo",
    );
    assert.deepEqual(await chat.usage(), [1, 0, 0]);
    await chat.deliver(reminder, ["duplicate"]);
    // Uso is a new worker barrier: do not accept the old reminder mailbox entry.
    assert.deepEqual(
      await chat.usage(),
      [1, 0, 0],
      "Reentrega no duplica solicitudes",
    );
    assert.ok(
      (await chat.send("Confirmación")).includes(catalog.confirmacion),
      "Confirmación preview",
    );
    assert.deepEqual(
      await chat.usage(),
      [2, 0, 0],
      "Operador no se registra como paciente",
    );
    console.log(
      "Empresa: Entrar sin enlace web, rutas ausentes y comandos WhatsApp verificados.",
    );
    return { chat, logout };
  } catch (error) {
    await logout();
    throw error;
  }
}
