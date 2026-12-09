# 0001 · WhatsApp opera; la web solo autentica

- **Estado:** vigente
- **Vista:** [recorrido de la operadora](../diagramas/recorrido.svg) · [acceso](../sistema/acceso.md)

## Contexto

La operadora (Mariana, consultorio) ya trabaja en el chat del negocio. Un portal operativo duplicaría superficie de ataque, sesiones y pruebas.

## Decisión

No hay portal. Las únicas rutas HTTP de empresa son `/acceso` y sus recursos, `POST /auth/exchange`, `GET /auth/me` y `POST /auth/logout`. Las interfaces técnicas son `/health`, `POST /webhooks/kapso` y `POST /webhooks/pey`. Toda operación (uso, plantillas, cobros, agenda) se pide y se responde por WhatsApp. Las rutas del laboratorio (`/templates`, `/template-tests`, `/test-chat/replies/latest`) existen solo en `preview` sin empresa y responden 404 en empresa, incluso con cookie.

## Consecuencias

- Cada comando necesita un grant vigente ([0003](0003-grant-al-recibir.md)); no hay dashboard.
- La cookie nunca sale del navegador hacia el chat.
- Validar un CEP es un CLI privado y una función del worker, no un endpoint.

## Evidencia

[`apps/api/src/index.ts`](../../apps/api/src/index.ts) (registro de rutas) · [`apps/api/src/business-access-page.ts`](../../apps/api/src/business-access-page.ts) · E2E [`testing/e2e/business-access.mjs`](../../testing/e2e/business-access.mjs)
