# Probar por WhatsApp

> Cómo ensayar el recorrido completo: primero sintético, luego con un número real.

![Recorrido de Mariana](../diagramas/recorrido.svg)

[Vista interactiva](../diagramas/recorrido.html)

Escribe un comando por mensaje y espera la respuesta antes del siguiente. `Confirmación` pide una plantilla; `Confirmo` es una respuesta del paciente. Ninguno acredita dinero ni autoriza un push CoDi.

## 1. Sintético, sin credenciales

Requisitos: Node 22, pnpm 9 y Docker Compose. Desde la raíz:

```sh
pnpm install --frozen-lockfile
pnpm e2e --all
```

Un solo stack aislado (API + worker + Mongo, `preview`, secretos efímeros) recorre acceso, plantillas, respuestas y cobros: propuestas por lote, aprobación única, cancelación, firma y replay de pey, conciliación, aviso, agenda, historial, asistencia, recordatorios, BAJA y CEP único. No usa `.env` ni llama a Kapso, pey u OpenAI. Detalle en [E2E](e2e.md).

**Laboratorio HTTP** (solo `preview` sin empresa): sin `BUSINESS_*` configurado, `docker compose up --build --wait` y `pnpm test:templates` imprimen ambos textos `previewed`. Estas rutas devuelven 404 en empresa.

## 2. Número real

1. Conecta un número **de producción** en Kapso (el sandbox no envía plantillas) y espera `APPROVED` en las plantillas sin variables: recordatorio, confirmación y, para cobros, `KAPSO_TEMPLATE_RECORDATORIO`. El catálogo local está en [`packages/domain/src/index.ts`](../../packages/domain/src/index.ts).
2. Configura el [acceso de empresa](../sistema/acceso.md#configuración). Añade `KAPSO_TEST_TO` (paciente de prueba consentido, distinto de las operadoras), `KAPSO_TEMPLATE_LANGUAGE`, `KAPSO_TEMPLATE_RECORDATORIO` y `KAPSO_TEMPLATE_CONFIRMACION`.
3. Webhook de Kapso: formato `kapso`, v2, sin buffering, evento `whatsapp.message.received`, destino `https://TU-ORIGEN/webhooks/kapso`.
4. Para cobros, además:
   - `PAYMENTS_ENABLED=1`; `PEY_API_KEY_ID` y `PEY_BANK_ACCOUNT_ID` (ULID de una cuenta activa con CoDi).
   - API: `PEY_WEBHOOK_SECRET` (`whsec_…`) y webhook `https://TU-ORIGEN/webhooks/pey` para `codi.pn.payment_received`.
   - Worker: `PEY_API_KEY`.
   - Opcional LLM: `LLM_API_KEY`, `LLM_MODEL` (chat JSON con visión), `LLM_AUDIO_MODEL` (transcripción).
   - Opcional CEP: `PAYMENT_RECEIVER_CLABE`, `PAYMENT_RECEIVER_BANK_CODE`, `PAYMENT_RECEIVER_BANK_NAME`, `CEP_BANK_NAMES` (JSON código → nombre exacto).
   - `KAPSO_MEDIA_HOSTS`: hosts HTTPS exactos del CDN de medios (default `lookaside.fbsbx.com`).

   API y worker comparten empresa, modo e IDs de pey. Los secretos de firma van solo en la API; los de envío, solo en el worker.

### Recorrido de plantillas

`Entrar` → abrir enlace → **Entrar** → volver al chat → `Ayuda` → `Uso` (anota la referencia) → `Recordatorio` (comprueba que llegó) → `Confirmación` → el paciente responde `Confirmo` o `Reprogramar` → `Última respuesta` → `Uso` → `Salir`. Tras `Salir`, `Uso` solo invita a `Entrar`.

### Recorrido de cobro

```text
Entrar
Paciente Ana prueba | 5512345678 | si
Cobrar Ana prueba | 500.25 | 2026-12-10T10:00-06:00 | Consulta
Aprobar ID_DEVUELTO
Estado ID_DEVUELTO
Agenda 2026-12-10
Historial Ana prueba
Recordar ID_DEVUELTO | 2026-12-10T09:00-06:00
Asistencia ID_DEVUELTO | asistio
Salir
```

Para un familiar pagador registra explícitamente el destinatario acordado; no se infiere parentesco.

## 3. Interpretar

| Ves | Significa | Qué hacer |
| --- | --- | --- |
| `previewed` | Texto local | — |
| `accepted` | Kapso aceptó; no acredita entrega | Comprueba el chat del paciente |
| `failed` | Rechazo | Revisa configuración, aprobación e idioma |
| `unknown` / `processing` detenido | Incierto | Revisa chat y proveedor; no hay reenvío |
| Cobro `unknown` o `sending` | Push incierto | Revisa con pey antes de otra propuesta |
| Cobro `expired` | pey seguía `PENDING` al vencer | No es rechazo ni fraude; un pago tardío aún cuenta |

Un comando enviado sin grant no se ejecuta después del login: reenvíalo. Un cierre de sesión no deshace envíos ni cobros.
