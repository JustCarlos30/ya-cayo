# Probar dos plantillas en un mismo chat

> 🛠️ **Referencia técnica** · [Índice técnico](README.md) · Explicación sin tecnicismos: [guía](../guia/07-demo-hackaton.md)

**Decisión de producto:** la web de empresa solo autentica; las pruebas se piden y consultan por WhatsApp. `recordatorio` y `confirmacion` son plantillas de **cita**, sin importes, variables ni cobros. El worker fija un único destinatario en `KAPSO_TEST_TO`; la operadora no elige paciente por HTTP ni desde un portal.

## Recorrido del usuario

```mermaid
flowchart TD
    goal["Comparar recordatorio y confirmación"] --> where{"¿Ensayo sintético o teléfono real?"}
    where -->|Sintético| cli["pnpm e2e --all: un stack preview y chat firmado simulado"]
    where -->|Real| ready["Número de producción y dos plantillas APPROVED"]
    ready --> login["Operadora: Entrar → web → clic Entrar → volver al chat"]
    login --> help["Ayuda → Uso; esperar cada respuesta"]
    help --> first["Recordatorio"]
    first --> seen{"¿Se ve en el chat del paciente?"}
    seen -->|No o incierto| review["Revisar chat y proveedor antes de repetir"]
    seen -->|Sí| next["Confirmación → comprobar recepción"]
    next --> respond["Paciente: Confirmo o Reprogramar"]
    respond --> result["Operadora: Última respuesta → Uso → Salir"]
```

La secuencia es parte de la prueba. `Confirmación` envía una plantilla y no depende de que el paciente haya respondido; aquí se envía después del recordatorio para poder observar cada resultado. `Confirmo` registra una opción: no paga, no autoriza un push y no se atribuye automáticamente a la última plantilla.

## 1. Demo sintética CLI, sin credenciales

Desde la raíz, con Node ≥20, pnpm 9 y Docker Compose:

```sh
pnpm e2e --all
```

El runner crea **un solo stack aislado** API + worker + Mongo para los tres recorridos, en `preview`, con números y secretos efímeros. Primero `business-access` simula «Entrar», consume privadamente el enlace del worker y canjea la sesión; después `templates` y `kapso-replies` siguen usando ese chat autenticado. Comprueba previews del catálogo, uso y una respuesta sintética duplicada. Al final cierra sesión y elimina el proyecto y su volumen. No llama a Kapso/pey ni acredita recepción real en WhatsApp. No arranques Compose manualmente para este comando.

**Laboratorio HTTP opcional, solo `preview` sin empresa:** con `BUSINESS_ID`, `BUSINESS_OPERATOR_PHONES` y `BUSINESS_PUBLIC_ORIGIN` sin configurar y sin credenciales reales, `docker compose up --build --wait` seguido de `pnpm test:templates` imprime ambos textos `previewed`; `curl http://127.0.0.1:3000/templates` permite leer el catálogo. Si cambias `API_PORT`, ajusta `TEMPLATE_TEST_BASE_URL`. Detén con `docker compose down`. Estos diagnósticos devuelven **404 en empresa**, incluso con cookie. Este laboratorio no es la demo de operación de empresa.

## 2. Verlas en WhatsApp de verdad

1. Conecta un número **de producción** en Kapso y registra dos plantillas de texto sin variables. Espera a ver ambas `APPROVED` en el idioma elegido. El catálogo local está en [`packages/domain/src/index.ts`](../../packages/domain/src/index.ts); `preview` muestra esos ejemplos, mientras WhatsApp envía lo aprobado por Meta. El [sandbox de Kapso](https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing.md) no envía plantillas.
2. Configura privadamente el [acceso de empresa](acceso-empresa.md#probar-y-conectar), incluido `live`, HTTPS, Mongo con TLS/SCRAM, operadoras y firma del webhook. Añade `KAPSO_TEST_TO` (un paciente de prueba consentido, internacional y distinto de las operadoras), `KAPSO_TEMPLATE_LANGUAGE`, `KAPSO_TEMPLATE_RECORDATORIO` y `KAPSO_TEMPLATE_CONFIRMACION` con los nombres exactos aprobados. `BUSINESS_CHAT_PHONE`, opcional para volver, es el teléfono público del negocio; no es ni el ID de Kapso ni el paciente. Aplica las variables a API y worker y ejecuta `docker compose up --build --wait` en ese despliegue.
3. Desde el WhatsApp **de la operadora preautorizada**, escribe `Entrar`, abre el enlace y pulsa **Entrar**. Vuelve al mismo chat por el enlace de vuelta si aparece, o manualmente. No copies la cookie ni el enlace al paciente. La web solo debe confirmar el acceso y permitir cerrar sesión; no hay botones de envío ni métricas.
4. Envía `Ayuda`, espera la lista y envía `Uso`. Guarda privadamente la referencia inicial de **solicitudes, aceptadas por Kapso y respuestas únicas**. Envía `Recordatorio` y espera su resultado. Comprueba en el teléfono del paciente que llegó antes de enviar `Confirmación`; luego comprueba la segunda recepción. Cada mensaje nuevo es una solicitud nueva; no repitas a ciegas.
5. Pide al paciente que escriba `Confirmo` o `Reprogramar` al negocio. Desde el chat de la operadora, envía `Última respuesta` y después `Uso`. Antes de recibir respuestas se indica que no hay ninguna; después se muestra `confirmo`, `reprogramar` u `otra` y la fecha recibida. No se conserva el texto libre. Una redelivery del mismo mensaje no suma una segunda respuesta única; dos mensajes distintos sí pueden hacerlo.
6. Envía `Salir`. Comprueba que `Uso` solo invita a `Entrar` y repetir la solicitud; si vuelves a la web, la sesión también queda invalidada. Alternativamente, **Cerrar sesión** en la web revoca igualmente las sesiones activas de esa operadora. Un comando enviado sin grant no se ejecuta después del login: vuelve a enviarlo como mensaje nuevo una vez autenticada.

El paciente no inicia sesión. Para recibir texto no hace falta plantilla; en el sandbox se requiere sesión activada por el probador, pero eso no habilita el envío de plantillas. El webhook debe ser el firmado `kapso` v2 del número, sin buffering; los comandos de operadora requieren texto reciente, no botones ni mensajes reenviados como credenciales.

## 3. Interpretar el resultado

`queued` y `processing` son estados internos del trabajo. `previewed` acredita texto local. `accepted` significa **aceptación de Kapso**, no entrega ni lectura. La respuesta de la operadora lo explicita. Ante `failed`, revisa configuración, aprobación e idioma antes de pedir otro envío. Ante `unknown` o un trabajo detenido en `processing` tras un corte, revisa primero el chat y el historial del proveedor: no hay reenvío automático. Un cierre de sesión no deshace un envío ya efectuado.

En empresa no existen consultas operativas por `/empresa/uso`, `/templates`, `/template-tests/:id` o `/test-chat/replies/latest`, ni aun con cookie válida. Las instrucciones históricas de pulsar «Pedir recordatorio» en un portal o consultar la respuesta con navegador quedan **superadas** por este recorrido de chat. Consulta [la arquitectura](architecture.md#flujo-técnico-de-plantillas), [modelos](modelos.md) y [E2E](e2e.md).
