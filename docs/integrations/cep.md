# CEP de Banxico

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
