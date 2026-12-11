# CEP de Banxico

> 🛠️ **Referencia técnica** · [Índice técnico](../README.md) · Explicación sin tecnicismos: [guía](../../guia/02-como-funciona.md#e-ya-cayó-cómo-se-confirma-el-dinero)

## Implementación disponible

El adaptador [`@yacayo/adapter-cep`](../../../packages/adapters/cep/src/index.ts)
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
origen. El futuro registro de pagos debe impedir reutilizar `cdaSha256` en otro
cobro; cambiar espacios del XML no cambia esa identidad. Este adaptador no
persiste evidencia ni modifica saldos, agenda o estado de cobro.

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
disponible. Ninguno dispara cobros o notificaciones. No hay nuevo endpoint
operativo web: el adaptador se conectará al flujo de pagos del worker.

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
automáticos. La descarga por el portal de consulta es otro flujo pendiente.

## Investigación de consulta y descarga

Investigado el 2026-12-07. **[V]** verificado, **[I]** inferido. Regla de uso en [verificación de pagos](verificacion-pagos.md).

## Consulta

- **[V]** Formulario en <https://www.banxico.org.mx/cep/>: fecha, clave de rastreo (≤30 alfanum.) o número de referencia (≤7 dígitos), institución emisora y receptora, cuenta beneficiaria (CLABE, tarjeta o celular), casilla "Pago a Banco", monto.
- **[V]** Sin API oficial. Captcha, límite de consultas sin cifra publicada ("ha excedido el número máximo de consultas"), horario 09:30-23:00 todos los días. Entorno de pruebas en `/cep-beta`. Lotes de 2-500 en <https://www.banxico.org.mx/cep-scl/> (web).
- **[V]** Endpoints internos que usa `cep-python`: `POST /cep/valida.do` (`tipoCriterio=T, captcha='c', tipoConsulta=1, fecha=dd-mm-aaaa, criterio, emisor, receptor, cuenta, monto, receptorParticipante`) y `GET /cep/descarga.do?formato=PDF|XML|ZIP` con la misma sesión. **[I]** El captcha no se valida; no probado.

## Tiempos

- **[V]** El CEP existe solo cuando el banco receptor envía la "Confirmación de Abono" al SPEI; Banxico no da plazo. Fuente secundaria: "unos minutos".

## CoDi y CEP

- **[V]** CoDi opera 24x7 y liquida en segundos. Las operaciones entre cuentas del mismo banco se procesan en el banco. ([Banxico CoDi](https://www.banxico.org.mx/sistemas-de-pago/codi-cobro-digital-banco-me.html))
- **[I]** Mismo banco → no pasa por SPEI → **sin CEP**. Interbancario → CEP normal (no confirmado por fuente oficial).
- **[V]** El [ejemplo oficial del webhook push de pey](https://docs.pey.mx/docs/webhooks/codi/pn/) sí muestra `metadata.trackingKey` y `metadata.bankCode` (banco del pagador). **Pendiente:** que esa clave sea la que acepta el formulario CEP para el pago interbancario concreto; la CLABE en `metadata` es del pagador, no la beneficiaria. Ver [preguntas para pey](verificacion-pagos.md#preguntas-para-pey).

## Librerías

- **[V]** `@cuenca-mx/cep` (npm, TS, MIT, 1.0.0, 2026-05-04, Node ≥ 20; repo fuente no público).
- **[V]** `cuenca-mx/cep-python` / `cepmex` (MIT, 1.0.1, 2026-09-22): `TransferNotFoundError`, `CepNotAvailableError`, `MaxRequestError`; monto en centavos.
- **[V]** `@digittmx/cepmx`: abandonado (2020).

## Autenticidad

- **[V]** El XML trae `sello`, `cadenaCDA`, número de certificado, nodos `Ordenante` y `Beneficiario`. Validador oficial (solo XML): <https://www.banxico.org.mx/validador-cep-spei/>.
- **[I]** Algoritmo y certificados para verificar el sello por código no documentados. Para la demo: XML descargado directo de banxico.org.mx por TLS.

## Capturas de pantalla

- **[I]** Suelen mostrar clave de rastreo, referencia, monto, fecha, banco destino y CLABE enmascarada.
- **[V]** "No se encontró ningún pago" también sale si aún no se liquida o hay un dato mal. "Se identificó el siguiente pago" sin CEP = el pago existe pero sin comprobante.

## Catálogos

- Instituciones: <https://www.banxico.org.mx/cep-scl/listaInstituciones.do> (ej. 40012 = BBVA México).
- Participantes SPEI: <https://www.banxico.org.mx/servicios/spei_-informacion-banco-mex.html>
