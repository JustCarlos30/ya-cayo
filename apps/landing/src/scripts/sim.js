import { $, onceVisible, reduce } from "./dom.js";

// «Pruébalo»: escribes como en WhatsApp y el asistente entiende la intención.
// Botones solo donde WhatsApp los pondría: confirmar un cobro o adjuntar la captura.
// Datos de ejemplo; no manda nada.
const SHOT =
  '<span class="pic" aria-label="Captura de una transferencia"><span class="k">Transferencia enviada</span><span class="amt">$550.00</span><span class="r">Destino ··4410 · martes</span></span><span class="cap">Esta me mandó Luis</span>';

const PRICE = 550;
const MISSING = "Pablo, Rocío y Luis";
const money = (n) => `$${n.toLocaleString("es-MX")}`;
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[¿?¡!.,]/g, " ")
    .trim();

// Orden importa: lo más específico primero.
const INTENTS = [
  ["no", /^(no|nel|mejor no|cancela|espera|ahorita no|todavia no)\b/],
  [
    "yes",
    /^(si|va|dale|ok|okay|claro|sale|orale|simon|adelante|hazlo|mandal[oa]s?|por favor|perfecto|de acuerdo)\b/,
  ],
  ["codi", /no tiene codi|sin codi|activar codi|ensen/],
  ["deposit", /anticipo/],
  ["book", /^agenda(me|le)\b|^agenda a /],
  ["whoconf", /quien(es)? (ya )?confirm/],
  ["confirm", /^confirma/],
  [
    "shot",
    /captura|comprobante|screenshot|transferencia|ya (me )?pago|dice que (ya )?pago/,
  ],
  ["remind", /recuerd|recordatorio|avisa|insist/],
  ["owe", /debe|falta|pendiente|quien no|no ha(n)? pagado/],
  ["total", /cuanto|como vamos|como va|cayo|reporte|resumen|llevo/],
  ["move", /reagend|mueve|mover|cambia|recorre/],
  ["charge", /cobr|pago|manda|agenda de hoy|pacientes/],
  ["agenda", /cita|agenda|quien viene|hoy/],
  ["hello", /^(hola|buen[oa]s|que tal|hey)/],
  ["thanks", /gracias|chido|genial|excelente/],
];
const intentOf = (text) => {
  const t = norm(text);
  return (INTENTS.find(([, re]) => re.test(t)) || ["?"])[0];
};

const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));

// La simulación corre en el mismo día que cuenta la página: empieza a las 9:30,
// cuando ella manda el cobro, y el reloj avanza con cada respuesta.
let clock = 9 * 60 + 30;
const now = () =>
  `${String(Math.floor(clock / 60) % 24).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}`;
/** Salta a una hora del día (minutos), sin retroceder nunca. */
const jumpTo = (m) => {
  clock = Math.max(clock, m);
};

const NAMES = [
  "Ana",
  "Luis",
  "Sofía",
  "Pablo",
  "Tere",
  "Rocío",
  "Diego",
  "Carmen",
  "Jorge",
  "Elena",
  "Mario",
  "Lucía",
  "Valeria",
];
const DAYS = {
  lunes: "lunes",
  martes: "martes",
  miercoles: "miércoles",
  jueves: "jueves",
  viernes: "viernes",
  sabado: "sábado",
};
/** Número entero de un texto, o undefined: así nada de lo escrito llega al HTML. */
const toInt = (digits) => {
  const n = Number.parseInt(String(digits ?? "").replace(/,/g, ""), 10);
  return Number.isSafeInteger(n) ? n : undefined;
};

/**
 * Quién, qué día y a qué hora, si la frase lo dice. Solo devuelve valores
 * propios (nombres y días de las listas, números): nunca el texto del usuario,
 * porque las respuestas se pintan como HTML.
 */
const parse = (text) => {
  const t = norm(text);
  const day = Object.keys(DAYS).find((d) => t.includes(d));
  const hour = toInt((t.match(/a las? (\d{1,2})/) || [])[1]);
  const amount = toInt((text.match(/\$\s?(\d[\d,]*)/) || [])[1]);
  return {
    who: NAMES.find((n) => new RegExp(`\\b${norm(n)}\\b`).test(t)),
    day: day && DAYS[day],
    hour: hour !== undefined && hour <= 24 ? String(hour) : undefined,
    amount: amount !== undefined ? amount.toLocaleString("es-MX") : undefined,
  };
};

/** Burbuja vacía con su hora y, si es enviada, sus palomitas. */
function shell(dir, img = false) {
  const m = document.createElement("div");
  m.className = `m ${dir} tail${img ? " img" : ""}`;
  return m;
}
function stamp(m, dir) {
  m.insertAdjacentHTML(
    "beforeend",
    `<span class="sp"></span><span class="t">${now()}${
      dir === "out"
        ? '<svg class="s1" aria-hidden="true"><use href="#i-tk1"/></svg>'
        : ""
    }</span>`,
  );
  return m;
}
/** Lo que escribe el visitante: siempre como texto, nunca como HTML. */
function textBubble(text, dir) {
  const m = shell(dir);
  m.textContent = text;
  return stamp(m, dir);
}
/** Mensajes propios de la demo (constantes de este archivo): pueden llevar formato. */
function htmlBubble(html, dir, img = false) {
  const m = shell(dir, img);
  m.innerHTML = html;
  return stamp(m, dir);
}

export function mountSim() {
  const chat = $("[data-sim]");
  if (!chat) return;
  const th = $(".thread", chat);
  const stage = chat.closest(".stage");
  const status = $(".hx-status, .who small", chat);
  const order = chat.dataset.order || "";
  // Si nadie la toca, la demo se reproduce sola; cualquier gesto la cancela.
  let touched = false;
  // En el hero el primer mensaje es una burbuja grande; al enviarla queda como
  // mensaje enviado de tamaño normal, el chat se abre y aparece la caja normal
  // para seguir escribiendo.
  const big = $(".hx-say", chat);
  const card = $(".hx-chat", chat);
  const more = $(".hx-more", chat);
  const form = big || $(".sim-form", chat);
  let input = $("input, textarea", form);
  const fit = () => {
    if (!big) return;
    const ta = $("textarea", big);
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
  };

  // Estado de la demo.
  const s = {
    sent: false,
    paid: 0,
    reminded: false,
    luis: false,
    waiting: null,
  };
  let busy = false;
  let quick = null;

  const add = (el) => {
    el.classList.add("pop");
    th.append(el);
    // El borde de arriba solo se desvanece cuando ya hay mensajes que subieron.
    th.classList.toggle("over", th.scrollHeight > th.clientHeight + 1);
    th.scrollTo({ top: th.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    return el;
  };

  /**
   * Aplica un cambio y anima el tamaño (y las esquinas) de cada elemento desde
   * el que tenía. Mide sin transiciones de CSS de por medio: el final es el real.
   */
  const morph = (els, change) => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return {
        width: `${r.width}px`,
        height: `${r.height}px`,
        borderRadius: getComputedStyle(el).borderRadius,
      };
    };
    const from = els.map(box);
    change();
    if (reduce) return;
    els.forEach((el, i) => {
      el.animate([from[i], box(el)], {
        duration: 560,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      });
    });
  };

  /** Palomitas de un mensaje enviado: enviado, entregado, leído. */
  const deliver = (tick) => {
    wait(450).then(() => {
      $("use", tick).setAttribute("href", "#i-tk");
      tick.setAttribute("class", "s2");
    });
    wait(1300).then(() => tick.setAttribute("class", "s3"));
  };

  const lock = (on) => {
    busy = on;
    input.disabled = on;
    if (!on && touched && matchMedia("(hover: hover)").matches)
      input.focus({ preventScroll: true });
  };

  const typing = async (ms) => {
    const t = document.createElement("div");
    t.className = "typing";
    t.setAttribute("aria-hidden", "true");
    t.innerHTML = "<i></i><i></i><i></i>";
    add(t);
    status.textContent = "escribiendo…";
    status.classList.add("now");
    await wait(ms);
    t.remove();
    status.textContent = "en línea";
    status.classList.remove("now");
  };

  const paidFx = () => {
    if (!stage) return;
    stage.classList.remove("paid");
    void stage.offsetWidth;
    stage.classList.add("paid");
  };

  /** El asistente contesta; opts = respuestas rápidas (solo cuando hacen falta). */
  const say = async (html, opts = [], mins = 1) => {
    await typing(Math.min(900, 380 + html.length * 4));
    clock += mins;
    const bubble = htmlBubble(html, "in");
    if (!opts.length) {
      add(bubble);
      if (html.includes("Ya cayó")) paidFx();
      return;
    }
    // Como en WhatsApp, las respuestas rápidas cuelgan de su burbuja, del mismo ancho.
    const group = document.createElement("div");
    group.className = "qr";
    quick = document.createElement("div");
    quick.className = `btns${opts.length === 2 ? " two" : ""}`;
    for (const label of opts) {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `<svg aria-hidden="true"><use href="#i-reply"/></svg>${label}`;
      b.addEventListener("click", () => {
        if (busy) return;
        b.classList.add("tap");
        send(label);
      });
      quick.append(b);
    }
    group.append(bubble, quick);
    add(group);
  };

  const userSays = async (text, img) => {
    if (quick) for (const b of quick.children) b.disabled = true;
    quick = null;
    const out = add(
      img ? htmlBubble(SHOT, "out", true) : textBubble(text, "out"),
    );
    deliver($(".t svg", out));
    await wait(450);
  };

  const pending = () => 12 - s.paid;

  const askCharge = () => {
    s.waiting = "charge";
    return say(
      "Hoy tienes <b>12 citas</b>. Encontré a los 12 en tus contactos. Son <b>12 cobros CoDi</b> de $550, total <b>$6,600</b>, a tu cuenta ··0927. ¿Los mando?",
      ["Sí, mándalos", "Mejor no"],
    );
  };

  const charge = async () => {
    s.waiting = null;
    s.sent = true;
    await say(
      "A cada paciente le mandé su recordatorio con su cobro <b>CoDi</b> de $550. Solo te cuento lo que confirme el banco.",
      [],
      0,
    );
    // El primer pago cae en la mañana y el corte llega a mediodía, como en el día de abajo.
    await wait(500);
    s.paid = 1;
    await say('<b class="ya">¡Ya cayó!</b> Ana López pagó $550.', [], 7);
    await wait(700);
    s.paid = 9;
    jumpTo(13 * 60);
    // El corte ya dice la regla: la captura de Luis (12:57, abajo) no se contó.
    s.luis = true;
    await say(
      `<span class="hx-sum">${money(s.paid * PRICE)}</span> confirmados por el banco. Van 9 de 12; faltan ${MISSING}. La&nbsp;captura de Luis no contó: no coincide con ningún pago. ¿Les&nbsp;recuerdo?`,
      ["Sí, recuérdales", "Ahorita no"],
      0,
    );
    s.waiting = "remind";
  };

  const remind = async () => {
    s.waiting = null;
    s.reminded = true;
    await say(
      `Listo, le mandé recordatorio solo a los ${pending()} que faltan, uno por uno. Te aviso cuando caiga cada uno.`,
    );
  };

  const reply = async (intent, text = "") => {
    const w = s.waiting;
    const q = parse(text);
    if (intent === "yes" && w === "charge") return charge();
    if (intent === "yes" && w === "remind") return remind();
    if (intent === "yes" && w === "shot") return checkShot();
    if (intent === "no" && w) {
      s.waiting = null;
      return say("Va, no mandé nada. Nada sale sin tu «sí».");
    }
    switch (intent) {
      case "charge":
        if (s.sent)
          return say(
            `Ya mandé los 12 cobros de hoy. Van <b>${s.paid} de 12</b>: ${money(s.paid * PRICE)} confirmados por el banco.`,
          );
        return askCharge();
      case "owe":
      case "remind":
        if (!s.sent) {
          await say("Hoy todavía no mando cobros, así que nadie te debe aún.");
          return askCharge();
        }
        if (intent === "remind") return remind();
        s.waiting = "remind";
        return say(
          `Te faltan ${pending()}: ${MISSING}, <b>${money(pending() * PRICE)}</b>. ¿Les recuerdo, uno por uno?`,
          ["Sí, recuérdales", "Ahorita no"],
        );
      case "total":
        if (!s.sent)
          return say(
            "Hoy todavía no cae nada: no has mandado cobros. Tienes 12 citas, $6,600 por cobrar.",
          );
        return say(
          `Van <b>${s.paid} de 12</b>: <b>${money(s.paid * PRICE)}</b> confirmados por el banco. Faltan ${money(pending() * PRICE)}.`,
        );
      case "shot":
        if (s.luis)
          return say(
            "Ya la revisé con pey y con Banxico: la captura de Luis no coincide con ningún pago. Sigue pendiente.",
          );
        s.waiting = "shot";
        return say("Mándame su captura y la reviso con el banco.", [
          "Enviar captura de Luis",
        ]);
      case "agenda":
        return say(
          `Hoy tienes <b>12 citas</b>, de 9:00 a 19:00: Ana, Luis, Sofía, Pablo, Tere, Rocío, Diego, Carmen, Jorge, Elena, Mario y Lucía.${s.sent ? "" : " ¿Les mando su cobro?"}`,
        ).then(() => {
          s.waiting = s.sent ? null : "charge";
        });
      case "move": {
        const when = q.day
          ? `al ${q.day}${q.hour ? ` a las ${q.hour}` : ""}`
          : "al jueves a las 6";
        return say(
          `Listo: moví a ${q.who || "Carmen"} ${when}. Ya lo cambié en tu calendario y su cobro se movió con la cita.`,
        );
      }
      case "codi":
        return say(
          `Le mandé a ${q.who || "Valeria"} los pasos para activar <b>CoDi</b> en su banco. Es una sola vez; te aviso cuando lo tenga.`,
        );
      case "deposit":
        return say(
          `Le mandé a ${q.who || "Valeria"} su cobro <b>CoDi</b> de $${q.amount || "200"} de anticipo. Te aviso cuando lo confirme el banco.`,
        );
      case "book":
        return say(
          `Agendé a ${q.who || "tu paciente"}${q.day ? ` el ${q.day}` : ""}${q.hour ? ` a las ${q.hour}` : ""}. Un día antes le mando su recordatorio con su cobro CoDi.`,
        );
      case "whoconf":
        return say(
          "Para mañana ya confirmaron <b>10 de 12</b>. Faltan Diego y Lucía; les vuelvo a escribir en la tarde.",
        );
      case "confirm":
        return say(
          "Mandé 12 confirmaciones para mañana. Te aviso quién confirma.",
        );
      case "hello":
        return say("¡Hola! ¿Qué hacemos con tu agenda de hoy?");
      case "thanks":
        return say("Para eso estoy. Aquí sigo.");
      case "yes":
      case "no":
        return say(
          "¿A qué le digo que sí? Pídeme algo como «cóbrales a los de hoy».",
        );
      default:
        return say(
          "Eso todavía no lo sé hacer en esta simulación. Prueba con «cóbrales a mis pacientes de hoy», «¿quién me debe?» o «Luis dice que ya pagó».",
        );
    }
  };

  async function checkShot() {
    s.waiting = null;
    s.luis = true;
    await say(
      "Revisé con pey y con Banxico: esa captura no coincide con ningún pago de Luis. Sigue pendiente.",
    );
  }

  async function send(text) {
    if (busy || !text.trim()) return;
    if (big && !big.classList.contains("sent")) {
      const said = $(".hx-said", big);
      said.textContent = text.trim();
      $(".hx-time", big).textContent = now();
      input = $("input", more);
      lock(true);
      // La orden grande se desvanece, queda como un mensaje enviado de tamaño
      // normal y el chat se abre en su espacio: la respuesta tiene dónde caber.
      big.classList.add("going");
      await wait(140);
      morph([big, card], () => {
        big.classList.add("sent");
        said.hidden = false;
        card.classList.add("open");
        more.hidden = false;
      });
      deliver($(".hx-meta svg", big));
      await wait(560);
      await reply(intentOf(text), text);
      lock(false);
      return;
    }
    input.value = "";
    lock(true);
    // Adjuntar la captura es la única respuesta que manda una imagen.
    if (text === "Enviar captura de Luis") {
      await userSays(text, true);
      await checkShot();
    } else {
      await userSays(text);
      await reply(intentOf(text), text);
    }
    lock(false);
  }

  for (const f of [form, more].filter(Boolean))
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      if (f === big && big.classList.contains("sent")) return;
      send($("input, textarea", f).value);
    });
  if (big) {
    const ta = $("textarea", big);
    ta.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.shiftKey) return;
      e.preventDefault();
      big.requestSubmit();
    });
    ta.addEventListener("input", fit);
    addEventListener("resize", fit);
    document.fonts?.ready.then(fit);
    fit();
  }

  // El saludo viene en el HTML; su hora se alinea con la de los mensajes nuevos.
  const hello = $(".m .t", th);
  if (hello) hello.textContent = now();

  // «Pruébalo» (cabecera, hero, cierre) lleva al chat y deja el cursor listo.
  for (const a of document.querySelectorAll('a[href="#pruebalo"]'))
    a.addEventListener("click", () => {
      touched = true;
      setTimeout(() => input.focus({ preventScroll: true }), 450);
    });

  // Las frases de ejemplo se tocan: suben al chat y se mandan tal cual.
  let queued = false;
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ask]");
    if (!b || queued) return;
    touched = true;
    queued = true;
    chat.querySelector("#pruebalo").scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "center",
    });
    // Si la demo va a media respuesta, la frase espera su turno.
    for (let i = 0; busy && i < 120; i++)
      await new Promise((r) => setTimeout(r, 150));
    queued = false;
    send(b.dataset.ask);
  });
  for (const ev of ["pointerdown", "keydown", "focusin"])
    chat.addEventListener(ev, (e) => {
      if (e.isTrusted) touched = true;
    });

  onceVisible(
    [chat],
    async () => {
      stage?.classList.add("lit");
      await wait(2400);
      if (touched || busy || s.sent) return;
      await send(input.value || order);
      await wait(1100);
      if (touched || !quick) return;
      const yes = quick.firstElementChild;
      yes.classList.add("tap");
      await wait(220);
      await send(yes.textContent.trim());
    },
    0.3,
  );
}
