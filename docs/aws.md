# AWS y Terraform para En Corto

Infraestructura mínima para correr la API y el worker en AWS con Atlas M0. Todo vive en [`infra/aws`](../infra/aws) en cuatro capas que se aplican en orden; cada una guarda su estado en S3.

| Capa | Qué crea |
| --- | --- |
| [`bootstrap`](../infra/aws/bootstrap) | Bucket S3 del estado: versionado, cifrado, sin acceso público. El bloqueo usa el lockfile nativo de S3 (`use_lockfile`), sin DynamoDB. |
| [`foundation`](../infra/aws/foundation) | ECR (un repositorio por servicio, etiquetas inmutables), Secrets Manager (solo contenedores), rol de ejecución por servicio, clúster ECS, logs (14 días), ALB con HTTPS, certificado ACM y alias en Route 53. |
| [`atlas`](../infra/aws/atlas) | Clúster M0 respaldado en AWS, un usuario y rol mínimo por servicio, y la URI de cada uno escrita en su secreto sin quedar en el estado. |
| [`runtime`](../infra/aws/runtime) | Definiciones de tarea y servicios ECS Fargate de API y worker, con imágenes fijadas por digest. |

## Decisiones

- **Tráfico cerrado.**
  - Entrada: solo HTTPS (443) al ALB; no hay puerto 80. El ALB reenvía únicamente las rutas públicas (`/health`, `/acceso`, `/acceso.js`, `/acceso.css`, `/auth/exchange`, `/auth/me`, `/auth/logout`, `/webhooks/kapso`, `/webhooks/pey`); cualquier otra recibe 404 sin tocar la app. Envía HSTS, descarta cabeceras inválidas y usa mitigación de desync estricta.
  - WAF delante del ALB: reputación de IP, entradas maliciosas conocidas y reglas comunes de AWS; límite por IP cada 5 minutos de 300 peticiones en el acceso (`access_rate_limit`) y 3000 en los webhooks (`webhook_rate_limit`).
  - Webhooks: el WAF bloquea en el borde cualquier petición a `/webhooks/kapso` que no sea POST con `x-webhook-signature`, y a `/webhooks/pey` que no sea POST con `webhook-id`, `webhook-timestamp` y `webhook-signature`. La firma en sí (HMAC, ventana de 5 minutos en pey) la verifica la app, porque requiere el secreto y el cuerpo exacto; no hace falta un API Gateway para eso.
  - Ataques de red masivos: AWS Shield Standard protege el ALB sin costo ni configuración.
  - La API solo acepta tráfico del ALB y el worker no acepta ninguno.
  - Salida: API y worker solo abren TCP 443 (Kapso, pey, LLM, ECR, Secrets Manager, logs) y 27017 (Atlas).
- **Sin VPC propia ni NAT.** Se usa la VPC por defecto; las tareas tienen IP pública para salir, pero ningún puerto de entrada.
- **Atlas abierto a internet (`0.0.0.0/0`).** Sin IP fija de salida no hay lista útil. La protección es un usuario por servicio con permisos mínimos, contraseñas de al menos 32 caracteres y TLS. Si más adelante hace falta IP fija: NAT Gateway + Elastic IP (unos 35 USD/mes).
- **HTTPS obligatorio.** La app rechaza un `BUSINESS_PUBLIC_ORIGIN` sin HTTPS en modo live, y Kapso/pey envían webhooks a esa URL. Por eso foundation pide un dominio en una zona de Route 53; HTTP solo redirige.
- **Sin alarmas ni presupuesto.** El monitoreo de `/health` queda del lado del operador. Solo hay logs de contenedores y el chequeo de salud del ALB, que decide a qué tarea enrutar.
- **Secretos.** Terraform crea los contenedores; los valores se cargan con la consola o `aws secretsmanager put-secret-value`. Cada servicio lee solo los suyos: la API verifica firmas (Kapso, pey) y el worker crea cobros, envía mensajes y llama al modelo. ECS lee los valores al arrancar cada tarea: tras cambiar uno, incrementa `secrets_revision` en runtime y aplica.

Costo aproximado en reposo: ALB ~18 USD/mes, WAF ~13 USD/mes (ACL, 7 reglas y peticiones), dos tareas Fargate de 0.25 vCPU/512 MiB ~18 USD/mes, dos IPv4 públicas ~7 USD/mes; Atlas M0, ECR y logs quedan en centavos con poco uso.

## Requisitos

Linux x86_64, AWS CLI con credenciales de la cuenta, Docker, Node y Python 3. Terraform verificado:

```sh
pnpm setup:tools                  # gitleaks 8.30.1 y Terraform 1.14.0 en .tools/bin
bash scripts/aws/check.sh         # fmt, validate y tests con proveedores simulados
```

Atlas necesita `MONGODB_ATLAS_PUBLIC_KEY` y `MONGODB_ATLAS_PRIVATE_KEY` de un proyecto dedicado sin otro M0.

## Desplegar

Copia cada `*.example` sin el sufijo y rellénalo; esos archivos están ignorados por Git.

```sh
tf=.tools/bin/terraform
$tf -chdir=infra/aws/bootstrap init && $tf -chdir=infra/aws/bootstrap apply

for stack in foundation atlas runtime; do
  $tf -chdir=infra/aws/$stack init -backend-config=backend.tfbackend
done

$tf -chdir=infra/aws/foundation apply          # espera a que ACM valide el certificado
# Carga los secretos de Kapso, pey y LLM en Secrets Manager.
export TF_VAR_mongo_passwords='{"api":"…","worker":"…"}'
$tf -chdir=infra/aws/atlas apply
bash scripts/aws/publish-images.sh             # escribe runtime/release.auto.tfvars.json
$tf -chdir=infra/aws/runtime apply
bash scripts/aws/verify.sh                     # /health, /acceso, /auth/me, /templates
```

Después configura en Kapso y pey los webhooks hacia `https://<dominio>/webhooks/kapso` y `https://<dominio>/webhooks/pey`, y prueba Entrar → Ayuda → Uso → Salir en WhatsApp ([flujos](flujos-whatsapp.md)).

## Operar

- **Nueva versión:** `publish-images.sh` y `apply` de runtime. ECS reemplaza las tareas; si la nueva no queda sana, el circuit breaker revierte.
- **Pausar el worker:** `worker_instances = 0`. **Apagar la API:** `api_instances = 0` (los webhooks fallarán).
- **Rotar contraseñas de Mongo:** nuevas contraseñas, `credential_revision + 1` en atlas, aplicar atlas y luego runtime con `secrets_revision + 1`.
- **Logs:** `aws logs tail /ecs/<name>/api --follow` (o `worker`).
