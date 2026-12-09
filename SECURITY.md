# Seguridad de En Corto

**Decisión de producto:** la web de empresa solo autentica (`/acceso` y sus recursos, `POST /auth/exchange`, `GET /auth/me`, `POST /auth/logout`). La operación vive en WhatsApp: `Entrar → web → volver al chat → Ayuda → Uso → Recordatorio → Confirmación → Última respuesta → Salir`, esperando cada resultado. No hay endpoints HTTP operativos de empresa, incluso con cookie válida: `/empresa/uso`, `/templates`, `/template-tests`, `/template-tests/:id` y `/test-chat/replies/latest` devuelven 404. `/health` y `/webhooks/kapso` son técnicos. Solo el laboratorio `preview` sin empresa conserva diagnósticos HTTP. El antiguo portal operativo queda superado.

**Reporte privado:** avisa a la persona responsable del despliegue por el canal privado del equipo, o usa *Report a vulnerability* en GitHub si está habilitado. Incluye versión, fecha/hora y efecto observado, con datos de prueba. No publiques tokens, enlaces de acceso, cookies, números, CLABE, mensajes ni URIs de Mongo en issues, PR o capturas.

## Controles para integrar un cambio

El [workflow CybOps](.github/workflows/cybops.yml) ejecuta **Gitleaks en todos los PR**, aun si solo cambió documentación. El [selector](scripts/cybops/impact.mjs) decide los controles pesados. `main`, el lunes a las 05:41 UTC y la ejecución manual hacen la revisión completa.

| Control | Qué comprueba | Qué hacer si bloquea |
| --- | --- | --- |
| Gitleaks OSS | Secretos en los commits del PR o en todo el historial alcanzable. No sube reportes con coincidencias. | Revisar privadamente el archivo/regla. Si es una credencial, **revocarla o rotarla primero**; luego retirar la exposición y coordinar la limpieza del historial. Borrar la línea no invalida la credencial. |
| CodeQL JS/TS | Análisis estático con `security-extended`. Los resultados se consultan en *Security → Code scanning*. | Corregir el flujo y añadir una regresión al nivel del defecto. Revisar falsos positivos individualmente. Requiere Code Scanning disponible para el repo. |
| Trivy: dependencias e imágenes | Paquetes de producción en `pnpm-lock.yaml`; SO y bibliotecas de las imágenes finales de API/worker según impacto. No publica imágenes. | `HIGH` o `CRITICAL`, incluso sin parche, bloquean. Actualizar o retirar el componente, reconstruir y volver a escanear. Un fallo del escáner o de su base de avisos **no** es un resultado limpio. |
| Mongo real + Vitest | Canje de un uso, caducidad, pertenencia, aislamiento por empresa/modo y cuota atómica compartida entre instancias. | Reproducir con Mongo desechable y reloj de fixture. No apuntar las suites a datos reales. El [E2E de acceso](docs/acceso-empresa.md) recorre también el caso `429` en un entorno aislado. |

**Activación en GitHub:** habilitar Actions y Code Scanning y exigir el check **`CybOps / resultado`** en la protección de `main`. Para bloquear alertas de CodeQL por severidad, configurar también la regla de resultados de Code Scanning para CodeQL: la subida correcta de un SARIF no significa ausencia de alertas. Las Actions están fijadas por SHA; [Dependabot](.github/dependabot.yml) propone actualizaciones para revisión. El workflow no modifica estas opciones del repositorio por sí solo.

Comandos locales desde la raíz:

```sh
node --test scripts/cybops/impact.test.mjs
pnpm e2e --flow business-access
# Con MONGO_AUTH_TEST_URI en el entorno, apuntando solo a un Mongo de pruebas:
pnpm --filter @yacayo/adapter-mongo exec vitest run src/business-access.test.ts src/business-exchange-limit.test.ts
```

Localmente, el hook pre-commit corre la misma versión de Gitleaks sobre lo que está en staging y bloquea el commit si encuentra un secreto (`pnpm setup:tools` lo instala; `pnpm secrets:scan` revisa todo el historial). Las versiones, SHA-256 de Gitleaks y Trivy y flags reproducibles están en el workflow. Gitleaks en modo `git` examina commits; para revisar cambios aún sin commit, usar su modo `dir` sobre una copia privada de los archivos versionables con `--redact=100`. Nunca adjuntar el reporte crudo.

## Operación de acceso

- La operadora debe estar preautorizada en `BUSINESS_OPERATOR_PHONES`. Los comandos son **texto** entrante con firma válida del canal y timestamp reciente (máximo cinco minutos de antigüedad, tolerancia futura un minuto). Una respuesta `Confirmo` del paciente solo registra una opción; no inicia sesión, no demuestra pago y no autoriza cobros CoDi.
- La cookie permanece en el navegador: **nunca se copia al chat**. `BUSINESS_CHAT_PHONE` es el teléfono público internacional del negocio para [volver a la conversación](docs/acceso-empresa.md#probar-y-conectar), no el ID del canal ni el número del paciente. Si no se configura, la operadora vuelve manualmente al chat en el que recibió el enlace.
- `operator_chat_commands` conserva el grant existente al recibir el mensaje. Sin grant solo invita a `Entrar` y repetir en chat; no se ejecuta después del login. El worker verifica operadora actual y grant al procesar, antes del efecto de envío y de devolver datos. `Uso` expone solicitudes, aceptadas por Kapso y respuestas únicas, nunca pagos. El [modelo](docs/modelos.md#comandos-y-grants-de-operadora) detalla campos, estados, índice único por `(businessId, mode, messageKey)`, cola por ámbito y TTL de creación + 24 h. La purga asíncrona no reemplaza comprobar vigencia.
- **Cerrar sesión** en web y `Salir` en chat revocan las sesiones activas de esa operadora en la empresa y modo, también para el otro canal. No deshacen efectos ya enviados ni cubren cobros CoDi. Un resultado `unknown` o un corte en `processing` exige revisar chat/proveedor antes de repetir: no hay reenvío automático.
- La **emisión** conserva su límite de una solicitud por operadora/minuto. Para el **canje**, la API valida origen, formato y tamaño; antes de buscar el enlace, reserva capacidad en Mongo. Valores iniciales: `AUTH_EXCHANGE_PER_PEER=10` y `AUTH_EXCHANGE_PER_BUSINESS=60` por minuto UTC. Se cuentan también los canjes correctos. Es una ventana fija; se renueva sin depender del monitor TTL. Usar la misma configuración en todas las réplicas.
- `429` + `Retry-After`: el enlace no se consume. La operadora puede esperar y pulsar de nuevo. `503`: no se pudo completar la operación y no se entrega una cookie de éxito. La API emite `business_exchange_limited` y `business_exchange_unavailable` sin identificadores, cada nombre como máximo una vez/minuto por instancia. **Son señales muestreadas, no contadores de peticiones.**
- El par se obtiene del socket TCP y se seudonimiza por minuto con HMAC. No se confía en cabeceras reenviadas para atribuir la cuota. Tras un proxy, varias operadoras pueden compartir el mismo par. Limitar tráfico por cliente en el proxy de confianza y ajustar la cuota del backend a la concurrencia legítima; la cuota global por empresa sigue compartida. El endpoint no es una defensa contra saturación de infraestructura.
- **Ante una alerta:** revisar tasas agregadas de `429`/`503`, latencia y salud de Mongo sin guardar cuerpos, cookies, cabeceras de autenticación ni enlaces. Distinguir límite compartido por un proxy de una caída de base de datos. No desactivar el control para restaurar el servicio. Si se pierde el teléfono de una operadora, retirar su número de la configuración y aplicarla en API y worker: una sesión del número retirado deja de autorizar. Para exposición de secretos, rotarlos con el proveedor y redistribuirlos por el gestor de secretos; no usar el propio valor como evidencia en logs.

## Antes de usar datos reales

Para un ensayo sintético completo: `pnpm e2e --all` mantiene un solo stack aislado sin llamar a proveedores. La [prueba real de un chat](docs/prueba-plantillas.md#2-verlas-en-whatsapp-de-verdad) se hace desde WhatsApp, sin portal operativo, y acredita por separado aceptación del proveedor y recepción en el teléfono.

La imagen final contiene Node y las dependencias del servicio, sin gestores de paquetes. API y worker se ejecutan como usuario no root, con raíz de solo lectura, sin capacidades Linux y sin escalada de privilegios. El worker usa un `tmpfs` para su entrega privada de pruebas en `preview`.

En `live` el cliente Mongo exige **TLS con CA y hostname verificados y credenciales SCRAM** antes de conectar. En Compose se pueden inyectar `API_MONGO_URI` y `WORKER_MONGO_URI` de cuentas distintas; el fallback `MONGO_URI` de desarrollo no satisface el control de `live`. El operador debe habilitar la autorización del servidor, limitar los permisos de cada cuenta (incluida la creación de índices usada al arrancar), mantener Mongo fuera de Internet, configurar el proxy HTTPS, cifrar disco y backups y **ensayar una restauración**. Configurar alertas y retención con responsables reales; los escáneres de CI no acreditan estas tareas del entorno. Ver [modelo de datos y retención](docs/modelos.md).
