# Deuda de arquitectura

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/05-arquitectura.md#cómo-está-organizado-el-código)

Reglas de negocio que hoy viven en adapters o apps y deberían bajar a `application` o `domain`. Se detectaron al partir los god files (9 dic 2026); se dejaron en su sitio para no cambiar comportamiento en el mismo cambio. Cada punto debería moverse con sus tests.

## Hacia casos de uso (`application`)

- **Entrada de mensajes de WhatsApp** (`apps/api/src/http/routes/kapso-webhook.ts`): prioridad baja de paciente → comando de operadora (`entrar` encola login, el resto va a la cola de chat) → firma de entrega → respuestas de prueba.
- **Canje de enlace por sesión** (`apps/api/src/http/routes/auth.ts`, `apps/api/src/business-access.ts`): resultado inválido del límite como no disponible, 429 con espera, rol fijo «operator», revocación si la operadora ya no existe.
- **Métodos de enlace mágico sin uso** en `BusinessAuthStore` y su adaptador Mongo (`queueLogin`, `claimLogin`, `issueLink`, `exchangeLink`, `LOGIN_LINK_MS`): la web entra con Google ([ADR 0020](asistente/0020-login-google.md)); retirarlos junto con sus pruebas de contrato.
- **Política CEP** (`apps/worker/src/payments/cep-evidence.ts`): pie `CEP <id>`, cobro verificado con clave de rastreo y banco conocido, fecha de operación en America/Mexico_City, revalidar sesión antes de adjuntar.
- **Interpretación** (`apps/worker/src/payments/interpret.ts`): `preview` nunca envía datos a una IA externa; orden audio → transcripción e imagen → propuesta; mensajes al usuario.
- **Evento de pey** (`apps/api/src/main.ts`): mapeo a `rejected`/`ignored`/resultado y baja → `payments.optOut`.
- **Recordatorios** (`apps/worker/src/main.ts`, `payments/flows.ts`): requieren plantilla aprobada salvo simulación; destinatario `52` + teléfono.

## Hacia el dominio (`domain`)

- **Ciclo de vida del cargo** (`adapters/mongo/src/payments/`): aprobar solo borradores vigentes; `expiresAt = ahora + 10 min`; primera revisión a +11 min; gracia de 60 s; cancelar marca asistencia «cancelled»; estados que aceptan `settle` y `findEventCharge`.
- **Eventos de pago**: máximo 20 intentos con espera de 60 s; `retry` con 20 intentos pasa a `review`; `recheck` reencola `review`/`retry`.
- **Envío CoDi** (`adapters/pey/src/client.ts`): cuándo se puede enviar un cargo, vencimiento CoDi de 600 s, `numRef` derivado del id.
- **Pacientes**: teléfono `^\d{10}$`, alias de 1 a 80 caracteres y normalización sin acentos (`adapters/mongo`); baja «BAJA» y número 52 + 10 dígitos (`adapters/kapso/src/patient-opt-out.ts`).
- **Vocabulario de la operadora** (`adapters/kapso/src/operator-decoder.ts`): comandos, ventana de frescura (5 min atrás, 60 s adelante); el mismo conjunto se repite en `adapters/mongo/src/operator-chat/records.ts`.
- **CEP** (`adapters/cep/src/expected.ts`): cuenta beneficiaria CLABE (`TipoCuenta 40`) y formato de los datos esperados.

## Límites duplicados

- 16 operadoras: `config/business-access.ts` y `adapters/kapso/src/operator-directory.ts`.
- Audio 10 MB e imagen 5 MB: `adapters/kapso/src/media.ts` y `adapters/llm/src/interpreter.ts`.
- 4096 caracteres para texto y transcripciones en varios paquetes.
- Validación de modo y `businessId` repetida en `adapters/mongo/src/connect.ts`.

## Huecos conocidos

- `CEP_BANK_NAMES` con JSON inválido lanza `SyntaxError` en vez de «Revisa CEP_BANK_NAMES» (`config/src/payments.ts`).
- Los stores de pagos en Mongo no tienen tests propios; la división se cubrió solo con el compilador y los E2E.
