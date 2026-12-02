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
**Fecha de Re-Test (Ciclo 1):** 2026-12-01 14:35:00 -03:00  
**Fecha de Re-Test (Ciclo 2):** 2026-12-01 23:47:00 -03:00  
**Fecha de Re-Test Final:** (Pendiente)  
**Herramientas de Certificación:** Vitest v3.2.7, React Testing Library v16.3.3, JSDOM v30.0.1, Fake IndexedDB v6.2.6, TypeScript v5, ESLint v9, Next.js v16.3.4 (Webpack), Socket.io Client v4.8.3, cURL  
**Resultado Global:** RECHAZADO EN RE-TEST — Cambios Solicitados (8 Defectos Corregidos / 13 Casos Aprobados / 1 Regresión Abierta de Severidad Alta)

---

## 1. Resumen Ejecutivo

El presente informe formaliza la auditoría técnica forense, ejecución de pruebas y segundo ciclo de Re-Test de la Historia de Usuario **HU-33** en el repositorio `sgrai-pwa` (rama `feature/h33-asignar-recursos-prevencion`). Conforme a la arquitectura distribuida del sistema SGRAI, mientras `sgrai-api` y `sgrai-web` concentran las capacidades del rol **Encargado** (asignación transaccional con bloqueo `SELECT FOR UPDATE`, validación de stock y permiso RBAC `misiones:asignar` sobre `POST /api/eventos-atp/prevencion/{id}/recursos`), el cliente de terreno `sgrai-pwa` implementa la contraparte operativa del rol **Patrulla Verificadora**: recepción en tiempo real del evento `prevencion:actualizada`, visualización del evento preventivo y punto crítico sin incidente previo (§3.4), despliegue diferenciado de activos individuales e insumos a granel trazados por `mision_id`, aceptación en línea u offline con preservación del estado operativo `EN_PREVENCION`, y reflejo en bandeja, pantalla de inicio y perfil.

Durante el **segundo ciclo de Re-Test** (2026-12-01 23:47) sobre las correcciones aplicadas tras el rechazo previo:

- Se verificó la **resolución satisfactoria de los tres defectos pendientes del ciclo anterior (`BUG-H33-PWA-01`, `BUG-H33-PWA-07` y `BUG-H33-PWA-08`)**:
  - **`BUG-H33-PWA-01`:** La rama integró `origin/develop` (PR #13 H68) con **0 conflictos de fusión** (`git merge-tree --write-tree --messages origin/develop HEAD` con código de salida `0`), adoptando `MisionDetalleShared` y `MisionDetailLayout.module.css` en `PatrullaMisionDetailPage`, unificando `ReporteTerrenoBase`, `chipVariants.ts`, `offlineQueue.ts`, `types/offline.ts`, `docs/api/contratos-terreno.md` y `api-generated.d.ts`, y restaurando `humanizarTextoConEnums(errorMsg)` en `rechazarMision`.
  - **`BUG-H33-PWA-07`:** `TerrenoMisionesPendientes.tsx` eliminó la restricción `tipoMision: 'VERIFICACION'` para patrullas, previniendo el borrado de misiones `PREVENCION` en IndexedDB y renderizando el chip `Prevención` con tipología formateada mediante `formatearTipologia`.
  - **`BUG-H33-PWA-08`:** `procesarPrevencionActualizada` en `notificacionesService.ts` ahora preserva `fechaInicio`, `fechaDespacho`, `codigoIncidente`, `direccion`, `tipologia` y `prioridad` previos cuando un payload posterior de `prevencion:actualizada` llega sin bloque `evento` completo.
- La suite automatizada completa pasó con **72 archivos y 432 pruebas en verde** (`npm test -- --run`), verificación de tipos limpia (`npx tsc --noEmit`), ESLint limpio (`npm run lint` con `0` errores y `0` warnings), ausencia de `next/font/google`, compilación de producción Webpack exitosa (`npm run build`) y smoke test HTTP `200`/`307` en servidor standalone.
- Sin embargo, la auditoría forense de diff entre el commit de merge con `origin/develop` y el commit posterior de correcciones detectó **una nueva regresión activa de severidad Alta (`BUG-H33-PWA-09`)**: al editar `src/services/misionesService.ts` para restaurar `humanizarTextoConEnums(errorMsg)` en el último commit de correcciones, se eliminaron accidentalmente tres resguardos de **HU-68** provenientes de `origin/develop` (`accion.tipo !== 'CERRAR_FAENA'` en `obtenerReferenciasOutboxPendientes()`, y la evaluación de estado `'EN_TERRENO'` en `estadoPermiteOptimista` dentro de `sincronizarMisiones` y `obtenerDetalleMision`).

En consecuencia, la rama queda **rechazada en segundo Re-Test hasta restaurar los resguardos de HU-68 eliminados en `src/services/misionesService.ts`**.

---

## 2. Registro Técnico de Defectos

### BUG-H33-PWA-09: Regresión funcional y offline de HU-68 en `misionesService.ts` por eliminación accidental de `CERRAR_FAENA` y `EN_TERRENO`
- **Severidad:** Alta
- **Componente:** `src/services/misionesService.ts` (líneas 233-240, 305-306 y 478-479)
- **Descripción:** Al aplicar los últimos ajustes en `src/services/misionesService.ts` después del commit de fusión con `origin/develop` (`merge: sincronizar origin/develop preservando H68 y HU-33 (BUG-H33-PWA-01)`), el commit posterior (`fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08`) revirtió inadvertidamente tres resguardos propios de HU-68 integrados desde `origin/develop`:
  1. En `obtenerReferenciasOutboxPendientes()` (líneas 233-239), se eliminó la comprobación `accion.tipo !== 'CERRAR_FAENA' &&`, haciendo que las acciones `CERRAR_FAENA` encoladas en IndexedDB (`outbox`) queden ignoradas (`continue`).
  2. En `sincronizarMisiones()` (líneas 305-306) y en `obtenerDetalleMision()` (líneas 478-479), se eliminó `estadoItemStr === 'EN_TERRENO'` / `estadoRemotoStr === 'EN_TERRENO'` de `estadoPermiteOptimista`, quedando reducido a `estado === 'DESPACHADA' || estado === 'EN_CURSO'`.
- **Causa Raíz:** Edición posterior sobre una copia previa o reformateada de `src/services/misionesService.ts` que sobrescribió los cambios heredados de HU-68 al restaurar `humanizarTextoConEnums(errorMsg)`.
- **Impacto:**
  1. Si una cuadrilla cuya misión remota permanece en estado `EN_TERRENO` realiza el cierre de faena sin conexión (`CERRAR_FAENA` en `outbox`, misión marcada localmente como `COMPLETADA`, `sincronizacionPendiente: true`, `reporteCuadrillaEnviado: true`, `fechaCierre` y `reportesTerreno`), al ejecutarse `sincronizarMisiones()` o `obtenerDetalleMision()` antes de vaciar la cola diferida, `estadoPermiteOptimista` evalúa a `false` y anula `mantenerOptimista`. Por los resguardos de HU-68 dependientes de `mantenerOptimista` (líneas 786, 832, 846, 886, 917 y 923), el cliente sobrescribe y revierte el estado optimista `COMPLETADA` a `EN_TERRENO`, pierde `reporteCuadrillaEnviado`, `fechaCierre` y `sincronizacionPendiente`.
  2. Incluso con estado remoto `EN_CURSO`, `obtenerReferenciasOutboxPendientes()` deja de registrar misiones con `CERRAR_FAENA` pendiente en `tieneOutboxPendiente`, rompiendo la paridad de protección frente al resto de mutaciones offline (`ACEPTAR_MISION`, `ENVIAR_REPORTE`, `RECHAZAR_MISION`).
  3. Integrar esta rama hacia `develop` reintroduciría la pérdida de estos resguardos de PR #13 (H68).
- **Estado:** ABIERTO

### BUG-H33-PWA-01: Conflictos de fusión contra `develop` y pérdida previa de `humanizarTextoConEnums` en `rechazarMision`
- **Severidad:** Crítica
- **Componentes:** Rama `feature/h33-asignar-recursos-prevencion`, `docs/api/contratos-terreno.md`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`, `src/components/misiones/ReporteTerrenoBase.module.css`, `src/components/misiones/ReporteTerrenoBase.tsx`, `src/lib/utils/chipVariants.ts`, `src/services/misionesService.ts`, `src/services/offlineQueue.ts`, `src/types/api-generated.d.ts`, `src/types/offline.ts`
- **Descripción:** La rama acumulaba 9 conflictos de fusión frente a `develop` tras el merge de PR #13 (H68) y había perdido `humanizarTextoConEnums(errorMsg)` en `rechazarMision`.
- **Causa Raíz:** Divergencia temporal tras la integración del PR #13 en `develop` y pérdida del ajuste durante el rebase inicial.
- **Impacto:** Bloqueo de merge limpio del PR en GitHub y exposición potencial de enums técnicos en errores de rechazo.
- **Estado:** CORREGIDO (Verificado en Re-Test Ciclo 2: `git merge-tree --write-tree --messages origin/develop HEAD` finaliza con `0` conflictos y `rechazarMision` humaniza mensajes técnicos en `misionesService.ts` línea 1258, validado por prueba de regresión en `misionesService.test.ts`; la regresión secundaria introducida en otras líneas de `misionesService.ts` queda registrada en `BUG-H33-PWA-09`).

### BUG-H33-PWA-02: Sobrescritura forzada a estado `DESPACHADA` y descarte de actualizaciones posteriores en `procesarPrevencionActualizada`
- **Severidad:** Alta
- **Componente:** `src/services/notificacionesService.ts`
- **Descripción:** Al recibir `prevencion:actualizada`, la función fijaba `estado: 'DESPACHADA'`, descartaba actualizaciones de recursos cuando `duplicado === true` y sobrescribía mutaciones optimistas offline pendientes (`sincronizacionPendiente: true`).
- **Causa Raíz:** Reutilización directa de `mapearAlertaAMisionLocal` con corte anticipado por deduplicación sin lectura previa de IndexedDB.
- **Impacto:** Pérdida de estado real de misión, recursos desactualizados en re-emisiones y reversión de aceptaciones offline.
- **Estado:** CORREGIDO (Verificado en Re-Test mediante inspección de `procesarPrevencionActualizada` y pruebas de regresión en `notificacionesService.test.ts`).

### BUG-H33-PWA-03: Filtro fail-open de unidad en `handlePrevencionActualizada` y triple recarga HTTP concurrente por cada evento `prevencion:actualizada`
- **Severidad:** Alta
- **Componentes:** `src/context/NotificacionesTerrenoContext.tsx`, `src/hooks/useTerrenoSocket.ts`, `src/app/(terreno)/perfil/page.tsx`
- **Descripción:** El filtro de `patrulla.id` permitía procesar payloads sin identificador de patrulla y `useTerrenoSocket.ts` duplicaba la escucha de `prevencion:actualizada` emitiendo múltiples eventos DOM simultáneos.
- **Causa Raíz:** Guarda fail-open y duplicidad de suscripciones DOM/Socket.
- **Impacto:** Procesamiento indebido de eventos sin unidad y múltiples ciclos HTTP redundantes.
- **Estado:** CORREGIDO (Verificado en Re-Test en `NotificacionesTerrenoContext.test.tsx` y `useTerrenoSocket.test.ts`).

### BUG-H33-PWA-04: Brecha de contrato OpenAPI en carga fría de misiones preventivas y pérdida de metadatos `estadoRecurso`
- **Severidad:** Media
- **Componentes:** `src/services/misionesService.ts`, `src/types/api-generated.d.ts`
- **Descripción:** `GET /api/misiones/{id}` omitía `eventoPrevencionId` y `estadoRecurso` en `patrulla.recursos`, `GET /api/eventos-atp/prevencion/{id}` excluía `misiones:terreno:verificar` y `obtenerDetalleMision` descartaba `estadoRecurso` al priorizar `d.patrulla.recursos`.
- **Causa Raíz:** Contrato OpenAPI incompleto y estrategia de reemplazo sin fusión por `recursoId`.
- **Impacto:** Contexto incompleto en carga fría y pérdida de badges de inventario (`Bajo stock`).
- **Estado:** CORREGIDO (Verificado en Re-Test en `api-generated.d.ts` y `misionesService.test.ts`).

### BUG-H33-PWA-05: Falta de mapeo canónico del estado `EN_EJECUCION`, divergencia con manual H33 y etiqueta duplicada en `PrevencionMisionCard`
- **Severidad:** Media
- **Componentes:** `src/lib/utils/labels.ts`, `src/lib/utils/chipVariants.ts`, `src/components/misiones/PrevencionMisionCard.tsx`
- **Descripción:** `EN_EJECUCION` carecía de etiqueta acentuada y variante `warning`, `PrevencionMisionCard` duplicaba `"Asignado"` y omitía el aviso documentado de recursos en otras misiones.
- **Causa Raíz:** Ajuste parcial previo sin actualizar diccionarios, componente y manual.
- **Impacto:** Etiqueta sin tilde, redundancia visual y desalineación con manual de usuario.
- **Estado:** CORREGIDO (Verificado en Re-Test en `PrevencionMisionCard.test.tsx` y `labels.test.ts`).

### BUG-H33-PWA-06: Omisión de estados terminales `CANCELADA`/`RECHAZADA` en modo solo lectura de detalle y falta de escucha para `recurso:actualizado`
- **Severidad:** Media
- **Componentes:** `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`, `src/hooks/useTerrenoSocket.ts`
- **Descripción:** `esFinalizada` excluía `CANCELADA` y `RECHAZADA` y `useTerrenoSocket` no escuchaba `recurso:actualizado`.
- **Causa Raíz:** Lista incompleta de estados terminales y falta de suscripción Socket.io al evento de inventario.
- **Impacto:** Omisión de aviso de solo lectura en misiones canceladas/rechazadas y falta de refresco reactivo ante cambios de stock.
- **Estado:** CORREGIDO (Verificado en Re-Test en `PatrullaDetailPage.test.tsx` y `useTerrenoSocket.test.ts`).

### BUG-H33-PWA-07: Filtro restrictivo `tipoMision: 'VERIFICACION'` en `TerrenoMisionesPendientes` oculta misiones preventivas en Inicio y purga el caché IndexedDB
- **Severidad:** Alta
- **Componentes:** `src/components/terreno/TerrenoMisionesPendientes.tsx`, `src/services/offlineQueue.ts`
- **Descripción:** `TerrenoMisionesPendientes` filtraba patrullas por `tipoMision: 'VERIFICACION'`, ocultando despachos `PREVENCION` pendientes en Inicio, omitiendo `formatearTipologia` y el chip `Prevención`, y purgando misiones preventivas desde `guardarMisionesLocales`.
- **Causa Raíz:** Omisión del ajuste de filtro en `TerrenoMisionesPendientes.tsx`.
- **Impacto:** Pérdida de visibilidad de despachos preventivos en Inicio y borrado en caché local offline.
- **Estado:** CORREGIDO (Verificado en Re-Test Ciclo 2: `TerrenoMisionesPendientes.tsx` consulta sin `tipoMision` para patrullas, formatea tipología con `formatearTipologia()` y renderiza `<Chip variant="teal" size="sm">Prevención</Chip>`, validado en `TerrenoMisionesPendientes.test.tsx`).

### BUG-H33-PWA-08: Sobrescritura de `fechaInicio` con `null` y de metadatos previos en `procesarPrevencionActualizada`
- **Severidad:** Media
- **Componente:** `src/services/notificacionesService.ts` (líneas 212-247)
- **Descripción:** La fusión `{ ...previa, ...baseMision }` sobrescribía `fechaInicio` con `null` y metadatos previos cuando `prevencion:actualizada` omitía `evento`.
- **Causa Raíz:** Falta de preservación explícita de `fechaInicio`, `fechaDespacho` y atributos previos ante payloads parciales.
- **Impacto:** Pérdida de fecha de inicio en cabecera y reemplazo de dirección o prioridad por valores por defecto ante actualizaciones parciales.
- **Estado:** CORREGIDO (Verificado en Re-Test Ciclo 2: `procesarPrevencionActualizada` conserva `fechaInicio`, `fechaDespacho`, `codigoIncidente`, `direccion`, `tipologia`, `prioridad` y `coordenadas` previas cuando faltan en el payload, validado en `notificacionesService.test.ts`).

---

## 3. Matriz Consolidada de 13 Columnas

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H33-PWA-09 | Preservación de resguardos H68 (`CERRAR_FAENA` en outbox y estado remoto `EN_TERRENO`) en `misionesService.ts` | Regresión / Offline | Servicio | Alta | Misión de cuadrilla en estado remoto `EN_TERRENO` con cierre offline `CERRAR_FAENA` pendiente en IndexedDB (`outbox`) | `sincronizarMisiones` y `obtenerDetalleMision` con `d.estado: "EN_TERRENO"` y `outbox` conteniendo `tipo: "CERRAR_FAENA"` | Incluir `CERRAR_FAENA` en `obtenerReferenciasOutboxPendientes()` y `EN_TERRENO` en `estadoPermiteOptimista` para no revertir cierre local `COMPLETADA` | El último commit eliminó `accion.tipo !== 'CERRAR_FAENA'` y `EN_TERRENO` en `misionesService.ts` (líneas 233-240, 305-306 y 478-479), anulando `mantenerOptimista` cuando el servidor responde `EN_TERRENO` | ABIERTO | 2026-12-01 23:47 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-01 | Integración Gitflow limpia contra `develop` sin conflictos ni pérdida de humanización | Integración / Versionado | Sistema | Crítica | Rama `feature/h33-asignar-recursos-prevencion` sincronizada frente a `origin/develop` | `git merge-tree --write-tree --messages origin/develop HEAD`; revisión y prueba unitaria de `rechazarMision` | 0 conflictos de fusión contra `origin/develop`, coexistencia de H68 + HU-33 y restauración de `humanizarTextoConEnums` en `rechazarMision` | Merge ejecutado con 0 conflictos, arquitectura `MisionDetalleShared` adoptada y `humanizarTextoConEnums(errorMsg)` restaurado (`misionesService.test.ts` 33/33 en verde) | CORREGIDO | 2026-11-30 12:49 | 2026-12-01 23:47 | merge: sincronizar origin/develop preservando H68 y HU-33 (BUG-H33-PWA-01); fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08 |
| BUG-H33-PWA-07 | Visualización y preservación en IndexedDB de misiones `PREVENCION` en `TerrenoMisionesPendientes` | Funcional / Offline | Integración | Alta | Patrulla activa en pantalla de inicio (`/terreno`) con misión `PREVENCION` en estado `DESPACHADA` | `TerrenoMisionesPendientes` invocando `sincronizarMisiones({ patrullaId: "pat-1" })` sin restricción de `tipoMision` | Consultar sin `tipoMision: 'VERIFICACION'`, mostrar despachos preventivos con `formatearTipologia` y chip `Prevención` sin purgar IndexedDB | Parametrización filtrada únicamente para cuadrilla; renderiza código `PREV-2026-0010`, chip `Prevención` y `Limpieza colectores` (`TerrenoMisionesPendientes.test.tsx` 4/4 en verde) | CORREGIDO | 2026-12-01 14:35 | 2026-12-01 23:47 | fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08 |
| BUG-H33-PWA-08 | Preservación de `fechaInicio`, `fechaDespacho` y metadatos locales en `procesarPrevencionActualizada` | Funcional / Offline | Servicio | Media | Misión `PREVENCION` previamente aceptada en IndexedDB (`estado: "EN_CURSO"`, `fechaInicio: "2026-12-01T10:00:00Z"`) | Evento `prevencion:actualizada` posterior con `recursos[]` sin bloque `evento` ni `fechaInicio` | Preservar `fechaInicio`, `fechaDespacho`, `codigoIncidente`, `direccion`, `tipologia`, `prioridad` y `coordenadas` existentes mientras se actualizan recursos | Conserva exactamente todos los metadatos y marcas temporales previas mientras actualiza `recursosPrevencion` (`notificacionesService.test.ts` 9/9 en verde) | CORREGIDO | 2026-12-01 14:35 | 2026-12-01 23:47 | fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08 |
| BUG-H33-PWA-02 | Preservación de estado real, actualización incremental y protección offline en `procesarPrevencionActualizada` | Funcional / Offline | Servicio | Alta | Evento `prevencion:actualizada` con `mision.estado: 'EN_CURSO'`, re-emisión con recursos y misión con `sincronizacionPendiente: true` | `{ mision: { id: "mis-prev-201", estado: "EN_CURSO" }, recursos: [...] }` re-emitido y con `obtenerMisionLocalPorId` pendiente | Persistir `payload.mision.estado`, actualizar recursos en IndexedDB ante re-emisiones y proteger estado optimista offline | `procesarPrevencionActualizada` respeta `EN_CURSO`, actualiza 2 recursos en re-emisión y protege estado optimista (`notificacionesService.test.ts` 9/9 en verde) | CORREGIDO | 2026-11-30 12:45 | 2026-12-01 23:47 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-03 | Aislamiento fail-closed de unidad y disparo único de recarga ante `prevencion:actualizada` | Seguridad / Tiempo Real | Contexto / Hook | Alta | Patrulla autenticada `patrulla-uuid-999` conectada a Socket.io | Evento `prevencion:actualizada` con `patrulla: undefined` y evento válido en `useTerrenoSocket` / `NotificacionesTerrenoContext` | Descartar payloads sin `patrulla.id === unidadId` y emitir únicamente `sgrai:mision-sincronizada` sin duplicados | Filtro fail-closed descarta eventos sin `patrulla.id` y `useTerrenoSocket` no duplica `prevencion:actualizada` (`NotificacionesTerrenoContext.test.tsx` 6/6 y `useTerrenoSocket.test.ts` 6/6) | CORREGIDO | 2026-11-30 12:46 | 2026-12-01 23:47 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-04 | Carga fría de contexto preventivo desde OpenAPI y preservación de `estadoRecurso` | Integración / Contrato | Servicio | Media | Sesión patrulla sin evento WebSocket previo consultando `GET /api/misiones/{id}` | Respuesta con `eventoPrevencionId`, `patrulla.recursos` y datos previos con `estadoRecurso: "BAJO_STOCK"` | Exponer `eventoPrevencionId` y `estadoRecurso` en `api-generated.d.ts`, habilitar `misiones:terreno:verificar` en evento y fusionar por `recursoId` | Contrato OpenAPI actualizado (`eventoPrevencionId`, `estadoRecurso`, RBAC) y fusión en `obtenerDetalleMision` preserva `BAJO_STOCK` (`misionesService.test.ts` 33/33 en verde) | CORREGIDO | 2026-11-30 12:47 | 2026-12-01 23:47 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-05 | Mapeo canónico de `EN_EJECUCION`, coherencia con manual H33 y etiquetas no duplicadas en `PrevencionMisionCard` | Funcional / UI / Docs | Componente | Media | Misión preventiva con `eventoPrevencion.estado = 'EN_EJECUCION'`, `recursosEventoPrevencion` y recurso con `estadoRecurso = 'ASIGNADO'` | `formatearEstado('EN_EJECUCION')`; renderizado de `PrevencionMisionCard` | Mostrar `"En ejecución"` con chip `warning`, etiqueta `"Cantidad"` y aviso `aviso-recursos-otros-evento` consistente con manual H33 | Renderiza `"En ejecución"`, `"Cantidad"` (2 veces), `"Asignado"` (1 vez) y `"1 recurso asignado a otras misiones del despliegue"` | CORREGIDO | 2026-11-30 12:48 | 2026-12-01 23:47 | fix(patrulla): resolver observaciones de QA para HU-33 |
| BUG-H33-PWA-06 | Modo solo lectura en misiones preventivas `CANCELADA`/`RECHAZADA` y escucha de `recurso:actualizado` | Funcional / Tiempo Real | Componente / Hook | Media | Misión preventiva con `estado = 'CANCELADA'` / `'RECHAZADA'` y emisión Socket.io de `recurso:actualizado` | `mision.estado: "CANCELADA" \| "RECHAZADA"`; evento Socket.io `recurso:actualizado` | Mostrar `Solo lectura` en estados terminales y despachar `sgrai:mision-sincronizada` ante `recurso:actualizado` | `Solo lectura` verificado en `CANCELADA` y `RECHAZADA` y listener `recurso:actualizado` verificado con limpieza al desmontar | CORREGIDO | 2026-11-30 12:48 | 2026-12-01 23:47 | fix(patrulla): resolver observaciones de QA para HU-33 |
| CP-H33-PWA-01 | Extracción y validación WGS84 de coordenadas GeoJSON `Point` de puntos críticos | Funcional / Datos | Unidad | Alta | Utilidad `extraerCoordenadasGeoJson` disponible | `{ type: "Point", coordinates: [-73.2459, -39.8142] }`, cadena JSON serializada y casos inválidos (`Polygon`, `lng: -200`) | Extraer `{ lat, lng }` válidos y retornar `undefined` ante geometrías inválidas o fuera de rango | Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-02 | Normalización y filtrado de recursos logísticos por `evento_prevencion_recurso.mision_id` | Funcional / Datos | Unidad | Crítica | Arreglo mixto de insumos a granel y activos individuales de múltiples misiones | Recursos con `misionId: "mis-1"`, `misionId: "mis-2"` y `misionId: null` con `totalMisionesEvento: 1` | Separar estrictamente `propios` vs `otrosEvento` por `misionId` y atribuir nulos solo si existe 1 misión | Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-03 | Consulta, caché IndexedDB y degradación resiliente de `GET /api/eventos-atp/prevencion/{id}` | Funcional / Resiliencia | Servicio | Crítica | Cliente `apiClient` y almacenamiento IndexedDB `catalogos` | `GET /api/eventos-atp/prevencion/ev-100` con respuestas `200`, `401`, `403` y `navigator.onLine = false` | Cachear `evento_prevencion_{id}` en 200, cerrar sesión en 401 y degradar a caché en 403 u offline | Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-04 | Sincronización y enriquecimiento de misión `PREVENCION` sin incidente previo (§3.4) | Funcional / Integración | Servicio | Crítica | Patrulla con misión `tipoMision: "PREVENCION"` e `incidente: null` | `GET /api/misiones?patrullaId=pat-1` + `GET /api/misiones/mis-prev-h33` + `GET /api/eventos-atp/prevencion/ev-33` | Persistir `incidenteId: ""`, `estadoIncidente: null`, coordenadas del punto crítico y recursos propios filtrados | Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-05 | Renderizado de `PrevencionMisionCard` con activos individuales, insumos a granel, mapa y Flat UI sin emojis | Funcional / UI / UX | Componente | Alta | Misión `PREVENCION` con `eventoPrevencion`, `puntoCritico` y 2 recursos (individual y granel) | Motobomba Honda (`esIndividual: true`, `1 unidad`) y Sacos de arena (`esIndividual: false`, `40 sacos`, `BAJO_STOCK`) | Mostrar evento, punto crítico, botón mapa >= 48px con `border-radius: 0px`, chips diferenciados y 0 emojis Unicode | Todos los campos, botones e iconos `lucide-react` renderizados correctamente sin emojis | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-06 | Degradación informativa offline en `PrevencionMisionCard` sin datos cacheados | Resiliencia / UI | Componente | Media | Misión `PREVENCION` básica sin `eventoPrevencion`, `puntoCritico` ni recursos y `esOffline = true` | `misionBasicaOffline` sin `datosAdicionales` | Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura | Notas `nota-prevencion-resumen-basico` y `sin-recursos-prevencion` desplegadas correctamente | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-07 | Alerta en tiempo real `prevencion:actualizada` con banner preventivo y supresión de ACK remoto `prev-*` | Funcional / Tiempo Real | Integración | Crítica | Patrulla `patrulla-uuid-999` suscrita en `NotificacionesTerrenoProvider` | Evento `prevencion:actualizada` con `codigo: "EVP-01"`, `mision.codigo: "MIS-PREV-01"` y 1 recurso | Desplegar `MisionAsignadaBanner` con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para `prev-*` | Banner renderizado, alerta sensorial activada, navegación a `/patrulla/misiones/mis-prev-1` y 0 ACKs remotos emitidos | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-08 | Aceptación de misión preventiva con estado `EN_PREVENCION` y exclusión de formularios H37/H38/H39 (§3.4) | Funcional / Regla Negocio | Integración | Crítica | Patrulla activa con permiso `misiones:terreno:verificar` en `/patrulla/misiones/[id]` | Click en botón "Aceptar Misión" sobre misión `PREVENCION` en estado `DESPACHADA` | Cambiar a `Operación Preventiva en Curso`, mostrar `Patrulla: En prevención`, `nota-operacion-preventiva` y no renderizar formularios de incidente | Transición ejecutada correctamente y `formularios-reporte-tecnico` excluido en todo momento (`PatrullaDetailPage.test.tsx` 16/16 en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-09 | Aceptación optimista offline de misión preventiva en cola `outbox` | Resiliencia / Offline | Servicio | Crítica | Misión `PREVENCION` en `DESPACHADA` con `navigator.onLine = false` | `aceptarMisionPatrulla("mis-prev-h33", { misionActual })` | Transicionar optimísticamente a `EN_CURSO`, `estadoPatrulla: "EN_PREVENCION"`, `estadoIncidente: null` y encolar `ACEPTAR_MISION` | Estado optimista y cola `outbox` generados correctamente sin sobrescribir `EN_PREVENCION` | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-10 | Visualización de misiones preventivas en bandeja `/patrulla/misiones` | Funcional / UI | Integración | Alta | Patrulla activa con misiones `VERIFICACION` y `PREVENCION` | Listado retornado por `sincronizarMisiones({ patrullaId })` sin restringir `tipoMision` | Mostrar tarjeta con insignia `Prevención territorial` y conteo de recursos logísticos asignados | Bandeja y `MisionCard` renderizan insignia y conteo de recursos correctamente (`PatrullaMisionesPage.test.tsx` 5/5 en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-11 | Reflejo de estado operativo `EN_PREVENCION` en métricas y vista `/perfil` | Funcional / Integración | Servicio / UI | Alta | Patrulla activa con al menos una misión `PREVENCION` en estado `DESPACHADA` o `EN_CURSO` | `obtenerMetricasPerfil(usuarioPatrulla, false)` | Retornar `estadoOperativoUnidad: "EN_PREVENCION"` y mostrar chip `En prevención` en `/perfil` | Métricas y estado operativo `EN_PREVENCION` calculados y expuestos correctamente (`perfilTerrenoService.test.ts` 7/7 en verde) | APROBADO | 2026-11-30 12:50 | 2026-12-01 23:47 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-12 | Compilación producción Webpack, TypeScript, ESLint limpio y smoke test HTTP standalone | Compilación / Sistema | Sistema | Alta | Dependencias instaladas en `sgrai-pwa` | `npm test -- --run`; `npm run lint`; `npx tsc --noEmit`; `npm run build`; `curl -I` sobre rutas PWA | 72/72 suites (432 tests), 0 errores y 0 warnings lint, 0 errores TS, build exitoso y HTTP 200/307 | Suite 432/432 en verde (25.62s), lint limpio (0 warnings), tsc limpio, build Webpack en 6.9s y respuestas HTTP 200/307 confirmadas | APROBADO | 2026-11-30 12:56 | 2026-12-01 23:47 | fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08 |
| CP-H33-PWA-13 | Suite de regresión automatizada para observaciones QA HU-33 (`BUG-H33-PWA-01`..`08`) | Regresión | Integración / Unidad | Alta | Suites de prueba actualizadas en la rama | `npm test -- -t "BUG-H33-PWA"` y suites específicas HU-33 | Pruebas de regresión ejecutadas sin errores | Cobertura de regresión ejecutada y aprobada (8/8 pruebas coincidentes en 6 archivos, 125/125 en los 14 archivos vinculados) | APROBADO | 2026-12-01 14:34 | 2026-12-01 23:47 | test(patrulla): agregar pruebas de regresión de QA para HU-33; fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08 |

---

## 4. Bloque TSV para Google Sheets

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H33-PWA-09	Preservación de resguardos H68 (CERRAR_FAENA en outbox y estado remoto EN_TERRENO) en misionesService.ts	Regresión / Offline	Servicio	Alta	Misión de cuadrilla en estado remoto EN_TERRENO con cierre offline CERRAR_FAENA pendiente en IndexedDB (outbox)	sincronizarMisiones y obtenerDetalleMision con d.estado: "EN_TERRENO" y outbox conteniendo tipo: "CERRAR_FAENA"	Incluir CERRAR_FAENA en obtenerReferenciasOutboxPendientes() y EN_TERRENO en estadoPermiteOptimista para no revertir cierre local COMPLETADA	El último commit eliminó accion.tipo !== 'CERRAR_FAENA' y EN_TERRENO en misionesService.ts (líneas 233-240, 305-306 y 478-479), anulando mantenerOptimista cuando el servidor responde EN_TERRENO	ABIERTO	2026-12-01 23:47	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-01	Integración Gitflow limpia contra develop sin conflictos ni pérdida de humanización	Integración / Versionado	Sistema	Crítica	Rama feature/h33-asignar-recursos-prevencion sincronizada frente a origin/develop	git merge-tree --write-tree --messages origin/develop HEAD; revisión y prueba unitaria de rechazarMision	0 conflictos de fusión contra origin/develop, coexistencia de H68 + HU-33 y restauración de humanizarTextoConEnums en rechazarMision	Merge ejecutado con 0 conflictos, arquitectura MisionDetalleShared adoptada y humanizarTextoConEnums(errorMsg) restaurado (misionesService.test.ts 33/33 en verde)	CORREGIDO	2026-11-30 12:49	2026-12-01 23:47	merge: sincronizar origin/develop preservando H68 y HU-33 (BUG-H33-PWA-01); fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08
BUG-H33-PWA-07	Visualización y preservación en IndexedDB de misiones PREVENCION en TerrenoMisionesPendientes	Funcional / Offline	Integración	Alta	Patrulla activa en pantalla de inicio (/terreno) con misión PREVENCION en estado DESPACHADA	TerrenoMisionesPendientes invocando sincronizarMisiones({ patrullaId: "pat-1" }) sin restricción de tipoMision	Consultar sin tipoMision: 'VERIFICACION', mostrar despachos preventivos con formatearTipologia y chip Prevención sin purgar IndexedDB	Parametrización filtrada únicamente para cuadrilla; renderiza código PREV-2026-0010, chip Prevención y Limpieza colectores (TerrenoMisionesPendientes.test.tsx 4/4 en verde)	CORREGIDO	2026-12-01 14:35	2026-12-01 23:47	fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08
BUG-H33-PWA-08	Preservación de fechaInicio, fechaDespacho y metadatos locales en procesarPrevencionActualizada	Funcional / Offline	Servicio	Media	Misión PREVENCION previamente aceptada en IndexedDB (estado: "EN_CURSO", fechaInicio: "2026-12-01T10:00:00Z")	Evento prevencion:actualizada posterior con recursos[] sin bloque evento ni fechaInicio	Preservar fechaInicio, fechaDespacho, codigoIncidente, direccion, tipologia, prioridad y coordenadas existentes mientras se actualizan recursos	Conserva exactamente todos los metadatos y marcas temporales previas mientras actualiza recursosPrevencion (notificacionesService.test.ts 9/9 en verde)	CORREGIDO	2026-12-01 14:35	2026-12-01 23:47	fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08
BUG-H33-PWA-02	Preservación de estado real, actualización incremental y protección offline en procesarPrevencionActualizada	Funcional / Offline	Servicio	Alta	Evento prevencion:actualizada con mision.estado: 'EN_CURSO', re-emisión con recursos y misión con sincronizacionPendiente: true	{ mision: { id: "mis-prev-201", estado: "EN_CURSO" }, recursos: [...] } re-emitido y con obtenerMisionLocalPorId pendiente	Persistir payload.mision.estado, actualizar recursos en IndexedDB ante re-emisiones y proteger estado optimista offline	procesarPrevencionActualizada respeta EN_CURSO, actualiza 2 recursos en re-emisión y protege estado optimista (notificacionesService.test.ts 9/9 en verde)	CORREGIDO	2026-11-30 12:45	2026-12-01 23:47	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-03	Aislamiento fail-closed de unidad y disparo único de recarga ante prevencion:actualizada	Seguridad / Tiempo Real	Contexto / Hook	Alta	Patrulla autenticada patrulla-uuid-999 conectada a Socket.io	Evento prevencion:actualizada con patrulla: undefined y evento válido en useTerrenoSocket / NotificacionesTerrenoContext	Descartar payloads sin patrulla.id === unidadId y emitir únicamente sgrai:mision-sincronizada sin duplicados	Filtro fail-closed descarta eventos sin patrulla.id y useTerrenoSocket no duplica prevencion:actualizada (NotificacionesTerrenoContext.test.tsx 6/6 y useTerrenoSocket.test.ts 6/6)	CORREGIDO	2026-11-30 12:46	2026-12-01 23:47	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-04	Carga fría de contexto preventivo desde OpenAPI y preservación de estadoRecurso	Integración / Contrato	Servicio	Media	Sesión patrulla sin evento WebSocket previo consultando GET /api/misiones/{id}	Respuesta con eventoPrevencionId, patrulla.recursos y datos previos con estadoRecurso: "BAJO_STOCK"	Exponer eventoPrevencionId y estadoRecurso en api-generated.d.ts, habilitar misiones:terreno:verificar en evento y fusionar por recursoId	Contrato OpenAPI actualizado (eventoPrevencionId, estadoRecurso, RBAC) y fusión en obtenerDetalleMision preserva BAJO_STOCK (misionesService.test.ts 33/33 en verde)	CORREGIDO	2026-11-30 12:47	2026-12-01 23:47	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-05	Mapeo canónico de EN_EJECUCION, coherencia con manual H33 y etiquetas no duplicadas en PrevencionMisionCard	Funcional / UI / Docs	Componente	Media	Misión preventiva con eventoPrevencion.estado = 'EN_EJECUCION', recursosEventoPrevencion y recurso con estadoRecurso = 'ASIGNADO'	formatearEstado('EN_EJECUCION'); renderizado de PrevencionMisionCard	Mostrar "En ejecución" con chip warning, etiqueta "Cantidad" y aviso aviso-recursos-otros-evento consistente con manual H33	Renderiza "En ejecución", "Cantidad" (2 veces), "Asignado" (1 vez) y "1 recurso asignado a otras misiones del despliegue"	CORREGIDO	2026-11-30 12:48	2026-12-01 23:47	fix(patrulla): resolver observaciones de QA para HU-33
BUG-H33-PWA-06	Modo solo lectura en misiones preventivas CANCELADA/RECHAZADA y escucha de recurso:actualizado	Funcional / Tiempo Real	Componente / Hook	Media	Misión preventiva con estado = 'CANCELADA' / 'RECHAZADA' y emisión Socket.io de recurso:actualizado	mision.estado: "CANCELADA" | "RECHAZADA"; evento Socket.io recurso:actualizado	Mostrar Solo lectura en estados terminales y despachar sgrai:mision-sincronizada ante recurso:actualizado	Solo lectura verificado en CANCELADA y RECHAZADA y listener recurso:actualizado verificado con limpieza al desmontar	CORREGIDO	2026-11-30 12:48	2026-12-01 23:47	fix(patrulla): resolver observaciones de QA para HU-33
CP-H33-PWA-01	Extracción y validación WGS84 de coordenadas GeoJSON Point de puntos críticos	Funcional / Datos	Unidad	Alta	Utilidad extraerCoordenadasGeoJson disponible	{ type: "Point", coordinates: [-73.2459, -39.8142] }, cadena JSON serializada y casos inválidos (Polygon, lng: -200)	Extraer { lat, lng } válidos y retornar undefined ante geometrías inválidas o fuera de rango	Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-02	Normalización y filtrado de recursos logísticos por evento_prevencion_recurso.mision_id	Funcional / Datos	Unidad	Crítica	Arreglo mixto de insumos a granel y activos individuales de múltiples misiones	Recursos con misionId: "mis-1", misionId: "mis-2" y misionId: null con totalMisionesEvento: 1	Separar estrictamente propios vs otrosEvento por misionId y atribuir nulos solo si existe 1 misión	Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-03	Consulta, caché IndexedDB y degradación resiliente de GET /api/eventos-atp/prevencion/{id}	Funcional / Resiliencia	Servicio	Crítica	Cliente apiClient y almacenamiento IndexedDB catalogos	GET /api/eventos-atp/prevencion/ev-100 con respuestas 200, 401, 403 y navigator.onLine = false	Cachear evento_prevencion_{id} en 200, cerrar sesión en 401 y degradar a caché en 403 u offline	Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-04	Sincronización y enriquecimiento de misión PREVENCION sin incidente previo (§3.4)	Funcional / Integración	Servicio	Crítica	Patrulla con misión tipoMision: "PREVENCION" e incidente: null	GET /api/misiones?patrullaId=pat-1 + GET /api/misiones/mis-prev-h33 + GET /api/eventos-atp/prevencion/ev-33	Persistir incidenteId: "", estadoIncidente: null, coordenadas del punto crítico y recursos propios filtrados	Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-05	Renderizado de PrevencionMisionCard con activos individuales, insumos a granel, mapa y Flat UI sin emojis	Funcional / UI / UX	Componente	Alta	Misión PREVENCION con eventoPrevencion, puntoCritico y 2 recursos (individual y granel)	Motobomba Honda (esIndividual: true, 1 unidad) y Sacos de arena (esIndividual: false, 40 sacos, BAJO_STOCK)	Mostrar evento, punto crítico, botón mapa >= 48px con border-radius: 0px, chips diferenciados y 0 emojis Unicode	Todos los campos, botones e iconos lucide-react renderizados correctamente sin emojis	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-06	Degradación informativa offline en PrevencionMisionCard sin datos cacheados	Resiliencia / UI	Componente	Media	Misión PREVENCION básica sin eventoPrevencion, puntoCritico ni recursos y esOffline = true	misionBasicaOffline sin datosAdicionales	Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura	Notas nota-prevencion-resumen-basico y sin-recursos-prevencion desplegadas correctamente	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-07	Alerta en tiempo real prevencion:actualizada con banner preventivo y supresión de ACK remoto prev-*	Funcional / Tiempo Real	Integración	Crítica	Patrulla patrulla-uuid-999 suscrita en NotificacionesTerrenoProvider	Evento prevencion:actualizada con codigo: "EVP-01", mision.codigo: "MIS-PREV-01" y 1 recurso	Desplegar MisionAsignadaBanner con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para prev-*	Banner renderizado, alerta sensorial activada, navegación a /patrulla/misiones/mis-prev-1 y 0 ACKs remotos emitidos	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-08	Aceptación de misión preventiva con estado EN_PREVENCION y exclusión de formularios H37/H38/H39 (§3.4)	Funcional / Regla Negocio	Integración	Crítica	Patrulla activa con permiso misiones:terreno:verificar en /patrulla/misiones/[id]	Click en botón "Aceptar Misión" sobre misión PREVENCION en estado DESPACHADA	Cambiar a Operación Preventiva en Curso, mostrar Patrulla: En prevención, nota-operacion-preventiva y no renderizar formularios de incidente	Transición ejecutada correctamente y formularios-reporte-tecnico excluido en todo momento (PatrullaDetailPage.test.tsx 16/16 en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-09	Aceptación optimista offline de misión preventiva en cola outbox	Resiliencia / Offline	Servicio	Crítica	Misión PREVENCION en DESPACHADA con navigator.onLine = false	aceptarMisionPatrulla("mis-prev-h33", { misionActual })	Transicionar optimísticamente a EN_CURSO, estadoPatrulla: "EN_PREVENCION", estadoIncidente: null y encolar ACEPTAR_MISION	Estado optimista y cola outbox generados correctamente sin sobrescribir EN_PREVENCION	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-10	Visualización de misiones preventivas en bandeja /patrulla/misiones	Funcional / UI	Integración	Alta	Patrulla activa con misiones VERIFICACION y PREVENCION	Listado retornado por sincronizarMisiones({ patrullaId }) sin restringir tipoMision	Mostrar tarjeta con insignia Prevención territorial y conteo de recursos logísticos asignados	Bandeja y MisionCard renderizan insignia y conteo de recursos correctamente (PatrullaMisionesPage.test.tsx 5/5 en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-11	Reflejo de estado operativo EN_PREVENCION en métricas y vista /perfil	Funcional / Integración	Servicio / UI	Alta	Patrulla activa con al menos una misión PREVENCION en estado DESPACHADA o EN_CURSO	obtenerMetricasPerfil(usuarioPatrulla, false)	Retornar estadoOperativoUnidad: "EN_PREVENCION" y mostrar chip En prevención en /perfil	Métricas y estado operativo EN_PREVENCION calculados y expuestos correctamente (perfilTerrenoService.test.ts 7/7 en verde)	APROBADO	2026-11-30 12:50	2026-12-01 23:47	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-12	Compilación producción Webpack, TypeScript, ESLint limpio y smoke test HTTP standalone	Compilación / Sistema	Sistema	Alta	Dependencias instaladas en sgrai-pwa	npm test -- --run; npm run lint; npx tsc --noEmit; npm run build; curl -I sobre rutas PWA	72/72 suites (432 tests), 0 errores y 0 warnings lint, 0 errores TS, build exitoso y HTTP 200/307	Suite 432/432 en verde (25.62s), lint limpio (0 warnings), tsc limpio, build Webpack en 6.9s y respuestas HTTP 200/307 confirmadas	APROBADO	2026-11-30 12:56	2026-12-01 23:47	fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08
CP-H33-PWA-13	Suite de regresión automatizada para observaciones QA HU-33 (BUG-H33-PWA-01..08)	Regresión	Integración / Unidad	Alta	Suites de prueba actualizadas en la rama	npm test -- -t "BUG-H33-PWA" y suites específicas HU-33	Pruebas de regresión ejecutadas sin errores	Cobertura de regresión ejecutada y aprobada (8/8 pruebas coincidentes en 6 archivos, 125/125 en los 14 archivos vinculados)	APROBADO	2026-12-01 14:34	2026-12-01 23:47	test(patrulla): agregar pruebas de regresión de QA para HU-33; fix(terreno,notificaciones): resolver observaciones QA BUG-H33-PWA-01/07/08
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola (Re-Test Ciclo 2)

### 5.1. Verificación de Integración Gitflow y Auditoría de Regresión (`BUG-H33-PWA-01` / `BUG-H33-PWA-09`)
```bash
git fetch --all --prune
git merge-tree --write-tree --messages origin/develop HEAD
git diff -w HEAD~1 HEAD -- src/services/misionesService.ts
```
**Evidencia Obtenida (merge sin conflictos + regresión detectada en `src/services/misionesService.ts`):**
```text
$ git merge-tree --write-tree --messages origin/develop HEAD
27b048647db92a29275686aba76cf46e5322e289
(exit code 0 — 0 conflictos)

$ git diff -w HEAD~1 HEAD -- src/services/misionesService.ts
--- a/src/services/misionesService.ts
+++ b/src/services/misionesService.ts
@@ -235,7 +235,6 @@ async function obtenerReferenciasOutboxPendientes(): Promise<{
         accion.tipo !== 'ACTUALIZAR_TIPOLOGIA' &&
         accion.tipo !== 'AJUSTAR_PRIORIDAD' &&
         accion.tipo !== 'ENVIAR_REPORTE' &&
-        accion.tipo !== 'CERRAR_FAENA' &&
         accion.tipo !== 'RECHAZAR_MISION'
       ) {
         continue;
@@ -303,11 +302,8 @@ export async function sincronizarMisiones(filtros?: FiltrosMisiones): Promise<Mi
         const tieneOutboxPendiente =
           misionesConOutbox.has(item.id) ||
           (Boolean(incidenteId) && incidentesConOutbox.has(incidenteId));
-        const estadoItemStr = String(item.estado);
         const estadoPermiteOptimista =
-          estadoItemStr === 'DESPACHADA' ||
-          estadoItemStr === 'EN_CURSO' ||
-          estadoItemStr === 'EN_TERRENO';
+          item.estado === 'DESPACHADA' || item.estado === 'EN_CURSO';
@@ -479,11 +475,8 @@ export async function obtenerDetalleMision(id: string): Promise<MisionLocal | nu
       const tieneOutboxPendiente =
         misionesConOutbox.has(d.id) ||
         (Boolean(incidenteIdRemoto) && incidentesConOutbox.has(incidenteIdRemoto));
-      const estadoRemotoStr = String(d.estado);
       const estadoPermiteOptimista =
-        estadoRemotoStr === 'DESPACHADA' ||
-        estadoRemotoStr === 'EN_CURSO' ||
-        estadoRemotoStr === 'EN_TERRENO';
+        d.estado === 'DESPACHADA' || d.estado === 'EN_CURSO';
@@ -1262,7 +1255,7 @@ export async function rechazarMision(
                 : status === 409
                   ? 'La misión no se encuentra en estado Despachada para ser rechazada.'
                   : `Error al rechazar la misión (${status}).`);
-      throw new MisionServiceError(status, errorMsg);
+      throw new MisionServiceError(status, humanizarTextoConEnums(errorMsg));
     }
```

### 5.2. Ejecución de Pruebas Específicas de Prevención, Inicio y Regresiones HU-33 (`CP-H33-PWA-01` a `CP-H33-PWA-13`)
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
  src/components/terreno/__tests__/TerrenoMisionesPendientes.test.tsx \
  "src/app/(terreno)/__tests__/TerrenoHomePage.test.tsx" \
  src/lib/utils/__tests__/formatters.test.ts \
  src/lib/utils/__tests__/labels.test.ts

npm test -- -t "BUG-H33-PWA"
```
**Evidencia Obtenida (extracto consolidado):**
```text
 ✓ src/lib/utils/__tests__/labels.test.ts (6 tests) 8ms
 ✓ src/lib/utils/__tests__/formatters.test.ts (11 tests) 15ms
 ✓ src/services/__tests__/prevencionService.test.ts (10 tests) 19ms
 ✓ src/services/__tests__/notificacionesService.test.ts (9 tests) 16ms
 ✓ src/services/__tests__/perfilTerrenoService.test.ts (7 tests) 24ms
 ✓ src/services/__tests__/misionesService.test.ts (33 tests) 103ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (6 tests) 63ms
 ✓ src/components/misiones/__tests__/MisionAsignadaBanner.test.tsx (7 tests) 202ms
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (6 tests) 171ms
 ✓ src/components/terreno/__tests__/TerrenoMisionesPendientes.test.tsx (4 tests) 168ms
 ✓ src/components/misiones/__tests__/PrevencionMisionCard.test.tsx (2 tests) 367ms
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (5 tests) 410ms
 ✓ src/app/(terreno)/__tests__/TerrenoHomePage.test.tsx (3 tests) 627ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (16 tests) 1183ms

 Test Files  14 passed (14)
      Tests  125 passed (125)
   Duration  5.40s

$ npm test -- -t "BUG-H33-PWA"
 Test Files  6 passed | 66 skipped (72)
      Tests  8 passed | 424 skipped (432)
   Duration  12.75s
```

### 5.3. Ejecución de Suite Completa, ESLint, TypeCheck, Fuentes y Build de Producción (`CP-H33-PWA-12`)
```bash
npm test -- --run
npm run lint && npx tsc --noEmit
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
npm run build
```
**Evidencia Obtenida:**
```text
 Test Files  72 passed (72)
      Tests  432 passed (432)
   Duration  25.62s

npm notice run sgrai-pwa@0.1.0 lint
npm notice run eslint

npm notice run sgrai-pwa@0.1.0 npx
npm notice run 'tsc' --noEmit

OK: sin Google Fonts

▲ Next.js 16.3.4 (webpack)
- Environments: .env.local
✓ Running next.config.ts took 131ms

  Creating an optimized production build ...
✓ Compiled successfully in 6.9s
✓ Finished TypeScript in 4.9s
✓ Collecting page data using 11 workers in 469ms
✓ Generating static pages using 11 workers (8/8) in 675ms
✓ Collecting build traces in 21.0s
✓ Finalizing page optimization in 21.0s
```

### 5.4. Verificación HTTP en Servidor Standalone PWA (`CP-H33-PWA-12`)
```bash
PORT=3003 HOSTNAME=127.0.0.1 node .next/standalone/server.js &
curl -sS -I http://127.0.0.1:3003/terreno/login
curl -sS -I http://127.0.0.1:3003/terreno/patrulla/misiones
curl -sS -I http://127.0.0.1:3003/terreno/patrulla/misiones/60000000-0000-4000-8000-000000000033
curl -sS -i http://127.0.0.1:3003/terreno/manifest.webmanifest
```
**Respuestas Obtenidas:**
```http
HTTP/1.1 200 OK
x-nextjs-cache: HIT
Content-Type: text/html; charset=utf-8
Content-Length: 13338

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones%2F60000000-0000-4000-8000-000000000033

HTTP/1.1 200 OK
content-type: application/manifest+json

{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL","icons":[{"src":"/terreno/favicon-16x16.png","sizes":"16x16","type":"image/png"},{"src":"/terreno/favicon-32x32.png","sizes":"32x32","type":"image/png"},{"src":"/terreno/android-chrome-192x192.png","sizes":"192x192","type":"image/png","purpose":"any"},{"src":"/terreno/android-chrome-512x512.png","sizes":"512x512","type":"image/png","purpose":"any"},{"src":"/terreno/icons/maskable-512x512.png","sizes":"512x512","type":"image/png","purpose":"maskable"},{"src":"/terreno/apple-touch-icon.png","sizes":"180x180","type":"image/png"}]}
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

> **Alcance Arquitectónico de `sgrai-pwa`:** Conforme a la separación estricta de roles del SGRAI, las acciones de creación y asignación del rol **Encargado** (`POST /api/eventos-atp/prevencion/{id}/recursos`, bloqueo `SELECT FOR UPDATE` §3.6, actualización atómica de `evento_prevencion_recurso` y `cantidad_en_uso`, y validación RBAC `misiones:asignar`) residen en `sgrai-api` y `sgrai-web`. La matriz siguiente traza cada criterio de aceptación de HU-33 en su manifestación verificable dentro del cliente de terreno `sgrai-pwa` para el rol **Patrulla Verificadora**, junto con la verificación de no regresión sobre el flujo integrado de `origin/develop`.

| Criterio de Aceptación (CA) / Regla | Alcance en `sgrai-pwa` (Patrulla Verificadora) | ID Casos / Defectos Asociados | Estado de Cobertura | Dictamen |
|---|---|---|---|---|
| **CA-1: Sección de asignación en vista de evento de prevención (`evento_prevencion`)** | Contrato OpenAPI incorporado (`api-generated.d.ts`), visualización del evento preventivo y punto crítico en `PrevencionMisionCard` y merge limpio sobre `MisionDetalleShared`. | `CP-H33-PWA-03`, `CP-H33-PWA-05`, `CP-H33-PWA-06`, `BUG-H33-PWA-01`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05` | 100% (Contraparte Cliente) | Cumplido |
| **CA-2: Misión `tipo_mision = 'PREVENCION'` vinculada a `evento_prevencion_id` y transición de patrulla a `EN_PREVENCION`** | Recepción, listado en inicio (`TerrenoMisionesPendientes`), bandeja, detalle y aceptación de misiones `PREVENCION` sin incidente (§3.4), reflejando `EN_PREVENCION` en detalle y `/perfil`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09`, `CP-H33-PWA-10`, `CP-H33-PWA-11`, `BUG-H33-PWA-02`, `BUG-H33-PWA-07`, `BUG-H33-PWA-08` | 100% (Contraparte Cliente) | Cumplido |
| **CA-3: Selección de insumos del inventario con cantidad asignada** | Visualización en terreno de activos individuales e insumos a granel con cantidad asignada y unidad de medida trazados por `mision_id` (la selección pertenece a `sgrai-web`). | `CP-H33-PWA-02`, `CP-H33-PWA-05`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05` | 100% (Contraparte Cliente) | Cumplido |
| **CA-4: Regla §3.6 de inventario (`SELECT FOR UPDATE`, stock efectivo y exclusión en mantención)** | Regla de negocio canónica implementada en `sgrai-api`; `sgrai-pwa` tipifica el contrato OpenAPI de `POST /api/eventos-atp/prevencion/{id}/recursos` y visualiza estados resultantes (`DISPONIBLE`, `BAJO_STOCK`, `ASIGNADO`, `EN_MANTENCION`). | `CP-H33-PWA-05`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **CA-5: Persistencia en `evento_prevencion_recurso` y actualización atómica de `cantidad_en_uso`** | Persistencia atómica en `sgrai-api`; `sgrai-pwa` consume y filtra registros por `evento_prevencion_recurso.mision_id` y los cachea en IndexedDB. | `CP-H33-PWA-02`, `CP-H33-PWA-03`, `CP-H33-PWA-04`, `BUG-H33-PWA-02`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **CA-6: Emisión en tiempo real de `prevencion:actualizada` y `recurso:actualizado`** | Suscripción fail-closed a `prevencion:actualizada` y escucha de `recurso:actualizado` con disparo único de `sgrai:mision-sincronizada`, preservando `fechaInicio` y metadatos ante payloads parciales. | `CP-H33-PWA-07`, `CP-H33-PWA-13`, `BUG-H33-PWA-03`, `BUG-H33-PWA-06`, `BUG-H33-PWA-08` | 100% (Contraparte Cliente) | Cumplido |
| **CA-7: Permiso RBAC `misiones:asignar` y control de acceso en terreno** | `misiones:asignar` aplicado en `sgrai-api`/`sgrai-web`; en `sgrai-pwa` se exige `misiones:terreno:verificar` para aceptar/rechazar, redirección 307 sin cookie, cierre de sesión ante 401 y permiso `misiones:terreno:verificar` incorporado en `GET /api/eventos-atp/prevencion/{id}`. | `CP-H33-PWA-03`, `CP-H33-PWA-08`, `CP-H33-PWA-12`, `BUG-H33-PWA-04` | 100% (Contraparte Cliente) | Cumplido |
| **Regla §3.4: Misión preventiva sin incidente previo** | Exclusión de formularios de categorización (H37), prioridad (H38) y dictamen/cierre de incidente (H39), y persistencia válida con `incidenteId: ""` y `estadoIncidente: null`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09` | 100% | Cumplido |
| **No Regresión Integración (`origin/develop` / HU-68)** | Preservación integral de lógica offline de cuadrillas (`CERRAR_FAENA` en `outbox` y estado remoto `EN_TERRENO`) tras el merge contra `develop`. | `BUG-H33-PWA-09` | Regresión Detectada | Rechazado (`src/services/misionesService.ts`) |

---

## 7. Dictamen Final de Re-Test de QA

El segundo ciclo de Re-Test sobre `feature/h33-asignar-recursos-prevencion` certifica la **corrección satisfactoria de todos los hallazgos previos propios del módulo preventivo (`BUG-H33-PWA-01` a `BUG-H33-PWA-08`)**, con **0 conflictos contra `origin/develop`**, **72/72 suites y 432/432 pruebas en verde**, lint y tipado estricto limpios, y build standalone operativo.

No obstante, la auditoría forense sobre los últimos cambios aplicados detectó una **regresión de severidad Alta introducida en `src/services/misionesService.ts` (`BUG-H33-PWA-09`)**: el último commit eliminó accidentalmente `accion.tipo !== 'CERRAR_FAENA'` de `obtenerReferenciasOutboxPendientes()` y el soporte para estado remoto `'EN_TERRENO'` en `estadoPermiteOptimista` dentro de `sincronizarMisiones` y `obtenerDetalleMision` (lógica integrada desde `origin/develop` para HU-68). En consecuencia, la rama se mantiene con **cambios solicitados hasta restaurar esos tres resguardos en `misionesService.ts` junto con su prueba de regresión**.

**Dictamen:** **RECHAZADO EN RE-TEST — CAMBIOS SOLICITADOS (`CHANGES REQUESTED`)**
