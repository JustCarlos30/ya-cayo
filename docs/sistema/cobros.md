# Cobros CoDi

> De una cita a «¡Ya cayó!»: cómo se propone, aprueba, envía, verifica y avisa un cobro.

![Flujo de cobro](../diagramas/cobro.svg)

[Vista interactiva](../diagramas/cobro.html) · Decisiones: [0004](../decisiones/0004-un-intento-sin-reintento.md) a [0009](../decisiones/0009-cep-evidencia-adicional.md), [0011](../decisiones/0011-aviso-y-recordatorios.md)

Requiere `PAYMENTS_ENABLED=1`. Implementado y probado con E2E sintético; todavía no se ha cobrado dinero real (ver [alcance](../alcance.md)).

## Comandos

Todos requieren grant vigente ([acceso](acceso.md)). Fechas con zona horaria explícita; teléfonos mexicanos de 10 dígitos.

| Comando | Qué hace |
| --- | --- |
| `Paciente Alias \| 5512345678 \| si` | Registra paciente y consentimiento declarado por la operadora (`no` bloquea cobros y recordatorios). |
| `Cobrar Alias \| 500.25 \| 2026-12-10T10:00-06:00 \| Concepto` | Borrador de cobro con cita. Varios separados por `;`, máximo 15. `Cita` es equivalente. |
| `Proponer …`, audio o imagen | El LLM prepara borradores revisables; si faltan datos pide el comando completo. |
| `Aprobar ID` / `Aprobar ID1,ID2` | Solo la operadora que creó el borrador, dentro de 10 minutos. Envía el push CoDi. |
| `Cancelar ID` | Cancela borradores sin enviar; no revoca un push. |
| `Estado ID` · `Verificar ID` | Consulta el cobro · reprograma la conciliación de eventos firmados en revisión. |
| `Agenda AAAA-MM-DD` · `Historial Alias` | Hasta 25 de las últimas 100 citas del día · resumen de las últimas 100, muestra 10. |
| `Recordar ID \| fecha` | Programa un recordatorio (uno por cobro) con plantilla aprobada. |
| `Asistencia ID \| asistio` | Registra asistencia; nunca toca el pago. |
| Documento XML con pie `CEP ID` | Coteja un CEP contra un cobro ya verificado. |

El paciente puede escribir `BAJA` desde su número para bloquear envíos futuros. Con homónimos se exige teléfono. Cambiar datos de un borrador exige uno nuevo.

## Estados

![Estados del cobro](../diagramas/cobro-estados.svg)

[Vista interactiva](../diagramas/cobro-estados.html)

`Aprobar` pasa el cobro atómicamente a `sending` antes del único POST a pey. Un timeout o respuesta incompleta deja `unknown` sin reintento; si después llega un evento firmado con su correlación y la consulta activa lo confirma, se recupera sin reenviar.

## Conciliación

Un cobro pasa a `verified` solo con webhook autenticado de la cuenta esperada **y** consulta `GET /transaction/{id}` en `PAID` con ID, tipo CoDi, moneda e importe iguales ([0007](../decisiones/0007-pago-verificado.md)). Una diferencia de importe (comisiones, propinas) deja el evento en `review`; no se adivina una política de netos. Hay 20 intentos de conciliación separados por al menos un minuto antes de pasar a revisión.

El vencimiento se decide localmente 10 minutos + 1 de margen después de crear el push, si pey sigue en `PENDING`. Un evento válido posterior puede acreditar un pago tardío ([0008](../decisiones/0008-vencimiento-local.md)).

## Aviso y recordatorios

«¡Ya cayó!» se encola en el mismo cambio atómico que acredita el pago; un worker lo reclama y lo envía si la operadora sigue autorizada. Un intento incierto no se reenvía; `Estado ID` es la recuperación visible. Los recordatorios se envían solo mientras el cobro está pendiente y releen pago y consentimiento justo antes ([0011](../decisiones/0011-aviso-y-recordatorios.md)).

## Medios y LLM

Audio (OGG, MP3, M4A, WAV, WebM) e imágenes (PNG, JPEG) se descargan solo de `KAPSO_MEDIA_HOSTS`, sin redirecciones y verificando el hash que da Kapso. Van al proveedor del modelo (cliente compatible con OpenAI) solo en `live`. Las capturas de transferencias se rechazan: no prueban pago ([0005](../decisiones/0005-llm-propone.md)).

## CEP

El XML se coteja con monto, fecha en México, receptor y bancos de la configuración y del evento firmado; Banxico valida el sello. Se guardan solo huellas; una cadena firmada no puede adjuntarse a dos cobros. Detalle del perfil soportado en [CEP de Banxico](../integraciones/cep.md).

## Código

| Archivo | Qué hace |
| --- | --- |
| [`packages/application/src/operations.ts`](../../packages/application/src/operations.ts) | Gramática de comandos y `executeOperation` |
| [`packages/application/src/payments.ts`](../../packages/application/src/payments.ts) | `reconcilePayment`, `runPaymentMaintenance`, estados |
| [`apps/worker/src/payments.ts`](../../apps/worker/src/payments.ts) | Medios, LLM, CEP y mantenimiento en el worker |
| [`packages/adapters/pey/src/index.ts`](../../packages/adapters/pey/src/index.ts) | Push, consulta y verificación de webhook |
| [`packages/adapters/mongo/src/payments.ts`](../../packages/adapters/mongo/src/payments.ts) | Persistencia y transiciones atómicas |
| [`packages/adapters/llm/src/index.ts`](../../packages/adapters/llm/src/index.ts) | Propuestas desde texto, voz e imagen |
| [`packages/adapters/kapso/src/media.ts`](../../packages/adapters/kapso/src/media.ts) | Descarga segura de medios |
| [`testing/e2e/support/payments.mjs`](../../testing/e2e/support/payments.mjs) | E2E del recorrido de cobro |
