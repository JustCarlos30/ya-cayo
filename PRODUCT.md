# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (current surface audience): professionals who charge by WhatsApp** (the landing presents En Corto as a complete product; user decision 2026-12-08). The hackathon is the context, not the audience.
- **The product's user: an independent professional who charges by WhatsApp** (the demo persona is Mariana, a nutritionist with a list of appointments for the day). She dictates her appointments, approves whom to charge, and wants to know who actually paid without chasing anyone.
- **The paying patient:** receives a WhatsApp reminder and pays from their own banking app with CoDi.

## Product Purpose

En Corto lets a professional run appointment reminders and payment collection entirely from WhatsApp, and tells her «¡Ya cayó!» only when a payment is verified on the server. Success means one verified real payment shown end to end, without screenshots or a "ya te pagué" counting as proof.

## Positioning

Two things weigh the same:
1. **Everything happens in WhatsApp.** The web panel (`/panel`, opened with "Entrar con Google", ADR 0020) shows patients, agenda, connections and memory for the operator's own clinic. The operator works through chat commands.
2. **Money is verified, not believed.** For a CoDi push started with pey, a payment counts only when a signed `codi.pn.payment_received` event and a `GET /transaction/{id}` with `status=PAID` and matching ID, amount and type agree. Neither the LLM, a click, nor a screenshot replaces that. The LLM proposes, the professional authorizes, the server verifies.

Product source of truth for the story (user, 2026-12-08): `~/Downloads/hackaton-mexico-codi-plan-tecnico.md` («En Corto»). A small server between Kapso and pey; the agent proposes, the professional decides; identity resolution (name → WhatsApp contact → 10-digit phone) is the heart of the agent; per-patient memory (who paid, who missed, who sent a fake capture) is the differentiator; the agenda counts «X de 12» and only moves on verified payments; reminders only to those still missing. The payment side is being built in parallel outside this repo (user, 2026-12-08); the landing presents the full product as working. Where the plan and the newer repo decision differ (plan: webhook + CEP; repo: signed webhook + `GET /transaction/{id}` PAID for pey push, CEP as supporting evidence; SPEI-outside-pey rule still open), technical claims follow the repo.

Main emphasis (user research «Ganadores — onboarding y auth», 8 dic 2026, `~/Downloads/Ganadores — onboarding y auth (1).html`): «Tu número es tu cuenta — vinculado con un OTP, en un toque.» Entry is a quick-action link → phone number → OTP → «✓ Cuenta vinculada», and from that same chat the professional delegates («cóbrales»), approves and receives «¡Ya cayó!». Each window can ask to re-authenticate via the same quick action. No email, no Google, no password, no app to install, no web to work in. Show the sequence once instead of claiming difference; do not name or attack other hackathon projects on the landing.

Refinement lens (user research «Landing humana — referencias de diseño», 8 dic 2026, `~/Downloads/Landing humana — referencias de diseño.html`): the user keeps the current UI (color blocks incl. pink, giant words, shapes, glass, phones, wordmark) and uses the research only to refine it: chats that read as the product really working (names, amounts, times, waiting states), each headline a different sentence shape with a checkable number from the example, numbers over adjectives, proof placed where the doubt is born, decoration subordinate to content, closing repeats the hero CTA. No testimonial quotes (user rule), no invented location or live metrics.

## Operating Context

- Operator flow (works today): Entrar → web de autenticación → volver al chat → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir, waiting for each result.
- WhatsApp goes through Kapso; CoDi payment pushes through pey; CEP from Banxico as supporting evidence for interbank payments.
- «Confirmo» from the patient records a reply; it is not a payment and does not authorize a CoDi charge.

## Capabilities and Constraints

- **Today:** WhatsApp access for pre-authorized operators (one-use link, session), template reminders and replies tested in one chat, synthetic E2E demo `pnpm e2e --all` (no real provider calls, no real messages, no payments).
- **Next (proposed, not delivered):** recipient approval, real CoDi push with pey, payment reconciliation.
- **Cut of 7 December 2026:** no real verified payments yet. Payment verified, appointment confirmed, and CoDi activated are three different metrics.
- Out of scope: dashboard, full clinical agenda, CFDI, inventory, subscriptions, custody, charging on behalf of third parties.

## Brand Commitments

- Name: **En Corto** (user decision, 2026-12-09). The notification phrase is **«¡Ya cayó!»**. The code scope stays `@yacayo/*`.
- Not an official WhatsApp product: never use WhatsApp's logo or claim affiliation.
- Copy in Mexican Spanish, direct and short.
- Standing visual preference (user, 2026-12-08): sit alongside current AI/startup product sites — Anthropic, Claude, OpenAI Codex/ChatGPT, Muse, Deskathon — at their craft level. Rejected: vernacular/folk costume (hand-painted signage), Phantom Workspace ADE look, and generic "AI slop" templates. The simulated WhatsApp conversations are the hero material.

## Evidence on Hand

- Docs: `README.md`, `docs/guia/*` (para personas), `docs/tecnico/dudas-hackaton.md`, `docs/tecnico/acceso-empresa.md`, `docs/tecnico/prueba-plantillas.md`, `docs/tecnico/architecture.md`, `docs/tecnico/integrations/*`.
- Real bot texts in `apps/` and `packages/` (access invitation, template acceptance, last reply, session closed).
- Absent and must not be fabricated: real verified payments, customers, testimonials, metrics, pricing, prizes or hackathon dates beyond the docs, a public demo URL or video.

## Product Principles

1. The landing presents the complete product (user decision 2026-12-08: no Hoy/Próximo labels). Still never fabricate customers, testimonials, metrics or pricing.
2. The chat is the product surface; anything outside WhatsApp exists only to authenticate.
3. Proof over promises: verification rules are the story, not a footnote.
4. Personas and amounts in examples are fictional and labelled as such.

## Accessibility & Inclusion

WCAG AA contrast, keyboard access, visible focus, and respect for reduced-motion preferences.
