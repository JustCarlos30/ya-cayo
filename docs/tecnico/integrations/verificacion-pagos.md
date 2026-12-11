# Verificación de pagos

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

Decisión del 2026-12-07. Objetivo: que el agente autentique cada pago por sí mismo, sin confiar en capturas. El LLM nunca decide si un pago es real. Fuentes en [pey](pey.md) y [CEP](cep.md).

## Regla

Alcance: push creado con pey. La transferencia SPEI enviada por fuera no genera ese webhook; su criterio de conciliación sigue abierto en el [registro del hackatón](../dudas-hackaton.md#evidencia-de-pago).

1. **Webhook firmado:** `codi.pn.payment_received` con firma Standard Webhooks válida y timestamp dentro de tolerancia. Dedupe por `webhook-id` y `transactionId`.
2. **Confirmación activa:** `GET /transaction/{transactionId}` devuelve `status=PAID` y `amount`, `payableType=API_CODI_PN` y `transactionId` coinciden con el cobro guardado al crearlo. Con 1 + 2 el cobro pasa a `verificado`.
3. **CEP (solo interbancario):** con `metadata.trackingKey`, `metadata.bankCode` (emisor), nuestra CLABE, monto y fecha se adjunta el CEP. No es requisito: los pagos del mismo banco no generan CEP.
4. **Expiración propia:** pey no emite eventos de expirado ni rechazado. Si no hay webhook tras la expiración del cobro (≥360 s) más un margen, se consulta `GET /transaction/{id}` y, si sigue `PENDING`, el cobro pasa a `expirado`.

Estados: `pendiente` → `verificado` | `no_verificable_aun` (reintentar) | `expirado` | `rechazado`.

## Capturas de pantalla

1. Extraer clave de rastreo, monto y fecha.
2. Cruzar contra `metadata.trackingKey` y monto de las transacciones `PAID` de pey.
3. Sin match: consultar CEP.
4. Sin match o con CEP no disponible, mantener el cobro en revisión. El tiempo transcurrido no prueba que una captura sea falsa y no autoriza reenviar otro cobro automáticamente. Un sello inválido, una discrepancia y un servicio no disponible son resultados distintos.

Implementación actual: el [adaptador CEP](cep.md#implementación-disponible) valida XML tipos 1/35/36 como evidencia adicional. No implementa todavía la consulta por clave, la conciliación PEY, la atribución de un SPEI externo ni la deduplicación persistente de evidencia. `verified_evidence` no mueve un cobro a `verificado`.

## Preguntas para pey

1. ¿`metadata.trackingKey` es la clave de rastreo SPEI válida para el CEP? ¿Qué trae en pagos del mismo banco?
2. ¿Cómo distinguir interbancario de mismo banco?
3. ¿Habrá eventos o estados de expirado, rechazado o cancelado? ¿Qué pasa con una transacción `PENDING` vencida?
4. ¿Política de reintentos del webhook y tolerancia recomendada de `webhook-timestamp`?
5. ¿Búsqueda por `codiId` o `numRef`?
6. ¿`amount` del webhook incluye `fee` y `tip`? ¿Qué campo se compara con el monto cobrado?
7. ¿Exponen el CEP o el aviso de procesamiento de Banxico?
8. ¿Habrá ambiente de pruebas?

## Demo

- Pago interbancario para que exista CEP; grabar entre 09:30 y 23:00.
- Tener un pago real con clave de rastreo y XML descargado de respaldo.
