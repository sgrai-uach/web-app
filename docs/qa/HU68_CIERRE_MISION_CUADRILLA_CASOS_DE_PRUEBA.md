# Informe de Auditoría Técnica y Matriz de Casos de Prueba (QA): HU-68 — Cierre de Misión e Informe Técnico Final de Cuadrilla (Frontend PWA)

> **Documento Oficial de Aseguramiento de Calidad (QA) — Cliente Móvil de Terreno (PWA)**  
> **Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres, Municipalidad de Valdivia.  
> **Módulo:** Operaciones de Terreno / Delegado de Cuadrilla (`sgrai-pwa` — `/terreno/cuadrilla/misiones/[id]`).  
> **Historia de Usuario:** HU-68 — *"Como Delegado de cuadrilla Quiero completar y enviar el informe técnico final de resolución de la emergencia desde la aplicación de terreno al culminar los trabajos. Para documentar las faenas ejecutadas, registrar los recursos materiales consumidos, transicionar la misión a estado completado y notificar al Centro de Mando que la cuadrilla vuelve a estar disponible."*  
> **Desarrollador Asignado:** zetastormy  
> **Responsable de Auditoría:** Liderazgo de Aseguramiento de Calidad (QA Lead) — Proyecto SGRAI  
> **Aplicación Auditada:** `sgrai-pwa` (`web-app` — Next.js 16.3.4 App Router + React 19.2.8 + TypeScript 5 + Zod 4.5.4 + IndexedDB `idb` 8.0.2 + `openapi-fetch` 0.17.0 + `socket.io-client` 4.8.3 + `lucide-react` + Vitest 3.2.7 + React Testing Library).  
> **Rama Git Evaluada:** `feature/H68-cierre-mision-cuadrilla`  
> **Commits Evaluados en Auditoría Inicial:**  
> * `docs(cuadrilla): agregar plan de implementacion para cierre de mision de cuadrilla (H68)`  
> * `feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)`  
> * `feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)`  
> * `feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)`  
> * `test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68)`  
> * `docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68)`  
> * `refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla`  
> * `refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre`  
> * `feat(terreno): estandarizar toasts y agregar notificacion al rechazar mision de cuadrilla`  
> * `merge: rama 'develop' hacia feature/H68-cierre-mision-cuadrilla`  
>  
> **Fecha de Auditoría Inicial:** 29/11/2026 00:32.  
> **Fecha de Ciclo Re-Test:** (Pendiente).  
> **Estado de Certificación:** 🔴 **RECHAZADO EN CODE REVIEW (`5` Defectos Abiertos: 1 Crítico, 2 Altos, 2 Medios; `20` de `25` Casos Aprobados — 80.0% Pass)**.

---

## 1. Resumen Ejecutivo de Auditoría Técnica

Durante la auditoría técnica inicial sobre la rama `feature/H68-cierre-mision-cuadrilla` en el repositorio `sgrai-pwa` (`web-app`), se verificó la implementación del flujo de cierre de misión e informe técnico final de cuadrilla, incluyendo contratos OpenAPI generados (`src/types/api-generated.d.ts`), validación Zod (`src/lib/validations/cierreCuadrilla.ts`), servicio HTTP/Offline (`src/services/cierreCuadrillaService.ts`), sincronización de cola diferida (`src/hooks/useConnectivity.ts` y `src/services/offlineQueue.ts`), suscripción WebSocket (`src/hooks/useTerrenoSocket.ts`), componentes UI de terreno (`CierreMisionCuadrillaCard`, `ModalConfirmacionCierreCuadrilla`, `ReporteTerrenoBase`, `MisionDetalleShared`), vista `/terreno/cuadrilla/misiones/[id]`, pruebas automatizadas en Vitest, análisis estático ESLint/TypeScript y empaquetado de producción Next.js Webpack.

Los flujos felices en línea, el contrato OpenAPI tipado para `POST /api/misiones/{id}/cerrar`, el control de acceso RBAC en interfaz (`misiones:terreno:ejecutar` y respaldo `reportes:crear`), la ausencia de solicitud de Ficha FIBE en el cierre de cuadrilla, el aviso operativo respecto a la continuidad del incidente hasta resolución del Encargado (HU-86), la compilación estricta (`tsc --noEmit` y `npm run build`) y la suite global de 287 pruebas automatizadas en 62 archivos operan correctamente.

Sin embargo, el análisis forense identificó **5 defectos reales** que impiden la certificación para integración en `develop`:
1. **Bloqueo irreversible y estado fantasma `COMPLETADA` en sincronización offline (`BUG-H68-PWA-01`, Crítica):** la heurística global `/EN_CURSO/i` ante `409 Conflict` en `useConnectivity.ts` clasifica erróneamente los rechazos de cierre de misión como idempotentes, y la ruta de conflicto terminal no purga los metadatos optimistas (`reporteCuadrilla`, `reporteCuadrillaEnviado`, `fechaCierre`) de IndexedDB ni de `localStorage`, dejando al delegado bloqueado en modo solo lectura sobre un informe rechazado por el servidor.
2. **Pérdida silenciosa de evidencias en drenado `outbox` y reconciliación incompleta (`BUG-H68-PWA-02`, Alta):** una falla transitoria en `SUBIR_EVIDENCIA` no detiene la ejecución secuencial de `CERRAR_FAENA`, cerrando la misión sin las fotografías adjuntas; además, el drenado exitoso de `CERRAR_FAENA` omite actualizar `reportesTerreno` y el catálogo local `recursos_inventario`, sin cobertura unitaria en `useConnectivity.test.ts`.
3. **Falso éxito offline ante errores cliente `4xx` no listados (`BUG-H68-PWA-03`, Alta):** `cerrarMisionCuadrilla` solo discrimina `400/401/403/404/409` y deriva códigos como `422 Unprocessable Entity` hacia la cola `outbox` como si fuesen errores temporales `5xx`.
4. **Defectos funcionales y de ergonomía táctil en el formulario de insumos y stepper numérico (`BUG-H68-PWA-04`, Media):** el stepper de materiales (`min={0.5}`, `step={1}`) queda atrapado en valores semienteros (`0.5, 1.5, 2.5...`) tras pulsar `-`, `handleInputChange` impide vaciar el campo con Backspace, cambiar de recurso arrastra la unidad previa, la alerta de stock no se despliega cuando el saldo disponible es `0`, y los botones rápidos `.presetBtn` tienen `min-height: 40px` por debajo del mínimo institucional de `48px`.
5. **Deuda estática ESLint y documentación de contrato API incompleta (`BUG-H68-PWA-05`, Media):** `npm run lint` reporta 3 advertencias de variables sin uso introducidas en `EvaluacionReporteCierreCard.tsx` tras el refactor de primitivas compartidas, y `docs/api/contratos-terreno.md` no documenta `POST /api/misiones/{id}/cerrar` ni el evento `cuadrilla:actualizada`.

| Métrica de Calidad | Resultado de Auditoría Inicial (29/11) | Resultado Ciclo Re-Test | Observaciones Técnicas |
|---|:---:|:---:|---|
| **Total de Casos de Prueba en Matriz** | **25** | (Pendiente) | 5 Defectos Detectados (`BUG-H68-PWA-01` a `05`) + 20 Casos Base (`CP-H68-PWA-01` a `20`) |
| **Casos Aprobados (Passed)** | **20** | (Pendiente) | Flujos online, validación Zod, RBAC UI, modal H86, perímetro `307`/`200` y build verificados |
| **Defectos Abiertos / Fallidos (Failed)** | **5** (1 crítico, 2 altos, 2 medios) | (Pendiente) | Requieren corrección y pruebas de regresión antes de aprobar PR |
| **Casos Bloqueados (Blocked)** | **0** | (Pendiente) | Sin bloqueos de entorno |
| **Tasa de Aprobación (% Pass)** | **80.0%** | (Pendiente) | Criterio de salida (100% pass, 0 defectos críticos/altos) no alcanzado |
| **Suite Automatizada HU-68 (Vitest)** | **16 tests pass (5 suites)** | (Pendiente) | Cobertura insuficiente en `useConnectivity.test.ts` para `CERRAR_FAENA` y escenarios de rollback |
| **Suite Global de la PWA (Vitest)** | **287 tests pass (62 suites)** | (Pendiente) | 100% de suites existentes en verde sin regresiones detectadas |
| **Análisis Estático ESLint (`npm run lint`)** | **0 errores / 3 advertencias** | (Pendiente) | 3 warnings `@typescript-eslint/no-unused-vars` en `EvaluacionReporteCierreCard.tsx` (`BUG-H68-PWA-05`) |
| **Comprobación de Tipos TypeScript (`tsc --noEmit`)** | **0 errores de compilación** | (Pendiente) | Contratos estrictos derivados de `src/types/api-generated.d.ts` (0 usos de `any`, 0 emojis) |
| **Compilación de Producción (`npm run build`)** | **Aprobado (Webpack)** | (Pendiente) | 8 rutas compiladas limpiamente incluyendo `/cuadrilla/misiones/[id]` y Proxy |

---

## 2. Registro Técnico de Defectos Detectados

### `BUG-H68-PWA-01`: Clasificación Errónea de `409 Conflict` (`/EN_CURSO/i`) para `CERRAR_FAENA` y Bloqueo Irreversible ("Estado Fantasma `COMPLETADA`") ante Rechazo en Sincronización Offline
* **Severidad:** **CRÍTICA** (Pérdida de Integridad Offline-First, Corrupción de Estado Operativo ICS y Bloqueo Irreversible de la Cuadrilla).
* **Estado:** 🔴 **ABIERTO** (`Pendiente (Rechazado en Code Review)`).
* **Archivos Afectados:**
  * `src/hooks/useConnectivity.ts` (líneas 161–173 y 360–432)
  * `src/services/misionesService.ts` (líneas 230–237, 335–342 y 501–520)
  * `src/services/offlineQueue.ts` (líneas 41–45, 97–124 y 319–330)
  * `src/components/misiones/CierreMisionCuadrillaCard.tsx` (líneas 104–114)
* **Descripción Técnica:**
  1. **Colisión de heurística `409`:** En `useConnectivity.ts` (líneas 161–173), cualquier respuesta HTTP `409` cuyo mensaje coincida con `/EN_CURSO/i` se clasifica globalmente como `esIdempotenteEnCurso = true` y `esConflictoTerminal = false`. Si bien esto fue concebido exclusivamente para `ACEPTAR_MISION`, en `POST /api/misiones/{id}/cerrar` el backend responde `409 Conflict` con mensajes que contienen literalmente `"EN_CURSO"` cuando la misión no puede cerrarse (ej. *"La misión no se encuentra en estado EN_CURSO"*). Como resultado, `sincronizarColaOutbox` elimina `CERRAR_FAENA` del `outbox` (`procesada = true`), pero el bloque de `CERRAR_FAENA` (líneas 360–432) no ejecuta ni `esExito` ni `esConflictoTerminal || esErrorIrrecuperable`. La misión permanece en IndexedDB con `estado: 'COMPLETADA'` y `sincronizacionPendiente: true`, y `mantenerOptimista` en `misionesService.ts` (líneas 230–237 y 335–342) enmascara indefinidamente el estado real del servidor en cada recarga posterior.
  2. **Estado fantasma y bloqueo permanente ante rechazo terminal (`409 Stock insuficiente` o `400`/`403`/`404`/`422`):** Al cerrar una misión sin conexión, `cerrarMisionCuadrilla` guarda en IndexedDB y en `localStorage` (`sgrai_evaluaciones_mision_v1` vía `guardarMisionLocal` → `guardarEvaluacionMisionCache`) las claves `reporteCuadrilla`, `reporteCuadrillaEnviado: true`, `reporteCuadrillaEnviadoEn`, `fechaCierre` y un registro `REPORTE_CUADRILLA` en `reportesTerreno`. Cuando el drenado offline recibe un error terminal (`esConflictoTerminal` o `esErrorIrrecuperable`), `useConnectivity.ts` (líneas 416–430) únicamente limpia `sincronizacionPendiente: false` e invoca `obtenerDetalleMision(misionId)` sin purgar dichos metadatos optimistas de IndexedDB ni de `localStorage`. Al consultar el detalle remoto (`estado: 'EN_CURSO'`, `reportesTerreno: []`, `evaluaciones.reporteCuadrillaEnviado: false`), `obtenerDetalleMision` (`misionesService.ts`, líneas 319–323 y 501–520) fusiona `datosPrevios` y evalúa `reporteCuadrillaEnviado = true`, reteniendo el objeto `reporteCuadrilla` rechazado. Al abrir nuevamente la misión, `CierreMisionCuadrillaCard` (líneas 104–114) renderiza la tarjeta de solo lectura `"Completado"` de un informe inexistente en servidor, sin mostrar alerta de fallo, atrapando a la cuadrilla en estado `EN_MISION` sin posibilidad de corregir y reenviar.
* **Pasos para Reproducir:**
  1. Con una misión de cuadrilla `EN_CURSO` en caché local, activar modo sin conexión (`navigator.onLine = false`).
  2. Completar el formulario de cierre ingresando una cantidad de insumo que exceda el inventario real del servidor (o sobre una misión cancelada/despachada) y confirmar el cierre.
  3. Restablecer conectividad (`window.dispatchEvent(new Event('online'))`) recibiendo `HTTP 409 Conflict` (`"Stock insuficiente"` o `"La misión no se encuentra en estado EN_CURSO"`).
  4. Abrir nuevamente `/terreno/cuadrilla/misiones/{id}`.
* **Comportamiento Actual vs. Esperado:**
  * **Actual:** La cola `outbox` queda en `0`, el indicador pasa a `Sincronizado`, no se muestra aviso de rechazo y la vista exhibe el reporte rechazado en modo solo lectura `"Completado"`, impidiendo corregir el cierre.
  * **Esperado:** Restringir `esIdempotenteEnCurso` exclusivamente a `accion.tipo === 'ACEPTAR_MISION'`. Ante cualquier fallo terminal de `CERRAR_FAENA` (`400`/`403`/`404`/`409`/`422`), revertir el estado optimista purgando `reporteCuadrilla`, `reporteCuadrillaEnviado`, `reporteCuadrillaEnviadoEn`, `fechaCierre` y registros `rep-cuadrilla-*` tanto de IndexedDB como de `localStorage` (`sgrai_evaluaciones_mision_v1`), reconciliar con `obtenerDetalleMision(misionId)` y emitir una notificación explícita al usuario para que corrija y reenvíe el informe.

---

### `BUG-H68-PWA-02`: Pérdida Silenciosa de Evidencia Multimedia en Cola Offline (`SUBIR_EVIDENCIA` → `CERRAR_FAENA`) y Reconciliación Incompleta de `reportesTerreno` e Inventario Local
* **Severidad:** **ALTA** (Pérdida de Trazabilidad Probatoria Multimedia e Inconsistencia de Inventario Offline).
* **Estado:** 🔴 **ABIERTO** (`Pendiente (Rechazado en Code Review)`).
* **Archivos Afectados:**
  * `src/hooks/useConnectivity.ts` (líneas 84–146 y 360–415)
  * `src/services/offlineQueue.ts` (líneas 431–456)
  * `src/hooks/__tests__/useConnectivity.test.ts` (cobertura faltante)
* **Descripción Técnica:**
  1. **Ruptura de dependencia `SUBIR_EVIDENCIA` → `CERRAR_FAENA`:** Si el delegado captura evidencia fotográfica/documental sin conexión (encolando `SUBIR_EVIDENCIA` con `adjuntoLocalId: 'local-...'`) y posteriormente cierra la misión sin conexión (encolando `CERRAR_FAENA` con `_adjuntosPendientesLocalIds: ['local-...']`), y al recuperar señal la subida de evidencia falla transitoriamente con `5xx` o timeout de red (`procesada = false`), `sincronizarColaOutbox` (`offlineQueue.ts`, líneas 438–453) no detiene las acciones dependientes y continúa con `CERRAR_FAENA`. En `useConnectivity.ts` (líneas 100–136), al no hallarse el `localId` en `adjuntosSincronizadosMap`, la evidencia es descartada del cuerpo JSON y `POST /api/misiones/{id}/cerrar` se despacha cerrando definitivamente la misión sin las evidencias vinculadas.
  2. **Reconciliación incompleta en drenado exitoso `201 Created`:** En `useConnectivity.ts` (líneas 364–415), cuando `CERRAR_FAENA` finaliza exitosamente en modo diferido, se actualiza `estado: 'COMPLETADA'` y `reporteCuadrilla.sincronizado = true`, pero no se actualiza `datosAdicionales.reportesTerreno` (que mantiene el identificador sintético `rep-cuadrilla-*`, sin los `adjuntos` ni `materialesConsumidos` consolidados del servidor) ni se aplican los nuevos saldos de `bodyJson.data.recursosActualizados` en el catálogo local `catalogos['recursos_inventario']` (divergiendo del flujo en línea implementado en `cierreCuadrillaService.ts`, líneas 616–654).
  3. **Cobertura de pruebas ausente:** `useConnectivity.test.ts` carece por completo de pruebas para el drenado de `CERRAR_FAENA` (éxito con encadenamiento de evidencia, reintento ante falla de `SUBIR_EVIDENCIA` y rollback ante `409`/`422`).
* **Pasos para Reproducir:**
  1. En modo offline, adjuntar una foto (`SUBIR_EVIDENCIA`) y confirmar el cierre de la misión (`CERRAR_FAENA`).
  2. Simular retorno de conectividad donde `POST /api/evidencia/adjuntos` retorna `HTTP 503` y `POST /api/misiones/{id}/cerrar` retorna `HTTP 201`.
  3. Inspeccionar el body enviado a `/api/misiones/{id}/cerrar` y el estado almacenado en `misiones` y `catalogos['recursos_inventario']`.
* **Comportamiento Actual vs. Esperado:**
  * **Actual:** `CERRAR_FAENA` se envía sin `adjunto_ids` cerrando la misión sin respaldo fotográfico; en éxito diferido, `reportesTerreno` conserva el ID temporal y `recursos_inventario` mantiene saldos desactualizados.
  * **Esperado:** Diferir la ejecución de `CERRAR_FAENA` (retornar `false` para reintento) si alguno de sus `_adjuntosPendientesLocalIds` sigue pendiente de sincronización por error transitorio de `SUBIR_EVIDENCIA`. Al completar `CERRAR_FAENA` con `201`, actualizar `reportesTerreno` y `catalogos['recursos_inventario']` (o refrescar con `obtenerDetalleMision(misionId)`), respaldado por pruebas unitarias en `useConnectivity.test.ts`.

---

### `BUG-H68-PWA-03`: Falso Éxito Offline y Encolado en `outbox` ante Códigos HTTP `4xx` No Listados (ej. `422 Unprocessable Entity`) en `cerrarMisionCuadrilla`
* **Severidad:** **ALTA** (Manejo Deficiente de Errores HTTP e Inconsistencia de Cola Offline).
* **Estado:** 🔴 **ABIERTO** (`Pendiente (Rechazado en Code Review)`).
* **Archivo Afectado:**
  * `src/services/cierreCuadrillaService.ts` (líneas 668–709)
* **Descripción Técnica:**
  En `cerrarMisionCuadrilla`, tras recibir una respuesta de error desde `apiClient.POST('/api/misiones/{id}/cerrar')`, solo se discriminan explícitamente los códigos `401` (línea 681) y `400 | 403 | 404 | 409` (línea 686). Cualquier otro código de error del rango cliente `4xx` (como `422 Unprocessable Entity`, `413`, `415` o `429`) cae en la rama reservada a fallos `5xx` (líneas 697–700), invocando `encolarYResponderOffline(...)`. Esto devuelve `{ ok: true, offline: true }`, actualiza optimistamente la misión a `COMPLETADA`, muestra una notificación de guardado offline y encola un payload inválido en `outbox` (el cual posteriormente `useConnectivity.ts` línea 181 clasifica como `esErrorIrrecuperable` y descarta silenciosamente).
* **Pasos para Reproducir:**
  1. Con `navigator.onLine = true`, invocar `cerrarMisionCuadrilla(misionId, inputValido, misionMock)` recibiendo respuesta `HTTP 422 Unprocessable Entity` del servidor.
  2. Observar el resultado retornado y las invocaciones a `encolarAccionOutbox` y `guardarMisionLocal`.
* **Comportamiento Actual vs. Esperado:**
  * **Actual:** Resuelve con `{ ok: true, offline: true }`, persiste `estado: 'COMPLETADA'` y encola `CERRAR_FAENA` en `outbox`.
  * **Esperado:** Discriminar todo error cliente (`status >= 400 && status < 500`) arrojando `CierreCuadrillaServiceError(status, msgServidor)` sin encolar en `outbox`, reservando `encolarYResponderOffline` exclusivamente para errores de red o respuestas `status >= 500` (en coherencia con `evidenciaService.ts:249`).

---

### `BUG-H68-PWA-04`: Defectos Funcionales y de Ergonomía Táctil en el Stepper Numérico, Selector de Materiales y Alerta de Stock (`CierreMisionCuadrillaCard` y `ReporteTerrenoBase`)
* **Severidad:** **MEDIA** (Usabilidad en Terreno, Integridad de Datos de Formulario e Incumplimiento de Ergonomía Táctil de 48px).
* **Estado:** 🔴 **ABIERTO** (`Pendiente (Rechazado en Code Review)`).
* **Archivos Afectados:**
  * `src/components/misiones/CierreMisionCuadrillaCard.tsx` (líneas 129–147, 248–264, 645–650 y 702–716)
  * `src/components/misiones/ReporteTerrenoBase.tsx` (líneas 318–332)
  * `src/components/misiones/ReporteTerrenoBase.module.css` (líneas 259–260)
* **Descripción Técnica:**
  1. **Desfase de paso entero en cantidad de materiales (`CierreMisionCuadrillaCard.tsx:702-716` y `ReporteTerrenoBase.tsx:318-332`):** `<StepperNumericoReporte>` en materiales consumidos combina `min={0.5}` con `step={1}` e inicial `1`. Al presionar `-` una vez, la cantidad baja a `0.5`; a partir de ahí cada clic en `+` genera `1.5`, `2.5`, `3.5`, impidiendo retornar a enteros (`1, 2, 3`) mediante los botones táctiles y exponiendo a consumos fraccionarios involuntarios sobre insumos unitarios. Adicionalmente, `handleInputChange` (`ReporteTerrenoBase.tsx:323-332`) fuerza el valor a `min` (`0.5`) inmediatamente al vaciar el campo con Backspace (dificultando digitar cifras como `15` o `20` en móvil) mientras permite ingresar `0` mediante `Math.max(0, ...)`.
  2. **Arrastre erróneo de unidad al cambiar de recurso (`CierreMisionCuadrillaCard.tsx:259`):** `unidad: recurso?.unidad || item.unidad || ''` conserva la unidad del insumo previamente seleccionado (ej. `'sacos'`) cuando el usuario cambia el desplegable hacia un recurso sin unidad definida (`recurso.unidad === null`).
  3. **Omisión de advertencia con stock en cero (`CierreMisionCuadrillaCard.tsx:645-650`):** `excedeStockReferencia` exige `maxStockReferencia > 0 && fila.cantidad > maxStockReferencia`, ocultando por completo el aviso `.stockWarning` cuando el recurso seleccionado posee saldo `0` (`cantidadAsignada === 0` o `cantidadDisponible === 0`).
  4. **Incumplimiento de ergonomía táctil mínima (`ReporteTerrenoBase.module.css:259-260`):** La clase `.presetBtn` (botones de atajo rápido `1 h`, `2 h`, `4 h`, `8 h`) define `min-height: 40px`, por debajo del mínimo obligatorio de `48px` para operación a una mano o con guantes en terreno.
  5. **Recarga redundante de catálogo (`CierreMisionCuadrillaCard.tsx:129-147`):** El efecto que consulta `GET /api/recursos` depende de la referencia completa de `misionActual` y se ejecuta incluso en misiones ya cerradas (`yaEnviado === true`) y cada vez que se agrega una evidencia multimedia (`setMision`).
* **Pasos para Reproducir:**
  1. En el formulario de cierre, agregar una fila de material (`cantidad = 1`), pulsar `-` y luego `+`: el valor queda en `1.5`.
  2. Seleccionar un material con unidad `'sacos'` y luego cambiar el `<Select>` a un material con `unidad: null`: el campo unidad conserva `'sacos'`.
  3. Seleccionar un material con `cantidadDisponible: 0` e ingresar `cantidad = 5`: no se muestra la advertencia de stock insuficiente.
  4. Inspeccionar la altura CSS de `.presetBtn` en `ReporteTerrenoBase.module.css` (`40px < 48px`).
* **Comportamiento Actual vs. Esperado:**
  * **Actual:** El stepper queda bloqueado en semienteros, arrastra unidades antiguas, silencia advertencias con saldo `0` y ofrece atajos de `40px`.
  * **Esperado:** Alinear `min` y `step` en materiales (`min={1}`, `step={1}`, o `step={0.5}` consistente si se permiten fracciones) y permitir edición libre de texto temporal antes de normalizar en `onBlur`; fijar `unidad: recurso?.unidad || ''` al cambiar material; evaluar `Boolean(recursoSeleccionado) && fila.cantidad > maxStockReferencia`; elevar `.presetBtn` a `min-height: 48px`; y evitar consultas a `/api/recursos` cuando `yaEnviado === true`.

---

### `BUG-H68-PWA-05`: Advertencias ESLint Introducidas en `EvaluacionReporteCierreCard.tsx` y Omisión de Documentación de Contrato API HU-68 en `docs/api/contratos-terreno.md`
* **Severidad:** **MEDIA** (Deuda de Calidad Estática en Linter y Trazabilidad Documental Incompleta).
* **Estado:** 🔴 **ABIERTO** (`Pendiente (Rechazado en Code Review)`).
* **Archivos Afectados:**
  * `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 12, 237 y 244)
  * `docs/api/contratos-terreno.md`
* **Descripción Técnica:**
  1. Tras refactorizar `EvaluacionReporteCierreCard.tsx` para reutilizar `ContadorCaracteresReporte` y `NotaInformativaReporte` de `ReporteTerrenoBase.tsx`, quedaron 3 símbolos sin uso que generan advertencias en `npm run lint`:
     * Línea `12:3`: `'Info' is defined but never used (@typescript-eslint/no-unused-vars)`
     * Línea `237:9`: `'contadorResumenClase' is assigned a value but never used (@typescript-eslint/no-unused-vars)`
     * Línea `244:9`: `'contadorMotivoClase' is assigned a value but never used (@typescript-eslint/no-unused-vars)`
  2. El documento técnico de contratos consumidos por la PWA (`docs/api/contratos-terreno.md`) finaliza en la sección `2.5` (HU-39) y no incorpora el contrato de `POST /api/misiones/{id}/cerrar` ni el evento en tiempo real `cuadrilla:actualizada` añadido en `useTerrenoSocket.ts`.
* **Pasos para Reproducir:**
  1. Ejecutar `npm run lint` en la raíz del repositorio `web-app`.
  2. Inspeccionar `docs/api/contratos-terreno.md` verificando la ausencia de `POST /api/misiones/{id}/cerrar`.
* **Comportamiento Actual vs. Esperado:**
  * **Actual:** ESLint concluye con `3 problems (0 errors, 3 warnings)` y `docs/api/contratos-terreno.md` omite HU-68.
  * **Esperado:** Eliminar los 3 identificadores sin uso para restaurar la línea base de `0 errores / 0 advertencias` en ESLint, y agregar la sección correspondiente a HU-68 en `docs/api/contratos-terreno.md`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|:---:|:---:|:---:|---|
| `BUG-H68-PWA-01` | Clasificación errónea de 409 Conflict (/EN_CURSO/i) para CERRAR_FAENA y estado fantasma COMPLETADA tras rechazo en sincronización offline | Offline-First / Regla ICS | Hook / Servicio / IndexedDB | Crítica | Misión `EN_CURSO` cerrada offline (`outbox: CERRAR_FAENA`) con conflicto remoto `409` (`EN_CURSO` o stock insuficiente) | `POST /api/misiones/{id}/cerrar` en drenado offline retornando `409` (`"La misión no se encuentra en estado EN_CURSO"` o `"Stock insuficiente"`) | Limitar idempotencia `/EN_CURSO/i` a `ACEPTAR_MISION`; en fallo terminal de `CERRAR_FAENA`, purgar `reporteCuadrilla`/`reporteCuadrillaEnviado` de IndexedDB y `localStorage`, reconciliar con servidor y notificar al operador | `409` con `"EN_CURSO"` omite reconciliación dejando `sincronizacionPendiente: true`; `409` terminal retiene `reporteCuadrilla` en `localStorage` bloqueando el formulario en modo solo lectura `"Completado"` sin alerta | ABIERTO | 29/11/2026 00:32 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H68-PWA-02` | Pérdida silenciosa de evidencia multimedia en cola offline cuando SUBIR_EVIDENCIA falla antes de CERRAR_FAENA y reconciliación incompleta de reportesTerreno e inventario | Offline-First / Integración H43 | Hook / IndexedDB | Alta | Evidencia (`SUBIR_EVIDENCIA`) y cierre (`CERRAR_FAENA` con `_adjuntosPendientesLocalIds`) encolados offline | `POST /api/evidencia/adjuntos` retorna `503`, seguido de `POST /api/misiones/{id}/cerrar` retornando `201` en el mismo ciclo `sincronizar()` | Diferir `CERRAR_FAENA` si su evidencia previa falló transitoriamente; al recibir `201`, actualizar `reportesTerreno` y `catalogos['recursos_inventario']` con cobertura en `useConnectivity.test.ts` | `CERRAR_FAENA` se ejecuta sin esperar la evidencia y cierra la misión sin adjuntos; en éxito diferido no actualiza `reportesTerreno` ni `recursos_inventario`; 0 tests de `CERRAR_FAENA` en `useConnectivity.test.ts` | ABIERTO | 29/11/2026 00:32 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H68-PWA-03` | Falso éxito offline y encolado en outbox ante respuestas cliente 4xx no listadas (422 Unprocessable Entity) en cerrarMisionCuadrilla | Manejo de Errores / Contrato HTTP | Servicio | Alta | Dispositivo online (`navigator.onLine = true`) enviando cierre de misión con respuesta `422` del servidor | `cerrarMisionCuadrilla(misionId, inputValido)` con mock HTTP `422 Unprocessable Entity` | Lanzar `CierreCuadrillaServiceError(422, msg)` sin encolar en `outbox` ni mutar la misión localmente a `COMPLETADA` | Retorna `{ ok: true, offline: true }`, actualiza la misión a `COMPLETADA` y encola `CERRAR_FAENA` en `outbox` por evaluar solo `400/403/404/409` en vez de `400..499` | ABIERTO | 29/11/2026 00:32 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H68-PWA-04` | Ruptura de paso entero (0.5 → 1.5 → 2.5) en stepper de materiales, arrastre de unidad, silencio con stock 0 y botones rápidos menores a 48px | Usabilidad / Ergonomía Terreno | Componente / CSS | Media | Formulario `CierreMisionCuadrillaCard` editable con catálogo de insumos asignados/inventario | Fila material con `min=0.5, step=1`, cambio de recurso con `unidad: null`, recurso con `cantidadDisponible: 0` e inspección de `.presetBtn` | Paso entero consistente, reset de `unidad` a `recurso?.unidad \|\| ''`, advertencia de stock visible cuando saldo es `0`, `.presetBtn` con `min-height: 48px` y sin fetch de recursos cuando `yaEnviado: true` | Pulsar `-` y `+` produce `0.5 → 1.5 → 2.5`; Backspace snaps a `0.5`; `unidad` previa se arrastra; saldo `0` no alerta; `.presetBtn` mide `40px` y consulta `/api/recursos` incluso cerrada | ABIERTO | 29/11/2026 00:32 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H68-PWA-05` | Advertencias ESLint en EvaluacionReporteCierreCard.tsx tras refactor de primitivas compartidas y omisión del contrato HU-68 en docs/api/contratos-terreno.md | Calidad Estática / Documentación | Linter / Docs | Media | Repositorio `web-app` en rama `feature/H68-cierre-mision-cuadrilla` | Ejecución de `npm run lint` y revisión de `docs/api/contratos-terreno.md` | `npm run lint` con `0 errores / 0 advertencias` y contrato `POST /api/misiones/{id}/cerrar` + `cuadrilla:actualizada` documentados en `docs/api/contratos-terreno.md` | ESLint emite 3 warnings (`Info`, `contadorResumenClase`, `contadorMotivoClase`) en `EvaluacionReporteCierreCard.tsx`; `contratos-terreno.md` no incluye sección HU-68 | ABIERTO | 29/11/2026 00:32 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H68-PWA-01` | Despliegue de la sección 'Gestión Técnica de Faena' y formulario 'Finalizar Misión e Informe Técnico' para Delegado de Cuadrilla en misión EN_CURSO | Funcional / UI (CA-1) | Componente / Integración | Crítica | Sesión `DELEGADO_CUADRILLA` con `unidadActiva: true`, permiso `misiones:terreno:ejecutar` y misión `EN_CURSO` | Renderizado de `CuadrillaMisionDetailPage` con misión `d1000000-0000-4000-8000-000000000002` en estado `EN_CURSO` | Muestra tarjeta `"Faena en Curso"`, acordeón `"Finalizar Misión e Informe Técnico"`, 4 bloques numerados y botón principal `"Finalizar Misión e Informe Técnico"` (`min-height: 52px`) | Todos los bloques y controles se renderizan correctamente en ancho completo móvil | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-02` | Validación Zod de resumen_faenas obligatorio con mínimo de 15 caracteres recortados y límite máximo de 2000 caracteres | Validación / Contrato (CA-2) | Unitario / Zod | Crítica | Esquema `cerrarMisionCuadrillaSchema` en `src/lib/validations/cierreCuadrilla.ts` | `{ resumen_faenas: "   Corto   ", horas_hombre: 4.5, estado_terreno: "FINALIZADO" }` vs resumen de 81 caracteres | Rechaza cadenas `< 15` caracteres tras `.trim()` con mensaje explícito y acepta `>= 15` hasta `2000` caracteres | Validación rechaza `"   Corto   "` (`success: false`) y aprueba texto válido (`success: true`) | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-03` | Validación Zod de horas_hombre positivas (> 0 y <= 1000), 6 estados de terreno y par completo de coordenadas GPS | Validación / Contrato (CA-2) | Unitario / Zod | Alta | Esquema `cerrarMisionCuadrillaSchema` | `horas_hombre: 0`, `1000.5`, `4.5`; 6 valores de `ESTADOS_TERRENO_CUADRILLA`; `latitud: -39.817` sin `longitud` | Rechaza `horas_hombre <= 0` o `> 1000`, acepta los 6 estados incluyendo `REQUIERE_SEGUIMIENTO` y exige par completo `(latitud, longitud)` | 6/6 pruebas unitarias de `cierreCuadrilla.test.ts` aprobadas | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-04` | Validación Zod de materiales_consumidos: UUID válido, cantidad > 0 y prevención de recurso_id duplicados | Validación / Contrato (CA-2) | Unitario / Zod | Alta | Esquemas `materialConsumidoSchema` y `cerrarMisionCuadrillaSchema` | `materiales_consumidos` vacío `[]`, ítem válido con `cantidad: 25`, cantidad `0`, y dos filas con mismo `recurso_id` | Acepta arreglo vacío e ítems válidos; rechaza `cantidad <= 0` y reporta issue sobre la fila duplicada | Rechazo de cantidad `0` y duplicados verificado en `cierreCuadrilla.test.ts` | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-05` | Exclusión de Ficha FIBE / Asistencia Social en interfaz de cierre de cuadrilla e integración de Evidencia Multimedia en Bloque 4 | Regla de Negocio / UI (CA-2) | Componente / Integración | Alta | Formulario `CierreMisionCuadrillaCard` con `puedeAdjuntarEvidencia: true` | Renderizado de `CierreMisionCuadrillaCard` y `ModalConfirmacionCierreCuadrilla` | No renderiza controles ni textos de `"FIBE"` o `"Asistencia Social"`; integra `CargaEvidenciaCard` embebida en bloque 4 y envía `requiere_asistencia_social: false` | Verificado en `CierreMisionCuadrillaCard.test.tsx`, `ModalConfirmacionCierreCuadrilla.test.tsx` y `CuadrillaCierreMision.test.tsx` | APROBADO | 29/11/2026 00:32 | (Pendiente) | refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre |
| `CP-H68-PWA-06` | Modal de confirmación de cierre con resumen completo de faenas, horas, materiales, evidencias y aviso de continuidad del incidente (H86) | Regla de Negocio ICS / UI (CA-1, CA-3) | Componente | Alta | Formulario válido sometido por el operador | `ModalConfirmacionCierreCuadrilla` con `horasHombre: 6.5`, `estadoTerreno: 'FINALIZADO'`, `15 sacos`, `2` adjuntos sincronizados y `1` pendiente | Presenta chip `"Finalizado"`, `"6.5 h"`, desglose de materiales, conteo `3 archivo(s) (2 sincronizado(s), 1 en cola offline)` y nota explícita de que el incidente queda en evaluación del Centro de Mando | Renderizado y disparo de `alConfirmar` verificados en `ModalConfirmacionCierreCuadrilla.test.tsx` | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-07` | Envío online POST /api/misiones/{id}/cerrar (201 Created) con materiales consumidos, filtrado de adjuntos local-* y actualización de caché local | Funcional / Integración (CA-3) | Servicio / API Client | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y catálogo local `recursos_inventario` precargado | `cerrarMisionCuadrilla` con `materiales_consumidos: [{ recurso_id, cantidad: 20, unidad: 'sacos' }]` y `adjunto_ids: [uuid, 'local-temp-123']` | Invoca `apiClient.POST('/api/misiones/{id}/cerrar')` excluyendo `local-temp-123`, actualiza `mision.estado = 'COMPLETADA'`, `estadoCuadrilla = 'DISPONIBLE'`, actualiza saldos en `recursos_inventario` y no encola en `outbox` | Retornó `ok: true, offline: false`, `estado: 'COMPLETADA'`, `estadoCuadrilla: 'DISPONIBLE'`, actualizó IndexedDB y no llamó `encolarAccionOutbox` | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-08` | Envío online POST /api/misiones/{id}/cerrar sin materiales consumidos (materiales_consumidos: []) y redirección con toast a /cuadrilla/misiones | Funcional / Integración (CA-2, CA-3) | Componente / Integración | Crítica | Delegado de cuadrilla en misión `EN_CURSO` sin filas de materiales agregadas | Flujo completo en `CuadrillaMisionDetailPage`: resumen válido → submit → confirmar modal | Ejecuta `cerrarMisionCuadrilla`, actualiza pendientes (`actualizarPendientes`), dispara toast y navega a `/cuadrilla/misiones` | Verificado en `CuadrillaCierreMision.test.tsx` (`mockPush('/cuadrilla/misiones')`) | APROBADO | 29/11/2026 00:32 | (Pendiente) | test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68) |
| `CP-H68-PWA-09` | Restricción RBAC en interfaz: ocultamiento de 'Gestión Técnica de Faena' sin permiso misiones:terreno:ejecutar y respaldo para reportes:crear | Seguridad / RBAC (CA-5) | Componente / Integración | Crítica | Sesión `DELEGADO_CUADRILLA` con `tienePermiso('misiones:terreno:ejecutar') === false` | Renderizado de `CuadrillaMisionDetailPage` sin permisos y con solo `reportes:crear` | Oculta completamente `"Gestión Técnica de Faena"` cuando falta `misiones:terreno:ejecutar`; si posee `reportes:crear`, mantiene accesible `CargaEvidenciaCard` standalone | Ambos escenarios verificados en `CuadrillaCierreMision.test.tsx` | APROBADO | 29/11/2026 00:32 | (Pendiente) | refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre |
| `CP-H68-PWA-10` | Rechazo controlado en flujo online ante errores cliente 400, 401, 403, 404 y 409 sin encolar en outbox | Seguridad / Manejo de Errores (CA-5) | Servicio | Crítica | Dispositivo online recibiendo `401`/`403`/`409` desde `POST /api/misiones/{id}/cerrar` | `cerrarMisionCuadrilla` con respuesta mock `409 Conflict` (`"Stock insuficiente para el recurso."`) | Lanza `CierreCuadrillaServiceError`, invoca `handleUnauthorizedSession()` en `401`, refresca `obtenerDetalleMision` en `409` y nunca encola en `outbox` | Arroja `CierreCuadrillaServiceError` y `encolarAccionOutbox` no es invocado | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-11` | Encolado optimista offline (CERRAR_FAENA) en IndexedDB preservando metadato _adjuntosPendientesLocalIds y estado COMPLETADA pendiente | Offline-First / Persistencia | Servicio / IndexedDB | Crítica | Dispositivo sin conexión (`navigator.onLine = false`) con evidencia pendiente `local-evidencia-1` | `cerrarMisionCuadrilla(misionId, inputValido, misionMock, ['local-evidencia-1'])` | Persiste `MisionLocal` con `estado: 'COMPLETADA'` y `sincronizacionPendiente: true`, y encola `{ tipo: 'CERRAR_FAENA', url: '/api/misiones/{id}/cerrar', metodo: 'POST' }` | Verificado en `cierreCuadrillaService.test.ts` (`res.offline === true`, `encolarAccionOutbox` invocado) | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-12` | Protección del estado optimista COMPLETADA en sincronizarMisiones y obtenerDetalleMision mientras exista sincronizacionPendiente | Offline-First / Consistencia | Servicio | Alta | Misión cerrada offline (`estado: 'COMPLETADA'`, `sincronizacionPendiente: true`) mientras el servidor aún devuelve `EN_CURSO` | Inspección de `mantenerOptimista` en `misionesService.ts` líneas 230–237 y 335–342 | Preserva `estado: 'COMPLETADA'`, `sincronizacionPendiente: true` y `datosAdicionales` locales hasta drenar la cola `outbox` | Condición `previa.estado === 'COMPLETADA' && (estadoRemoto === 'EN_CURSO' \|\| 'EN_TERRENO' \|\| 'DESPACHADA')` verificada y pruebas `misionesService.test.ts` (17/17) en verde | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-13` | Combinación de catálogo de recursos consumibles priorizando cuadrillaRecursos sobre GET /api/recursos y degradación offline | Funcional / Offline-First (CA-2) | Servicio | Media | Misión con `cuadrillaRecursos` (1 grupal + 1 individual) y respuesta `GET /api/recursos?limit=100&esIndividual=false` | `obtenerRecursosDisponiblesCuadrilla(misionMock)` | Prioriza recursos asignados a la cuadrilla (`asignadoACuadrilla: true`), agrega consumibles del inventario sin duplicar, filtra individuales y degrada a caché `recursos_inventario` ante fallo o `403` | Verificado en `cierreCuadrillaService.test.ts` (2 recursos combinados, primero `asignadoACuadrilla: true`) | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-14` | Visualización en modo solo lectura del Informe Técnico Final de Cuadrilla (REPORTE_CUADRILLA) para misiones ya completadas | Funcional / UI | Componente / Servicio | Alta | Misión en estado `COMPLETADA` con `reportesTerreno` de tipo `REPORTE_CUADRILLA` | `obtenerReporteCierreCuadrillaMision` y renderizado de `CierreMisionCuadrillaCard` en misión `COMPLETADA` | Extrae `resumenTecnico`, `horasHombre`, `estadoTerreno`, `materialesConsumidos` y `evaluador`, desplegando `resumen-cierre-cuadrilla` en solo lectura sin formulario editable | Verificado en `CierreMisionCuadrillaCard.test.tsx` y `cierreCuadrillaService.test.ts` | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-15` | Suscripción WebSocket al evento cuadrilla:actualizada junto a mision:actualizada e incidente:actualizado con limpieza en unmount | Tiempo Real / WebSocket (CA-4) | Hook | Alta | Usuario `DELEGADO_CUADRILLA` autenticado con `unidadId` en `useTerrenoSocket` | Revisión de `useTerrenoSocket.ts` y ejecución de `useTerrenoSocket.test.ts` | Se une a sala `cuadrilla:{unidadId}`, escucha `cuadrilla:actualizada`, `mision:actualizada` e `incidente:actualizado` despachando `sgrai:mision-sincronizada`, y ejecuta `socket.off` al desmontar | Listeners registrados y limpiados correctamente; `useTerrenoSocket.test.ts` (4/4) aprobado | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-16` | Protección perimetral en Next.js Proxy para /terreno/cuadrilla/misiones/{id} sin cookie de autenticación y renderizado SSR con cookie | Seguridad / Perímetro | Middleware Proxy / HTTP | Alta | Build standalone ejecutando en puerto local (`3099`) | `GET /terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002` sin cookie y con `Cookie: sgrai_auth_token=jwt-qa-mock` | Sin cookie retorna `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...`; con cookie retorna `200 OK` aplicando `layout_mainAnchoCompleto` | Respuestas reales `HTTP/1.1 307 Temporary Redirect` y `HTTP/1.1 200 OK` verificadas vía `curl` | APROBADO | 29/11/2026 00:32 | (Pendiente) | refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla |
| `CP-H68-PWA-17` | Tipado estricto derivado del contrato OpenAPI en src/types/api-generated.d.ts y src/types/offline.ts sin uso de any | Contrato OpenAPI / Tipado | Tipos TypeScript | Alta | Esquema generado `src/types/api-generated.d.ts` y `npx tsc --noEmit` | Revisión de `CerrarMisionCuadrillaPayload`, `CerrarMisionCuadrillaResponseData` y escaneo de `any` en diff | Tipos de request/response derivados directamente de `paths['/api/misiones/{id}/cerrar']['post']`; `0` usos de `any` y `0` errores de TypeScript | `tsc --noEmit` con código `0` y `0` ocurrencias de `any` en el diff de la rama | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-18` | Cumplimiento de diseño plano institucional (Flat UI): border-radius 0px, cero emojis, iconografía lucide-react, Noto Sans y etiquetas en lenguaje natural | Usabilidad / Diseño Terreno | UI / CSS | Media | Hojas CSS y componentes TSX de la rama `feature/H68-cierre-mision-cuadrilla` | Escaneo de emojis, `border-radius`, `box-shadow`, `linear-gradient` y verificación de `ETIQUETAS_ESTADO_TERRENO['REQUIERE_SEGUIMIENTO']` | Cero emojis, `border-radius: var(--radius-none, 0px)`, sin sombras ni degradados, etiquetas legibles (`Requiere seguimiento`) y variante semántica `obtenerVarianteChipEstadoTerreno` | `0` emojis, `border-radius` estrictamente a `0px` y etiquetas completas verificadas | APROBADO | 29/11/2026 00:32 | (Pendiente) | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-19` | Verificación de manual de usuario H68-cierre-mision-cuadrilla.md con secciones obligatorias de comportamiento sin conexión y permisos de hardware | Documentación | Manual de Usuario | Media | Archivo `docs/manuals/H68-cierre-mision-cuadrilla.md` | Revisión estructural del manual de usuario de HU-68 | Incluye propósito, permisos RBAC (`misiones:terreno:ejecutar`, `recursos:leer`, `reportes:crear`), paso a paso, comportamiento sin conexión (Offline-First) y permisos de GPS/cámara/almacenamiento | Manual completo y alineado con la implementación final (4 bloques sin Ficha FIBE) | APROBADO | 29/11/2026 00:32 | (Pendiente) | docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68) |
| `CP-H68-PWA-20` | Ejecución de suites automatizadas HU-68 (5 archivos), suite global Vitest (62 archivos) y compilación de producción Next.js Webpack | Automatización / Build | Unit / Component / Build | Alta | Repositorio `web-app` con dependencias instaladas | `npm test`, suite focalizada HU-68 y `npm run build` | 16/16 pruebas focalizadas HU-68, 287/287 pruebas globales y compilación `next build --webpack` sin errores | 16/16 pruebas HU-68, 287/287 pruebas globales (62 suites) y `npm run build` exitosos (código `0`) | APROBADO | 29/11/2026 00:32 | (Pendiente) | test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68) |

---

## 4. Bloque TSV para Hoja de Cálculo

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H68-PWA-01	Clasificación errónea de 409 Conflict (/EN_CURSO/i) para CERRAR_FAENA y estado fantasma COMPLETADA tras rechazo en sincronización offline	Offline-First / Regla ICS	Hook / Servicio / IndexedDB	Crítica	Misión EN_CURSO cerrada offline (outbox: CERRAR_FAENA) con conflicto remoto 409 (EN_CURSO o stock insuficiente)	POST /api/misiones/{id}/cerrar en drenado offline retornando 409 ("La misión no se encuentra en estado EN_CURSO" o "Stock insuficiente")	Limitar idempotencia /EN_CURSO/i a ACEPTAR_MISION; en fallo terminal de CERRAR_FAENA, purgar reporteCuadrilla/reporteCuadrillaEnviado de IndexedDB y localStorage, reconciliar con servidor y notificar al operador	409 con "EN_CURSO" omite reconciliación dejando sincronizacionPendiente: true; 409 terminal retiene reporteCuadrilla en localStorage bloqueando el formulario en modo solo lectura "Completado" sin alerta	ABIERTO	29/11/2026 00:32	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H68-PWA-02	Pérdida silenciosa de evidencia multimedia en cola offline cuando SUBIR_EVIDENCIA falla antes de CERRAR_FAENA y reconciliación incompleta de reportesTerreno e inventario	Offline-First / Integración H43	Hook / IndexedDB	Alta	Evidencia (SUBIR_EVIDENCIA) y cierre (CERRAR_FAENA con _adjuntosPendientesLocalIds) encolados offline	POST /api/evidencia/adjuntos retorna 503, seguido de POST /api/misiones/{id}/cerrar retornando 201 en el mismo ciclo sincronizar()	Diferir CERRAR_FAENA si su evidencia previa falló transitoriamente; al recibir 201, actualizar reportesTerreno y catalogos['recursos_inventario'] con cobertura en useConnectivity.test.ts	CERRAR_FAENA se ejecuta sin esperar la evidencia y cierra la misión sin adjuntos; en éxito diferido no actualiza reportesTerreno ni recursos_inventario; 0 tests de CERRAR_FAENA en useConnectivity.test.ts	ABIERTO	29/11/2026 00:32	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H68-PWA-03	Falso éxito offline y encolado en outbox ante respuestas cliente 4xx no listadas (422 Unprocessable Entity) en cerrarMisionCuadrilla	Manejo de Errores / Contrato HTTP	Servicio	Alta	Dispositivo online (navigator.onLine = true) enviando cierre de misión con respuesta 422 del servidor	cerrarMisionCuadrilla(misionId, inputValido) con mock HTTP 422 Unprocessable Entity	Lanzar CierreCuadrillaServiceError(422, msg) sin encolar en outbox ni mutar la misión localmente a COMPLETADA	Retorna { ok: true, offline: true }, actualiza la misión a COMPLETADA y encola CERRAR_FAENA en outbox por evaluar solo 400/403/404/409 en vez de 400..499	ABIERTO	29/11/2026 00:32	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H68-PWA-04	Ruptura de paso entero (0.5 -> 1.5 -> 2.5) en stepper de materiales, arrastre de unidad, silencio con stock 0 y botones rápidos menores a 48px	Usabilidad / Ergonomía Terreno	Componente / CSS	Media	Formulario CierreMisionCuadrillaCard editable con catálogo de insumos asignados/inventario	Fila material con min=0.5, step=1, cambio de recurso con unidad: null, recurso con cantidadDisponible: 0 e inspección de .presetBtn	Paso entero consistente, reset de unidad a recurso?.unidad || '', advertencia de stock visible cuando saldo es 0, .presetBtn con min-height: 48px y sin fetch de recursos cuando yaEnviado: true	Pulsar - y + produce 0.5 -> 1.5 -> 2.5; Backspace snaps a 0.5; unidad previa se arrastra; saldo 0 no alerta; .presetBtn mide 40px y consulta /api/recursos incluso cerrada	ABIERTO	29/11/2026 00:32	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H68-PWA-05	Advertencias ESLint en EvaluacionReporteCierreCard.tsx tras refactor de primitivas compartidas y omisión del contrato HU-68 en docs/api/contratos-terreno.md	Calidad Estática / Documentación	Linter / Docs	Media	Repositorio web-app en rama feature/H68-cierre-mision-cuadrilla	Ejecución de npm run lint y revisión de docs/api/contratos-terreno.md	npm run lint con 0 errores / 0 advertencias y contrato POST /api/misiones/{id}/cerrar + cuadrilla:actualizada documentados en docs/api/contratos-terreno.md	ESLint emite 3 warnings (Info, contadorResumenClase, contadorMotivoClase) en EvaluacionReporteCierreCard.tsx; contratos-terreno.md no incluye sección HU-68	ABIERTO	29/11/2026 00:32	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H68-PWA-01	Despliegue de la sección 'Gestión Técnica de Faena' y formulario 'Finalizar Misión e Informe Técnico' para Delegado de Cuadrilla en misión EN_CURSO	Funcional / UI (CA-1)	Componente / Integración	Crítica	Sesión DELEGADO_CUADRILLA con unidadActiva: true, permiso misiones:terreno:ejecutar y misión EN_CURSO	Renderizado de CuadrillaMisionDetailPage con misión d1000000-0000-4000-8000-000000000002 en estado EN_CURSO	Muestra tarjeta "Faena en Curso", acordeón "Finalizar Misión e Informe Técnico", 4 bloques numerados y botón principal "Finalizar Misión e Informe Técnico" (min-height: 52px)	Todos los bloques y controles se renderizan correctamente en ancho completo móvil	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-02	Validación Zod de resumen_faenas obligatorio con mínimo de 15 caracteres recortados y límite máximo de 2000 caracteres	Validación / Contrato (CA-2)	Unitario / Zod	Crítica	Esquema cerrarMisionCuadrillaSchema en src/lib/validations/cierreCuadrilla.ts	{ resumen_faenas: "   Corto   ", horas_hombre: 4.5, estado_terreno: "FINALIZADO" } vs resumen de 81 caracteres	Rechaza cadenas < 15 caracteres tras .trim() con mensaje explícito y acepta >= 15 hasta 2000 caracteres	Validación rechaza "   Corto   " (success: false) y aprueba texto válido (success: true)	APROBADO	29/11/2026 00:32	(Pendiente)	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-03	Validación Zod de horas_hombre positivas (> 0 y <= 1000), 6 estados de terreno y par completo de coordenadas GPS	Validación / Contrato (CA-2)	Unitario / Zod	Alta	Esquema cerrarMisionCuadrillaSchema	horas_hombre: 0, 1000.5, 4.5; 6 valores de ESTADOS_TERRENO_CUADRILLA; latitud: -39.817 sin longitud	Rechaza horas_hombre <= 0 o > 1000, acepta los 6 estados incluyendo REQUIERE_SEGUIMIENTO y exige par completo (latitud, longitud)	6/6 pruebas unitarias de cierreCuadrilla.test.ts aprobadas	APROBADO	29/11/2026 00:32	(Pendiente)	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-04	Validación Zod de materiales_consumidos: UUID válido, cantidad > 0 y prevención de recurso_id duplicados	Validación / Contrato (CA-2)	Unitario / Zod	Alta	Esquemas materialConsumidoSchema y cerrarMisionCuadrillaSchema	materiales_consumidos vacío [], ítem válido con cantidad: 25, cantidad 0, y dos filas con mismo recurso_id	Acepta arreglo vacío e ítems válidos; rechaza cantidad <= 0 y reporta issue sobre la fila duplicada	Rechazo de cantidad 0 y duplicados verificado en cierreCuadrilla.test.ts	APROBADO	29/11/2026 00:32	(Pendiente)	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-05	Exclusión de Ficha FIBE / Asistencia Social en interfaz de cierre de cuadrilla e integración de Evidencia Multimedia en Bloque 4	Regla de Negocio / UI (CA-2)	Componente / Integración	Alta	Formulario CierreMisionCuadrillaCard con puedeAdjuntarEvidencia: true	Renderizado de CierreMisionCuadrillaCard y ModalConfirmacionCierreCuadrilla	No renderiza controles ni textos de "FIBE" o "Asistencia Social"; integra CargaEvidenciaCard embebida en bloque 4 y envía requiere_asistencia_social: false	Verificado en CierreMisionCuadrillaCard.test.tsx, ModalConfirmacionCierreCuadrilla.test.tsx y CuadrillaCierreMision.test.tsx	APROBADO	29/11/2026 00:32	(Pendiente)	refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre
CP-H68-PWA-06	Modal de confirmación de cierre con resumen completo de faenas, horas, materiales, evidencias y aviso de continuidad del incidente (H86)	Regla de Negocio ICS / UI (CA-1, CA-3)	Componente	Alta	Formulario válido sometido por el operador	ModalConfirmacionCierreCuadrilla con horasHombre: 6.5, estadoTerreno: 'FINALIZADO', 15 sacos, 2 adjuntos sincronizados y 1 pendiente	Presenta chip "Finalizado", "6.5 h", desglose de materiales, conteo 3 archivo(s) (2 sincronizado(s), 1 en cola offline) y nota explícita de que el incidente queda en evaluación del Centro de Mando	Renderizado y disparo de alConfirmar verificados en ModalConfirmacionCierreCuadrilla.test.tsx	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-07	Envío online POST /api/misiones/{id}/cerrar (201 Created) con materiales consumidos, filtrado de adjuntos local-* y actualización de caché local	Funcional / Integración (CA-3)	Servicio / API Client	Crítica	navigator.onLine = true, misión EN_CURSO y catálogo local recursos_inventario precargado	cerrarMisionCuadrilla con materiales_consumidos: [{ recurso_id, cantidad: 20, unidad: 'sacos' }] y adjunto_ids: [uuid, 'local-temp-123']	Invoca apiClient.POST('/api/misiones/{id}/cerrar') excluyendo local-temp-123, actualiza mision.estado = 'COMPLETADA', estadoCuadrilla = 'DISPONIBLE', actualiza saldos en recursos_inventario y no encola en outbox	Retornó ok: true, offline: false, estado: 'COMPLETADA', estadoCuadrilla: 'DISPONIBLE', actualizó IndexedDB y no llamó encolarAccionOutbox	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-08	Envío online POST /api/misiones/{id}/cerrar sin materiales consumidos (materiales_consumidos: []) y redirección con toast a /cuadrilla/misiones	Funcional / Integración (CA-2, CA-3)	Componente / Integración	Crítica	Delegado de cuadrilla en misión EN_CURSO sin filas de materiales agregadas	Flujo completo en CuadrillaMisionDetailPage: resumen válido -> submit -> confirmar modal	Ejecuta cerrarMisionCuadrilla, actualiza pendientes (actualizarPendientes), dispara toast y navega a /cuadrilla/misiones	Verificado en CuadrillaCierreMision.test.tsx (mockPush('/cuadrilla/misiones'))	APROBADO	29/11/2026 00:32	(Pendiente)	test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68)
CP-H68-PWA-09	Restricción RBAC en interfaz: ocultamiento de 'Gestión Técnica de Faena' sin permiso misiones:terreno:ejecutar y respaldo para reportes:crear	Seguridad / RBAC (CA-5)	Componente / Integración	Crítica	Sesión DELEGADO_CUADRILLA con tienePermiso('misiones:terreno:ejecutar') === false	Renderizado de CuadrillaMisionDetailPage sin permisos y con solo reportes:crear	Oculta completamente "Gestión Técnica de Faena" cuando falta misiones:terreno:ejecutar; si posee reportes:crear, mantiene accesible CargaEvidenciaCard standalone	Ambos escenarios verificados en CuadrillaCierreMision.test.tsx	APROBADO	29/11/2026 00:32	(Pendiente)	refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre
CP-H68-PWA-10	Rechazo controlado en flujo online ante errores cliente 400, 401, 403, 404 y 409 sin encolar en outbox	Seguridad / Manejo de Errores (CA-5)	Servicio	Crítica	Dispositivo online recibiendo 401/403/409 desde POST /api/misiones/{id}/cerrar	cerrarMisionCuadrilla con respuesta mock 409 Conflict ("Stock insuficiente para el recurso.")	Lanza CierreCuadrillaServiceError, invoca handleUnauthorizedSession() en 401, refresca obtenerDetalleMision en 409 y nunca encola en outbox	Arroja CierreCuadrillaServiceError y encolarAccionOutbox no es invocado	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-11	Encolado optimista offline (CERRAR_FAENA) en IndexedDB preservando metadato _adjuntosPendientesLocalIds y estado COMPLETADA pendiente	Offline-First / Persistencia	Servicio / IndexedDB	Crítica	Dispositivo sin conexión (navigator.onLine = false) con evidencia pendiente local-evidencia-1	cerrarMisionCuadrilla(misionId, inputValido, misionMock, ['local-evidencia-1'])	Persiste MisionLocal con estado: 'COMPLETADA' y sincronizacionPendiente: true, y encola { tipo: 'CERRAR_FAENA', url: '/api/misiones/{id}/cerrar', metodo: 'POST' }	Verificado en cierreCuadrillaService.test.ts (res.offline === true, encolarAccionOutbox invocado)	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-12	Protección del estado optimista COMPLETADA en sincronizarMisiones y obtenerDetalleMision mientras exista sincronizacionPendiente	Offline-First / Consistencia	Servicio	Alta	Misión cerrada offline (estado: 'COMPLETADA', sincronizacionPendiente: true) mientras el servidor aún devuelve EN_CURSO	Inspección de mantenerOptimista en misionesService.ts líneas 230-237 y 335-342	Preserva estado: 'COMPLETADA', sincronizacionPendiente: true y datosAdicionales locales hasta drenar la cola outbox	Condición previa.estado === 'COMPLETADA' && (estadoRemoto === 'EN_CURSO' || 'EN_TERRENO' || 'DESPACHADA') verificada y pruebas misionesService.test.ts (17/17) en verde	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-13	Combinación de catálogo de recursos consumibles priorizando cuadrillaRecursos sobre GET /api/recursos y degradación offline	Funcional / Offline-First (CA-2)	Servicio	Media	Misión con cuadrillaRecursos (1 grupal + 1 individual) y respuesta GET /api/recursos?limit=100&esIndividual=false	obtenerRecursosDisponiblesCuadrilla(misionMock)	Prioriza recursos asignados a la cuadrilla (asignadoACuadrilla: true), agrega consumibles del inventario sin duplicar, filtra individuales y degrada a caché recursos_inventario ante fallo o 403	Verificado en cierreCuadrillaService.test.ts (2 recursos combinados, primero asignadoACuadrilla: true)	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-14	Visualización en modo solo lectura del Informe Técnico Final de Cuadrilla (REPORTE_CUADRILLA) para misiones ya completadas	Funcional / UI	Componente / Servicio	Alta	Misión en estado COMPLETADA con reportesTerreno de tipo REPORTE_CUADRILLA	obtenerReporteCierreCuadrillaMision y renderizado de CierreMisionCuadrillaCard en misión COMPLETADA	Extrae resumenTecnico, horasHombre, estadoTerreno, materialesConsumidos y evaluador, desplegando resumen-cierre-cuadrilla en solo lectura sin formulario editable	Verificado en CierreMisionCuadrillaCard.test.tsx y cierreCuadrillaService.test.ts	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-15	Suscripción WebSocket al evento cuadrilla:actualizada junto a mision:actualizada e incidente:actualizado con limpieza en unmount	Tiempo Real / WebSocket (CA-4)	Hook	Alta	Usuario DELEGADO_CUADRILLA autenticado con unidadId en useTerrenoSocket	Revisión de useTerrenoSocket.ts y ejecución de useTerrenoSocket.test.ts	Se une a sala cuadrilla:{unidadId}, escucha cuadrilla:actualizada, mision:actualizada e incidente:actualizado despachando sgrai:mision-sincronizada, y ejecuta socket.off al desmontar	Listeners registrados y limpiados correctamente; useTerrenoSocket.test.ts (4/4) aprobado	APROBADO	29/11/2026 00:32	(Pendiente)	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-16	Protección perimetral en Next.js Proxy para /terreno/cuadrilla/misiones/{id} sin cookie de autenticación y renderizado SSR con cookie	Seguridad / Perímetro	Middleware Proxy / HTTP	Alta	Build standalone ejecutando en puerto local (3099)	GET /terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002 sin cookie y con Cookie: sgrai_auth_token=jwt-qa-mock	Sin cookie retorna 307 Temporary Redirect hacia /terreno/login?returnUrl=...; con cookie retorna 200 OK aplicando layout_mainAnchoCompleto	Respuestas reales HTTP/1.1 307 Temporary Redirect y HTTP/1.1 200 OK verificadas vía curl	APROBADO	29/11/2026 00:32	(Pendiente)	refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla
CP-H68-PWA-17	Tipado estricto derivado del contrato OpenAPI en src/types/api-generated.d.ts y src/types/offline.ts sin uso de any	Contrato OpenAPI / Tipado	Tipos TypeScript	Alta	Esquema generado src/types/api-generated.d.ts y npx tsc --noEmit	Revisión de CerrarMisionCuadrillaPayload, CerrarMisionCuadrillaResponseData y escaneo de any en diff	Tipos de request/response derivados directamente de paths['/api/misiones/{id}/cerrar']['post']; 0 usos de any y 0 errores de TypeScript	tsc --noEmit con código 0 y 0 ocurrencias de any en el diff de la rama	APROBADO	29/11/2026 00:32	(Pendiente)	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-18	Cumplimiento de diseño plano institucional (Flat UI): border-radius 0px, cero emojis, iconografía lucide-react, Noto Sans y etiquetas en lenguaje natural	Usabilidad / Diseño Terreno	UI / CSS	Media	Hojas CSS y componentes TSX de la rama feature/H68-cierre-mision-cuadrilla	Escaneo de emojis, border-radius, box-shadow, linear-gradient y verificación de ETIQUETAS_ESTADO_TERRENO['REQUIERE_SEGUIMIENTO']	Cero emojis, border-radius: var(--radius-none, 0px), sin sombras ni degradados, etiquetas legibles (Requiere seguimiento) y variante semántica obtenerVarianteChipEstadoTerreno	0 emojis, border-radius estrictamente a 0px y etiquetas completas verificadas	APROBADO	29/11/2026 00:32	(Pendiente)	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-19	Verificación de manual de usuario H68-cierre-mision-cuadrilla.md con secciones obligatorias de comportamiento sin conexión y permisos de hardware	Documentación	Manual de Usuario	Media	Archivo docs/manuals/H68-cierre-mision-cuadrilla.md	Revisión estructural del manual de usuario de HU-68	Incluye propósito, permisos RBAC (misiones:terreno:ejecutar, recursos:leer, reportes:crear), paso a paso, comportamiento sin conexión (Offline-First) y permisos de GPS/cámara/almacenamiento	Manual completo y alineado con la implementación final (4 bloques sin Ficha FIBE)	APROBADO	29/11/2026 00:32	(Pendiente)	docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68)
CP-H68-PWA-20	Ejecución de suites automatizadas HU-68 (5 archivos), suite global Vitest (62 archivos) y compilación de producción Next.js Webpack	Automatización / Build	Unit / Component / Build	Alta	Repositorio web-app con dependencias instaladas	npm test, suite focalizada HU-68 y npm run build	16/16 pruebas focalizadas HU-68, 287/287 pruebas globales y compilación next build --webpack sin errores	16/16 pruebas HU-68, 287/287 pruebas globales (62 suites) y npm run build exitosos (código 0)	APROBADO	29/11/2026 00:32	(Pendiente)	test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencias Replicables

### 5.1 Ejecución de Pruebas Automatizadas (Vitest y React Testing Library)

#### 5.1.1 Suite Focalizada de HU-68 (5 archivos / 16 pruebas)
```bash
npm test -- --run \
  "src/lib/validations/__tests__/cierreCuadrilla.test.ts" \
  "src/services/__tests__/cierreCuadrillaService.test.ts" \
  "src/components/misiones/__tests__/CierreMisionCuadrillaCard.test.tsx" \
  "src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx" \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx"
```

**Salida de Consola Obtenida:**
```text
 RUN  v3.2.7 /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app

 ✓ src/lib/validations/__tests__/cierreCuadrilla.test.ts (6 tests) 84ms
 ✓ src/services/__tests__/cierreCuadrillaService.test.ts (4 tests) 98ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx (1 test) 550ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx (3 tests) 1246ms
 ✓ src/components/misiones/__tests__/CierreMisionCuadrillaCard.test.tsx (2 tests) 1868ms

 Test Files  5 passed (5)
      Tests  16 passed (16)
   Start at  00:29:49
   Duration  8.39s
```

#### 5.1.2 Ejecución Selectiva por Caso (`-t`)
```bash
npm test -- -t "cierreCuadrillaSchema"
npm test -- -t "cierreCuadrillaService"
npm test -- -t "CierreMisionCuadrillaCard"
npm test -- -t "Cierre de Misión e Informe Técnico"
```

#### 5.1.3 Suite Global del Repositorio PWA
```bash
npm test -- --run
```

**Salida de Consola Obtenida:**
```text
 Test Files  62 passed (62)
      Tests  287 passed (287)
   Start at  00:27:27
   Duration  12.73s
```

---

### 5.2 Análisis Estático (ESLint, TypeScript) y Build de Producción

#### 5.2.1 ESLint (`BUG-H68-PWA-05`)
```bash
npm run lint
```

**Salida de Consola Obtenida:**
```text
/home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/components/misiones/EvaluacionReporteCierreCard.tsx
   12:3  warning  'Info' is defined but never used                           @typescript-eslint/no-unused-vars
  237:9  warning  'contadorResumenClase' is assigned a value but never used  @typescript-eslint/no-unused-vars
  244:9  warning  'contadorMotivoClase' is assigned a value but never used   @typescript-eslint/no-unused-vars

✖ 3 problems (0 errors, 3 warnings)
```

#### 5.2.2 Comprobación de Tipos TypeScript
```bash
npx tsc --noEmit
```
*(Código de salida: `0`. Cero errores de compilación).*

#### 5.2.3 Compilación de Producción Next.js (Webpack)
```bash
npm run build
```

**Salida de Consola Obtenida:**
```text
▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 9.4s
✓ Finished TypeScript in 15.9s
✓ Generating static pages using 11 workers (8/8) in 3.0s
✓ Finalizing page optimization in 20.6s

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /cuadrilla/misiones
├ ƒ /cuadrilla/misiones/[id]
├ ○ /login
├ ○ /manifest.webmanifest
├ ○ /patrulla/misiones
├ ƒ /patrulla/misiones/[id]
└ ○ /perfil

ƒ Proxy (Middleware)
```

---

### 5.3 Pruebas Replicables de Perímetro HTTP y Contrato OpenAPI (`cURL`)

#### Caso 1: Protección Perimetral sin Cookie de Sesión (`307 Temporary Redirect` — `CP-H68-PWA-16`)
```bash
curl -s -i "http://127.0.0.1:3099/terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002"
```

**Respuesta HTTP Obtenida:**
```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Fd1000000-0000-4000-8000-000000000002
Date: Sun, 29 Nov 2026 03:31:20 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 2: Renderizado SSR de Ficha de Cuadrilla con Cookie Autenticada (`200 OK` — `CP-H68-PWA-16`)
```bash
curl -s -i -H "Cookie: sgrai_auth_token=jwt-qa-mock" \
  "http://127.0.0.1:3099/terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002" | head -n 10
```

**Respuesta HTTP Obtenida:**
```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
Link: </terreno/_next/static/media/1755441e3a2fa970-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2"
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Sun, 29 Nov 2026 03:31:20 GMT
```
*(El documento HTML confirma `class="layout_main__Os95_ layout_mainAnchoCompleto___JwT_"` para la ruta dinámica `/cuadrilla/misiones/[id]`).*

#### Caso 3: Contrato Canónico Consumido por `cierreCuadrillaService.ts` contra `POST /api/misiones/{id}/cerrar` (`CP-H68-PWA-07`)
*Referencia de integración contra `sgrai-api` (`http://localhost:4001`, derivado de `src/types/api-generated.d.ts` líneas 9158–9246 y 12731–12990):*

```bash
curl -s -i -X POST "http://localhost:4001/api/misiones/d1000000-0000-4000-8000-000000000002/cerrar" \
  -H "Authorization: Bearer <JWT_DELEGADO_CUADRILLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "resumen_faenas": "Desagüe completo de sumideros en Av. Alemania y contención con sacos de arena.",
    "horas_hombre": 6,
    "estado_terreno": "FINALIZADO",
    "materiales_consumidos": [
      {
        "recurso_id": "e1000000-0000-4000-8000-000000000004",
        "cantidad": 20,
        "unidad": "sacos",
        "observacion": "Contención perimetral en acceso norte"
      }
    ],
    "requiere_apoyo_adicional": false,
    "requiere_asistencia_social": false,
    "adjunto_ids": ["a0000000-0000-4000-8000-000000000001"],
    "latitud": -39.817,
    "longitud": -73.242
  }'
```

**Estructura de Respuesta Esperada (`HTTP 201 Created`, validada en `cierreCuadrillaService.test.ts`):**
```json
{
  "message": "Misión cerrada exitosamente.",
  "data": {
    "reporteTerreno": {
      "id": "f0000000-0000-4000-8000-000000000099",
      "misionId": "d1000000-0000-4000-8000-000000000002",
      "tipoReporte": "REPORTE_CUADRILLA",
      "estadoTerreno": "FINALIZADO",
      "horasHombre": 6,
      "materialesConsumidos": [
        {
          "recursoId": "e1000000-0000-4000-8000-000000000004",
          "nombre": "Sacos de Arena de Contención Fluvial",
          "cantidad": 20,
          "unidad": "sacos"
        }
      ],
      "creadoEn": "2026-11-18T12:00:00.000Z"
    },
    "mision": {
      "id": "d1000000-0000-4000-8000-000000000002",
      "estado": "COMPLETADA",
      "fechaCierre": "2026-11-18T12:00:00.000Z",
      "actualizadoEn": "2026-11-18T12:00:00.000Z"
    },
    "cuadrilla": {
      "id": "c1000000-0000-4000-8000-000000000001",
      "estado": "DISPONIBLE"
    },
    "incidente": {
      "id": "a1000000-0000-4000-8000-000000000004",
      "estado": "EN_ATENCION"
    },
    "recursosActualizados": [
      {
        "id": "e1000000-0000-4000-8000-000000000004",
        "nombre": "Sacos de Arena de Contención Fluvial",
        "cantidadConsumida": 20,
        "cantidadInventarioAnterior": 250,
        "cantidadInventarioActual": 230,
        "cantidadEnUsoActual": 30,
        "estado": "DISPONIBLE"
      }
    ]
  }
}
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (CA) | Casos de Prueba Asociados | Estado en Auditoría (`sgrai-pwa`) | Observaciones Técnicas |
|---|---|:---:|---|
| **CA-1:** La PWA debe proveer una interfaz accesible para el Delegado de Cuadrilla con la opción `'Finalizar Misión e Informe Técnico'`. | `CP-H68-PWA-01`, `CP-H68-PWA-06`, `CP-H68-PWA-14`, `CP-H68-PWA-18`, `BUG-H68-PWA-04` | 🟡 **PARCIAL** | Acordeón y botón principal accesibles en misiones `EN_CURSO`; pendiente corregir ergonomía táctil (`40px` en `.presetBtn`) y defectos del stepper/selector (`BUG-H68-PWA-04`). |
| **CA-2:** El formulario debe capturar: Resumen de faenas ejecutadas (`resumen_faenas`, obligatorio, mín. 15 caracteres), Listado de materiales consumidos con desglose de cantidades, Horas hombre invertidas y evaluación del estado final del terreno. | `CP-H68-PWA-02`, `CP-H68-PWA-03`, `CP-H68-PWA-04`, `CP-H68-PWA-05`, `CP-H68-PWA-13`, `BUG-H68-PWA-04` | 🟡 **PARCIAL** | Validación Zod y captura completas; pendiente corregir paso semientero en materiales (`0.5 → 1.5`), arrastre de unidad y alerta en saldo `0` (`BUG-H68-PWA-04`). |
| **CA-3:** Al enviar el informe, la API debe ejecutar una transacción atómica: (1) Crear registro en `reporte_terreno`, (2) Actualizar `mision.estado = 'COMPLETADA'` con `fecha_cierre`, (3) Transicionar `cuadrilla.estado = 'DISPONIBLE'`, y (4) Registrar hito en `mision_hito`. *(En `sgrai-pwa`: consumo del contrato, actualización local/offline y aviso H86).* | `CP-H68-PWA-06`, `CP-H68-PWA-07`, `CP-H68-PWA-08`, `CP-H68-PWA-11`, `CP-H68-PWA-12`, `BUG-H68-PWA-01`, `BUG-H68-PWA-02`, `BUG-H68-PWA-03` | 🔴 **BLOQUEADO** | El flujo online `201` funciona correctamente; sin embargo, el drenado offline presenta bloqueo fantasma ante `409`/errores (`BUG-H68-PWA-01`), pérdida de evidencias ante fallo `SUBIR_EVIDENCIA` (`BUG-H68-PWA-02`) y falso éxito ante `422` (`BUG-H68-PWA-03`). |
| **CA-4:** El sistema debe emitir los eventos WebSocket `mision:actualizada` e `incidente:actualizado` hacia las salas `encargado` y `mapa`. *(En `sgrai-pwa`: recepción en sala `cuadrilla:{id}` y actualización reactiva).* | `CP-H68-PWA-15`, `BUG-H68-PWA-05` | 🟢 **CUMPLIDO** | `useTerrenoSocket` se suscribe a `cuadrilla:{unidadId}` y procesa `mision:actualizada`, `incidente:actualizado` y `cuadrilla:actualizada` despachando `sgrai:mision-sincronizada`. *(Pendiente documentar en `contratos-terreno.md`).* |
| **CA-5:** El endpoint `POST /api/misiones/{id}/cerrar` debe requerir permiso RBAC `misiones:terreno:ejecutar`. *(En `sgrai-pwa`: control RBAC en UI, protección perimetral y manejo de `401`/`403`).* | `CP-H68-PWA-09`, `CP-H68-PWA-10`, `CP-H68-PWA-16`, `CP-H68-PWA-17`, `BUG-H68-PWA-03` | 🟢 **CUMPLIDO** | Interfaz exige `misiones:terreno:ejecutar`, protege rutas con Proxy (`307`), y en flujo online rechaza `401`/`403` sin encolar en `outbox`. |

