# Plan y Matriz de Casos de Prueba — HU-33: Asignación de Patrullas y Recursos Logísticos a Eventos de Prevención Comunal (Recepción y Operación en Terreno PWA)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI)  
**Entidad:** Dirección de Gestión de Riesgos de Desastres — Municipalidad de Valdivia  
**Aplicación:** `sgrai-pwa` (Cliente Móvil de Terreno — `web-app`)  
**Rama Auditada:** `feature/h33-asignar-recursos-prevencion`  
**Desarrollador Asignado:** `zetastormy`  
**Módulo:** Operación Preventiva en Terreno, Recursos Logísticos Asignados y Sincronización Tiempo Real / Offline  
**Historia de Usuario:** HU-33  
**Fecha de Ejecución Inicial:** 2026-11-30 12:44:00 -03:00  
**Fecha de Re-Test:** 2026-12-01 14:35:00 -03:00  
**Fecha de Re-Test Final:** (Pendiente)  
**Herramientas de Certificación:** Vitest v3.2.7, React Testing Library v16.3.3, JSDOM v30.0.1, Fake IndexedDB v6.2.6, TypeScript v5, ESLint v9, Next.js v16.3.4 (Webpack), Socket.io Client v4.8.3, cURL  
**Resultado Global:** RECHAZADO EN RE-TEST — Cambios Solicitados (5 Defectos Corregidos / 13 Casos Aprobados / 3 Defectos Abiertos: 1 Crítico, 1 Alto, 1 Medio)

---

## 1. Resumen Ejecutivo

El presente informe formaliza la auditoría técnica forense, ejecución de pruebas y ciclo de Re-Test de la Historia de Usuario **HU-33** en el repositorio `sgrai-pwa` (rama `feature/h33-asignar-recursos-prevencion`). Conforme a la arquitectura distribuida del sistema SGRAI, mientras `sgrai-api` y `sgrai-web` concentran las capacidades del rol **Encargado** (asignación transaccional con bloqueo `SELECT FOR UPDATE`, validación de stock y permiso RBAC `misiones:asignar` sobre `POST /api/eventos-atp/prevencion/{id}/recursos`), el cliente de terreno `sgrai-pwa` implementa la contraparte operativa del rol **Patrulla Verificadora**: recepción en tiempo real del evento `prevencion:actualizada`, visualización del evento preventivo y punto crítico sin incidente previo (§3.4), despliegue diferenciado de activos individuales e insumos a granel trazados por `mision_id`, aceptación en línea u offline con preservación del estado operativo `EN_PREVENCION`, y reflejo en bandeja, pantalla de inicio y perfil.

Durante el **ciclo inicial** (2026-11-30) se registraron 6 defectos (`BUG-H33-PWA-01` a `BUG-H33-PWA-06`). En el **Re-Test** ejecutado el 2026-12-01 sobre los commits `fix(patrulla): resolver observaciones de QA para HU-33` y `test(patrulla): agregar pruebas de regresión de QA para HU-33`:

- Se verificó la **resolución satisfactoria de 5 defectos (`BUG-H33-PWA-02` a `BUG-H33-PWA-06`)**, así como la restauración de HU-69, la eliminación de `DEV_PATRULLA_TOKEN`, la resolución de origen en `socketClient.ts` y la limpieza total de advertencias ESLint (`0` errores y `0` warnings).
- La suite automatizada completa pasó con **66 archivos y 407 pruebas en verde** (`npm test -- --run`), verificación estricta de tipos limpia (`npx tsc --noEmit`), compilación de producción exitosa (`npm run build` bajo Webpack) y smoke test HTTP `200`/`307` en servidor standalone.
- Sin embargo, la inspección de integración contra `develop` y auditoría de regresión reveló **3 defectos activos**:
  1. **`BUG-H33-PWA-01` (Crítico — permanece ABIERTO):** Tras el rebase inicial de la rama sobre el merge de PR #20 (H70), se integró el PR #13 (`feature/H68-cierre-mision-cuadrilla`) en `develop`, generando **9 conflictos de fusión activos** contra `develop` (incluyendo la refactorización de `PatrullaDetailPage` a `MisionDetalleShared`, la eliminación de `PatrullaDetailPage.module.css`, duplicidad de `NotaInformativaReporte`, contratos `api-generated.d.ts` y `offlineQueue.ts`), sumado a la pérdida accidental de `humanizarTextoConEnums(errorMsg)` en `rechazarMision`.
  2. **`BUG-H33-PWA-07` (Alto — nuevo ABIERTO):** `TerrenoMisionesPendientes.tsx` continúa filtrando patrullas por `tipoMision: 'VERIFICACION'`, ocultando misiones preventivas pendientes en la pantalla de inicio y provocando el borrado de misiones `PREVENCION` cacheadas en IndexedDB al ejecutarse `guardarMisionesLocales(remotas)`.
  3. **`BUG-H33-PWA-08` (Medio — nuevo ABIERTO):** `procesarPrevencionActualizada` sobrescribe `previa.fechaInicio` con `null` (y metadatos previos cuando `payload.evento` es parcial) al fusionar `...previa, ...baseMision`.

Por lo anterior, la rama continúa **rechazada hasta la resolución de los conflictos contra `develop` y de los dos defectos adicionales detectados en Re-Test**.

---

## 2. Registro Técnico de Defectos

### BUG-H33-PWA-01: Conflictos de fusión activos contra `develop` (9 archivos tras PR #13 H68) y pérdida de `humanizarTextoConEnums` en `rechazarMision`
- **Severidad:** Crítica
- **Componentes:** Rama `feature/h33-asignar-recursos-prevencion`, `docs/api/contratos-terreno.md`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`, `src/components/misiones/ReporteTerrenoBase.module.css`, `src/components/misiones/ReporteTerrenoBase.tsx`, `src/lib/utils/chipVariants.ts`, `src/services/misionesService.ts`, `src/services/offlineQueue.ts`, `src/types/api-generated.d.ts`, `src/types/offline.ts`
- **Descripción:**
  1. Si bien el rebase realizado en la iteración de fix eliminó la base obsoleta de H68, restauró HU-69 en `PatrullaDetailPage`, retiró `DEV_PATRULLA_TOKEN`, corrigió `socketClient.ts` y eliminó las advertencias de ESLint, la integración posterior del PR #13 (`feature/H68-cierre-mision-cuadrilla`) en `develop` dejó la rama `feature/h33-asignar-recursos-prevencion` desincronizada respecto a `develop`, produciendo **9 conflictos de fusión** al simular el merge (`git merge-tree --write-tree develop HEAD`):
     - `docs/api/contratos-terreno.md` (sección `2.6` de H68 vs sección HU-33).
     - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (`develop` migró el detalle a `MisionDetalleShared` + `MisionDetailLayout.module.css` y eliminó `PatrullaDetailPage.module.css`, mientras `HEAD` aún importa `./PatrullaDetailPage.module.css`).
     - `src/components/misiones/ReporteTerrenoBase.module.css` (clases `.stepperContainer`/`.presetBtn*` de H68 vs `.infoNote` de H33).
     - `src/components/misiones/ReporteTerrenoBase.tsx` (`NotaInformativaReporte` ya existe en `develop` junto a `ContadorCaracteresReporte`, `SwitchReporteTerreno` y `StepperNumericoReporte`).
     - `src/lib/utils/chipVariants.ts` (`develop` agrega `obtenerVarianteChipEstadoTerreno`; `HEAD` agrega `EN_EJECUCION`, `obtenerVarianteChipTipoMision`, `obtenerVarianteChipEstadoPatrulla` y `obtenerVarianteChipEstadoRecurso`).
     - `src/services/misionesService.ts` (`develop` agrega `CERRAR_FAENA`, `EN_TERRENO`, `reporteCuadrilla*` y `cuadrillaRecursos`; `HEAD` agrega lógica preventiva H33).
     - `src/services/offlineQueue.ts` (`develop` agrega claves H68 y `revertirCierreCuadrillaOptimista`; `HEAD` agrega claves preventivas H33).
     - `src/types/api-generated.d.ts` (`develop` incorpora `/api/misiones/{id}/cerrar` ausente en `HEAD`; `HEAD` incorpora `eventoPrevencionId`, `patrulla.recursos[].estadoRecurso` y permiso `misiones:terreno:verificar` en `GET /api/eventos-atp/prevencion/{id}`).
     - `src/types/offline.ts` (tipos H68 al final del archivo en `develop` vs tipos H33 en `HEAD`).
  2. Durante el rebase del fix (`fix(patrulla): resolver observaciones de QA para HU-33`), `src/services/misionesService.ts` (línea 1215) perdió la llamada a `humanizarTextoConEnums(errorMsg)` en `rechazarMision`.
- **Causa Raíz:** Divergencia temporal tras la integración del PR #13 en `develop` posterior al rebase de la rama feature y pérdida de ajuste de humanización durante la resolución del rebase.
- **Impacto:** Imposibilidad de realizar merge directo del PR en GitHub sin resolver conflictos destructivos sobre `PatrullaDetailPage`, `ReporteTerrenoBase`, contratos OpenAPI y servicios offline, además de potencial exposición de enums crudos en errores de rechazo de misión.
- **Estado:** ABIERTO (Verificado en Re-Test: 9 conflictos activos contra `develop`)

### BUG-H33-PWA-02: Sobrescritura forzada a estado `DESPACHADA` y descarte de actualizaciones posteriores en `procesarPrevencionActualizada`
- **Severidad:** Alta
- **Componente:** `src/services/notificacionesService.ts` (líneas 177-263)
- **Descripción:** Al recibir `prevencion:actualizada`, la función fijaba `estado: 'DESPACHADA'`, descartaba actualizaciones de recursos cuando `duplicado === true` y sobrescribía mutaciones optimistas offline pendientes (`sincronizacionPendiente: true`).
- **Causa Raíz:** Reutilización directa de `mapearAlertaAMisionLocal` con corte anticipado por deduplicación sin lectura previa de IndexedDB.
- **Impacto:** Pérdida de estado real de misión, recursos desactualizados en re-emisiones y reversión de aceptaciones offline.
- **Estado:** CORREGIDO (Verificado en Re-Test mediante inspección de `procesarPrevencionActualizada` y pruebas de regresión en `notificacionesService.test.ts`).

### BUG-H33-PWA-03: Filtro fail-open de unidad en `handlePrevencionActualizada` y triple recarga HTTP concurrente por cada evento `prevencion:actualizada`
- **Severidad:** Alta
- **Componentes:** `src/context/NotificacionesTerrenoContext.tsx` (líneas 150-180), `src/hooks/useTerrenoSocket.ts` (líneas 67-117), `src/app/(terreno)/perfil/page.tsx` (líneas 70-78)
- **Descripción:** El filtro de `patrulla.id` permitía procesar payloads sin identificador de patrulla y `useTerrenoSocket.ts` duplicaba la escucha de `prevencion:actualizada` emitiendo múltiples eventos DOM simultáneos.
- **Causa Raíz:** Guarda fail-open y duplicidad de suscripciones DOM/Socket.
- **Impacto:** Procesamiento indebido de eventos sin unidad y múltiples ciclos HTTP redundantes.
- **Estado:** CORREGIDO (Verificado en Re-Test: filtro estricto `!unidadIdPatrulla || !payload.patrulla?.id || payload.patrulla.id !== unidadIdPatrulla`, eliminación de `sgrai:prevencion-actualizada` y validación en `NotificacionesTerrenoContext.test.tsx` y `useTerrenoSocket.test.ts`).

### BUG-H33-PWA-04: Brecha de contrato OpenAPI en carga fría de misiones preventivas y pérdida de metadatos `estadoRecurso`
- **Severidad:** Media
- **Componentes:** `src/services/misionesService.ts` (líneas 629-752), `src/types/api-generated.d.ts` (líneas 3775, 3938, 7274)
- **Descripción:** `GET /api/misiones/{id}` omitía `eventoPrevencionId` y `estadoRecurso` en `patrulla.recursos`, `GET /api/eventos-atp/prevencion/{id}` excluía `misiones:terreno:verificar` y `obtenerDetalleMision` descartaba `estadoRecurso` al priorizar `d.patrulla.recursos`.
- **Causa Raíz:** Contrato OpenAPI incompleto y estrategia de reemplazo sin fusión por `recursoId`.
- **Impacto:** Contexto incompleto en carga fría y pérdida de badges de inventario (`Bajo stock`).
- **Estado:** CORREGIDO (Verificado en Re-Test: contrato OpenAPI actualizado en `api-generated.d.ts`, lectura tipada de `d.eventoPrevencionId` y fusión por `recursoId` con prueba de regresión en `misionesService.test.ts`).

### BUG-H33-PWA-05: Falta de mapeo canónico del estado `EN_EJECUCION`, divergencia con manual H33 y etiqueta duplicada en `PrevencionMisionCard`
- **Severidad:** Media
- **Componentes:** `src/lib/utils/labels.ts` (línea 13), `src/lib/utils/chipVariants.ts` (línea 32), `src/components/misiones/PrevencionMisionCard.tsx` (líneas 33, 210, 227-235)
- **Descripción:** `EN_EJECUCION` carecía de etiqueta acentuada y variante `warning`, `PrevencionMisionCard` duplicaba `"Asignado"` y omitía el aviso documentado de recursos en otras misiones.
- **Causa Raíz:** Ajuste parcial previo sin actualizar diccionarios, componente y manual.
- **Impacto:** Etiqueta sin tilde, redundancia visual y desalineación con manual de usuario.
- **Estado:** CORREGIDO (Verificado en Re-Test: `EN_EJECUCION: 'En ejecución'`, variante `warning`, encabezado `"Cantidad"` y restauración de `aviso-recursos-otros-evento` validados en `PrevencionMisionCard.test.tsx`).

### BUG-H33-PWA-06: Omisión de estados terminales `CANCELADA`/`RECHAZADA` en modo solo lectura de detalle y falta de escucha para `recurso:actualizado`
- **Severidad:** Media
- **Componentes:** `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 108, 131-132, 287-297), `src/hooks/useTerrenoSocket.ts` (líneas 101, 116)
- **Descripción:** `esFinalizada` excluía `CANCELADA` y `RECHAZADA` y `useTerrenoSocket` no escuchaba `recurso:actualizado`.
- **Causa Raíz:** Lista incompleta de estados terminales y falta de suscripción Socket.io al evento de inventario.
- **Impacto:** Omisión de aviso de solo lectura en misiones canceladas/rechazadas y falta de refresco reactivo ante cambios de stock.
- **Estado:** CORREGIDO (Verificado en Re-Test en `PatrullaDetailPage.test.tsx` y `useTerrenoSocket.test.ts`).

### BUG-H33-PWA-07: Filtro restrictivo `tipoMision: 'VERIFICACION'` en `TerrenoMisionesPendientes` oculta misiones preventivas en Inicio y purga el caché IndexedDB
- **Severidad:** Alta
- **Componentes:** `src/components/terreno/TerrenoMisionesPendientes.tsx` (líneas 31-35, 142), `src/app/(terreno)/page.tsx` (líneas 80-81), `src/services/offlineQueue.ts` (líneas 313-324)
- **Descripción:** A diferencia de `TerrenoSiguienteMision`, `PatrullaMisionesPage` y `perfilTerrenoService`, el componente `TerrenoMisionesPendientes` (montado en la pantalla de inicio) continúa invocando `sincronizarMisiones({ tipoMision: esCuadrilla ? 'ATENCION_CUADRILLA' : 'VERIFICACION', ... })`. Además, renderiza `mision.tipologia` sin `formatearTipologia()` ni insignia `Prevención`.
- **Causa Raíz:** Omisión de `TerrenoMisionesPendientes.tsx` durante la apertura de consultas de patrulla para incluir `PREVENCION`, combinada con la limpieza de registros ausentes en `guardarMisionesLocales`.
- **Impacto:**
  1. Las misiones `PREVENCION` en estado `DESPACHADA`/`ASIGNADA`/`PENDIENTE` nunca aparecen en la tarjeta **"Misiones pendientes"** del inicio.
  2. Al ejecutarse concurrentemente con `TerrenoResumenOperativo` y `TerrenoSiguienteMision`, la respuesta parcial de `tipoMision: 'VERIFICACION'` hace que `guardarMisionesLocales` elimine de IndexedDB las misiones `PREVENCION` que no tengan acciones pendientes en `outbox`, destruyendo su disponibilidad offline y haciéndolas desaparecer de la vista de inicio.
- **Estado:** ABIERTO

### BUG-H33-PWA-08: Sobrescritura de `fechaInicio` con `null` y de metadatos previos en `procesarPrevencionActualizada`
- **Severidad:** Media
- **Componente:** `src/services/notificacionesService.ts` (líneas 88, 212-243)
- **Descripción:** En `procesarPrevencionActualizada`, la construcción `const mision: MisionLocal = { ...previa, ...baseMision, ... }` esparce `baseMision` (generado por `mapearAlertaAMisionLocal`), donde `fechaInicio` es siempre `null`, `direccion` recurre a `'Comuna de Valdivia'`, `tipologia` a `payload.mision.titulo` y `prioridad` a `'MEDIA'`.
- **Causa Raíz:** Falta de preservación explícita de `fechaInicio: previa?.fechaInicio ?? baseMision.fechaInicio` y de campos previos ante payloads parciales sin bloque `evento`.
- **Impacto:** Si la patrulla ya aceptó la misión preventiva (`EN_CURSO`, con `fechaInicio` en caché local) y recibe una actualización posterior `prevencion:actualizada` (ej. adición de materiales), el evento sobrescribe `fechaInicio` a `null`, haciendo que la cabecera de detalle muestre `"Despachada"` en lugar de `"Inicio de trayecto"` y pueda reemplazar dirección o prioridad previas si el payload omite `evento`.
- **Estado:** ABIERTO

---

## 3. Matriz Consolidada de 13 Columnas

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H33-PWA-01 | Integración Gitflow limpia contra `develop` sin conflictos ni pérdida de humanización | Integración / Versionado | Sistema | Crítica | Rama `feature/h33-asignar-recursos-prevencion` actualizada frente a `origin/develop` | `git merge-tree --write-tree develop HEAD`; `npm run lint`; revisión de `rechazarMision` | 0 conflictos de fusión contra `develop`, integración limpia de PR #13 (H68), 0 warnings lint y preservación de `humanizarTextoConEnums` | Rebase restauró HU-69, `socketClient`, `client` y 0 warnings lint, pero persisten **9 conflictos** contra `develop` (post PR #13) y `rechazarMision` perdió `humanizarTextoConEnums` | ABIERTO | 2026-11-30 12:49 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-07 | Visualización y preservación en IndexedDB de misiones `PREVENCION` en `TerrenoMisionesPendientes` | Funcional / Offline | Integración | Alta | Patrulla activa en pantalla de inicio (`/terreno`) con misión `PREVENCION` en estado `DESPACHADA` | `sincronizarMisiones` desde `TerrenoMisionesPendientes.tsx` sin restricción a `VERIFICACION` | Mostrar despachos `PREVENCION` pendientes con tipología formateada e insignia, sin purgar misiones preventivas de IndexedDB | `TerrenoMisionesPendientes` consulta `tipoMision: 'VERIFICACION'`, oculta despachos preventivos y `guardarMisionesLocales` borra de IndexedDB las misiones `PREVENCION` ausentes | ABIERTO | 2026-12-01 14:35 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-08 | Preservación de `fechaInicio` y metadatos locales en `procesarPrevencionActualizada` | Funcional / Offline | Servicio | Media | Misión `PREVENCION` previamente aceptada en IndexedDB (`estado: "EN_CURSO"`, `fechaInicio: "2026-12-01T10:00:00Z"`) | Evento `prevencion:actualizada` posterior actualizando `recursos[]` sin `fechaInicio` ni objeto `evento` | Preservar `previa.fechaInicio`, `direccion` y `prioridad` existentes mientras se actualizan los recursos | `...previa, ...baseMision` sobrescribe `fechaInicio` con `null` y reemplaza metadatos previos por valores por defecto de `mapearAlertaAMisionLocal` | ABIERTO | 2026-12-01 14:35 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-02 | Preservación de estado real, actualización incremental y protección offline en `procesarPrevencionActualizada` | Funcional / Offline | Servicio | Alta | Evento `prevencion:actualizada` con `mision.estado: 'EN_CURSO'`, re-emisión con recursos y misión con `sincronizacionPendiente: true` | `{ mision: { id: "mis-prev-201", estado: "EN_CURSO" }, recursos: [...] }` re-emitido y con `obtenerMisionLocalPorId` pendiente | Persistir `payload.mision.estado`, actualizar recursos en IndexedDB ante re-emisiones y proteger estado optimista offline | `procesarPrevencionActualizada` respeta `EN_CURSO`, actualiza 2 recursos en re-emisión y protege estado optimista (`notificacionesService.test.ts` en verde) | CORREGIDO | 2026-11-30 12:45 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-03 | Aislamiento fail-closed de unidad y disparo único de recarga ante `prevencion:actualizada` | Seguridad / Tiempo Real | Contexto / Hook | Alta | Patrulla autenticada `patrulla-uuid-999` conectada a Socket.io | Evento `prevencion:actualizada` con `patrulla: undefined` y evento válido en `useTerrenoSocket` / `NotificacionesTerrenoContext` | Descartar payloads sin `patrulla.id === unidadId` y emitir únicamente `sgrai:mision-sincronizada` sin duplicados | Filtro fail-closed descarta eventos sin `patrulla.id` y `useTerrenoSocket` no duplica `prevencion:actualizada` (verificado en suites de contexto y hook) | CORREGIDO | 2026-11-30 12:46 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-04 | Carga fría de contexto preventivo desde OpenAPI y preservación de `estadoRecurso` | Integración / Contrato | Servicio | Media | Sesión patrulla sin evento WebSocket previo consultando `GET /api/misiones/{id}` | Respuesta con `eventoPrevencionId`, `patrulla.recursos` y datos previos con `estadoRecurso: "BAJO_STOCK"` | Exponer `eventoPrevencionId` y `estadoRecurso` en `api-generated.d.ts`, habilitar `misiones:terreno:verificar` en evento y fusionar por `recursoId` | Contrato OpenAPI actualizado (`eventoPrevencionId`, `estadoRecurso`, RBAC) y fusión en `obtenerDetalleMision` preserva `BAJO_STOCK` (`misionesService.test.ts` en verde) | CORREGIDO | 2026-11-30 12:47 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-05 | Mapeo canónico de `EN_EJECUCION`, coherencia con manual H33 y etiquetas no duplicadas en `PrevencionMisionCard` | Funcional / UI / Docs | Componente | Media | Misión preventiva con `eventoPrevencion.estado = 'EN_EJECUCION'`, `recursosEventoPrevencion` y recurso con `estadoRecurso = 'ASIGNADO'` | `formatearEstado('EN_EJECUCION')`; renderizado de `PrevencionMisionCard` | Mostrar `"En ejecución"` con chip `warning`, etiqueta `"Cantidad"` y aviso `aviso-recursos-otros-evento` consistente con manual H33 | Renderiza `"En ejecución"`, `"Cantidad"` (2 veces), `"Asignado"` (1 vez) y `"1 recurso asignado a otras misiones del despliegue"` | CORREGIDO | 2026-11-30 12:48 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-06 | Modo solo lectura en misiones preventivas `CANCELADA`/`RECHAZADA` y escucha de `recurso:actualizado` | Funcional / Tiempo Real | Componente / Hook | Media | Misión preventiva con `estado = 'CANCELADA'` / `'RECHAZADA'` y emisión Socket.io de `recurso:actualizado` | `mision.estado: "CANCELADA" \| "RECHAZADA"`; evento Socket.io `recurso:actualizado` | Mostrar `Solo lectura` en estados terminales y despachar `sgrai:mision-sincronizada` ante `recurso:actualizado` | `Solo lectura` verificado en `CANCELADA` y `RECHAZADA` y listener `recurso:actualizado` verificado con limpieza al desmontar | CORREGIDO | 2026-11-30 12:48 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| CP-H33-PWA-01 | Extracción y validación WGS84 de coordenadas GeoJSON `Point` de puntos críticos | Funcional / Datos | Unidad | Alta | Utilidad `extraerCoordenadasGeoJson` disponible | `{ type: "Point", coordinates: [-73.2459, -39.8142] }`, cadena JSON serializada y casos inválidos (`Polygon`, `lng: -200`) | Extraer `{ lat, lng }` válidos y retornar `undefined` ante geometrías inválidas o fuera de rango | Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-02 | Normalización y filtrado de recursos logísticos por `evento_prevencion_recurso.mision_id` | Funcional / Datos | Unidad | Crítica | Arreglo mixto de insumos a granel y activos individuales de múltiples misiones | Recursos con `misionId: "mis-1"`, `misionId: "mis-2"` y `misionId: null` con `totalMisionesEvento: 1` | Separar estrictamente `propios` vs `otrosEvento` por `misionId` y atribuir nulos solo si existe 1 misión | Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-03 | Consulta, caché IndexedDB y degradación resiliente de `GET /api/eventos-atp/prevencion/{id}` | Funcional / Resiliencia | Servicio | Crítica | Cliente `apiClient` y almacenamiento IndexedDB `catalogos` | `GET /api/eventos-atp/prevencion/ev-100` con respuestas `200`, `401`, `403` y `navigator.onLine = false` | Cachear `evento_prevencion_{id}` en 200, cerrar sesión en 401 y degradar a caché en 403 u offline | Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-04 | Sincronización y enriquecimiento de misión `PREVENCION` sin incidente previo (§3.4) | Funcional / Integración | Servicio | Crítica | Patrulla con misión `tipoMision: "PREVENCION"` e `incidente: null` | `GET /api/misiones?patrullaId=pat-1` + `GET /api/misiones/mis-prev-h33` + `GET /api/eventos-atp/prevencion/ev-33` | Persistir `incidenteId: ""`, `estadoIncidente: null`, coordenadas del punto crítico y recursos propios filtrados | Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-05 | Renderizado de `PrevencionMisionCard` con activos individuales, insumos a granel, mapa y Flat UI sin emojis | Funcional / UI / UX | Componente | Alta | Misión `PREVENCION` con `eventoPrevencion`, `puntoCritico` y 2 recursos (individual y granel) | Motobomba Honda (`esIndividual: true`, `1 unidad`) y Sacos de arena (`esIndividual: false`, `40 sacos`, `BAJO_STOCK`) | Mostrar evento, punto crítico, botón mapa >= 48px con `border-radius: 0px`, chips diferenciados y 0 emojis Unicode | Todos los campos, botones e iconos `lucide-react` renderizados correctamente sin emojis | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-06 | Degradación informativa offline en `PrevencionMisionCard` sin datos cacheados | Resiliencia / UI | Componente | Media | Misión `PREVENCION` básica sin `eventoPrevencion`, `puntoCritico` ni recursos y `esOffline = true` | `misionBasicaOffline` sin `datosAdicionales` | Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura | Notas `nota-prevencion-resumen-basico` y `sin-recursos-prevencion` desplegadas correctamente | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-07 | Alerta en tiempo real `prevencion:actualizada` con banner preventivo y supresión de ACK remoto `prev-*` | Funcional / Tiempo Real | Integración | Crítica | Patrulla `patrulla-uuid-999` suscrita en `NotificacionesTerrenoProvider` | Evento `prevencion:actualizada` con `codigo: "EVP-01"`, `mision.codigo: "MIS-PREV-01"` y 1 recurso | Desplegar `MisionAsignadaBanner` con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para `prev-*` | Banner renderizado, alerta sensorial activada, navegación a `/patrulla/misiones/mis-prev-1` y 0 ACKs remotos emitidos | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-08 | Aceptación de misión preventiva con estado `EN_PREVENCION` y exclusión de formularios H37/H38/H39 (§3.4) | Funcional / Regla Negocio | Integración | Crítica | Patrulla activa con permiso `misiones:terreno:verificar` en `/patrulla/misiones/[id]` | Click en botón "Aceptar Misión" sobre misión `PREVENCION` en estado `DESPACHADA` | Cambiar a `Operación Preventiva en Curso`, mostrar `Patrulla: En prevención`, `nota-operacion-preventiva` y no renderizar formularios de incidente | Transición ejecutada correctamente y `formularios-reporte-tecnico` excluido en todo momento | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-09 | Aceptación optimista offline de misión preventiva en cola `outbox` | Resiliencia / Offline | Servicio | Crítica | Misión `PREVENCION` en `DESPACHADA` con `navigator.onLine = false` | `aceptarMisionPatrulla("mis-prev-h33", { misionActual })` | Transicionar optimísticamente a `EN_CURSO`, `estadoPatrulla: "EN_PREVENCION"`, `estadoIncidente: null` y encolar `ACEPTAR_MISION` | Estado optimista y cola `outbox` generados correctamente sin sobrescribir `EN_PREVENCION` | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-10 | Visualización de misiones preventivas en bandeja `/patrulla/misiones` | Funcional / UI | Integración | Alta | Patrulla activa con misiones `VERIFICACION` y `PREVENCION` | Listado retornado por `sincronizarMisiones({ patrullaId })` sin restringir `tipoMision` | Mostrar tarjeta con insignia `Prevención territorial` y conteo de recursos logísticos asignados | Bandeja y `MisionCard` renderizan insignia y conteo de recursos correctamente | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-11 | Reflejo de estado operativo `EN_PREVENCION` en métricas y vista `/perfil` | Funcional / Integración | Servicio / UI | Alta | Patrulla activa con al menos una misión `PREVENCION` en estado `DESPACHADA` o `EN_CURSO` | `obtenerMetricasPerfil(usuarioPatrulla, false)` | Retornar `estadoOperativoUnidad: "EN_PREVENCION"` y mostrar chip `En prevención` en `/perfil` | Métricas y estado operativo `EN_PREVENCION` calculados y expuestos correctamente | APROBADO | 2026-11-30 12:50 | 2026-12-01 14:35 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-12 | Compilación producción Webpack, TypeScript, ESLint limpio y smoke test HTTP standalone | Compilación / Sistema | Sistema | Alta | Dependencias instaladas en `sgrai-pwa` | `npm test -- --run`; `npm run lint`; `npx tsc --noEmit`; `npm run build`; `curl -I` sobre rutas PWA | 66/66 suites (407 tests), 0 errores y 0 warnings lint, 0 errores TS, build exitoso y HTTP 200/307 | Suite 407/407 en verde, lint limpio (0 warnings), build en 5.1s y respuestas HTTP 200/307 confirmadas | APROBADO | 2026-11-30 12:56 | 2026-12-01 14:35 | fix(patrulla): resolver observaciones de QA para HU-33 |
| CP-H33-PWA-13 | Suite de regresión automatizada para observaciones QA HU-33 (H69, RBAC, `recurso:actualizado`, solo lectura y fusión de recursos) | Regresión | Integración / Unidad | Alta | Suites de prueba actualizadas en la rama | `npm test -- -t "BUG-H33-PWA"` y suites de patrulla/socket/servicios | 100% de pruebas de regresión ejecutadas sin errores | Cobertura de regresión ejecutada y aprobada al 100% | APROBADO | 2026-12-01 14:34 | 2026-12-01 14:35 | test(patrulla): agregar pruebas de regresión de QA para HU-33 |

---

## 4. Bloque TSV para Google Sheets

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H33-PWA-01	Integración Gitflow limpia contra develop sin conflictos ni pérdida de humanización	Integración / Versionado	Sistema	Crítica	Rama feature/h33-asignar-recursos-prevencion actualizada frente a origin/develop	git merge-tree --write-tree develop HEAD; npm run lint; revisión de rechazarMision	0 conflictos de fusión contra develop, integración limpia de PR #13 (H68), 0 warnings lint y preservación de humanizarTextoConEnums	Rebase restauró HU-69, socketClient, client y 0 warnings lint, pero persisten 9 conflictos contra develop (post PR #13) y rechazarMision perdió humanizarTextoConEnums	ABIERTO	2026-11-30 12:49	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-07	Visualización y preservación en IndexedDB de misiones PREVENCION en TerrenoMisionesPendientes	Funcional / Offline	Integración	Alta	Patrulla activa en pantalla de inicio (/terreno) con misión PREVENCION en estado DESPACHADA	sincronizarMisiones desde TerrenoMisionesPendientes.tsx sin restricción a VERIFICACION	Mostrar despachos PREVENCION pendientes con tipología formateada e insignia, sin purgar misiones preventivas de IndexedDB	TerrenoMisionesPendientes consulta tipoMision: 'VERIFICACION', oculta despachos preventivos y guardarMisionesLocales borra de IndexedDB las misiones PREVENCION ausentes	ABIERTO	2026-12-01 14:35	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-08	Preservación de fechaInicio y metadatos locales en procesarPrevencionActualizada	Funcional / Offline	Servicio	Media	Misión PREVENCION previamente aceptada en IndexedDB (estado: "EN_CURSO", fechaInicio: "2026-12-01T10:00:00Z")	Evento prevencion:actualizada posterior actualizando recursos[] sin fechaInicio ni objeto evento	Preservar previa.fechaInicio, direccion y prioridad existentes mientras se actualizan los recursos	...previa, ...baseMision sobrescribe fechaInicio con null y reemplaza metadatos previos por valores por defecto de mapearAlertaAMisionLocal	ABIERTO	2026-12-01 14:35	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-02	Preservación de estado real, actualización incremental y protección offline en procesarPrevencionActualizada	Funcional / Offline	Servicio	Alta	Evento prevencion:actualizada con mision.estado: 'EN_CURSO', re-emisión con recursos y misión con sincronizacionPendiente: true	{ mision: { id: "mis-prev-201", estado: "EN_CURSO" }, recursos: [...] } re-emitido y con obtenerMisionLocalPorId pendiente	Persistir payload.mision.estado, actualizar recursos en IndexedDB ante re-emisiones y proteger estado optimista offline	procesarPrevencionActualizada respeta EN_CURSO, actualiza 2 recursos en re-emisión y protege estado optimista (notificacionesService.test.ts en verde)	CORREGIDO	2026-11-30 12:45	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-03	Aislamiento fail-closed de unidad y disparo único de recarga ante prevencion:actualizada	Seguridad / Tiempo Real	Contexto / Hook	Alta	Patrulla autenticada patrulla-uuid-999 conectada a Socket.io	Evento prevencion:actualizada con patrulla: undefined y evento válido en useTerrenoSocket / NotificacionesTerrenoContext	Descartar payloads sin patrulla.id === unidadId y emitir únicamente sgrai:mision-sincronizada sin duplicados	Filtro fail-closed descarta eventos sin patrulla.id y useTerrenoSocket no duplica prevencion:actualizada (verificado en suites de contexto y hook)	CORREGIDO	2026-11-30 12:46	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-04	Carga fría de contexto preventivo desde OpenAPI y preservación de estadoRecurso	Integración / Contrato	Servicio	Media	Sesión patrulla sin evento WebSocket previo consultando GET /api/misiones/{id}	Respuesta con eventoPrevencionId, patrulla.recursos y datos previos con estadoRecurso: "BAJO_STOCK"	Exponer eventoPrevencionId y estadoRecurso en api-generated.d.ts, habilitar misiones:terreno:verificar en evento y fusionar por recursoId	Contrato OpenAPI actualizado (eventoPrevencionId, estadoRecurso, RBAC) y fusión en obtenerDetalleMision preserva BAJO_STOCK (misionesService.test.ts en verde)	CORREGIDO	2026-11-30 12:47	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-05	Mapeo canónico de EN_EJECUCION, coherencia con manual H33 y etiquetas no duplicadas en PrevencionMisionCard	Funcional / UI / Docs	Componente	Media	Misión preventiva con eventoPrevencion.estado = 'EN_EJECUCION', recursosEventoPrevencion y recurso con estadoRecurso = 'ASIGNADO'	formatearEstado('EN_EJECUCION'); renderizado de PrevencionMisionCard	Mostrar "En ejecución" con chip warning, etiqueta "Cantidad" y aviso aviso-recursos-otros-evento consistente con manual H33	Renderiza "En ejecución", "Cantidad" (2 veces), "Asignado" (1 vez) y "1 recurso asignado a otras misiones del despliegue"	CORREGIDO	2026-11-30 12:48	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-06	Modo solo lectura en misiones preventivas CANCELADA/RECHAZADA y escucha de recurso:actualizado	Funcional / Tiempo Real	Componente / Hook	Media	Misión preventiva con estado = 'CANCELADA' / 'RECHAZADA' y emisión Socket.io de recurso:actualizado	mision.estado: "CANCELADA" | "RECHAZADA"; evento Socket.io recurso:actualizado	Mostrar Solo lectura en estados terminales y despachar sgrai:mision-sincronizada ante recurso:actualizado	Solo lectura verificado en CANCELADA y RECHAZADA y listener recurso:actualizado verificado con limpieza al desmontar	CORREGIDO	2026-11-30 12:48	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
CP-H33-PWA-01	Extracción y validación WGS84 de coordenadas GeoJSON Point de puntos críticos	Funcional / Datos	Unidad	Alta	Utilidad extraerCoordenadasGeoJson disponible	{ type: "Point", coordinates: [-73.2459, -39.8142] }, cadena JSON serializada y casos inválidos (Polygon, lng: -200)	Extraer { lat, lng } válidos y retornar undefined ante geometrías inválidas o fuera de rango	Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-02	Normalización y filtrado de recursos logísticos por evento_prevencion_recurso.mision_id	Funcional / Datos	Unidad	Crítica	Arreglo mixto de insumos a granel y activos individuales de múltiples misiones	Recursos con misionId: "mis-1", misionId: "mis-2" y misionId: null con totalMisionesEvento: 1	Separar estrictamente propios vs otrosEvento por misionId y atribuir nulos solo si existe 1 misión	Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-03	Consulta, caché IndexedDB y degradación resiliente de GET /api/eventos-atp/prevencion/{id}	Funcional / Resiliencia	Servicio	Crítica	Cliente apiClient y almacenamiento IndexedDB catalogos	GET /api/eventos-atp/prevencion/ev-100 con respuestas 200, 401, 403 y navigator.onLine = false	Cachear evento_prevencion_{id} en 200, cerrar sesión en 401 y degradar a caché en 403 u offline	Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-04	Sincronización y enriquecimiento de misión PREVENCION sin incidente previo (§3.4)	Funcional / Integración	Servicio	Crítica	Patrulla con misión tipoMision: "PREVENCION" e incidente: null	GET /api/misiones?patrullaId=pat-1 + GET /api/misiones/mis-prev-h33 + GET /api/eventos-atp/prevencion/ev-33	Persistir incidenteId: "", estadoIncidente: null, coordenadas del punto crítico y recursos propios filtrados	Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-05	Renderizado de PrevencionMisionCard con activos individuales, insumos a granel, mapa y Flat UI sin emojis	Funcional / UI / UX	Componente	Alta	Misión PREVENCION con eventoPrevencion, puntoCritico y 2 recursos (individual y granel)	Motobomba Honda (esIndividual: true, 1 unidad) y Sacos de arena (esIndividual: false, 40 sacos, BAJO_STOCK)	Mostrar evento, punto crítico, botón mapa >= 48px con border-radius: 0px, chips diferenciados y 0 emojis Unicode	Todos los campos, botones e iconos lucide-react renderizados correctamente sin emojis	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-06	Degradación informativa offline en PrevencionMisionCard sin datos cacheados	Resiliencia / UI	Componente	Media	Misión PREVENCION básica sin eventoPrevencion, puntoCritico ni recursos y esOffline = true	misionBasicaOffline sin datosAdicionales	Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura	Notas nota-prevencion-resumen-basico y sin-recursos-prevencion desplegadas correctamente	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-07	Alerta en tiempo real prevencion:actualizada con banner preventivo y supresión de ACK remoto prev-*	Funcional / Tiempo Real	Integración	Crítica	Patrulla patrulla-uuid-999 suscrita en NotificacionesTerrenoProvider	Evento prevencion:actualizada con codigo: "EVP-01", mision.codigo: "MIS-PREV-01" y 1 recurso	Desplegar MisionAsignadaBanner con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para prev-*	Banner renderizado, alerta sensorial activada, navegación a /patrulla/misiones/mis-prev-1 y 0 ACKs remotos emitidos	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-08	Aceptación de misión preventiva con estado EN_PREVENCION y exclusión de formularios H37/H38/H39 (§3.4)	Funcional / Regla Negocio	Integración	Crítica	Patrulla activa con permiso misiones:terreno:verificar en /patrulla/misiones/[id]	Click en botón "Aceptar Misión" sobre misión PREVENCION en estado DESPACHADA	Cambiar a Operación Preventiva en Curso, mostrar Patrulla: En prevención, nota-operacion-preventiva y no renderizar formularios de incidente	Transición ejecutada correctamente y formularios-reporte-tecnico excluido en todo momento	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-09	Aceptación optimista offline de misión preventiva en cola outbox	Resiliencia / Offline	Servicio	Crítica	Misión PREVENCION en DESPACHADA con navigator.onLine = false	aceptarMisionPatrulla("mis-prev-h33", { misionActual })	Transicionar optimísticamente a EN_CURSO, estadoPatrulla: "EN_PREVENCION", estadoIncidente: null y encolar ACEPTAR_MISION	Estado optimista y cola outbox generados correctamente sin sobrescribir EN_PREVENCION	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-10	Visualización de misiones preventivas en bandeja /patrulla/misiones	Funcional / UI	Integración	Alta	Patrulla activa con misiones VERIFICACION y PREVENCION	Listado retornado por sincronizarMisiones({ patrullaId }) sin restringir tipoMision	Mostrar tarjeta con insignia Prevención territorial y conteo de recursos logísticos asignados	Bandeja y MisionCard renderizan insignia y conteo de recursos correctamente	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-11	Reflejo de estado operativo EN_PREVENCION en métricas y vista /perfil	Funcional / Integración	Servicio / UI	Alta	Patrulla activa con al menos una misión PREVENCION en estado DESPACHADA o EN_CURSO	obtenerMetricasPerfil(usuarioPatrulla, false)	Retornar estadoOperativoUnidad: "EN_PREVENCION" y mostrar chip En prevención en /perfil	Métricas y estado operativo EN_PREVENCION calculados y expuestos correctamente	APROBADO	2026-11-30 12:50	2026-12-01 14:35	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-12	Compilación producción Webpack, TypeScript, ESLint limpio y smoke test HTTP standalone	Compilación / Sistema	Sistema	Alta	Dependencias instaladas en sgrai-pwa	npm test -- --run; npm run lint; npx tsc --noEmit; npm run build; curl -I sobre rutas PWA	66/66 suites (407 tests), 0 errores y 0 warnings lint, 0 errores TS, build exitoso y HTTP 200/307	Suite 407/407 en verde, lint limpio (0 warnings), build en 5.1s y respuestas HTTP 200/307 confirmadas	APROBADO	2026-11-30 12:56	2026-12-01 14:35	fix(patrulla): resolver observaciones de QA para HU-33
CP-H33-PWA-13	Suite de regresión automatizada para observaciones QA HU-33 (H69, RBAC, recurso:actualizado, solo lectura y fusión de recursos)	Regresión	Integración / Unidad	Alta	Suites de prueba actualizadas en la rama	npm test -- -t "BUG-H33-PWA" y suites de patrulla/socket/servicios	100% de pruebas de regresión ejecutadas sin errores	Cobertura de regresión ejecutada y aprobada al 100%	APROBADO	2026-12-01 14:34	2026-12-01 14:35	test(patrulla): agregar pruebas de regresión de QA para HU-33
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola (Re-Test)

### 5.1. Verificación de Integración Gitflow y Conflictos contra `develop` (`BUG-H33-PWA-01`)
```bash
git fetch --all --prune
git merge-tree --write-tree --messages develop HEAD
```
**Evidencia Obtenida (9 conflictos activos tras integración de PR #13 H68 en `develop`):**
```text
Auto-fusionando docs/api/contratos-terreno.md
CONFLICTO (contenido): Conflicto de fusión en docs/api/contratos-terreno.md
Auto-fusionando src/app/(terreno)/patrulla/misiones/[id]/page.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/patrulla/misiones/[id]/page.tsx
Auto-fusionando src/app/(terreno)/patrulla/misiones/page.tsx
Auto-fusionando src/components/misiones/ReporteTerrenoBase.module.css
CONFLICTO (contenido): Conflicto de fusión en src/components/misiones/ReporteTerrenoBase.module.css
Auto-fusionando src/components/misiones/ReporteTerrenoBase.tsx
CONFLICTO (contenido): Conflicto de fusión en src/components/misiones/ReporteTerrenoBase.tsx
Auto-fusionando src/hooks/useTerrenoSocket.ts
Auto-fusionando src/lib/utils/chipVariants.ts
CONFLICTO (contenido): Conflicto de fusión en src/lib/utils/chipVariants.ts
Auto-fusionando src/lib/utils/labels.ts
Auto-fusionando src/services/misionesService.ts
CONFLICTO (contenido): Conflicto de fusión en src/services/misionesService.ts
Auto-fusionando src/services/offlineQueue.ts
CONFLICTO (contenido): Conflicto de fusión en src/services/offlineQueue.ts
Auto-fusionando src/types/api-generated.d.ts
CONFLICTO (contenido): Conflicto de fusión en src/types/api-generated.d.ts
Auto-fusionando src/types/offline.ts
CONFLICTO (contenido): Conflicto de fusión en src/types/offline.ts
```

### 5.2. Ejecución de Pruebas Específicas de Prevención, Tarjeta Preventiva y Regresiones HU-33 (`CP-H33-PWA-01` a `CP-H33-PWA-13`)
```bash
npx vitest run --reporter=verbose \
  src/services/__tests__/prevencionService.test.ts \
  src/components/misiones/__tests__/PrevencionMisionCard.test.tsx \
  src/services/__tests__/notificacionesService.test.ts \
  src/context/__tests__/NotificacionesTerrenoContext.test.tsx \
  src/hooks/__tests__/useTerrenoSocket.test.ts \
  src/services/__tests__/perfilTerrenoService.test.ts \
  src/services/__tests__/misionesService.test.ts \
  "src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx" \
  "src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx" \
  src/components/misiones/__tests__/MisionAsignadaBanner.test.tsx \
  src/lib/utils/__tests__/formatters.test.ts \
  src/lib/utils/__tests__/labels.test.ts
```
**Evidencia Obtenida (extracto consolidado):**
```text
 ✓ src/lib/utils/__tests__/labels.test.ts (6 tests) 4ms
 ✓ src/lib/utils/__tests__/formatters.test.ts (11 tests) 6ms
 ✓ src/services/__tests__/prevencionService.test.ts (10 tests)
 ✓ src/services/__tests__/notificacionesService.test.ts (8 tests)
 ✓ src/services/__tests__/perfilTerrenoService.test.ts (7 tests)
 ✓ src/services/__tests__/misionesService.test.ts (19 tests)
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (6 tests)
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (6 tests)
 ✓ src/components/misiones/__tests__/MisionAsignadaBanner.test.tsx (7 tests)
 ✓ src/components/misiones/__tests__/PrevencionMisionCard.test.tsx (2 tests)
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (5 tests) 246ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (16 tests) 599ms

 Test Files  12 passed (12)
      Tests  116 passed (116)
```

### 5.3. Ejecución de Suite Completa, ESLint, TypeCheck y Build de Producción (`CP-H33-PWA-12`)
```bash
npm test -- --run && npm run lint && npx tsc --noEmit && npm run build
```
**Evidencia Obtenida:**
```text
 Test Files  66 passed (66)
      Tests  407 passed (407)
   Duration  14.73s

npm notice run sgrai-pwa@0.1.0 lint
npm notice run eslint

npm notice run sgrai-pwa@0.1.0 npx
npm notice run 'tsc' --noEmit

▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 5.1s
✓ Finished TypeScript in 4.8s
✓ Generating static pages using 11 workers (8/8) in 746ms
```

### 5.4. Verificación HTTP en Servidor Standalone PWA (`CP-H33-PWA-12`)
```bash
PORT=3002 HOSTNAME=127.0.0.1 node .next/standalone/server.js &
curl -sS -I http://127.0.0.1:3002/terreno/login
curl -sS -I http://127.0.0.1:3002/terreno/patrulla/misiones
curl -sS -I http://127.0.0.1:3002/terreno/patrulla/misiones/60000000-0000-4000-8000-000000000033
curl -sS -i http://127.0.0.1:3002/terreno/manifest.webmanifest
```
**Respuestas Obtenidas:**
```http
HTTP/1.1 200 OK
x-nextjs-cache: HIT
Content-Type: text/html; charset=utf-8
Content-Length: 13383

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones%2F60000000-0000-4000-8000-000000000033

HTTP/1.1 200 OK
content-type: application/manifest+json

{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL","icons":[...]}
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

> **Alcance Arquitectónico de `sgrai-pwa`:** Conforme a la separación estricta de roles del SGRAI, las acciones de creación y asignación del rol **Encargado** (`POST /api/eventos-atp/prevencion/{id}/recursos`, bloqueo `SELECT FOR UPDATE` §3.6, actualización atómica de `evento_prevencion_recurso` y `cantidad_en_uso`, y validación RBAC `misiones:asignar`) residen en `sgrai-api` y `sgrai-web`. La matriz siguiente traza cada criterio de aceptación de HU-33 en su manifestación verificable dentro del cliente de terreno `sgrai-pwa` para el rol **Patrulla Verificadora**.

| Criterio de Aceptación (CA) / Regla | Alcance en `sgrai-pwa` (Patrulla Verificadora) | ID Casos / Defectos Asociados | Estado de Cobertura | Dictamen |
|---|---|---|---|---|
| **CA-1: Sección de asignación en vista de evento de prevención (`evento_prevencion`)** | Contrato OpenAPI incorporado (`api-generated.d.ts`) y visualización del evento preventivo y punto crítico en `PrevencionMisionCard` (la asignación pertenece a `sgrai-web`). | `CP-H33-PWA-03`, `CP-H33-PWA-05`, `CP-H33-PWA-06`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05`, `BUG-H33-PWA-01` | Cubierto (Contraparte Cliente) | Con Observaciones (Conflictos con `develop`) |
| **CA-2: Misión `tipo_mision = 'PREVENCION'` vinculada a `evento_prevencion_id` y transición de patrulla a `EN_PREVENCION`** | Recepción, listado, detalle y aceptación de misiones `PREVENCION` sin incidente (§3.4), reflejando `EN_PREVENCION` en detalle y `/perfil`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09`, `CP-H33-PWA-10`, `CP-H33-PWA-11`, `BUG-H33-PWA-02`, `BUG-H33-PWA-07`, `BUG-H33-PWA-08` | Parcial | Con Observaciones (`TerrenoMisionesPendientes` y `fechaInicio`) |
| **CA-3: Selección de insumos del inventario con cantidad asignada** | Visualización en terreno de activos individuales e insumos a granel con cantidad asignada y unidad de medida trazados por `mision_id` (la selección pertenece a `sgrai-web`). | `CP-H33-PWA-02`, `CP-H33-PWA-05`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05` | 100% (Contraparte Cliente) | Cumplido |
| **CA-4: Regla §3.6 de inventario (`SELECT FOR UPDATE`, stock efectivo y exclusión en mantención)** | Regla de negocio canónica implementada en `sgrai-api`; `sgrai-pwa` tipifica el contrato OpenAPI de `POST /api/eventos-atp/prevencion/{id}/recursos` y visualiza estados resultantes (`DISPONIBLE`, `BAJO_STOCK`, `ASIGNADO`, `EN_MANTENCION`). | `CP-H33-PWA-05`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **CA-5: Persistencia en `evento_prevencion_recurso` y actualización atómica de `cantidad_en_uso`** | Persistencia atómica en `sgrai-api`; `sgrai-pwa` consume y filtra registros por `evento_prevencion_recurso.mision_id` y los cachea en IndexedDB. | `CP-H33-PWA-02`, `CP-H33-PWA-03`, `CP-H33-PWA-04`, `BUG-H33-PWA-02`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **CA-6: Emisión en tiempo real de `prevencion:actualizada` y `recurso:actualizado`** | Suscripción fail-closed a `prevencion:actualizada` y escucha de `recurso:actualizado` con disparo único de `sgrai:mision-sincronizada`. Queda pendiente preservar `fechaInicio` ante re-emisiones posteriores a la aceptación. | `CP-H33-PWA-07`, `CP-H33-PWA-13`, `BUG-H33-PWA-03`, `BUG-H33-PWA-06`, `BUG-H33-PWA-08` | Parcial | Con Observaciones |
| **CA-7: Permiso RBAC `misiones:asignar` y control de acceso en terreno** | `misiones:asignar` aplicado en `sgrai-api`/`sgrai-web`; en `sgrai-pwa` se exige `misiones:terreno:verificar` para aceptar/rechazar, redirección 307 sin cookie, cierre de sesión ante 401 y permiso `misiones:terreno:verificar` incorporado en `GET /api/eventos-atp/prevencion/{id}`. | `CP-H33-PWA-03`, `CP-H33-PWA-08`, `CP-H33-PWA-12`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **Regla §3.4: Misión preventiva sin incidente previo** | Exclusión de formularios de categorización (H37), prioridad (H38) y dictamen/cierre de incidente (H39), y persistencia válida con `incidenteId: ""` y `estadoIncidente: null`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09` | 100% | Cumplido |

---

## 7. Dictamen Final de Re-Test de QA

El Re-Test sobre `feature/h33-asignar-recursos-prevencion` confirma la **corrección satisfactoria de cinco de los seis defectos iniciales (`BUG-H33-PWA-02` a `BUG-H33-PWA-06`)**, así como la restauración de HU-69, la limpieza total de ESLint y la aprobación del 100% de las 407 pruebas automatizadas locales.

No obstante, la integración posterior del PR #13 (H68) en `develop` dejó **9 conflictos de fusión activos** en `feature/h33-asignar-recursos-prevencion` (`BUG-H33-PWA-01`), se perdió accidentalmente `humanizarTextoConEnums` en `rechazarMision`, y la inspección de regresión identificó dos defectos adicionales en el flujo de inicio y actualización en tiempo real (`BUG-H33-PWA-07` y `BUG-H33-PWA-08`). En consecuencia, la rama **requiere resolución de conflictos contra `develop` y los ajustes indicados antes de aprobarse para merge**.

**Dictamen:** **RECHAZADO EN RE-TEST — CAMBIOS SOLICITADOS (`CHANGES REQUESTED`)**
