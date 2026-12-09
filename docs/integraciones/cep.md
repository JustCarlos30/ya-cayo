# CEP de Banxico

> Cómo se valida un XML CEP como evidencia adicional de un pago ya verificado.

Decisión: [0009](../decisiones/0009-cep-evidencia-adicional.md) · Paquete: [`@yacayo/adapter-cep`](../../packages/adapters/cep/README.md) · Flujo: [Cobros](../sistema/cobros.md#cep)

## Implementación disponible

El adaptador [`@yacayo/adapter-cep`](../../packages/adapters/cep/src/index.ts)
valida un **XML ya obtenido** contra el validador oficial de Banxico. No consulta
ni descarga automáticamente un CEP a partir de una captura o clave de rastreo.
El perfil soportado es `SPEI_Tercero`, cadena CDA tipos **1, 35 y 36**, cuenta beneficiaria
CLABE (`TipoCuenta=40`), XML UTF-8 y los campos descritos en el parser. Otros
tipos/extensiones se devuelven como `unsupported_xml`; no se infiere que sean
falsos. No se ha acreditado todavía un CEP positivo real ni un CEP CoDi real.

El servidor debe aportar fecha de operación, monto **en centavos enteros**,
CLABE propia, nombres exactos de los bancos, código del banco receptor y clave
de rastreo esperados. Nunca obtener los datos esperados del mismo comprobante
que se intenta verificar. El adaptador:

1. Rechaza DTD/entidades, estructuras duplicadas, extensiones y archivos mayores
   de 1 MiB. No procesa HTML de la captura ni usa un LLM.
2. Cruza los atributos financieros con los campos correspondientes de
   `cadenaCDA`. Comparar solo atributos XML permitiría cambiar monto/destino
   manteniendo una cadena y sello de otro comprobante.
3. Compara contra los datos esperados y sube un único XML al origen fijo HTTPS
   de Banxico, con sesión aislada y sin seguir redirects. No imprime datos
   bancarios, XML, cookies ni respuestas del proveedor.
4. Solo acepta la tabla oficial de resultados de un archivo, ligada al nombre
   derivado del hash del XML, con un resultado válido. Un cambio de HTML,
   error HTTP, límite de consultas o timeout produce `unavailable`.

**Límite criptográfico:** en el perfil revisado `claveRastreo` está en el XML,
pero no en la cadena firmada. Se compara con la esperada, pero el resultado
positivo incluye `trackingKeyAuthenticated: false`. No atribuir a la firma
protección sobre ese campo. Para vincular el pago PEY sigue siendo obligatoria
la conciliación del webhook firmado con la consulta de transacción.

El resultado `verified_evidence` es evidencia complementaria, **no un pago
acreditado**. Incluye hashes de XML y cadena firmada, fecha de verificación y
origen. El worker lo conecta al cobro verificado y `payment_charges` impide
reutilizar `cdaSha256` en otro cobro; cambiar espacios del XML no cambia esa
identidad. El adaptador en sí no persiste ni modifica estados.

### Uso privado de integración

```sh
pnpm --filter @yacayo/adapter-cep build
node scripts/verify-cep.mjs --live /ruta/privada/cep.xml /ruta/privada/esperado.json
```

`--live` envía el XML a Banxico. El archivo esperado tiene esta estructura
(datos completamente ficticios; no representan un pago):

```json
{
  "operationDate": "2026-12-08",
  "amountMinor": 100,
  "beneficiaryAccount": "000000000000000000",
  "senderBank": "BBVA MEXICO",
  "receiverBank": "BANAMEX",
  "receiverBankCode": "40012",
  "trackingKey": "PRUEBASINTETICAYACAYO"
}
```

Resultados: `verified_evidence`, `mismatch`, `invalid_seal`, `unsupported_xml`
o `unavailable`. Códigos CLI: 0 evidencia válida; 1 discrepancia/sello inválido/
perfil no soportado; 2 configuración o archivo incorrecto; 3 servicio no
disponible. Ninguno dispara cobros o notificaciones. No hay endpoint
web: en producción el worker lo usa al recibir un XML con pie `CEP ID`.

Verificación del 8 dic 2026: tests sintéticos cubren manipulación de atributos,
coincidencias, XML hostil, respuestas ambiguas y rechazo de duplicados en HTML.
Se envió un XML completamente ficticio con sello inválido al formulario oficial
desde el CLI y Banxico devolvió `invalid_seal`. También se observó una respuesta
transitoria `unavailable`, que no se convirtió en acusación de falsedad ni
disparó reintentos automáticos. Los casos positivos de los tests son
simulados, no evidencia de haber verificado un pago real.

### Contrato observado del validador

Se inspeccionaron el [formulario oficial](https://www.banxico.org.mx/validador-cep-spei/)
y su JavaScript público `js/Functions.js`: POST multipart a `Validador`, campo
`file[0]`, respuesta HTML con tabla `comprobantesCEP` y resumen de totales. Es
una integración con el portal web, no una API pública con contrato garantizado.
No requiere API key y no se implementa evasión de CAPTCHA ni reintentos
automáticos. La descarga desde el portal de consulta (con CAPTCHA) no está implementada.

## Catálogos

- Instituciones: <https://www.banxico.org.mx/cep-scl/listaInstituciones.do> (ej. 40012 = BBVA México).
- Participantes SPEI: <https://www.banxico.org.mx/servicios/spei_-informacion-banco-mex.html>
