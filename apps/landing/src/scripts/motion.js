import { $, $$, onceVisible, reduce } from "./dom.js";

export function headerOnScroll() {
  const hdr = $("#hdr");
  const onScroll = () => hdr.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

const VERBS = [
  ["cobra tu agenda", "cal"],
  ["cobra con CoDi", "peso"],
  ["verifica cada pago", "ok"],
  ["recuerda citas", "bell"],
  ["reagenda", "move"],
];

/** Hero: lo que hace, un verbo a la vez. */
export function rotateVerbs() {
  const rot = $("#rot");
  if (!rot || reduce) return;
  let v = 0;
  setInterval(() => {
    v = (v + 1) % VERBS.length;
    const [text, icon] = VERBS[v];
    const label = document.createElement("span");
    label.textContent = text;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#i-${icon}`);
    svg.append(use);
    rot.replaceChildren(label, svg);
    rot.classList.remove("swap");
    void rot.offsetWidth;
    rot.classList.add("swap");
  }, 2300);
}

/** Parte un titular en palabras enmascaradas; el lector de pantalla oye la frase completa. */
function splitWords(h) {
  const text = h.textContent.trim();
  h.setAttribute("aria-label", text);
  const words = text.split(/\s+/).flatMap((word, i) => {
    const mask = document.createElement("span");
    mask.className = "w";
    mask.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.style.setProperty("--i", String(i));
    inner.textContent = word;
    mask.append(inner);
    return i === 0 ? [mask] : [" ", mask];
  });
  h.replaceChildren(...words);
}

/** El texto sube a su lugar; los titulares entran palabra por palabra. */
export function revealCopy() {
  for (const h of $$(".copy h2, .prompts h2, .close h2")) splitWords(h);
  const items = [];
  for (const box of $$(".copy, .prompts .wrap, .close .wrap")) {
    for (const [k, c] of [...box.children].entries()) {
      c.classList.add("rv");
      if (k) c.classList.add(k === 1 ? "d1" : "d2");
      items.push(c);
    }
  }
  onceVisible(items, (el) => el.classList.add("in"), 0.2);
}

/** Los fondos de sección solo se mueven en pantalla. */
export function liveFields() {
  const vis = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        e.target.classList.toggle("vis", e.isIntersecting);
    },
    { rootMargin: "10% 0px" },
  );
  for (const f of $$(".feat")) vis.observe(f);
}

function followPointer(el, hoverClass) {
  if (!el) return;
  el.addEventListener("pointermove", (e) => {
    if (hoverClass) el.classList.add(hoverClass);
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
  if (hoverClass)
    el.addEventListener("pointerleave", () => el.classList.remove(hoverClass));
}

/** Profundidad: los teléfonos flotan contra el scroll; luz que sigue al cursor. */
export function depth() {
  if (reduce) return;
  const stages = $$(".stage");
  let ticking = false;
  const update = () => {
    ticking = false;
    const H = innerHeight;
    for (const st of stages) {
      const r = st.getBoundingClientRect();
      if (r.bottom < -100 || r.top > H + 100) continue;
      const p = (r.top + r.height / 2 - H / 2) / H;
      st.style.setProperty("--py", `${(p * -36).toFixed(1)}px`);
      st.style.setProperty("--pf", `${(p * 28).toFixed(1)}px`);
    }
  };
  addEventListener(
    "scroll",
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  update();
  followPointer($(".hero"));
  followPointer($(".board"), "hand");
}

/** Botones principales: leve atracción hacia el puntero. */
export function magneticButtons() {
  if (reduce || !matchMedia("(hover: hover)").matches) return;
  for (const b of $$(".btn-p")) {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 8;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 6;
      b.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    });
    b.addEventListener("pointerleave", () => {
      b.style.translate = "";
    });
  }
}
