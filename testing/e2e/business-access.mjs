import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { catalog, createOperatorChat } from "./support/operator-chat.mjs";

export async function runBusinessAccess(env, readPrivate) {
  const chat = createOperatorChat(env, readPrivate);
  const { request } = chat;
  const origin = env.BUSINESS_PUBLIC_ORIGIN;
  assert.ok(origin === "http://localhost:3000", "Origen preview conocido");
  const post = (body, cookie) => ({
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  let cookie;
  let active = false;
  const me = (status) => request("/auth/me", status, { headers: { cookie } });
  async function login() {
    await chat.deliver(chat.message("Entrar"), ["login_requested"]);
    let link;
    const prefix = `${origin}/acceso#`;
    const validLink = (value) =>
      value?.startsWith(prefix) &&
      /^[A-Za-z0-9_-]{43}$/.test(value.slice(prefix.length));
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      link = await chat.readLink();
      if (validLink(link)) break;
      await sleep(100);
    }
    assert.ok(validLink(link), "Enlace privado nuevo del worker");
    await request("/acceso", 200);
    const token = link.slice(prefix.length);
    const exchange = await request("/auth/exchange", 200, post({ token }));
    const issued = exchange.headers.get("set-cookie");
    assert.ok(
      /^yacayo-business-preview=[A-Za-z0-9_-]{43};/.test(issued ?? "") &&
        issued.includes("HttpOnly") &&
        issued.includes("SameSite=Strict"),
      "Cookie de sesión preview",
    );
    cookie = issued.split(";")[0];
    active = true;
    const identity = await (await me(200)).json();
    assert.deepEqual(identity, {
      businessId: env.BUSINESS_ID,
      role: "operator",
    });
    return token;
  }
  // This cleanup is shared with the runner and can only revoke once.
  async function logout() {
    if (!active) return;
    active = false;
    assert.match(await chat.send("Salir"), /sesión cerrada/i);
    await me(401);
    await chat.absent();
    await chat.absent(cookie);
    await chat.denied("Uso");
    console.log(
      "Empresa: Salir desde WhatsApp revoca el acceso del chat y del navegador.",
    );
  }
  try {
    await chat.absent();
    await request("/auth/me", 401);
    await request("/auth/me", 401, {
      headers: { authorization: `Bearer ${env.TEMPLATE_TEST_TOKEN}` },
    });
    await chat.denied("Recordatorio");
    const token = await login();
    let limited = await request("/auth/exchange", [401, 429], post({ token }));
    if (limited.status === 401)
      limited = await request("/auth/exchange", 429, post({ token }));
    const retry = Number(limited.headers.get("retry-after"));
    assert.ok(
      retry >= 1 && retry <= 60 && !limited.headers.has("set-cookie"),
      "Canje repetido limitado sin emitir sesión",
    );
    await chat.absent();
    await chat.absent(cookie);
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
      [
        "Uso",
        "Recordatorio",
        "Confirmación",
        "Última respuesta",
        "Ayuda",
        "Salir",
      ].every((command) => help.toLowerCase().includes(command.toLowerCase())),
      "Ayuda enumera los comandos",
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
      "Empresa: autenticación web, 429, rutas ausentes y comandos WhatsApp verificados.",
    );
    return { chat, logout };
  } catch (error) {
    await logout();
    throw error;
  }
}
