# Informe de Auditoría Técnica y Matriz de Casos de Prueba (QA): HU-68 — Cierre de Misión e Informe Técnico Final de Cuadrilla (Frontend PWA)

> **Documento Oficial de Aseguramiento de Calidad (QA) — Cliente Móvil de Terreno (PWA)**  
> **Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres, Municipalidad de Valdivia.  
> **Módulo:** Operaciones de Terreno / Delegado de Cuadrilla (`sgrai-pwa` — `/terreno/cuadrilla/misiones/[id]`).  
> **Historia de Usuario:** HU-68 — *"Como Delegado de cuadrilla Quiero completar y enviar el informe técnico final de resolución de la emergencia desde la aplicación de terreno al culminar los trabajos. Para documentar las faenas ejecutadas, registrar los recursos materiales consumidos, transicionar la misión a estado completado y notificar al Centro de Mando que la cuadrilla vuelve a estar disponible."*  
> **Desarrollador Asignado:** zetastormy  
> **Responsable de Auditoría:** Liderazgo de Aseguramiento de Calidad (QA Lead) — Proyecto SGRAI  
> **Aplicación Auditada:** `sgrai-pwa` (`web-app` — Next.js 16.3.4 App Router + React 19.2.8 + TypeScript 5 + Zod 4.5.4 + IndexedDB `idb` 8.0.2 + `openapi-fetch` 0.17.0 + `socket.io-client` 4.8.3 + `lucide-react` + Vitest 3.2.7 + React Testing Library).  
> **Rama Git Evaluada:** `feature/H68-cierre-mision-cuadrilla`  
> **Commits Evaluados en el Ciclo de Re-Test:**  
> * `docs(cuadrilla): agregar plan de implementacion para cierre de mision de cuadrilla (H68)`  
> * `feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)`  
> * `feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)`  
> * `feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)`  
> * `test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68)`  
> * `docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68)`  
> * `refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla`  
> * `refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre`  
> * `feat(terreno): estandarizar toasts y agregar notificacion al rechazar mision de cuadrilla`  
> * `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`  
>  
> **Fecha de Auditoría Inicial:** 29/11/2026 00:32.  
> **Fecha de Ciclo Re-Test Final:** 30/11/2026 12:22.  
> **Estado de Certificación:** 🟢 **APROBADO PARA INTEGRACIÓN EN DEVELOP (`5` de `5` Defectos Corregidos; `25` de `25` Casos Aprobados — 100% Pass)**.

---

## 1. Resumen Ejecutivo de Auditoría Técnica

Tras la ejecución del ciclo formal de **Re-Test** sobre la rama `feature/H68-cierre-mision-cuadrilla` en el repositorio `sgrai-pwa` (`web-app`), se constató la resolución completa y verificable de los **5 defectos** detectados durante la auditoría inicial (`BUG-H68-PWA-01` a `BUG-H68-PWA-05`), manteniendo la alineación con `develop` sin regresiones funcionales ni técnicas.

Las correcciones integradas en el commit `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)` restringieron la heurística idempotente `/EN_CURSO/i` ante `409 Conflict` exclusivamente a `ACEPTAR_MISION`, incorporaron la rutina de rollback completo `revertirCierreCuadrillaOptimista` (purgando metadatos optimistas de cierre tanto en IndexedDB como en `localStorage` `sgrai_evaluaciones_mision_v1`), protegieron el drenado secuencial `SUBIR_EVIDENCIA` → `CERRAR_FAENA` posponiendo el cierre cuando una evidencia previa falla transitoriamente (`5xx` o red), completaron la reconciliación de `reportesTerreno` y del catálogo local `recursos_inventario` tras un cierre diferido exitoso (`201 Created`), extendieron el rechazo sin encolado a todo el rango cliente `4xx` (`status >= 400 && status < 500`) incluyendo `422 Unprocessable Entity`, corrigieron los defectos de usabilidad y ergonomía táctil (`min={1}` en stepper de materiales, edición libre con normalización `onBlur`, reseteo limpio de `unidad`, advertencia de stock en saldo `0`, altura mínima `48px` en `.presetBtn` y estabilización de dependencias en la carga de recursos), eliminaron las 3 advertencias de ESLint en `EvaluacionReporteCierreCard.tsx` y documentaron formalmente el contrato HTTP y WebSocket de HU-68 en `docs/api/contratos-terreno.md`.

| Métrica de Calidad | Resultado de Auditoría Inicial (29/11) | Resultado Ciclo Re-Test (30/11) | Observaciones Técnicas |
|---|:---:|:---:|---|
| **Total de Casos de Prueba en Matriz** | **25** | **25** | 5 Defectos Verificados (`BUG-H68-PWA-01` a `05`) + 20 Casos Base (`CP-H68-PWA-01` a `20`) |
| **Casos Aprobados (Passed)** | 20 | **25** | **100.0% de efectividad de pruebas en Re-Test** |
| **Defectos Abiertos / Fallidos (Failed)** | 5 (1 crítico, 2 altos, 2 medios) | **0** | **5 de 5 defectos corregidos y verificados** |
| **Casos Bloqueados (Blocked)** | 0 | **0** | Sin bloqueos de entorno |
| **Tasa de Aprobación (% Pass)** | 80.0% | **100.0%** | **Criterio de salida de calidad alcanzado para integración en `develop`** |
| **Suite Focalizada HU-68 y Offline/Sync (Vitest)** | 16 tests pass (5 suites) | **51 tests pass (7 suites)** | Cobertura ampliada con regresión en `useConnectivity.test.ts`, `offlineQueue.test.ts`, `cierreCuadrillaService.test.ts` y `CierreMisionCuadrillaCard.test.tsx` |
| **Suite Global de la PWA (Vitest)** | 287 tests pass (62 suites) | **377 tests pass (67 suites)** | 100% de suites en verde tras sincronización con `develop` y fixes de HU-68 |
| **Análisis Estático ESLint (`npm run lint`)** | 0 errores / 3 advertencias | **0 errores / 0 advertencias** | Limpieza total de variables sin uso en `EvaluacionReporteCierreCard.tsx` |
| **Comprobación de Tipos TypeScript (`tsc --noEmit`)** | 0 errores | **0 errores de compilación** | Contratos estrictos derivados de `src/types/api-generated.d.ts` (0 usos de `any`, 0 emojis) |
| **Compilación de Producción (`npm run build`)** | Aprobado (Webpack) | **Aprobado (Webpack)** | 8 rutas compiladas limpiamente en 4.1s con fuentes Noto Sans auto-alojadas |

---

## 2. Registro Técnico de Defectos y Verificación de Soluciones en Re-Test

### `BUG-H68-PWA-01`: Clasificación Errónea de `409 Conflict` (`/EN_CURSO/i`) para `CERRAR_FAENA` y Bloqueo Irreversible ("Estado Fantasma `COMPLETADA`") ante Rechazo en Sincronización Offline
* **Severidad:** **CRÍTICA** (Pérdida de Integridad Offline-First, Corrupción de Estado Operativo ICS y Bloqueo Irreversible de la Cuadrilla).
* **Estado en Re-Test:** 🟢 **CORREGIDO / APROBADO**.
* **Archivos Modificados:**
  * `src/hooks/useConnectivity.ts`
  * `src/services/offlineQueue.ts`
  * `src/services/misionesService.ts`
  * `src/components/misiones/CierreMisionCuadrillaCard.tsx`
  * `src/hooks/__tests__/useConnectivity.test.ts`
  * `src/services/__tests__/offlineQueue.test.ts`
* **Commit de Solución:** `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`
* **Verificación Técnica en Re-Test:**
  1. En `src/hooks/useConnectivity.ts` (líneas 283–299), la evaluación de `esIdempotenteEnCurso` mediante `/EN_CURSO/i` quedó restringida exclusivamente a `accion.tipo === 'ACEPTAR_MISION'`. Para `CERRAR_FAENA`, toda respuesta `409 Conflict` (incluyendo mensajes que mencionan `"EN_CURSO"` o `"Stock insuficiente"`) se clasifica como `esConflictoTerminal = true`.
  2. En `src/services/offlineQueue.ts` (líneas 676–748), se implementó `revertirCierreCuadrillaOptimista(misionId)`, la cual elimina `reporteCuadrilla`, `reporteCuadrillaEnviado`, `reporteCuadrillaEnviadoEn`, `fechaCierre` y registros `REPORTE_CUADRILLA` / `rep-cuadrilla-*` tanto del caché `localStorage` (`sgrai_evaluaciones_mision_v1`) como de IndexedDB (`misiones`), restaurando el estado local de `COMPLETADA`/`FINALIZADA` a `EN_CURSO` con `sincronizacionPendiente: false`.
  3. En `src/services/misionesService.ts` (líneas 595–662), `obtenerDetalleMision` solo conserva `reporteCuadrillaEnviado`, `fechaCierre`, `reporteCuadrillaEnviadoEn` y `reportesTerreno` previos cuando `mantenerOptimista` es verdadero, impidiendo resucitar cierres rechazados.
  4. En `src/hooks/useConnectivity.ts` (líneas 735–779) y `src/components/misiones/CierreMisionCuadrillaCard.tsx` (líneas 162–183), ante un fallo terminal de `CERRAR_FAENA` se ejecuta `revertirCierreCuadrillaOptimista`, se elimina la acción del `outbox`, se reconcilia con `obtenerDetalleMision` y se emite el evento `sgrai:sync-error` desplegando la alerta de error al operador. Verificado mediante pruebas de regresión en `useConnectivity.test.ts` y `offlineQueue.test.ts`.

---

### `BUG-H68-PWA-02`: Pérdida Silenciosa de Evidencia Multimedia en Cola Offline (`SUBIR_EVIDENCIA` → `CERRAR_FAENA`) y Reconciliación Incompleta de `reportesTerreno` e Inventario Local
* **Severidad:** **ALTA** (Pérdida de Trazabilidad Probatoria Multimedia e Inconsistencia de Inventario Offline).
* **Estado en Re-Test:** 🟢 **CORREGIDO / APROBADO**.
* **Archivos Modificados:**
  * `src/hooks/useConnectivity.ts`
  * `src/services/cierreCuadrillaService.ts`
  * `src/hooks/__tests__/useConnectivity.test.ts`
* **Commit de Solución:** `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`
* **Verificación Técnica en Re-Test:**
  1. En `src/hooks/useConnectivity.ts` (líneas 74, 102–105, 115–121 y 517–519), se incorporó el conjunto `adjuntosFallidosTransitorios`: si una mutación `SUBIR_EVIDENCIA` falla por error de red o código `5xx` (`!procesada`), su `adjuntoLocalId` queda registrado y cualquier acción `CERRAR_FAENA` que lo referencie en `_adjuntosPendientesLocalIds` retorna `false` (posponiéndose sin despachar `POST /api/misiones/{id}/cerrar`).
  2. En `src/services/cierreCuadrillaService.ts` (líneas 44–80) se extrajo la función reutilizable `actualizarSaldosCatalogoRecursosLocal(recursosActualizados)` invocada tanto en flujo online como en `useConnectivity.ts` (línea 719) tras un `201 Created` diferido.
  3. En `src/hooks/useConnectivity.ts` (líneas 633–734), ante un `201 Created` diferido de `CERRAR_FAENA`, se sustituye el registro temporal `rep-cuadrilla-*` en `reportesTerreno` por el `reporteTerreno` oficial del servidor, se actualizan los saldos en `catalogos['recursos_inventario']`, se elimina la acción de `outbox`, se invoca `obtenerDetalleMision(misionId)` y se despacha `sgrai:mision-sincronizada`. Verificado por ambos casos (`503` pospuesto y `201` encadenado) en `useConnectivity.test.ts`.

---

### `BUG-H68-PWA-03`: Falso Éxito Offline y Encolado en `outbox` ante Códigos HTTP `4xx` No Listados (ej. `422 Unprocessable Entity`) en `cerrarMisionCuadrilla`
* **Severidad:** **ALTA** (Manejo Deficiente de Errores HTTP e Inconsistencia de Cola Offline).
* **Estado en Re-Test:** 🟢 **CORREGIDO / APROBADO**.
* **Archivos Modificados:**
  * `src/services/cierreCuadrillaService.ts`
  * `src/services/__tests__/cierreCuadrillaService.test.ts`
* **Commit de Solución:** `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`
* **Verificación Técnica en Re-Test:**
  1. En `src/services/cierreCuadrillaService.ts` (línea 697), la condición de errores cliente fue ampliada de `status === 400 || status === 403 || status === 404 || status === 409` a `status >= 400 && status < 500`, arrojando `CierreCuadrillaServiceError(status, msgServidor)` sin encolar en `outbox` ante `422 Unprocessable Entity` ni ante ningún código `4xx`.
  2. La prueba de regresión en `cierreCuadrillaService.test.ts` confirma que HTTP `422` rechaza con `CierreCuadrillaServiceError` y `encolarAccionOutbox` no es invocado.

---

### `BUG-H68-PWA-04`: Defectos Funcionales y de Ergonomía Táctil en el Stepper Numérico, Selector de Materiales y Alerta de Stock (`CierreMisionCuadrillaCard` y `ReporteTerrenoBase`)
* **Severidad:** **MEDIA** (Usabilidad en Terreno, Integridad de Datos de Formulario e Incumplimiento de Ergonomía Táctil de 48px).
* **Estado en Re-Test:** 🟢 **CORREGIDO / APROBADO**.
* **Archivos Modificados:**
  * `src/components/misiones/CierreMisionCuadrillaCard.tsx`
  * `src/components/misiones/ReporteTerrenoBase.tsx`
  * `src/components/misiones/ReporteTerrenoBase.module.css`
  * `src/components/misiones/__tests__/CierreMisionCuadrillaCard.test.tsx`
* **Commit de Solución:** `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`
* **Verificación Técnica en Re-Test:**
  1. En `CierreMisionCuadrillaCard.tsx` (línea 740), el stepper de materiales fue ajustado a `min={1}` y `step={1}`, asegurando incrementos/decrementos estrictamente enteros.
  2. En `ReporteTerrenoBase.tsx` (líneas 316–365), `StepperNumericoReporte` administra `textoInput` independiente durante la edición, permitiendo vaciar temporalmente el campo con Backspace y normalizando al rango `[min, max]` en `onBlur`.
  3. En `CierreMisionCuadrillaCard.tsx` (línea 295), `handleCambiarRecursoMaterial` establece `unidad: recurso?.unidad || ''`, eliminando el arrastre de unidad previa.
  4. En `CierreMisionCuadrillaCard.tsx` (línea 686), `excedeStockReferencia` evalúa `Boolean(recursoSeleccionado) && fila.cantidad > maxStockReferencia`, desplegando la advertencia también con stock `0`.
  5. En `ReporteTerrenoBase.module.css` (línea 260), `.presetBtn` se elevó a `min-height: 48px`.
  6. En `CierreMisionCuadrillaCard.tsx` (líneas 129–160), el efecto de carga de recursos retorna inmediatamente si `yaEnviado === true` y depende únicamente de `[misionActual.id, yaEnviado, claveCuadrillaRecursos]`, evitando peticiones redundantes al adjuntar fotos. Verificado por prueba de regresión en `CierreMisionCuadrillaCard.test.tsx`.

---

### `BUG-H68-PWA-05`: Advertencias ESLint Introducidas en `EvaluacionReporteCierreCard.tsx` y Omisión de Documentación de Contrato API HU-68 en `docs/api/contratos-terreno.md`
* **Severidad:** **MEDIA** (Deuda de Calidad Estática en Linter y Trazabilidad Documental Incompleta).
* **Estado en Re-Test:** 🟢 **CORREGIDO / APROBADO**.
* **Archivos Modificados:**
  * `src/components/misiones/EvaluacionReporteCierreCard.tsx`
  * `docs/api/contratos-terreno.md`
* **Commit de Solución:** `fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)`
* **Verificación Técnica en Re-Test:**
  1. Se eliminaron el import `Info` y las variables `contadorResumenClase` y `contadorMotivoClase` sin uso en `EvaluacionReporteCierreCard.tsx`; `npm run lint` finaliza con código `0`, cero errores y cero advertencias.
  2. En `docs/api/contratos-terreno.md` se incorporaron la sección `2.6 Cierre de Misión e Informe Técnico Final de Cuadrilla (H68)` (líneas 343–394) con request/response, validaciones, códigos HTTP `400..422` y flujo Offline-First, y la sección `3.3 Actualización de Estado de Cuadrilla (cuadrilla:actualizada, H41 / H68)` (líneas 436–446).

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|:---:|:---:|:---:|---|
| `BUG-H68-PWA-01` | Clasificación errónea de 409 Conflict (/EN_CURSO/i) para CERRAR_FAENA y estado fantasma COMPLETADA tras rechazo en sincronización offline | Offline-First / Regla ICS | Hook / Servicio / IndexedDB | Crítica | Misión `EN_CURSO` cerrada offline (`outbox: CERRAR_FAENA`) con conflicto remoto `409` (`EN_CURSO` o stock insuficiente) | `POST /api/misiones/{id}/cerrar` en drenado offline retornando `409` (`"La misión no se encuentra en estado EN_CURSO"` o `"Stock insuficiente"`) | Limitar idempotencia `/EN_CURSO/i` a `ACEPTAR_MISION`; en fallo terminal de `CERRAR_FAENA`, purgar `reporteCuadrilla`/`reporteCuadrillaEnviado` de IndexedDB y `localStorage`, reconciliar con servidor y notificar al operador | Idempotencia restringida a `ACEPTAR_MISION`; `revertirCierreCuadrillaOptimista` purga IndexedDB y `sgrai_evaluaciones_mision_v1`, reconcilia con `obtenerDetalleMision` y emite `sgrai:sync-error` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `BUG-H68-PWA-02` | Pérdida silenciosa de evidencia multimedia en cola offline cuando SUBIR_EVIDENCIA falla antes de CERRAR_FAENA y reconciliación incompleta de reportesTerreno e inventario | Offline-First / Integración H43 | Hook / IndexedDB | Alta | Evidencia (`SUBIR_EVIDENCIA`) y cierre (`CERRAR_FAENA` con `_adjuntosPendientesLocalIds`) encolados offline | `POST /api/evidencia/adjuntos` retorna `503` (caso A) o `201` (caso B), seguido de `POST /api/misiones/{id}/cerrar` en el mismo ciclo `sincronizar()` | Diferir `CERRAR_FAENA` si su evidencia previa falló transitoriamente; al recibir `201`, actualizar `reportesTerreno` y `catalogos['recursos_inventario']` con cobertura en `useConnectivity.test.ts` | `CERRAR_FAENA` se pospone ante `503` sin despachar cierre; ante `201` encadenado actualiza `reportesTerreno`, saldos `recursos_inventario` y emite `sgrai:mision-sincronizada` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `BUG-H68-PWA-03` | Falso éxito offline y encolado en outbox ante respuestas cliente 4xx no listadas (422 Unprocessable Entity) en cerrarMisionCuadrilla | Manejo de Errores / Contrato HTTP | Servicio | Alta | Dispositivo online (`navigator.onLine = true`) enviando cierre de misión con respuesta `422` del servidor | `cerrarMisionCuadrilla(misionId, inputValido)` con mock HTTP `422 Unprocessable Entity` | Lanzar `CierreCuadrillaServiceError(422, msg)` sin encolar en `outbox` ni mutar la misión localmente a `COMPLETADA` | Rango `status >= 400 && status < 500` verificado: arroja `CierreCuadrillaServiceError` y `encolarAccionOutbox` no es invocado | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `BUG-H68-PWA-04` | Ruptura de paso entero (0.5 → 1.5 → 2.5) en stepper de materiales, arrastre de unidad, silencio con stock 0 y botones rápidos menores a 48px | Usabilidad / Ergonomía Terreno | Componente / CSS | Media | Formulario `CierreMisionCuadrillaCard` editable con catálogo de insumos asignados/inventario | Fila material con `min=1, step=1`, edición vacía + `blur`, cambio de recurso con `unidad: null`, recurso con `cantidadDisponible: 0` e inspección de `.presetBtn` | Paso entero consistente, reset de `unidad` a `recurso?.unidad \|\| ''`, advertencia de stock visible cuando saldo es `0`, `.presetBtn` con `min-height: 48px` y sin fetch de recursos cuando `yaEnviado: true` | Stepper opera en enteros (`1 → 2`), permite edición vacía normalizando en `blur`, resetea unidad a `''`, alerta en saldo `0`, `.presetBtn` en `48px` y evita refetcheos redundantes | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `BUG-H68-PWA-05` | Advertencias ESLint en EvaluacionReporteCierreCard.tsx tras refactor de primitivas compartidas y omisión del contrato HU-68 en docs/api/contratos-terreno.md | Calidad Estática / Documentación | Linter / Docs | Media | Repositorio `web-app` en rama `feature/H68-cierre-mision-cuadrilla` | Ejecución de `npm run lint` y revisión de `docs/api/contratos-terreno.md` | `npm run lint` con `0 errores / 0 advertencias` y contrato `POST /api/misiones/{id}/cerrar` + `cuadrilla:actualizada` documentados en `docs/api/contratos-terreno.md` | `npm run lint` finaliza con código `0` (0 errores, 0 advertencias); secciones `2.6` y `3.3` incorporadas en `docs/api/contratos-terreno.md` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H68-PWA-01` | Despliegue de la sección 'Gestión Técnica de Faena' y formulario 'Finalizar Misión e Informe Técnico' para Delegado de Cuadrilla en misión EN_CURSO | Funcional / UI (CA-1) | Componente / Integración | Crítica | Sesión `DELEGADO_CUADRILLA` con `unidadActiva: true`, permiso `misiones:terreno:ejecutar` y misión `EN_CURSO` | Renderizado de `CuadrillaMisionDetailPage` con misión `d1000000-0000-4000-8000-000000000002` en estado `EN_CURSO` | Muestra tarjeta `"Faena en Curso"`, acordeón `"Finalizar Misión e Informe Técnico"`, 4 bloques numerados y botón principal `"Finalizar Misión e Informe Técnico"` (`min-height: 52px`) | Todos los bloques y controles se renderizan correctamente en ancho completo móvil | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-02` | Validación Zod de resumen_faenas obligatorio con mínimo de 15 caracteres recortados y límite máximo de 2000 caracteres | Validación / Contrato (CA-2) | Unitario / Zod | Crítica | Esquema `cerrarMisionCuadrillaSchema` en `src/lib/validations/cierreCuadrilla.ts` | `{ resumen_faenas: "   Corto   ", horas_hombre: 4.5, estado_terreno: "FINALIZADO" }` vs resumen de 81 caracteres | Rechaza cadenas `< 15` caracteres tras `.trim()` con mensaje explícito y acepta `>= 15` hasta `2000` caracteres | Validación rechaza `"   Corto   "` (`success: false`) y aprueba texto válido (`success: true`) | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-03` | Validación Zod de horas_hombre positivas (> 0 y <= 1000), 6 estados de terreno y par completo de coordenadas GPS | Validación / Contrato (CA-2) | Unitario / Zod | Alta | Esquema `cerrarMisionCuadrillaSchema` | `horas_hombre: 0`, `1000.5`, `4.5`; 6 valores de `ESTADOS_TERRENO_CUADRILLA`; `latitud: -39.817` sin `longitud` | Rechaza `horas_hombre <= 0` o `> 1000`, acepta los 6 estados incluyendo `REQUIERE_SEGUIMIENTO` y exige par completo `(latitud, longitud)` | 6/6 pruebas unitarias de `cierreCuadrilla.test.ts` aprobadas | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-04` | Validación Zod de materiales_consumidos: UUID válido, cantidad > 0 y prevención de recurso_id duplicados | Validación / Contrato (CA-2) | Unitario / Zod | Alta | Esquemas `materialConsumidoSchema` y `cerrarMisionCuadrillaSchema` | `materiales_consumidos` vacío `[]`, ítem válido con `cantidad: 25`, cantidad `0`, y dos filas con mismo `recurso_id` | Acepta arreglo vacío e ítems válidos; rechaza `cantidad <= 0` y reporta issue sobre la fila duplicada | Rechazo de cantidad `0` y duplicados verificado en `cierreCuadrilla.test.ts` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-05` | Exclusión de Ficha FIBE / Asistencia Social en interfaz de cierre de cuadrilla e integración de Evidencia Multimedia en Bloque 4 | Regla de Negocio / UI (CA-2) | Componente / Integración | Alta | Formulario `CierreMisionCuadrillaCard` con `puedeAdjuntarEvidencia: true` | Renderizado de `CierreMisionCuadrillaCard` y `ModalConfirmacionCierreCuadrilla` | No renderiza controles ni textos de `"FIBE"` o `"Asistencia Social"`; integra `CargaEvidenciaCard` embebida en bloque 4 y envía `requiere_asistencia_social: false` | Verificado en `CierreMisionCuadrillaCard.test.tsx`, `ModalConfirmacionCierreCuadrilla.test.tsx` y `CuadrillaCierreMision.test.tsx` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre |
| `CP-H68-PWA-06` | Modal de confirmación de cierre con resumen completo de faenas, horas, materiales, evidencias y aviso de continuidad del incidente (H86) | Regla de Negocio ICS / UI (CA-1, CA-3) | Componente | Alta | Formulario válido sometido por el operador | `ModalConfirmacionCierreCuadrilla` con `horasHombre: 6.5`, `estadoTerreno: 'FINALIZADO'`, `15 sacos`, `2` adjuntos sincronizados y `1` pendiente | Presenta chip `"Finalizado"`, `"6.5 h"`, desglose de materiales, conteo `3 archivo(s) (2 sincronizado(s), 1 en cola offline)` y nota explícita de que el incidente queda en evaluación del Centro de Mando | Renderizado y disparo de `alConfirmar` verificados en `ModalConfirmacionCierreCuadrilla.test.tsx` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-07` | Envío online POST /api/misiones/{id}/cerrar (201 Created) con materiales consumidos, filtrado de adjuntos local-* y actualización de caché local | Funcional / Integración (CA-3) | Servicio / API Client | Crítica | `navigator.onLine = true`, misión `EN_CURSO` y catálogo local `recursos_inventario` precargado | `cerrarMisionCuadrilla` con `materiales_consumidos: [{ recurso_id, cantidad: 20, unidad: 'sacos' }]` y `adjunto_ids: [uuid, 'local-temp-123']` | Invoca `apiClient.POST('/api/misiones/{id}/cerrar')` excluyendo `local-temp-123`, actualiza `mision.estado = 'COMPLETADA'`, `estadoCuadrilla = 'DISPONIBLE'`, actualiza saldos en `recursos_inventario` y no encola en `outbox` | Retornó `ok: true, offline: false`, `estado: 'COMPLETADA'`, `estadoCuadrilla: 'DISPONIBLE'`, actualizó IndexedDB y no llamó `encolarAccionOutbox` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-08` | Envío online POST /api/misiones/{id}/cerrar sin materiales consumidos (materiales_consumidos: []) y redirección con toast a /cuadrilla/misiones | Funcional / Integración (CA-2, CA-3) | Componente / Integración | Crítica | Delegado de cuadrilla en misión `EN_CURSO` sin filas de materiales agregadas | Flujo completo en `CuadrillaMisionDetailPage`: resumen válido → submit → confirmar modal | Ejecuta `cerrarMisionCuadrilla`, actualiza pendientes (`actualizarPendientes`), dispara toast y navega a `/cuadrilla/misiones` | Verificado en `CuadrillaCierreMision.test.tsx` (`mockPush('/cuadrilla/misiones')`) | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68) |
| `CP-H68-PWA-09` | Restricción RBAC en interfaz: ocultamiento de 'Gestión Técnica de Faena' sin permiso misiones:terreno:ejecutar y respaldo para reportes:crear | Seguridad / RBAC (CA-5) | Componente / Integración | Crítica | Sesión `DELEGADO_CUADRILLA` con `tienePermiso('misiones:terreno:ejecutar') === false` | Renderizado de `CuadrillaMisionDetailPage` sin permisos y con solo `reportes:crear` | Oculta completamente `"Gestión Técnica de Faena"` cuando falta `misiones:terreno:ejecutar`; si posee `reportes:crear`, mantiene accesible `CargaEvidenciaCard` standalone | Ambos escenarios verificados en `CuadrillaCierreMision.test.tsx` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre |
| `CP-H68-PWA-10` | Rechazo controlado en flujo online ante errores cliente 400, 401, 403, 404, 409 y 422 sin encolar en outbox | Seguridad / Manejo de Errores (CA-5) | Servicio | Crítica | Dispositivo online recibiendo `401`/`403`/`409`/`422` desde `POST /api/misiones/{id}/cerrar` | `cerrarMisionCuadrilla` con respuestas mock `409 Conflict` y `422 Unprocessable Entity` | Lanza `CierreCuadrillaServiceError`, invoca `handleUnauthorizedSession()` en `401`, refresca `obtenerDetalleMision` en `409` y nunca encola en `outbox` | Arroja `CierreCuadrillaServiceError` para `409` y `422`, y `encolarAccionOutbox` no es invocado | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H68-PWA-11` | Encolado optimista offline (CERRAR_FAENA) en IndexedDB preservando metadato _adjuntosPendientesLocalIds y estado COMPLETADA pendiente | Offline-First / Persistencia | Servicio / IndexedDB | Crítica | Dispositivo sin conexión (`navigator.onLine = false`) con evidencia pendiente `local-evidencia-1` | `cerrarMisionCuadrilla(misionId, inputValido, misionMock, ['local-evidencia-1'])` | Persiste `MisionLocal` con `estado: 'COMPLETADA'` y `sincronizacionPendiente: true`, y encola `{ tipo: 'CERRAR_FAENA', url: '/api/misiones/{id}/cerrar', metodo: 'POST' }` | Verificado en `cierreCuadrillaService.test.ts` (`res.offline === true`, `encolarAccionOutbox` invocado) | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-12` | Protección del estado optimista COMPLETADA en sincronizarMisiones y obtenerDetalleMision mientras exista sincronizacionPendiente | Offline-First / Consistencia | Servicio | Alta | Misión cerrada offline (`estado: 'COMPLETADA'`, `sincronizacionPendiente: true`) mientras el servidor aún devuelve `EN_CURSO` | Inspección de `mantenerOptimista` en `misionesService.ts` y ejecución de `misionesService.test.ts` | Preserva `estado: 'COMPLETADA'`, `sincronizacionPendiente: true` y `datosAdicionales` locales solo mientras exista sincronización pendiente | Protección optimista condicionada a `mantenerOptimista` verificada en `misionesService.ts` y suites de servicio en verde | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H68-PWA-13` | Combinación de catálogo de recursos consumibles priorizando cuadrillaRecursos sobre GET /api/recursos y degradación offline | Funcional / Offline-First (CA-2) | Servicio | Media | Misión con `cuadrillaRecursos` (1 grupal + 1 individual) y respuesta `GET /api/recursos?limit=100&esIndividual=false` | `obtenerRecursosDisponiblesCuadrilla(misionMock)` | Prioriza recursos asignados a la cuadrilla (`asignadoACuadrilla: true`), agrega consumibles del inventario sin duplicar, filtra individuales y degrada a caché `recursos_inventario` ante fallo o `403` | Verificado en `cierreCuadrillaService.test.ts` (2 recursos combinados, primero `asignadoACuadrilla: true`) | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-14` | Visualización en modo solo lectura del Informe Técnico Final de Cuadrilla (REPORTE_CUADRILLA) para misiones ya completadas | Funcional / UI | Componente / Servicio | Alta | Misión en estado `COMPLETADA` con `reportesTerreno` de tipo `REPORTE_CUADRILLA` | `obtenerReporteCierreCuadrillaMision` y renderizado de `CierreMisionCuadrillaCard` en misión `COMPLETADA` | Extrae `resumenTecnico`, `horasHombre`, `estadoTerreno`, `materialesConsumidos` y `evaluador`, desplegando `resumen-cierre-cuadrilla` en solo lectura sin consultar `/api/recursos` | Verificado en `CierreMisionCuadrillaCard.test.tsx` y `cierreCuadrillaService.test.ts` | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68) |
| `CP-H68-PWA-15` | Suscripción WebSocket al evento cuadrilla:actualizada junto a mision:actualizada e incidente:actualizado con limpieza en unmount | Tiempo Real / WebSocket (CA-4) | Hook | Alta | Usuario `DELEGADO_CUADRILLA` autenticado con `unidadId` en `useTerrenoSocket` | Revisión de `useTerrenoSocket.ts` y ejecución de `useTerrenoSocket.test.ts` | Se une a sala `cuadrilla:{unidadId}`, escucha `cuadrilla:actualizada`, `mision:actualizada` e `incidente:actualizado` despachando `sgrai:mision-sincronizada`, y ejecuta `socket.off` al desmontar | Listeners registrados y limpiados correctamente; suite de sockets aprobada | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H68-PWA-16` | Protección perimetral en Next.js Proxy para /terreno/cuadrilla/misiones/{id} sin cookie de autenticación y renderizado SSR con cookie | Seguridad / Perímetro | Middleware Proxy / HTTP | Alta | Build standalone ejecutando en puerto local (`3099`) | `GET /terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002` sin cookie y con `Cookie: sgrai_auth_token=jwt-qa-retest` | Sin cookie retorna `307 Temporary Redirect` hacia `/terreno/login?returnUrl=...`; con cookie retorna `200 OK` cargando fuentes locales Noto Sans | Respuestas reales `HTTP/1.1 307 Temporary Redirect` y `HTTP/1.1 200 OK` verificadas vía `curl` en Re-Test | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla |
| `CP-H68-PWA-17` | Tipado estricto derivado del contrato OpenAPI en src/types/api-generated.d.ts y src/types/offline.ts sin uso de any | Contrato OpenAPI / Tipado | Tipos TypeScript | Alta | Esquema generado `src/types/api-generated.d.ts` y `npx tsc --noEmit` | Revisión de `CerrarMisionCuadrillaPayload`, `CerrarMisionCuadrillaResponseData` y escaneo de `any` en diff | Tipos de request/response derivados directamente de `paths['/api/misiones/{id}/cerrar']['post']`; `0` usos de `any` y `0` errores de TypeScript | `tsc --noEmit` con código `0` y `0` ocurrencias de `any` en el commit de corrección | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68) |
| `CP-H68-PWA-18` | Cumplimiento de diseño plano institucional (Flat UI): border-radius 0px, objetivos táctiles >= 48px, cero emojis, iconografía lucide-react y Noto Sans local | Usabilidad / Diseño Terreno | UI / CSS | Media | Hojas CSS y componentes TSX de la rama `feature/H68-cierre-mision-cuadrilla` | Escaneo de emojis, `border-radius`, `.presetBtn` (`min-height: 48px`) y etiquetas en lenguaje natural | Cero emojis, `border-radius: var(--radius-none, 0px)`, controles táctiles `>= 48px` y etiquetas legibles (`Requiere seguimiento`) | `0` emojis, `border-radius` a `0px`, `.presetBtn` en `48px` y fuentes Noto Sans locales verificadas | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H68-PWA-19` | Verificación de manual de usuario H68-cierre-mision-cuadrilla.md y contrato técnico docs/api/contratos-terreno.md | Documentación | Manual / Contrato API | Media | Archivos `docs/manuals/H68-cierre-mision-cuadrilla.md` y `docs/api/contratos-terreno.md` | Revisión estructural del manual de usuario y secciones `2.6` / `3.3` de contratos API | Manual con comportamiento offline y permisos de hardware; contrato HTTP `POST /api/misiones/{id}/cerrar` y evento `cuadrilla:actualizada` documentados | Ambos documentos completos y consistentes con la implementación final | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68) |
| `CP-H68-PWA-20` | Ejecución completa de suites automatizadas HU-68 + offline/sync (7 archivos), suite global Vitest (67 archivos), ESLint y build Next.js Webpack | Automatización / Build | Unit / Component / Build | Alta | Repositorio `web-app` actualizado tras fixes QA | Suite focalizada (7 archivos), `npm test -- --run`, `npm run lint`, `npx tsc --noEmit` y `npm run build` | 51/51 pruebas focalizadas, 377/377 pruebas globales, 0 advertencias ESLint, 0 errores TS y compilación Webpack exitosa | 51/51 pruebas focalizadas, 377/377 pruebas globales (67 suites), 0 warnings ESLint y `npm run build` exitosos (código `0`) | APROBADO | 29/11/2026 00:32 | 30/11/2026 12:22 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |

---

## 4. Bloque TSV para Hoja de Cálculo

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H68-PWA-01	Clasificación errónea de 409 Conflict (/EN_CURSO/i) para CERRAR_FAENA y estado fantasma COMPLETADA tras rechazo en sincronización offline	Offline-First / Regla ICS	Hook / Servicio / IndexedDB	Crítica	Misión EN_CURSO cerrada offline (outbox: CERRAR_FAENA) con conflicto remoto 409 (EN_CURSO o stock insuficiente)	POST /api/misiones/{id}/cerrar en drenado offline retornando 409 ("La misión no se encuentra en estado EN_CURSO" o "Stock insuficiente")	Limitar idempotencia /EN_CURSO/i a ACEPTAR_MISION; en fallo terminal de CERRAR_FAENA, purgar reporteCuadrilla/reporteCuadrillaEnviado de IndexedDB y localStorage, reconciliar con servidor y notificar al operador	Idempotencia restringida a ACEPTAR_MISION; revertirCierreCuadrillaOptimista purga IndexedDB y sgrai_evaluaciones_mision_v1, reconcilia con obtenerDetalleMision y emite sgrai:sync-error	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
BUG-H68-PWA-02	Pérdida silenciosa de evidencia multimedia en cola offline cuando SUBIR_EVIDENCIA falla antes de CERRAR_FAENA y reconciliación incompleta de reportesTerreno e inventario	Offline-First / Integración H43	Hook / IndexedDB	Alta	Evidencia (SUBIR_EVIDENCIA) y cierre (CERRAR_FAENA con _adjuntosPendientesLocalIds) encolados offline	POST /api/evidencia/adjuntos retorna 503 (caso A) o 201 (caso B), seguido de POST /api/misiones/{id}/cerrar en el mismo ciclo sincronizar()	Diferir CERRAR_FAENA si su evidencia previa falló transitoriamente; al recibir 201, actualizar reportesTerreno y catalogos['recursos_inventario'] con cobertura en useConnectivity.test.ts	CERRAR_FAENA se pospone ante 503 sin despachar cierre; ante 201 encadenado actualiza reportesTerreno, saldos recursos_inventario y emite sgrai:mision-sincronizada	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
BUG-H68-PWA-03	Falso éxito offline y encolado en outbox ante respuestas cliente 4xx no listadas (422 Unprocessable Entity) en cerrarMisionCuadrilla	Manejo de Errores / Contrato HTTP	Servicio	Alta	Dispositivo online (navigator.onLine = true) enviando cierre de misión con respuesta 422 del servidor	cerrarMisionCuadrilla(misionId, inputValido) con mock HTTP 422 Unprocessable Entity	Lanzar CierreCuadrillaServiceError(422, msg) sin encolar en outbox ni mutar la misión localmente a COMPLETADA	Rango status >= 400 && status < 500 verificado: arroja CierreCuadrillaServiceError y encolarAccionOutbox no es invocado	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
BUG-H68-PWA-04	Ruptura de paso entero (0.5 -> 1.5 -> 2.5) en stepper de materiales, arrastre de unidad, silencio con stock 0 y botones rápidos menores a 48px	Usabilidad / Ergonomía Terreno	Componente / CSS	Media	Formulario CierreMisionCuadrillaCard editable con catálogo de insumos asignados/inventario	Fila material con min=1, step=1, edición vacía + blur, cambio de recurso con unidad: null, recurso con cantidadDisponible: 0 e inspección de .presetBtn	Paso entero consistente, reset de unidad a recurso?.unidad || '', advertencia de stock visible cuando saldo es 0, .presetBtn con min-height: 48px y sin fetch de recursos cuando yaEnviado: true	Stepper opera en enteros (1 -> 2), permite edición vacía normalizando en blur, resetea unidad a '', alerta en saldo 0, .presetBtn en 48px y evita refetcheos redundantes	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
BUG-H68-PWA-05	Advertencias ESLint en EvaluacionReporteCierreCard.tsx tras refactor de primitivas compartidas y omisión del contrato HU-68 en docs/api/contratos-terreno.md	Calidad Estática / Documentación	Linter / Docs	Media	Repositorio web-app en rama feature/H68-cierre-mision-cuadrilla	Ejecución de npm run lint y revisión de docs/api/contratos-terreno.md	npm run lint con 0 errores / 0 advertencias y contrato POST /api/misiones/{id}/cerrar + cuadrilla:actualizada documentados en docs/api/contratos-terreno.md	npm run lint finaliza con código 0 (0 errores, 0 advertencias); secciones 2.6 y 3.3 incorporadas en docs/api/contratos-terreno.md	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H68-PWA-01	Despliegue de la sección 'Gestión Técnica de Faena' y formulario 'Finalizar Misión e Informe Técnico' para Delegado de Cuadrilla en misión EN_CURSO	Funcional / UI (CA-1)	Componente / Integración	Crítica	Sesión DELEGADO_CUADRILLA con unidadActiva: true, permiso misiones:terreno:ejecutar y misión EN_CURSO	Renderizado de CuadrillaMisionDetailPage con misión d1000000-0000-4000-8000-000000000002 en estado EN_CURSO	Muestra tarjeta "Faena en Curso", acordeón "Finalizar Misión e Informe Técnico", 4 bloques numerados y botón principal "Finalizar Misión e Informe Técnico" (min-height: 52px)	Todos los bloques y controles se renderizan correctamente en ancho completo móvil	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-02	Validación Zod de resumen_faenas obligatorio con mínimo de 15 caracteres recortados y límite máximo de 2000 caracteres	Validación / Contrato (CA-2)	Unitario / Zod	Crítica	Esquema cerrarMisionCuadrillaSchema en src/lib/validations/cierreCuadrilla.ts	{ resumen_faenas: "   Corto   ", horas_hombre: 4.5, estado_terreno: "FINALIZADO" } vs resumen de 81 caracteres	Rechaza cadenas < 15 caracteres tras .trim() con mensaje explícito y acepta >= 15 hasta 2000 caracteres	Validación rechaza "   Corto   " (success: false) y aprueba texto válido (success: true)	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-03	Validación Zod de horas_hombre positivas (> 0 y <= 1000), 6 estados de terreno y par completo de coordenadas GPS	Validación / Contrato (CA-2)	Unitario / Zod	Alta	Esquema cerrarMisionCuadrillaSchema	horas_hombre: 0, 1000.5, 4.5; 6 valores de ESTADOS_TERRENO_CUADRILLA; latitud: -39.817 sin longitud	Rechaza horas_hombre <= 0 o > 1000, acepta los 6 estados incluyendo REQUIERE_SEGUIMIENTO y exige par completo (latitud, longitud)	6/6 pruebas unitarias de cierreCuadrilla.test.ts aprobadas	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-04	Validación Zod de materiales_consumidos: UUID válido, cantidad > 0 y prevención de recurso_id duplicados	Validación / Contrato (CA-2)	Unitario / Zod	Alta	Esquemas materialConsumidoSchema y cerrarMisionCuadrillaSchema	materiales_consumidos vacío [], ítem válido con cantidad: 25, cantidad 0, y dos filas con mismo recurso_id	Acepta arreglo vacío e ítems válidos; rechaza cantidad <= 0 y reporta issue sobre la fila duplicada	Rechazo de cantidad 0 y duplicados verificado en cierreCuadrilla.test.ts	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-05	Exclusión de Ficha FIBE / Asistencia Social en interfaz de cierre de cuadrilla e integración de Evidencia Multimedia en Bloque 4	Regla de Negocio / UI (CA-2)	Componente / Integración	Alta	Formulario CierreMisionCuadrillaCard con puedeAdjuntarEvidencia: true	Renderizado de CierreMisionCuadrillaCard y ModalConfirmacionCierreCuadrilla	No renderiza controles ni textos de "FIBE" o "Asistencia Social"; integra CargaEvidenciaCard embebida en bloque 4 y envía requiere_asistencia_social: false	Verificado en CierreMisionCuadrillaCard.test.tsx, ModalConfirmacionCierreCuadrilla.test.tsx y CuadrillaCierreMision.test.tsx	APROBADO	29/11/2026 00:32	30/11/2026 12:22	refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre
CP-H68-PWA-06	Modal de confirmación de cierre con resumen completo de faenas, horas, materiales, evidencias y aviso de continuidad del incidente (H86)	Regla de Negocio ICS / UI (CA-1, CA-3)	Componente	Alta	Formulario válido sometido por el operador	ModalConfirmacionCierreCuadrilla con horasHombre: 6.5, estadoTerreno: 'FINALIZADO', 15 sacos, 2 adjuntos sincronizados y 1 pendiente	Presenta chip "Finalizado", "6.5 h", desglose de materiales, conteo 3 archivo(s) (2 sincronizado(s), 1 en cola offline) y nota explícita de que el incidente queda en evaluación del Centro de Mando	Renderizado y disparo de alConfirmar verificados en ModalConfirmacionCierreCuadrilla.test.tsx	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-07	Envío online POST /api/misiones/{id}/cerrar (201 Created) con materiales consumidos, filtrado de adjuntos local-* y actualización de caché local	Funcional / Integración (CA-3)	Servicio / API Client	Crítica	navigator.onLine = true, misión EN_CURSO y catálogo local recursos_inventario precargado	cerrarMisionCuadrilla con materiales_consumidos: [{ recurso_id, cantidad: 20, unidad: 'sacos' }] y adjunto_ids: [uuid, 'local-temp-123']	Invoca apiClient.POST('/api/misiones/{id}/cerrar') excluyendo local-temp-123, actualiza mision.estado = 'COMPLETADA', estadoCuadrilla = 'DISPONIBLE', actualiza saldos en recursos_inventario y no encola en outbox	Retornó ok: true, offline: false, estado: 'COMPLETADA', estadoCuadrilla: 'DISPONIBLE', actualizó IndexedDB y no llamó encolarAccionOutbox	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-08	Envío online POST /api/misiones/{id}/cerrar sin materiales consumidos (materiales_consumidos: []) y redirección con toast a /cuadrilla/misiones	Funcional / Integración (CA-2, CA-3)	Componente / Integración	Crítica	Delegado de cuadrilla en misión EN_CURSO sin filas de materiales agregadas	Flujo completo en CuadrillaMisionDetailPage: resumen válido -> submit -> confirmar modal	Ejecuta cerrarMisionCuadrilla, actualiza pendientes (actualizarPendientes), dispara toast y navega a /cuadrilla/misiones	Verificado en CuadrillaCierreMision.test.tsx (mockPush('/cuadrilla/misiones'))	APROBADO	29/11/2026 00:32	30/11/2026 12:22	test(cuadrilla): agregar pruebas unitarias y de integracion para cierre de mision con y sin insumos (H68)
CP-H68-PWA-09	Restricción RBAC en interfaz: ocultamiento de 'Gestión Técnica de Faena' sin permiso misiones:terreno:ejecutar y respaldo para reportes:crear	Seguridad / RBAC (CA-5)	Componente / Integración	Crítica	Sesión DELEGADO_CUADRILLA con tienePermiso('misiones:terreno:ejecutar') === false	Renderizado de CuadrillaMisionDetailPage sin permisos y con solo reportes:crear	Oculta completamente "Gestión Técnica de Faena" cuando falta misiones:terreno:ejecutar; si posee reportes:crear, mantiene accesible CargaEvidenciaCard standalone	Ambos escenarios verificados en CuadrillaCierreMision.test.tsx	APROBADO	29/11/2026 00:32	30/11/2026 12:22	refactor(cuadrilla): unificar detalle con patrulla, integrar evidencia y remover ficha FIBE en cierre
CP-H68-PWA-10	Rechazo controlado en flujo online ante errores cliente 400, 401, 403, 404, 409 y 422 sin encolar en outbox	Seguridad / Manejo de Errores (CA-5)	Servicio	Crítica	Dispositivo online recibiendo 401/403/409/422 desde POST /api/misiones/{id}/cerrar	cerrarMisionCuadrilla con respuestas mock 409 Conflict y 422 Unprocessable Entity	Lanza CierreCuadrillaServiceError, invoca handleUnauthorizedSession() en 401, refresca obtenerDetalleMision en 409 y nunca encola en outbox	Arroja CierreCuadrillaServiceError para 409 y 422, y encolarAccionOutbox no es invocado	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H68-PWA-11	Encolado optimista offline (CERRAR_FAENA) en IndexedDB preservando metadato _adjuntosPendientesLocalIds y estado COMPLETADA pendiente	Offline-First / Persistencia	Servicio / IndexedDB	Crítica	Dispositivo sin conexión (navigator.onLine = false) con evidencia pendiente local-evidencia-1	cerrarMisionCuadrilla(misionId, inputValido, misionMock, ['local-evidencia-1'])	Persiste MisionLocal con estado: 'COMPLETADA' y sincronizacionPendiente: true, y encola { tipo: 'CERRAR_FAENA', url: '/api/misiones/{id}/cerrar', metodo: 'POST' }	Verificado en cierreCuadrillaService.test.ts (res.offline === true, encolarAccionOutbox invocado)	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-12	Protección del estado optimista COMPLETADA en sincronizarMisiones y obtenerDetalleMision mientras exista sincronizacionPendiente	Offline-First / Consistencia	Servicio	Alta	Misión cerrada offline (estado: 'COMPLETADA', sincronizacionPendiente: true) mientras el servidor aún devuelve EN_CURSO	Inspección de mantenerOptimista en misionesService.ts y ejecución de misionesService.test.ts	Preserva estado: 'COMPLETADA', sincronizacionPendiente: true y datosAdicionales locales solo mientras exista sincronización pendiente	Protección optimista condicionada a mantenerOptimista verificada en misionesService.ts y suites de servicio en verde	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H68-PWA-13	Combinación de catálogo de recursos consumibles priorizando cuadrillaRecursos sobre GET /api/recursos y degradación offline	Funcional / Offline-First (CA-2)	Servicio	Media	Misión con cuadrillaRecursos (1 grupal + 1 individual) y respuesta GET /api/recursos?limit=100&esIndividual=false	obtenerRecursosDisponiblesCuadrilla(misionMock)	Prioriza recursos asignados a la cuadrilla (asignadoACuadrilla: true), agrega consumibles del inventario sin duplicar, filtra individuales y degrada a caché recursos_inventario ante fallo o 403	Verificado en cierreCuadrillaService.test.ts (2 recursos combinados, primero asignadoACuadrilla: true)	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-14	Visualización en modo solo lectura del Informe Técnico Final de Cuadrilla (REPORTE_CUADRILLA) para misiones ya completadas	Funcional / UI	Componente / Servicio	Alta	Misión en estado COMPLETADA con reportesTerreno de tipo REPORTE_CUADRILLA	obtenerReporteCierreCuadrillaMision y renderizado de CierreMisionCuadrillaCard en misión COMPLETADA	Extrae resumenTecnico, horasHombre, estadoTerreno, materialesConsumidos y evaluador, desplegando resumen-cierre-cuadrilla en solo lectura sin consultar /api/recursos	Verificado en CierreMisionCuadrillaCard.test.tsx y cierreCuadrillaService.test.ts	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): reutilizar primitivas de patrulla e implementar CierreMisionCuadrillaCard y modal de confirmacion (H68)
CP-H68-PWA-15	Suscripción WebSocket al evento cuadrilla:actualizada junto a mision:actualizada e incidente:actualizado con limpieza en unmount	Tiempo Real / WebSocket (CA-4)	Hook	Alta	Usuario DELEGADO_CUADRILLA autenticado con unidadId en useTerrenoSocket	Revisión de useTerrenoSocket.ts y ejecución de useTerrenoSocket.test.ts	Se une a sala cuadrilla:{unidadId}, escucha cuadrilla:actualizada, mision:actualizada e incidente:actualizado despachando sgrai:mision-sincronizada, y ejecuta socket.off al desmontar	Listeners registrados y limpiados correctamente; suite de sockets aprobada	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H68-PWA-16	Protección perimetral en Next.js Proxy para /terreno/cuadrilla/misiones/{id} sin cookie de autenticación y renderizado SSR con cookie	Seguridad / Perímetro	Middleware Proxy / HTTP	Alta	Build standalone ejecutando en puerto local (3099)	GET /terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002 sin cookie y con Cookie: sgrai_auth_token=jwt-qa-retest	Sin cookie retorna 307 Temporary Redirect hacia /terreno/login?returnUrl=...; con cookie retorna 200 OK cargando fuentes locales Noto Sans	Respuestas reales HTTP/1.1 307 Temporary Redirect y HTTP/1.1 200 OK verificadas vía curl en Re-Test	APROBADO	29/11/2026 00:32	30/11/2026 12:22	refactor(misiones): estandarizar layout compartido y bandejas de patrulla y cuadrilla
CP-H68-PWA-17	Tipado estricto derivado del contrato OpenAPI en src/types/api-generated.d.ts y src/types/offline.ts sin uso de any	Contrato OpenAPI / Tipado	Tipos TypeScript	Alta	Esquema generado src/types/api-generated.d.ts y npx tsc --noEmit	Revisión de CerrarMisionCuadrillaPayload, CerrarMisionCuadrillaResponseData y escaneo de any en diff	Tipos de request/response derivados directamente de paths['/api/misiones/{id}/cerrar']['post']; 0 usos de any y 0 errores de TypeScript	tsc --noEmit con código 0 y 0 ocurrencias de any en el commit de corrección	APROBADO	29/11/2026 00:32	30/11/2026 12:22	feat(api): actualizar tipos OpenAPI, etiquetas y validacion Zod para cierre de cuadrilla (H68)
CP-H68-PWA-18	Cumplimiento de diseño plano institucional (Flat UI): border-radius 0px, objetivos táctiles >= 48px, cero emojis, iconografía lucide-react y Noto Sans local	Usabilidad / Diseño Terreno	UI / CSS	Media	Hojas CSS y componentes TSX de la rama feature/H68-cierre-mision-cuadrilla	Escaneo de emojis, border-radius, .presetBtn (min-height: 48px) y etiquetas en lenguaje natural	Cero emojis, border-radius: var(--radius-none, 0px), controles táctiles >= 48px y etiquetas legibles (Requiere seguimiento)	0 emojis, border-radius a 0px, .presetBtn en 48px y fuentes Noto Sans locales verificadas	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H68-PWA-19	Verificación de manual de usuario H68-cierre-mision-cuadrilla.md y contrato técnico docs/api/contratos-terreno.md	Documentación	Manual / Contrato API	Media	Archivos docs/manuals/H68-cierre-mision-cuadrilla.md y docs/api/contratos-terreno.md	Revisión estructural del manual de usuario y secciones 2.6 / 3.3 de contratos API	Manual con comportamiento offline y permisos de hardware; contrato HTTP POST /api/misiones/{id}/cerrar y evento cuadrilla:actualizada documentados	Ambos documentos completos y consistentes con la implementación final	APROBADO	29/11/2026 00:32	30/11/2026 12:22	docs(cuadrilla): agregar manual de usuario para cierre de mision e informe tecnico final de cuadrilla (H68)
CP-H68-PWA-20	Ejecución completa de suites automatizadas HU-68 + offline/sync (7 archivos), suite global Vitest (67 archivos), ESLint y build Next.js Webpack	Automatización / Build	Unit / Component / Build	Alta	Repositorio web-app actualizado tras fixes QA	Suite focalizada (7 archivos), npm test -- --run, npm run lint, npx tsc --noEmit y npm run build	51/51 pruebas focalizadas, 377/377 pruebas globales, 0 advertencias ESLint, 0 errores TS y compilación Webpack exitosa	51/51 pruebas focalizadas, 377/377 pruebas globales (67 suites), 0 warnings ESLint y npm run build exitosos (código 0)	APROBADO	29/11/2026 00:32	30/11/2026 12:22	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencias Replicables en Re-Test

### 5.1 Ejecución de Pruebas Automatizadas (Vitest y React Testing Library)

#### 5.1.1 Suite Focalizada de HU-68 y Regresión Offline/Sync (7 archivos / 51 pruebas)
```bash
npm test -- --run \
  "src/lib/validations/__tests__/cierreCuadrilla.test.ts" \
  "src/services/__tests__/cierreCuadrillaService.test.ts" \
  "src/components/misiones/__tests__/CierreMisionCuadrillaCard.test.tsx" \
  "src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx" \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx" \
  "src/hooks/__tests__/useConnectivity.test.ts" \
  "src/services/__tests__/offlineQueue.test.ts"
```

**Salida de Consola Obtenida (Re-Test):**
```text
 RUN  v3.2.7 /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app

 ✓ src/services/__tests__/offlineQueue.test.ts (15 tests) 27ms
 ✓ src/lib/validations/__tests__/cierreCuadrilla.test.ts (6 tests) 8ms
 ✓ src/services/__tests__/cierreCuadrillaService.test.ts (5 tests) 13ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (18 tests) 160ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx (1 test) 153ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx (3 tests) 357ms
 ✓ src/components/misiones/__tests__/CierreMisionCuadrillaCard.test.tsx (3 tests) 452ms

 Test Files  7 passed (7)
      Tests  51 passed (51)
   Start at  12:20:49
   Duration  2.34s
```

#### 5.1.2 Ejecución Selectiva de Regresión por Defecto (`-t`)
```bash
npm test -- -t "BUG-H68-PWA-01"
npm test -- -t "BUG-H68-PWA-02"
npm test -- -t "BUG-H68-PWA-03"
npm test -- -t "BUG-H68-PWA-04"
```

#### 5.1.3 Suite Global del Repositorio PWA
```bash
npm test -- --run
```

**Salida de Consola Obtenida (Re-Test):**
```text
 Test Files  67 passed (67)
      Tests  377 passed (377)
   Start at  12:21:00
   Duration  14.62s
```

---

### 5.2 Análisis Estático (ESLint, TypeScript) y Build de Producción

#### 5.2.1 ESLint (`BUG-H68-PWA-05`)
```bash
npm run lint
```

**Salida de Consola Obtenida (Re-Test):**
```text
npm notice run sgrai-pwa@0.1.0 lint
npm notice run eslint
```
*(Código de salida: `0`. Cero errores, cero advertencias).*

#### 5.2.2 Comprobación de Tipos TypeScript
```bash
npx tsc --noEmit
```
*(Código de salida: `0`. Cero errores de compilación).*

#### 5.2.3 Compilación de Producción Next.js (Webpack)
```bash
npm run build
```

**Salida de Consola Obtenida (Re-Test):**
```text
▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 4.1s
✓ Finished TypeScript in 4.8s
✓ Generating static pages using 11 workers (8/8) in 679ms
✓ Finalizing page optimization in 12.2s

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

**Respuesta HTTP Obtenida (Re-Test):**
```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Fd1000000-0000-4000-8000-000000000002
Date: Mon, 30 Nov 2026 15:22:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 2: Renderizado SSR de Ficha de Cuadrilla con Cookie Autenticada (`200 OK` — `CP-H68-PWA-16`)
```bash
curl -s -i -H "Cookie: sgrai_auth_token=jwt-qa-retest" \
  "http://127.0.0.1:3099/terreno/cuadrilla/misiones/d1000000-0000-4000-8000-000000000002" | head -n 10
```

**Respuesta HTTP Obtenida (Re-Test):**
```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
Link: </terreno/_next/static/media/10feed5d5dd084de-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", ...
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Mon, 30 Nov 2026 15:22:28 GMT
```

#### Caso 3: Contrato Canónico Consumido por `cierreCuadrillaService.ts` contra `POST /api/misiones/{id}/cerrar` (`CP-H68-PWA-07`)
*Referencia de integración contra `sgrai-api` (`http://localhost:4001`, derivado de `src/types/api-generated.d.ts` y `docs/api/contratos-terreno.md` §2.6):*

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

**Estructura de Respuesta Esperada (`HTTP 201 Created`, validada en `cierreCuadrillaService.test.ts` y `useConnectivity.test.ts`):**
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

| Criterio de Aceptación (CA) | Casos de Prueba Asociados | Estado en Re-Test (`sgrai-pwa`) | Observaciones Técnicas |
|---|---|:---:|---|
| **CA-1:** La PWA debe proveer una interfaz accesible para el Delegado de Cuadrilla con la opción `'Finalizar Misión e Informe Técnico'`. | `CP-H68-PWA-01`, `CP-H68-PWA-06`, `CP-H68-PWA-14`, `CP-H68-PWA-18`, `BUG-H68-PWA-04` | 🟢 **CUMPLIDO** | Acordeón y botón principal accesibles en misiones `EN_CURSO`, controles táctiles `>= 48px` (incluyendo `.presetBtn`), esquinas rectas `0px`, cero emojis y modo solo lectura para misiones completadas. |
| **CA-2:** El formulario debe capturar: Resumen de faenas ejecutadas (`resumen_faenas`, obligatorio, mín. 15 caracteres), Listado de materiales consumidos con desglose de cantidades, Horas hombre invertidas y evaluación del estado final del terreno. | `CP-H68-PWA-02`, `CP-H68-PWA-03`, `CP-H68-PWA-04`, `CP-H68-PWA-05`, `CP-H68-PWA-13`, `BUG-H68-PWA-04` | 🟢 **CUMPLIDO** | Validación Zod estricta, stepper entero en materiales (`min=1, step=1`), edición libre con normalización en `blur`, reseteo limpio de unidad, advertencia en stock `0` y sin controles de Ficha FIBE. |
| **CA-3:** Al enviar el informe, la API debe ejecutar una transacción atómica: (1) Crear registro en `reporte_terreno`, (2) Actualizar `mision.estado = 'COMPLETADA'` con `fecha_cierre`, (3) Transicionar `cuadrilla.estado = 'DISPONIBLE'`, y (4) Registrar hito en `mision_hito`. *(En `sgrai-pwa`: consumo del contrato, actualización local/offline, rollback ante rechazo y aviso H86).* | `CP-H68-PWA-06`, `CP-H68-PWA-07`, `CP-H68-PWA-08`, `CP-H68-PWA-11`, `CP-H68-PWA-12`, `BUG-H68-PWA-01`, `BUG-H68-PWA-02`, `BUG-H68-PWA-03` | 🟢 **CUMPLIDO** | Flujo online `201` y drenado offline `SUBIR_EVIDENCIA` → `CERRAR_FAENA` verificados con actualización de `reportesTerreno` y `recursos_inventario`, aplazamiento ante `5xx` de evidencia, rollback completo `revertirCierreCuadrillaOptimista` ante `409`/`4xx` y rechazo estricto de `422`. |
| **CA-4:** El sistema debe emitir los eventos WebSocket `mision:actualizada` e `incidente:actualizado` hacia las salas `encargado` y `mapa`. *(En `sgrai-pwa`: recepción en sala `cuadrilla:{id}`, actualización reactiva y documentación de contrato).* | `CP-H68-PWA-15`, `CP-H68-PWA-19`, `BUG-H68-PWA-05` | 🟢 **CUMPLIDO** | `useTerrenoSocket` se suscribe a `cuadrilla:{unidadId}`, procesa `mision:actualizada`, `incidente:actualizado` y `cuadrilla:actualizada` despachando `sgrai:mision-sincronizada`, con contrato documentado en `docs/api/contratos-terreno.md` §3.3. |
| **CA-5:** El endpoint `POST /api/misiones/{id}/cerrar` debe requerir permiso RBAC `misiones:terreno:ejecutar`. *(En `sgrai-pwa`: control RBAC en UI, protección perimetral y manejo estricto de `4xx`).* | `CP-H68-PWA-09`, `CP-H68-PWA-10`, `CP-H68-PWA-16`, `CP-H68-PWA-17`, `BUG-H68-PWA-03` | 🟢 **CUMPLIDO** | Interfaz exige `misiones:terreno:ejecutar` (con respaldo `reportes:crear`), protege rutas mediante Proxy (`307`), deriva tipos de OpenAPI y rechaza todo el rango `400..499` sin encolar en `outbox`. |
