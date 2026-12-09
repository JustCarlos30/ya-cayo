import { $, later, $$ as qsa, reduce } from "./dom.js";

const TIMED = "[data-t],[data-press],[data-open],[data-close],[data-tap]";

// Cada escenario [data-play] reproduce su conversación una vez, según los data-t (ms).
const textOf = (el) =>
  el.querySelector(".cap")
    ? el.querySelector(".cap").textContent.trim()
    : [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join("")
        .trim();
const typeMs = (txt) => Math.min(1100, 260 + txt.length * 26);
const TIMING_KEYS = ["t", "until", "press", "open", "close", "tap"];

const chatParts = (el) => {
  const w = el.closest(".wa");
  const c = w && $(".compose", w);
  return {
    sub: w && $(".who small", w),
    comp: c,
    field: c && $(".field span", c),
    mic: c && $(".mic", c),
  };
};

/** Palomitas: enviado → entregado → leído. */
function ticks(el, at) {
  const use = $(".t use", el);
  const svg = $(".t svg", el);
  if (!use) return;
  const set = (h, c) => {
    use.setAttribute("href", h);
    svg.setAttribute("class", c);
  };
  if (reduce) return set("#i-tk", "s3");
  set("#i-tk1", "s1");
  later(at + 450, () => set("#i-tk", "s2"));
  later(at + 1400, () => set("#i-tk", "s3"));
}

/** Lo que envías se teclea en la caja antes de salir, o se toca el botón de respuesta rápida. */
function typeOut(el, t) {
  const txt = textOf(el);
  const prev = el.previousElementSibling;
  const quick =
    prev &&
    (prev.classList.contains("btns")
      ? prev
      : prev.classList.contains("qr")
        ? $(".btns", prev)
        : null);
  if (quick) {
    const b = [...quick.children].find((x) => x.textContent.trim() === txt);
    if (b) later(Math.max(0, t - 260), () => b.classList.add("tap"));
    return;
  }
  const { comp, field, mic } = chatParts(el);
  if (!comp || reduce) return;
  const d = typeMs(txt);
  const t0 = Math.max(0, t - d);
  later(t0, () => {
    comp.classList.add("typing-out");
    field.textContent = "";
  });
  for (let i = 1; i <= txt.length; i++)
    later(t0 + ((d - 160) * i) / txt.length, () => {
      field.textContent = txt.slice(0, i);
    });
  later(t - 120, () => mic.classList.add("tap"));
  later(t, () => {
    comp.classList.remove("typing-out");
    mic.classList.remove("tap");
    field.textContent = "Mensaje";
  });
}

function typingIndicator(el, t) {
  if (reduce) return;
  const { sub } = chatParts(el);
  const status = (text, now) => {
    if (!sub) return;
    sub.textContent = text;
    sub.classList.toggle("now", now);
  };
  later(t, () => {
    el.classList.add("on");
    status("escribiendo…", true);
  });
  later(+el.dataset.until, () => {
    el.classList.remove("on");
    status("en línea", false);
  });
}

export function playScene(stage) {
  const steps = qsa("[data-t]", stage);
  // Si la escena abre con un mensaje tuyo, todo se corre lo que tarda en teclearse.
  const first = steps.find(
    (el) => +el.dataset.t === 0 && el.classList.contains("out"),
  );
  const lead = first && !reduce ? typeMs(textOf(first)) : 0;
  if (lead)
    for (const el of qsa(TIMED, stage))
      for (const k of TIMING_KEYS)
        if (el.dataset[k] != null) el.dataset[k] = +el.dataset[k] + lead;

  for (const el of steps) {
    const t = +el.dataset.t;
    const isMsg = el.classList.contains("m");
    if (isMsg && el.classList.contains("out")) {
      typeOut(el, t);
      ticks(el, t);
    }
    if (isMsg && /Ya cayó/.test(el.textContent))
      later(t, () => stage.classList.add("paid"));
    if (el.classList.contains("typing")) typingIndicator(el, t);
    else later(t, () => el.classList.add("on"));
  }
  for (const b of qsa("[data-press]", stage))
    later(+b.dataset.press, () => press(b));
  for (const w of qsa("[data-open]", stage))
    later(+w.dataset.open, () => w.classList.add("open"));
  for (const w of qsa("[data-close]", stage))
    later(+w.dataset.close, () => w.classList.remove("open"));
  for (const b of qsa("[data-tap]", stage))
    later(+b.dataset.tap, () => b.classList.add("tap"));
}

/** Un botón que se presiona y queda en su estado final. */
function press(b) {
  b.classList.add("pressed");
  setTimeout(
    () => {
      b.classList.remove("pressed");
      b.classList.add("done");
      b.textContent = b.dataset.done || "Pagado ✓";
    },
    reduce ? 0 : 180,
  );
}

/** Pestañas de método de pago: cada variante se reproduce al mostrarse. */
export function mountTabs() {
  for (const tl of qsa(".tabs"))
    tl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      const sec = tl.closest("section");
      for (const x of qsa("[data-v]", tl))
        x.setAttribute("aria-selected", x === b);
      for (const st of qsa("[data-variant]", sec))
        st.hidden = st.dataset.variant !== b.dataset.v;
    });
}
