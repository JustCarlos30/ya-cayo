# GCP y Terraform para Ya Cayó

La infraestructura está definida en [`infra/gcp`](../infra/gcp). Los cuatro
stacks se aplican en orden: **bootstrap → foundation → atlas → runtime**.
Las validaciones y pruebas locales no crean recursos. Todavía no se ha
realizado un despliegue real ni comprobado crédito disponible en una cuenta.

```mermaid
flowchart LR
  K[WhatsApp / Kapso] --> A[Cloud Run Service: API y acceso]
  A --> N[Direct VPC egress / Cloud NAT / IP fija]
  W[Cloud Run Worker Pool] --> N
  N --> M[MongoDB Atlas M0]
  N --> K
  S[Secret Manager] --> A
  S --> W
  A --> L[Cloud Logging y Monitoring]
  W --> L
```

## Qué crea cada stack

| Stack | Recursos |
| --- | --- |
| `bootstrap` | Bucket GCS privado, versionado y protegido para estado y bloqueo de Terraform. |
| `foundation` | APIs de GCP, Artifact Registry, dos identidades, siete secretos vacíos y permisos mínimos; VPC, subred /26, router, NAT e IP fija; alertas opcionales de errores y presupuesto. |
| `atlas` | M0 en GCP, lista de acceso con la IP de NAT /32, roles por colección, usuarios distintos para API/worker y versiones de sus URI en Secret Manager. Requiere un proyecto Atlas existente dedicado a la prueba. |
| `runtime` | API pública HTTPS con puerto 3000, Worker Pool sin endpoint público, secretos por versión, imágenes por digest, comprobación de disponibilidad y alertas de caída de API/ausencia del worker. |

API: 1 vCPU, 512 MiB, mínimo 1 y máximo 2 instancias de servicio, concurrencia
20, timeout 30 s. El mínimo evita depender del arranque en frío para responder
a Kapso; los límites de Cloud Run no son un tope financiero absoluto.
Worker: 1 vCPU, 512 MiB, una instancia con CPU continua. El bucle actual consulta
Mongo cada segundo; no es un Job finito. `worker_instances=0` pausa el trabajo.
El código maneja SIGTERM pero las operaciones ambiguas tras un corte requieren
revisión; Terraform no las reencola.

La API incluye la web de acceso. El Dockerfile de `apps/web` no es necesario
para este recorrido. PEY dispone de integración opcional mediante `payments` (ver al final);
permanece apagada si no se configura. No hacen falta App Engine, Pub/Sub ni Cloud Tasks
para la cola actual en Mongo.

## Herramientas y validación

Linux x86_64, curl, unzip, sha256sum, Node; para publicar imágenes también Docker
y Google Cloud CLI. Instalar Terraform en el proyecto:

```sh
bash scripts/setup-terraform.sh
bash scripts/gcp/check.sh
```

Terraform 1.14.0 se descarga de HashiCorp y se comprueba con un SHA-256 fijado.
Los proveedores están fijados por los cuatro lockfiles versionados. El script
comprueba formato, inicializa sin backend, valida los cuatro stacks y ejecuta
pruebas con proveedores simulados. La CI ejecuta lo mismo sin credenciales.
No modificar los archivos de ejemplo para guardar secretos; `.tools`, estados,
planes, tfvars y backend privados están excluidos de Git y del contexto Docker.

## Datos que hay que aportar

- Project ID de GCP, acceso, facturación activa y confirmación de créditos.
- Bucket globalmente único para estado; región predeterminada `us-central1`.
- Correo de alertas y presupuesto mensual en la moneda de la cuenta.
- Proyecto Atlas dedicado, sin otro M0, y credenciales administrativas de Atlas.
- Dos contraseñas distintas de Mongo de al menos 24 caracteres, guardadas en un
  gestor privado. Se usan de nuevo al aplicar planes y al mantener el stack.
- API key y secreto del webhook de Kapso, Phone Number ID y teléfonos autorizados.

No es necesario comprar dominio. El origen se calcula como
`https://NOMBRE-api-NUMERO_PROYECTO.REGION.run.app`, el formato determinista de
Cloud Run; lo usan tanto el login como el enlace enviado por WhatsApp.

## Acceso y permisos de despliegue

Con Google Cloud CLI instalado por su distribución oficial:

```sh
gcloud auth login
gcloud auth application-default login
gcloud config set project PROJECT_ID
gcloud auth application-default set-quota-project PROJECT_ID
gcloud services enable serviceusage.googleapis.com cloudresourcemanager.googleapis.com --project PROJECT_ID
```

La identidad humana de Terraform necesita Service Usage Admin, lectura de
proyecto y Service Usage Consumer; Storage Admin para bootstrap y acceso a sus
objetos después; Artifact Registry Admin, Service Account Admin, Secret Manager
Admin, Monitoring Editor, Compute Network Admin y Cloud Run Admin. Para usar
las identidades de runtime también necesita Service Account User sobre ambas.
Crear el presupuesto requiere Billing Account Costs Manager en la cuenta.
Publicar imágenes requiere Artifact Registry Writer. Los runtime no reciben
estos privilegios: solo lectura de sus secretos concretos.

El agente de servicio administrado de Cloud Run conserva su rol estándar
`roles/run.serviceAgent` en el mismo proyecto para imágenes y Direct VPC.
Políticas de organización pueden impedir acceso público, ciertos recursos o
regiones: el plan real y el primer despliegue deben verificarlo. No se han
validado cuotas, permisos ni disponibilidad de M0 en una cuenta concreta.

El proveedor Atlas toma `MONGODB_ATLAS_PUBLIC_KEY` y
`MONGODB_ATLAS_PRIVATE_KEY` del entorno privado. La identidad necesita Project
Owner en el proyecto Atlas para gestionar clúster, roles, usuarios y acceso.
Su lista de acceso administrativa debe permitir la IP de la máquina que
aplica Terraform; es distinta de la lista de acceso del clúster.

## 1. Bootstrap: estado remoto

```sh
cp infra/gcp/bootstrap/terraform.tfvars.example infra/gcp/bootstrap/terraform.tfvars
```

Completar proyecto, región y bucket. Luego:

```sh
.tools/bin/terraform -chdir=infra/gcp/bootstrap init
.tools/bin/terraform -chdir=infra/gcp/bootstrap plan -out=bootstrap.tfplan
.tools/bin/terraform -chdir=infra/gcp/bootstrap apply bootstrap.tfplan
```

El estado inicial es local porque aún no existe el bucket. Crear después
`infra/gcp/bootstrap/backend.local.tf` (ignorado por Git):

```hcl
terraform {
  backend "gcs" {
    bucket = "PROJECT_ID-yacayo-tfstate"
    prefix = "yacayo/test/bootstrap"
  }
}
```

Migrar sin borrar el estado inicial:

```sh
.tools/bin/terraform -chdir=infra/gcp/bootstrap init -migrate-state
.tools/bin/terraform -chdir=infra/gcp/bootstrap state list
```

El bucket bloquea acceso público, tiene versiones y protección de borrado.
No se bloquea una política de retención que interfiera con los locks de GCS.
El estado contiene configuración operativa, incluidos teléfonos: acceso solo
al equipo de infraestructura, nunca a las identidades del runtime.

## 2. Foundation: servicios, red y presupuesto

```sh
cp infra/gcp/foundation/terraform.tfvars.example infra/gcp/foundation/terraform.tfvars
cp infra/gcp/foundation/backend.tfbackend.example infra/gcp/foundation/backend.tfbackend
```

Completar archivos, incluido `alert_email`. `billing_account_id` activa un
presupuesto con avisos al 50/90/100 %. La moneda debe ser la de la cuenta.

```sh
.tools/bin/terraform -chdir=infra/gcp/foundation init -reconfigure -backend-config=backend.tfbackend
.tools/bin/terraform -chdir=infra/gcp/foundation plan -out=foundation.tfplan
.tools/bin/terraform -chdir=infra/gcp/foundation apply foundation.tfplan
.tools/bin/terraform -chdir=infra/gcp/foundation output
```

NAT, IPv4, API con instancia mínima y worker continuo tienen coste incluso
con poco tráfico. El presupuesto considera consumo antes de créditos para
avisar durante la prueba. **Los avisos no detienen el gasto.** Sin cuenta de
facturación configurada en tfvars no hay presupuesto; sin correo, no hay
notificaciones operativas por correo, aunque runtime cree incidentes.

## 3. Atlas y credenciales Mongo

```sh
cp infra/gcp/atlas/terraform.tfvars.example infra/gcp/atlas/terraform.tfvars
cp infra/gcp/atlas/backend.tfbackend.example infra/gcp/atlas/backend.tfbackend
```

Completar el proyecto Atlas y el bucket. Se crea un M0 GCP `CENTRAL_US`; no se
cambia silenciosamente a un tier de pago si no está disponible. El clúster
está protegido contra borrado. No usar este stack para reemplazar recursos
existentes sin importarlos y revisar el plan.

Inyectar `TF_VAR_mongo_passwords` como JSON `{"api":"…","worker":"…"}` desde
el gestor privado, además de las credenciales administrativas de Atlas. No
escribirlas como comandos literales ni habilitar `TF_LOG` con secretos reales.
La variable es `sensitive` y `ephemeral`; `password_wo` y `secret_data_wo`
impiden almacenar sus valores en plan/estado. Se deben suministrar los mismos
valores al plan y al apply, porque un plan guardado no los conserva.

```sh
.tools/bin/terraform -chdir=infra/gcp/atlas init -reconfigure -backend-config=backend.tfbackend
.tools/bin/terraform -chdir=infra/gcp/atlas plan -out=atlas.tfplan
.tools/bin/terraform -chdir=infra/gcp/atlas apply atlas.tfplan
.tools/bin/terraform -chdir=infra/gcp/atlas output mongo_secret_versions
```

Los roles solo permiten acciones necesarias en ocho colecciones de `yacayo`;
ambos procesos pueden crear sus índices al arrancar. API y worker tienen
contraseñas distintas y quedan restringidos al clúster de la prueba. Las URI
usan SRV, SCRAM-SHA-256, TLS verificado y no reintentan escrituras. Atlas admite
solo la IP fija /32 de NAT; no se añade `0.0.0.0/0`. Verificar al desplegar que
los índices y permisos funcionan contra Atlas, no solo contra los mocks.

M0 es para la prueba y tiene límites de capacidad; no se ha configurado un
plan de backups/restauración para datos reales. Antes de producción hay que
definir y probar esa recuperación.

## 4. Kapso, imágenes y runtime

Cargar las dos credenciales de Kapso desde archivos privados o stdin usando
los nombres que devuelve foundation. Ejemplo, reemplazando identificadores:

```sh
gcloud secrets versions add yacayo-test-kapso-api-key --data-file=RUTA_PRIVADA_KEY --project PROJECT_ID
gcloud secrets versions add yacayo-test-kapso-webhook-secret --data-file=RUTA_PRIVADA_SECRET --project PROJECT_ID
```

No es el código de activación del sandbox: el segundo valor es el secreto de
firma del webhook configurado en Kapso. Anotar los números de versión que
crea Secret Manager. Ninguna clave de Kapso se pasa como variable Terraform.

```sh
cp infra/gcp/runtime/terraform.tfvars.example infra/gcp/runtime/terraform.tfvars
cp infra/gcp/runtime/backend.tfbackend.example infra/gcp/runtime/backend.tfbackend
```

Completar datos de empresa y versiones de los cuatro secretos. Las versiones
Mongo salen de Atlas; las versiones Kapso salen del paso anterior. Mantener
`template_test=null` para comandos con sandbox. Solo configurar paciente y
plantillas cuando exista un número de producción y ambas estén APPROVED.

Desde un checkout limpio, con los cambios comprometidos y Docker disponible:

```sh
bash scripts/gcp/publish-images.sh
```

Construye ambas imágenes `linux/amd64`, las publica con el commit como tag y
resuelve sus digests. Escribe `runtime/release.auto.tfvars.json` y una copia en
`.tools/releases/COMMIT-MANIFEST.tfvars.json`. Publicar imágenes no despliega servicios.
La release requiere también conservar tfvars privados y versiones de secretos;
no contiene esos valores ni sustituye esa configuración.

```sh
.tools/bin/terraform -chdir=infra/gcp/runtime init -reconfigure -backend-config=backend.tfbackend
.tools/bin/terraform -chdir=infra/gcp/runtime plan -out=runtime.tfplan
.tools/bin/terraform -chdir=infra/gcp/runtime apply runtime.tfplan
.tools/bin/terraform -chdir=infra/gcp/runtime output
bash scripts/gcp/verify.sh
```

`verify.sh` comprueba salud, acceso, rechazo de sesión ausente y ausencia de
rutas de laboratorio. No envía mensajes ni acredita entrega en WhatsApp.
Configurar en Kapso la URL de `kapso_webhook_url`, formato `kapso`, v2, sin
buffering, evento `whatsapp.message.received`. Activar el sandbox y probar
`Entrar → Ayuda → Uso → Salir` esperando cada respuesta. Para plantillas,
seguir [la guía de pruebas](prueba-plantillas.md).

## Operación, alertas y rollback

Cloud Run captura stdout/stderr; no necesita un agente de logging ni roles
`logWriter` para la aplicación. La alerta de foundation detecta errores o
stderr de los dos recursos. Runtime consulta `/health` cada minuto, avisa tras
3 minutos de fallos y alerta si no hay instancias de worker durante 5 minutos.
Estas comprobaciones no garantizan entrega de mensajes ni progreso de una
cola atascada. Revisar los estados ambiguos y los contadores de `Uso`; no
reencolar automáticamente trabajos `processing`/`unknown` tras un corte.

Comprobar recepción de correo y métricas al desplegar. Cloud Monitoring puede
tardar en observar una serie nueva; una prueba local no valida alertas reales.
No registrar secretos, cookies, enlaces de acceso ni textos de pacientes.

Para actualizar, publicar las nuevas imágenes y hacer plan/apply de runtime.
Para revertir código, restaurar el archivo de digests de una release anterior,
revisar compatibilidad de datos y volver a aplicar. No borrar versiones o
imágenes necesarias para rollback. Una reversión no revierte mensajes ya
salidos ni hace válidas contraseñas Mongo antiguas.

Para rotar Mongo, planificar una pausa: escalar worker a 0, controlar entradas,
suministrar ambas contraseñas nuevas e incrementar `credential_revision`,
aplicar Atlas, actualizar las versiones de URI en runtime y desplegarlo.
La rotación invalida las contraseñas anteriores; alinear API y worker antes
de reanudar. Para Kapso, cargar nuevas versiones, actualizar también la firma
en el proveedor cuando corresponda y aplicar runtime.

Para pausar la prueba: worker a 0, API mínimo a 0 y `enable_monitoring=false`
para que los checks no la mantengan activa. La API aún puede arrancar por
tráfico y NAT/IP/almacenamiento siguen generando coste. Para retirar recursos,
revisar un plan de destrucción en orden inverso, preservar los datos/estado y
retirar explícitamente las protecciones; no hay un script de borrado automático.

El primer despliegue es manual con credenciales de usuario. La CI solo valida;
si se automatiza el apply en GitHub, configurar Workload Identity Federation,
restricción de repositorio/rama y permisos específicos, sin claves JSON.

Referencias: [Logging](https://docs.cloud.google.com/run/docs/logging),
[Worker Pools](https://docs.cloud.google.com/run/docs/deploy-worker-pools),
[Direct VPC](https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc),
[URL HTTPS](https://docs.cloud.google.com/run/docs/triggering/https-request),
[Atlas: usuarios y passwords de solo escritura](https://registry.terraform.io/providers/mongodb/mongodbatlas/latest/docs/resources/database_user.html),
[backend GCS](https://developer.hashicorp.com/terraform/language/backend/gcs).

## Activar cobros, medios y CEP

Foundation también crea `pey-api-key`, `pey-webhook-secret` y `llm-api-key`.
Cargar sus valores como versiones de Secret Manager, igual que Kapso, fuera de
Terraform. API solo accede al secreto de firma PEY; worker a PEY API y LLM.
Aplicar primero foundation y atlas actualizados para los nuevos secretos y roles.

En `runtime` agregar el objeto opcional (IDs de ejemplo; reemplazarlos):

```hcl
payments = {
  api_key_id             = "01AAAAAAAAAAAAAAAAAAAAAAAA"
  bank_account_id        = "01BBBBBBBBBBBBBBBBBBBBBBBB"
  api_key_version        = "1"
  webhook_secret_version = "1"
  reminder_template      = "recordatorio_aprobado"
  template_language      = "es_MX"
  # Opcionales para CEP:
  # receiver_clabe     = "..."
  # receiver_bank_code = "..."
  # receiver_bank_name = "..."
  # bank_names         = { "CODIGO_EMISOR" = "NOMBRE_EXACTO" }
}
# Opcional: usar identificadores de modelos compatibles de tu cuenta.
# llm = { api_key_version = "1", model = "...", audio_model = "..." }
```

Registrar `output pey_webhook_url` en PEY y conservar Kapso en su webhook propio.
`payments = null` desactiva los flujos financieros. El [recorrido de prueba](flujos-whatsapp.md)
detalla permisos, comandos, límites y pruebas reales pendientes. No introducir
valores de claves en tfvars. Estas definiciones no se han aplicado a una nube.
