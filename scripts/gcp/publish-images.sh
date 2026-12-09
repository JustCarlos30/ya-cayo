#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
for tool in docker gcloud git python3; do command -v "$tool" >/dev/null; done
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Publica desde un checkout limpio y con los cambios comprometidos para identificar la versión.' >&2
  exit 1
fi
repository=$(.tools/bin/terraform -chdir=infra/gcp/foundation output -raw image_repository)
if [[ ! "$repository" =~ ^[a-z0-9-]+-docker\.pkg\.dev/[a-z0-9-]+/[a-z0-9-]+$ ]]; then
  echo 'Repositorio Artifact Registry inválido.' >&2
  exit 1
fi
release=$(git rev-parse HEAD)
gcloud auth configure-docker "${repository%%/*}" --quiet
mkdir -p .tools/releases
digests=()
for service in api worker; do
  tag="${repository}/${service}:${release}"
  docker build --platform linux/amd64 --file "apps/${service}/Dockerfile" --tag "$tag" .
  docker push "$tag"
  digest=$(gcloud artifacts docker images describe "$tag" --format='value(image_summary.digest)')
  if [[ ! "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]; then
    echo "No se pudo resolver el digest de ${service}." >&2
    exit 1
  fi
  digests+=("${repository}/${service}@${digest}")
done
python3 - "$release" "${digests[@]}" <<'PY'
import hashlib, json, pathlib, sys
release, api, worker = sys.argv[1:]
payload = json.dumps({'images': {'api': api, 'worker': worker}}, indent=2) + '\n'
manifest = hashlib.sha256(payload.encode()).hexdigest()[:12]
archive = pathlib.Path(f'.tools/releases/{release}-{manifest}.tfvars.json')
archive.write_text(payload)
target = pathlib.Path('infra/gcp/runtime/release.auto.tfvars.json')
temporary = target.with_suffix('.tmp')
temporary.write_text(payload)
temporary.replace(target)
print(f'Release {release}: imágenes publicadas; manifiesto {archive}; falta plan/apply de runtime.')
PY
