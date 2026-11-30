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
**Fecha de Re-Test Final:** (Pendiente)  
**Herramientas de Certificación:** Vitest v3.2.7, React Testing Library v16.3.3, JSDOM v30.0.1, Fake IndexedDB v6.2.6, TypeScript v5, ESLint v9, Next.js v16.3.4 (Webpack), Socket.io Client v4.8.3, cURL  
**Resultado Global:** RECHAZADO — Cambios Solicitados (12 Casos Aprobados / 6 Defectos Abiertos: 1 Crítico, 2 Altos, 3 Medios)

---

## 1. Resumen Ejecutivo

El presente informe formaliza la auditoría técnica forense, ejecución de pruebas y certificación preliminar de la Historia de Usuario **HU-33** en el repositorio `sgrai-pwa` (rama `feature/h33-asignar-recursos-prevencion`). Conforme a la arquitectura distribuida del sistema SGRAI, mientras `sgrai-api` y `sgrai-web` concentran las capacidades del rol **Encargado** (asignación transaccional con bloqueo `SELECT FOR UPDATE`, validación de stock y permiso RBAC `misiones:asignar` sobre `POST /api/eventos-atp/prevencion/{id}/recursos`), el cliente de terreno `sgrai-pwa` implementa exclusivamente la contraparte operativa del rol **Patrulla Verificadora**: recepción en tiempo real del evento `prevencion:actualizada`, visualización del evento preventivo y punto crítico sin incidente previo (§3.4), despliegue diferenciado de activos individuales e insumos a granel trazados por `mision_id`, aceptación en línea u offline con preservación del estado operativo `EN_PREVENCION`, y reflejo en bandeja, pantalla de inicio y perfil.

Durante la ejecución de verificación automatizada, la suite de pruebas de la rama completó 64 archivos y 309 tests en verde (`npm test`), verificación de tipos limpia (`npx tsc --noEmit`) y compilación de producción exitosa (`npm run build` bajo Webpack con smoke test HTTP `200`/`307` en servidor standalone). No obstante, la auditoría forense de código fuente, contratos OpenAPI, arquitectura tiempo real, aislamiento de unidad y flujo Gitflow detectó **6 defectos técnicos reales** (1 Crítico, 2 Altos y 3 Medios), incluyendo una bifurcación incorrecta desde la rama no integrada `feature/H68-cierre-mision-cuadrilla` que produce **17 conflictos de fusión contra `develop`** y la regresión destructiva de funcionalidades certificadas (rechazo motivado de patrulla HU-69, remoción de bypass `DEV_PATRULLA_TOKEN` y resolución de origen en `socketClient.ts`), fallas de estado y deduplicación en `procesarPrevencionActualizada`, filtro fail-open de unidad con triple recarga HTTP ante `prevencion:actualizada`, brechas de contrato OpenAPI en carga fría de misiones preventivas e inconsistencias visuales y documentales. Por lo anterior, la rama queda **rechazada hasta la resolución y verificación en Re-Test de la totalidad de los hallazgos**.

---

## 2. Registro Técnico de Defectos

### BUG-H33-PWA-01: Desincronización Gitflow contra `develop` (17 conflictos de fusión) y regresión destructiva de HU-69 y fixes de seguridad/tiempo real
- **Severidad:** Crítica
- **Componentes:** Rama `feature/h33-asignar-recursos-prevencion`, `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`, `src/lib/socket/socketClient.ts`, `src/lib/api/client.ts`, `src/hooks/useConnectivity.ts`, `src/services/offlineQueue.ts`, `src/components/misiones/EvaluacionReporteCierreCard.tsx`
- **Descripción:** La rama `feature/h33-asignar-recursos-prevencion` fue bifurcada sobre `feature/H68-cierre-mision-cuadrilla` (commit de fusión `ea93edc`) en lugar de `develop`, quedando atrasada respecto a los PRs integrados en `develop` (#5 HU-69, #6 HU-37, #8 HU-38, #10 HU-39, #11 HU-41, #12 HU-43 y fixes de Ola 3) y arrastrando 6 commits pertenecientes a HU-68 fuera del alcance de HU-33. La simulación `git merge-tree --write-tree develop HEAD` evidencia **17 archivos en conflicto** (2 conflictos `modificar/eliminar` y 15 de contenido).
- **Causa Raíz:** Creación de la rama feature desde otra rama feature no fusionada en lugar de `develop`, omitiendo la sincronización con los cambios certificados de `develop`.
- **Impacto:**
  1. Elimina el flujo completo de rechazo motivado de misión para Patrulla Verificadora (HU-69: `RechazoMisionModal`, `rechazarMision` y manejo de `estado === 'RECHAZADA'`) en `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`.
  2. Reintroduce las constantes de bypass `DEV_PATRULLA_TOKEN` y `DEV_PATRULLA_USER_ID` en `src/lib/api/client.ts` (líneas 5-6) y omite el envío del header `x-user-id` y control de sesión expirada en `src/hooks/useConnectivity.ts`.
  3. Revierte la resolución de origen en `src/lib/socket/socketClient.ts` (líneas 11-18) volviendo a `http://localhost:3001` en vez de `window.location.origin` / `http://localhost:4001`, rompiendo la recepción WebSocket de `prevencion:actualizada` tras Caddy HTTPS en despliegue On-Premise.
  4. Revierte la preservación del timestamp causal FIFO al deduplicar mutaciones en `src/services/offlineQueue.ts` (línea 413) y mantiene 3 advertencias de ESLint (`@typescript-eslint/no-unused-vars`) en `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 12, 237, 244).
- **Estado:** ABIERTO

### BUG-H33-PWA-02: Sobrescritura forzada a estado `DESPACHADA` y descarte de actualizaciones posteriores en `procesarPrevencionActualizada`
- **Severidad:** Alta
- **Componente:** `src/services/notificacionesService.ts` (líneas 85, 136, 173-235)
- **Descripción:** Al recibir un evento WebSocket `prevencion:actualizada`, `procesarPrevencionActualizada` construye la entidad local a partir de `mapearAlertaAMisionLocal`, la cual fija estáticamente `estado: 'DESPACHADA'`, `fechaInicio: null` y `sincronizacionPendiente: false` sin leer `payload.mision.estado`. Adicionalmente, la clave de deduplicación fija `prev-${payload.mision.id}` retorna anticipadamente cuando `duplicado === true` (líneas 219-221) sin ejecutar `guardarMisionLocal(mision)`.
- **Causa Raíz:** Reutilización directa del mapeador de alertas de despacho inicial (`mapearAlertaAMisionLocal`) para un evento de actualización de ciclo de vida y ausencia de persistencia incremental/fusión con el registro previo de IndexedDB.
- **Impacto:**
  1. Si `prevencion:actualizada` llega con `mision.estado` igual a `EN_CURSO`, `COMPLETADA` o `CANCELADA`, la misión se persiste erróneamente como `DESPACHADA`.
  2. Si el Encargado agrega nuevos recursos logísticos o modifica prioridad/descripción sobre un evento preventivo ya notificado a la misma misión, el segundo evento se descarta sin actualizar IndexedDB, dejando desfasada la lista de materiales en modo offline o ante `403` en el endpoint de detalle.
  3. Si la patrulla aceptó la misión offline (`estado: 'EN_CURSO'`, `sincronizacionPendiente: true`), la persistencia directa vía `guardarMisionLocal(mision)` (línea 232) sobrescribe el estado optimista y revierte localmente la misión a `DESPACHADA`.
- **Estado:** ABIERTO

### BUG-H33-PWA-03: Filtro fail-open de unidad en `handlePrevencionActualizada` y triple recarga HTTP concurrente por cada evento `prevencion:actualizada`
- **Severidad:** Alta
- **Componentes:** `src/context/NotificacionesTerrenoContext.tsx` (líneas 148-181), `src/hooks/useTerrenoSocket.ts` (líneas 77-86, 106), `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 132-133), `src/app/(terreno)/patrulla/misiones/page.tsx` (líneas 68-69), `src/app/(terreno)/perfil/page.tsx` (líneas 71-72), `src/components/terreno/TerrenoResumenOperativo.tsx` (líneas 101-102), `src/components/terreno/TerrenoSiguienteMision.tsx` (líneas 76-77)
- **Descripción:**
  1. En `NotificacionesTerrenoContext.tsx` (líneas 150-156), la guarda `if (payload.patrulla?.id && unidadIdPatrulla && payload.patrulla.id !== unidadIdPatrulla) return;` permite continuar la ejecución cuando `payload.patrulla?.id` es nulo o indefinido, asignando como fallback la `unidadId` en sesión (`fallbackPatrullaId`) a una misión sin verificación de pertenencia.
  2. En `useTerrenoSocket.ts` (líneas 77-86), `manejarPrevencionActualizada` no filtra por `patrulla.id === usuario.unidadId` y despacha simultáneamente los eventos DOM `sgrai:prevencion-actualizada` y `sgrai:mision-sincronizada`. Dado que las 5 pantallas/componentes de terreno escuchan ambos eventos con el mismo callback y `NotificacionesTerrenoContext` emite un tercer `sgrai:mision-sincronizada` desde su segunda conexión Socket.io independiente, un solo evento `prevencion:actualizada` gatilla hasta **3 ciclos HTTP concurrentes** de sincronización.
- **Causa Raíz:** Validación fail-open del identificador de patrulla y duplicidad de canales de eventos personalizados entre las dos instancias independientes de Socket.io (`socketClient.ts` y `useTerrenoSocket.ts`).
- **Impacto:** Riesgo de falsas alarmas sonoras/hápticas y contaminación del almacenamiento IndexedDB con misiones ajenas ante payloads parciales, además de saturación de peticiones HTTP redundantes en conexiones móviles inestables.
- **Estado:** ABIERTO

### BUG-H33-PWA-04: Brecha de contrato OpenAPI en carga fría de misiones preventivas y pérdida de metadatos `estadoRecurso`
- **Severidad:** Media
- **Componentes:** `src/services/misionesService.ts` (líneas 282-296, 589-601, 651-686), `src/types/api-generated.d.ts` (líneas 3407-3465, 3828-3926, 6246)
- **Descripción:**
  1. Los contratos OpenAPI generados para `GET /api/misiones` y `GET /api/misiones/{id}` (y su subobjeto `prevencion`) no exponen `eventoPrevencionId`. `misionesService.ts` recurre a casts inseguros (`as Record<string, unknown>`) para intentar leerlo; en carga fría (inicio de sesión posterior al despacho o recarga sin evento WebSocket previo), `eventoPrevencionId` es `undefined`, nunca se invoca `obtenerDetalleEventoPrevencion` y `PrevencionMisionCard` omite los datos de **Evento programado**, **Estado**, **Prioridad** y **Sector / Referencia**.
  2. Cuando `GET /api/misiones/{id}` incluye `d.patrulla.recursos`, `obtenerDetalleMision` (líneas 651-679) descarta por completo `recursosDesdeEvento` y `datosPrevios.recursosPrevencion`, perdiendo el atributo `estadoRecurso` (ej. `BAJO_STOCK`, `ASIGNADO`) y el `id` propio del registro en `evento_prevencion_recurso`.
  3. El contrato OpenAPI de `GET /api/eventos-atp/prevencion/{id}` (línea 6246) requiere los permisos `prevencion:eventos:leer`, `prevencion:eventos:crear`, `misiones:leer` o `misiones:asignar`, omitiendo `misiones:terreno:verificar`, lo que genera respuestas HTTP `403` sistemáticas para patrullas verificadoras con RBAC estricto.
- **Causa Raíz:** Desalineación entre el contrato OpenAPI de `sgrai-api` y los campos esperados por el cliente, sumada a una estrategia de reemplazo total en lugar de fusión por `recursoId`.
- **Impacto:** Pérdida de contexto del evento preventivo en accesos en frío y desaparición de insignias de estado de inventario (`Bajo stock`) al refrescar el detalle de la misión.
- **Estado:** ABIERTO

### BUG-H33-PWA-05: Falta de mapeo canónico del estado `EN_EJECUCION`, divergencia con manual H33 sobre recursos de otras misiones y etiqueta duplicada en `PrevencionMisionCard`
- **Severidad:** Media
- **Componentes:** `src/lib/utils/labels.ts` (líneas 6-29), `src/lib/utils/chipVariants.ts` (líneas 25-47), `src/components/misiones/PrevencionMisionCard.tsx` (líneas 33, 75-79, 196-215), `docs/manuals/H33-misiones-prevencion-patrulla.md` (línea 42)
- **Descripción:**
  1. `ETIQUETAS_ESTADO` y `obtenerVarianteChipEstadoMision` no incluyen la clave `EN_EJECUCION` (utilizada en los propios tests `PrevencionMisionCard.test.tsx:26` y `prevencionService.test.ts:226`), provocando que `formatearEstado('EN_EJECUCION')` muestre `"En ejecucion"` sin tilde y con variante `neutral` en lugar de `warning`.
  2. El componente `PrevencionMisionCard.tsx` retiró el aviso informativo de `recursosOtrosEvento`, pero `docs/manuals/H33-misiones-prevencion-patrulla.md` (línea 42) continúa documentándolo explícitamente como comportamiento activo y `prevencionService`/`misionesService`/`offlineQueue` siguen calculando y persistiendo `recursosEventoPrevencion`.
  3. Cuando un recurso asignado posee `estadoRecurso: 'ASIGNADO'`, `PrevencionMisionCard.tsx` renderiza el texto `"Asignado"` duplicado en dos elementos contiguos (el chip de estado y la etiqueta de la caja de cantidad).
- **Causa Raíz:** Ajuste parcial en el commit de corrección UI sin actualizar diccionarios de etiquetas, pruebas de estado, capa de persistencia ni el manual de usuario.
- **Impacto:** Degradación de legibilidad institucional en terreno (ausencia de tilde y redundancia visual) e inconsistencia entre la documentación operativa entregada al funcionario y la interfaz real.
- **Estado:** ABIERTO

### BUG-H33-PWA-06: Omisión de estados terminales `CANCELADA`/`RECHAZADA` en modo solo lectura de detalle y falta de escucha para `recurso:actualizado`
- **Severidad:** Media
- **Componentes:** `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 84-87, 208-212), `src/hooks/useTerrenoSocket.ts` (líneas 97-106)
- **Descripción:**
  1. En `PatrullaMisionDetailPage`, `esFinalizada` evalúa únicamente `FINALIZADA`, `COMPLETADA` y `CERRADA`, dejando fuera `CANCELADA` y `RECHAZADA`. Ante una misión preventiva cancelada desde el Centro de Mando o rechazada, `esSoloLectura` evalúa `false` y se omite `MisionSoloLecturaNotice`.
  2. `useTerrenoSocket.ts` no registra listener para el evento WebSocket `recurso:actualizado` estipulado en los criterios de aceptación de HU-33, por lo que cambios en tiempo real sobre el stock o estado operativo de recursos comprometidos no refrescan la vista de terreno.
- **Causa Raíz:** Lista incompleta de estados terminales en la vista de detalle y suscripción parcial de eventos de dominio de inventario en `useTerrenoSocket.ts`.
- **Impacto:** Falta de señalización de solo lectura en misiones preventivas canceladas/rechazadas y desactualización temporal del estado de recursos logísticos durante despliegues prolongados.
- **Estado:** ABIERTO

---

## 3. Matriz Consolidada de 13 Columnas

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H33-PWA-01 | Integración Gitflow limpia contra `develop` sin regresiones ni conflictos | Integración / Versionado | Sistema | Crítica | Rama `feature/h33-asignar-recursos-prevencion` lista para PR hacia `develop` | `git merge-tree --write-tree develop HEAD`; `npm run lint`; diff contra `develop` | 0 conflictos de fusión, rama bifurcada desde `develop`, preservación de HU-69, `socketClient` origen dinámico, sin `DEV_PATRULLA_TOKEN` y 0 warnings lint | 17 conflictos de fusión, rama basada en `feature/H68`, HU-69 eliminada en detalle patrulla, `localhost:3001` y `DEV_PATRULLA_TOKEN` reintroducidos, 3 warnings ESLint | ABIERTO | 2026-11-30 12:49 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-02 | Preservación de estado real, actualización incremental y protección offline en `procesarPrevencionActualizada` | Funcional / Offline | Servicio | Alta | Evento `prevencion:actualizada` con `mision.estado: 'EN_CURSO'` o re-emisión con recursos actualizados para el mismo `mision.id` | `{ mision: { id: "mis-1", estado: "EN_CURSO" }, recursos: [...] }` emitido dos veces o sobre misión con `sincronizacionPendiente: true` | Persistir `payload.mision.estado`, actualizar recursos en IndexedDB ante nuevas emisiones y respetar estado optimista offline | Fuerza `estado: 'DESPACHADA'`, ignora actualizaciones posteriores por `notificacionId: "prev-mis-1"` y sobrescribe `sincronizacionPendiente` | ABIERTO | 2026-11-30 12:45 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-03 | Aislamiento fail-closed de unidad y disparo único de recarga ante `prevencion:actualizada` | Seguridad / Tiempo Real | Contexto / Hook | Alta | Patrulla autenticada `pat-123` conectada a Socket.io | Evento `prevencion:actualizada` sin `patrulla.id` y evento válido para `pat-123` | Descartar payloads sin `patrulla.id === unidadId` y disparar un único refresco DOM por evento | Acepta payload sin `patrulla.id` atribuyéndolo a la unidad activa y dispara hasta 3 recargas HTTP simultáneas (`sgrai:prevencion-actualizada` + 2x `sgrai:mision-sincronizada`) | ABIERTO | 2026-11-30 12:46 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-04 | Carga fría de contexto preventivo desde OpenAPI y preservación de `estadoRecurso` | Integración / Contrato | Servicio | Media | Sesión patrulla sin evento WebSocket previo consultando `GET /api/misiones` y `GET /api/misiones/{id}` | Respuesta conforme a `api-generated.d.ts` (`MisionApiItem` y `MisionDetalleApi` con `patrulla.recursos`) | Disponibilidad tipada de `eventoPrevencionId`, fusión de `estadoRecurso` y compatibilidad RBAC en `GET /api/eventos-atp/prevencion/{id}` | `eventoPrevencionId` ausente en OpenAPI impide cargar evento en frío; `patrulla.recursos` elimina `estadoRecurso`; endpoint de evento requiere permisos no asignados a patrulla (403) | ABIERTO | 2026-11-30 12:47 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-05 | Mapeo canónico de `EN_EJECUCION`, coherencia con manual H33 y etiquetas no duplicadas en `PrevencionMisionCard` | Funcional / UI / Docs | Componente | Media | Misión preventiva con `eventoPrevencion.estado = 'EN_EJECUCION'`, `recursosEventoPrevencion` y recurso con `estadoRecurso = 'ASIGNADO'` | `formatearEstado('EN_EJECUCION')`; renderizado de `PrevencionMisionCard` vs `docs/manuals/H33-misiones-prevencion-patrulla.md` | Mostrar `"En ejecución"` con chip `warning`, alinear UI y manual respecto a `recursosOtrosEvento` y evitar texto `"Asignado"` duplicado | Muestra `"En ejecucion"` sin tilde en chip `neutral`, omite aviso documentado en manual §3.3 y duplica la palabra `"Asignado"` | ABIERTO | 2026-11-30 12:48 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H33-PWA-06 | Modo solo lectura en misiones preventivas `CANCELADA`/`RECHAZADA` y escucha de `recurso:actualizado` | Funcional / Tiempo Real | Componente / Hook | Media | Misión preventiva con `estado = 'CANCELADA'` y emisión Socket.io de `recurso:actualizado` | `mision.estado: "CANCELADA"`; evento Socket.io `recurso:actualizado` | Mostrar `MisionSoloLecturaNotice` en estados terminales y sincronizar cambios ante `recurso:actualizado` | `esSoloLectura` evalúa `false` en `CANCELADA`/`RECHAZADA` y `useTerrenoSocket` no registra listener para `recurso:actualizado` | ABIERTO | 2026-11-30 12:48 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| CP-H33-PWA-01 | Extracción y validación WGS84 de coordenadas GeoJSON `Point` de puntos críticos | Funcional / Datos | Unidad | Alta | Utilidad `extraerCoordenadasGeoJson` disponible | `{ type: "Point", coordinates: [-73.2459, -39.8142] }`, cadena JSON serializada y casos inválidos (`Polygon`, `lng: -200`) | Extraer `{ lat, lng }` válidos y retornar `undefined` ante geometrías inválidas o fuera de rango | Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-02 | Normalización y filtrado de recursos logísticos por `evento_prevencion_recurso.mision_id` | Funcional / Datos | Unidad | Crítica | Arreglo mixto de insumos a granel y activos individuales de múltiples misiones | Recursos con `misionId: "mis-1"`, `misionId: "mis-2"` y `misionId: null` con `totalMisionesEvento: 1` | Separar estrictamente `propios` vs `otrosEvento` por `misionId` y atribuir nulos solo si existe 1 misión | Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-03 | Consulta, caché IndexedDB y degradación resiliente de `GET /api/eventos-atp/prevencion/{id}` | Funcional / Resiliencia | Servicio | Crítica | Cliente `apiClient` y almacenamiento IndexedDB `catalogos` | `GET /api/eventos-atp/prevencion/ev-100` con respuestas `200`, `401`, `403` y `navigator.onLine = false` | Cachear `evento_prevencion_{id}` en 200, cerrar sesión en 401 y degradar a caché en 403 u offline | Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde) | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-04 | Sincronización y enriquecimiento de misión `PREVENCION` sin incidente previo (§3.4) | Funcional / Integración | Servicio | Crítica | Patrulla con misión `tipoMision: "PREVENCION"` e `incidente: null` | `GET /api/misiones?patrullaId=pat-1` + `GET /api/misiones/mis-prev-h33` + `GET /api/eventos-atp/prevencion/ev-33` | Persistir `incidenteId: ""`, `estadoIncidente: null`, coordenadas del punto crítico y recursos propios filtrados | Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-05 | Renderizado de `PrevencionMisionCard` con activos individuales, insumos a granel, mapa y Flat UI sin emojis | Funcional / UI / UX | Componente | Alta | Misión `PREVENCION` con `eventoPrevencion`, `puntoCritico` y 2 recursos (individual y granel) | Motobomba Honda (`esIndividual: true`, `1 unidad`) y Sacos de arena (`esIndividual: false`, `40 sacos`, `BAJO_STOCK`) | Mostrar evento, punto crítico, botón mapa >= 48px con `border-radius: 0px`, chips diferenciados y 0 emojis Unicode | Todos los campos, botones e iconos `lucide-react` renderizados correctamente sin emojis | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-06 | Degradación informativa offline en `PrevencionMisionCard` sin datos cacheados | Resiliencia / UI | Componente | Media | Misión `PREVENCION` básica sin `eventoPrevencion`, `puntoCritico` ni recursos y `esOffline = true` | `misionBasicaOffline` sin `datosAdicionales` | Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura | Notas `nota-prevencion-resumen-basico` y `sin-recursos-prevencion` desplegadas correctamente | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-07 | Alerta en tiempo real `prevencion:actualizada` con banner preventivo y supresión de ACK remoto `prev-*` | Funcional / Tiempo Real | Integración | Crítica | Patrulla `patrulla-uuid-999` suscrita en `NotificacionesTerrenoProvider` | Evento `prevencion:actualizada` con `codigo: "EVP-01"`, `mision.codigo: "MIS-PREV-01"` y 1 recurso | Desplegar `MisionAsignadaBanner` con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para `prev-*` | Banner renderizado, alerta sensorial activada, navegación a `/patrulla/misiones/mis-prev-1` y 0 ACKs remotos emitidos | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-08 | Aceptación de misión preventiva con estado `EN_PREVENCION` y exclusión de formularios H37/H38/H39 (§3.4) | Funcional / Regla Negocio | Integración | Crítica | Patrulla activa con permiso `misiones:terreno:verificar` en `/patrulla/misiones/[id]` | Click en botón "Aceptar Misión" sobre misión `PREVENCION` en estado `DESPACHADA` | Cambiar a `Operación Preventiva en Curso`, mostrar `Patrulla: En prevención`, `nota-operacion-preventiva` y no renderizar formularios de incidente | Transición ejecutada correctamente y `formularios-reporte-tecnico` excluido en todo momento | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-09 | Aceptación optimista offline de misión preventiva en cola `outbox` | Resiliencia / Offline | Servicio | Crítica | Misión `PREVENCION` en `DESPACHADA` con `navigator.onLine = false` | `aceptarMisionPatrulla("mis-prev-h33", { misionActual })` | Transicionar optimísticamente a `EN_CURSO`, `estadoPatrulla: "EN_PREVENCION"`, `estadoIncidente: null` y encolar `ACEPTAR_MISION` | Estado optimista y cola `outbox` generados correctamente sin sobrescribir `EN_PREVENCION` | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33) |
| CP-H33-PWA-10 | Visualización de misiones preventivas en bandeja `/patrulla/misiones` e inicio | Funcional / UI | Integración | Alta | Patrulla activa con misiones `VERIFICACION` y `PREVENCION` | Listado retornado por `sincronizarMisiones({ patrullaId })` sin restringir `tipoMision` | Mostrar tarjeta con insignia `Prevención territorial` y conteo de recursos logísticos asignados | Bandeja y `MisionCard` renderizan insignia y conteo de recursos correctamente | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-11 | Reflejo de estado operativo `EN_PREVENCION` en métricas y vista `/perfil` | Funcional / Integración | Servicio / UI | Alta | Patrulla activa con al menos una misión `PREVENCION` en estado `DESPACHADA` o `EN_CURSO` | `obtenerMetricasPerfil(usuarioPatrulla, false)` | Retornar `estadoOperativoUnidad: "EN_PREVENCION"` y mostrar chip `En prevención` en `/perfil` | Métricas y estado operativo `EN_PREVENCION` calculados y expuestos correctamente | APROBADO | 2026-11-30 12:50 | 2026-11-30 12:50 | feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33) |
| CP-H33-PWA-12 | Humanización de enums, compilación producción Webpack, TypeScript y smoke test HTTP standalone | Compilación / Sistema | Sistema | Alta | Dependencias instaladas en `sgrai-pwa` | `npx tsc --noEmit`; `npm run build`; `curl -I` sobre `/terreno/login`, `/terreno/patrulla/misiones` y `/terreno/manifest.webmanifest` | 0 errores TS, build standalone exitoso, HTTP 200 en login/manifest y HTTP 307 hacia login en rutas protegidas | Compilación limpia en 5.1s, `humanizarTextoConEnums` verificado y respuestas HTTP 200/307 confirmadas | APROBADO | 2026-11-30 12:56 | 2026-11-30 12:56 | fix(patrulla): humanizar enums, leer recursos de patrulla y retirar citas de reglas en UI |

---

## 4. Bloque TSV para Google Sheets

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H33-PWA-01	Integración Gitflow limpia contra develop sin regresiones ni conflictos	Integración / Versionado	Sistema	Crítica	Rama feature/h33-asignar-recursos-prevencion lista para PR hacia develop	git merge-tree --write-tree develop HEAD; npm run lint; diff contra develop	0 conflictos de fusión, rama bifurcada desde develop, preservación de HU-69, socketClient origen dinámico, sin DEV_PATRULLA_TOKEN y 0 warnings lint	17 conflictos de fusión, rama basada en feature/H68, HU-69 eliminada en detalle patrulla, localhost:3001 y DEV_PATRULLA_TOKEN reintroducidos, 3 warnings ESLint	ABIERTO	2026-11-30 12:49	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-02	Preservación de estado real, actualización incremental y protección offline en procesarPrevencionActualizada	Funcional / Offline	Servicio	Alta	Evento prevencion:actualizada con mision.estado: 'EN_CURSO' o re-emisión con recursos actualizados para el mismo mision.id	{ mision: { id: "mis-1", estado: "EN_CURSO" }, recursos: [...] } emitido dos veces o sobre misión con sincronizacionPendiente: true	Persistir payload.mision.estado, actualizar recursos en IndexedDB ante nuevas emisiones y respetar estado optimista offline	Fuerza estado: 'DESPACHADA', ignora actualizaciones posteriores por notificacionId: "prev-mis-1" y sobrescribe sincronizacionPendiente	ABIERTO	2026-11-30 12:45	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-03	Aislamiento fail-closed de unidad y disparo único de recarga ante prevencion:actualizada	Seguridad / Tiempo Real	Contexto / Hook	Alta	Patrulla autenticada pat-123 conectada a Socket.io	Evento prevencion:actualizada sin patrulla.id y evento válido para pat-123	Descartar payloads sin patrulla.id === unidadId y disparar un único refresco DOM por evento	Acepta payload sin patrulla.id atribuyéndolo a la unidad activa y dispara hasta 3 recargas HTTP simultáneas (sgrai:prevencion-actualizada + 2x sgrai:mision-sincronizada)	ABIERTO	2026-11-30 12:46	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-04	Carga fría de contexto preventivo desde OpenAPI y preservación de estadoRecurso	Integración / Contrato	Servicio	Media	Sesión patrulla sin evento WebSocket previo consultando GET /api/misiones y GET /api/misiones/{id}	Respuesta conforme a api-generated.d.ts (MisionApiItem y MisionDetalleApi con patrulla.recursos)	Disponibilidad tipada de eventoPrevencionId, fusión de estadoRecurso y compatibilidad RBAC en GET /api/eventos-atp/prevencion/{id}	eventoPrevencionId ausente en OpenAPI impide cargar evento en frío; patrulla.recursos elimina estadoRecurso; endpoint de evento requiere permisos no asignados a patrulla (403)	ABIERTO	2026-11-30 12:47	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-05	Mapeo canónico de EN_EJECUCION, coherencia con manual H33 y etiquetas no duplicadas en PrevencionMisionCard	Funcional / UI / Docs	Componente	Media	Misión preventiva con eventoPrevencion.estado = 'EN_EJECUCION', recursosEventoPrevencion y recurso con estadoRecurso = 'ASIGNADO'	formatearEstado('EN_EJECUCION'); renderizado de PrevencionMisionCard vs docs/manuals/H33-misiones-prevencion-patrulla.md	Mostrar "En ejecución" con chip warning, alinear UI y manual respecto a recursosOtrosEvento y evitar texto "Asignado" duplicado	Muestra "En ejecucion" sin tilde en chip neutral, omite aviso documentado en manual §3.3 y duplica la palabra "Asignado"	ABIERTO	2026-11-30 12:48	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H33-PWA-06	Modo solo lectura en misiones preventivas CANCELADA/RECHAZADA y escucha de recurso:actualizado	Funcional / Tiempo Real	Componente / Hook	Media	Misión preventiva con estado = 'CANCELADA' y emisión Socket.io de recurso:actualizado	mision.estado: "CANCELADA"; evento Socket.io recurso:actualizado	Mostrar MisionSoloLecturaNotice en estados terminales y sincronizar cambios ante recurso:actualizado	esSoloLectura evalúa false en CANCELADA/RECHAZADA y useTerrenoSocket no registra listener para recurso:actualizado	ABIERTO	2026-11-30 12:48	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H33-PWA-01	Extracción y validación WGS84 de coordenadas GeoJSON Point de puntos críticos	Funcional / Datos	Unidad	Alta	Utilidad extraerCoordenadasGeoJson disponible	{ type: "Point", coordinates: [-73.2459, -39.8142] }, cadena JSON serializada y casos inválidos (Polygon, lng: -200)	Extraer { lat, lng } válidos y retornar undefined ante geometrías inválidas o fuera de rango	Coordenadas extraídas exactamente y rechazos inválidos controlados (3/3 tests en verde)	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-02	Normalización y filtrado de recursos logísticos por evento_prevencion_recurso.mision_id	Funcional / Datos	Unidad	Crítica	Arreglo mixto de insumos a granel y activos individuales de múltiples misiones	Recursos con misionId: "mis-1", misionId: "mis-2" y misionId: null con totalMisionesEvento: 1	Separar estrictamente propios vs otrosEvento por misionId y atribuir nulos solo si existe 1 misión	Filtrado verificado sin mezclar cargas de distintas misiones (2/2 tests en verde)	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-03	Consulta, caché IndexedDB y degradación resiliente de GET /api/eventos-atp/prevencion/{id}	Funcional / Resiliencia	Servicio	Crítica	Cliente apiClient y almacenamiento IndexedDB catalogos	GET /api/eventos-atp/prevencion/ev-100 con respuestas 200, 401, 403 y navigator.onLine = false	Cachear evento_prevencion_{id} en 200, cerrar sesión en 401 y degradar a caché en 403 u offline	Comportamiento verificado en los 4 escenarios sin bloqueo de vista (4/4 tests en verde)	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-04	Sincronización y enriquecimiento de misión PREVENCION sin incidente previo (§3.4)	Funcional / Integración	Servicio	Crítica	Patrulla con misión tipoMision: "PREVENCION" e incidente: null	GET /api/misiones?patrullaId=pat-1 + GET /api/misiones/mis-prev-h33 + GET /api/eventos-atp/prevencion/ev-33	Persistir incidenteId: "", estadoIncidente: null, coordenadas del punto crítico y recursos propios filtrados	Misión preventiva sincronizada y enriquecida correctamente sin requerir incidente previo	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-05	Renderizado de PrevencionMisionCard con activos individuales, insumos a granel, mapa y Flat UI sin emojis	Funcional / UI / UX	Componente	Alta	Misión PREVENCION con eventoPrevencion, puntoCritico y 2 recursos (individual y granel)	Motobomba Honda (esIndividual: true, 1 unidad) y Sacos de arena (esIndividual: false, 40 sacos, BAJO_STOCK)	Mostrar evento, punto crítico, botón mapa >= 48px con border-radius: 0px, chips diferenciados y 0 emojis Unicode	Todos los campos, botones e iconos lucide-react renderizados correctamente sin emojis	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-06	Degradación informativa offline en PrevencionMisionCard sin datos cacheados	Resiliencia / UI	Componente	Media	Misión PREVENCION básica sin eventoPrevencion, puntoCritico ni recursos y esOffline = true	misionBasicaOffline sin datosAdicionales	Mostrar notas informativas claras indicando sincronización pendiente al recuperar cobertura	Notas nota-prevencion-resumen-basico y sin-recursos-prevencion desplegadas correctamente	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-07	Alerta en tiempo real prevencion:actualizada con banner preventivo y supresión de ACK remoto prev-*	Funcional / Tiempo Real	Integración	Crítica	Patrulla patrulla-uuid-999 suscrita en NotificacionesTerrenoProvider	Evento prevencion:actualizada con codigo: "EVP-01", mision.codigo: "MIS-PREV-01" y 1 recurso	Desplegar MisionAsignadaBanner con código de evento y conteo logístico, activar audio/vibración, navegar al detalle y omitir ACK HTTP/WS para prev-*	Banner renderizado, alerta sensorial activada, navegación a /patrulla/misiones/mis-prev-1 y 0 ACKs remotos emitidos	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-08	Aceptación de misión preventiva con estado EN_PREVENCION y exclusión de formularios H37/H38/H39 (§3.4)	Funcional / Regla Negocio	Integración	Crítica	Patrulla activa con permiso misiones:terreno:verificar en /patrulla/misiones/[id]	Click en botón "Aceptar Misión" sobre misión PREVENCION en estado DESPACHADA	Cambiar a Operación Preventiva en Curso, mostrar Patrulla: En prevención, nota-operacion-preventiva y no renderizar formularios de incidente	Transición ejecutada correctamente y formularios-reporte-tecnico excluido en todo momento	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-09	Aceptación optimista offline de misión preventiva en cola outbox	Resiliencia / Offline	Servicio	Crítica	Misión PREVENCION en DESPACHADA con navigator.onLine = false	aceptarMisionPatrulla("mis-prev-h33", { misionActual })	Transicionar optimísticamente a EN_CURSO, estadoPatrulla: "EN_PREVENCION", estadoIncidente: null y encolar ACEPTAR_MISION	Estado optimista y cola outbox generados correctamente sin sobrescribir EN_PREVENCION	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(prevencion): agregar servicio de prevencion, soporte offline y eventos socket en tiempo real (H33)
CP-H33-PWA-10	Visualización de misiones preventivas en bandeja /patrulla/misiones e inicio	Funcional / UI	Integración	Alta	Patrulla activa con misiones VERIFICACION y PREVENCION	Listado retornado por sincronizarMisiones({ patrullaId }) sin restringir tipoMision	Mostrar tarjeta con insignia Prevención territorial y conteo de recursos logísticos asignados	Bandeja y MisionCard renderizan insignia y conteo de recursos correctamente	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-11	Reflejo de estado operativo EN_PREVENCION en métricas y vista /perfil	Funcional / Integración	Servicio / UI	Alta	Patrulla activa con al menos una misión PREVENCION en estado DESPACHADA o EN_CURSO	obtenerMetricasPerfil(usuarioPatrulla, false)	Retornar estadoOperativoUnidad: "EN_PREVENCION" y mostrar chip En prevención en /perfil	Métricas y estado operativo EN_PREVENCION calculados y expuestos correctamente	APROBADO	2026-11-30 12:50	2026-11-30 12:50	feat(patrulla): mostrar misiones preventivas, recursos logisticos y estado en terreno (H33)
CP-H33-PWA-12	Humanización de enums, compilación producción Webpack, TypeScript y smoke test HTTP standalone	Compilación / Sistema	Sistema	Alta	Dependencias instaladas en sgrai-pwa	npx tsc --noEmit; npm run build; curl -I sobre /terreno/login, /terreno/patrulla/misiones y /terreno/manifest.webmanifest	0 errores TS, build standalone exitoso, HTTP 200 en login/manifest y HTTP 307 hacia login en rutas protegidas	Compilación limpia en 5.1s, humanizarTextoConEnums verificado y respuestas HTTP 200/307 confirmadas	APROBADO	2026-11-30 12:56	2026-11-30 12:56	fix(patrulla): humanizar enums, leer recursos de patrulla y retirar citas de reglas en UI
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola

### 5.1. Verificación de Integración Gitflow y Conflictos contra `develop` (`BUG-H33-PWA-01`)
```bash
git merge-tree --write-tree develop HEAD
```
**Evidencia Obtenida (extracto de los 17 conflictos detectados):**
```text
CONFLICTO (modificar / eliminar): src/app/(terreno)/cuadrilla/misiones/CuadrillaMisionesPage.module.css eliminado en HEAD y modificado en develop.
CONFLICTO (modificar / eliminar): src/app/(terreno)/cuadrilla/misiones/[id]/CuadrillaDetailPage.module.css eliminado en HEAD y modificado en develop.
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/cuadrilla/misiones/page.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/patrulla/misiones/[id]/page.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx
CONFLICTO (contenido): Conflicto de fusión en src/app/(terreno)/patrulla/misiones/page.tsx
CONFLICTO (contenido): Conflicto de fusión en src/components/misiones/MisionDetailLayout.module.css
CONFLICTO (contenido): Conflicto de fusión en src/components/terreno/TerrenoResumenOperativo.tsx
CONFLICTO (contenido): Conflicto de fusión en src/components/terreno/TerrenoSiguienteMision.tsx
CONFLICTO (contenido): Conflicto de fusión en src/hooks/__tests__/useTerrenoSocket.test.ts
CONFLICTO (contenido): Conflicto de fusión en src/hooks/useConnectivity.ts
CONFLICTO (contenido): Conflicto de fusión en src/hooks/useTerrenoSocket.ts
CONFLICTO (contenido): Conflicto de fusión en src/services/__tests__/misionesService.test.ts
CONFLICTO (contenido): Conflicto de fusión en src/services/misionesService.ts
CONFLICTO (contenido): Conflicto de fusión en src/types/api-generated.d.ts
```

### 5.2. Ejecución de Pruebas Unitarias del Servicio de Prevención y Tarjeta Preventiva (`CP-H33-PWA-01` a `CP-H33-PWA-06`)
```bash
npm test -- --reporter=verbose src/services/__tests__/prevencionService.test.ts src/components/misiones/__tests__/PrevencionMisionCard.test.tsx
```
**Evidencia Obtenida:**
```text
 ✓ src/services/__tests__/prevencionService.test.ts (10 tests) 16ms
   ✓ prevencionService (HU-33) > extraerCoordenadasGeoJson > extrae lat/lng desde un objeto Point GeoJSON válido 4ms
   ✓ prevencionService (HU-33) > extraerCoordenadasGeoJson > extrae lat/lng desde una cadena JSON serializada de Point GeoJSON 1ms
   ✓ prevencionService (HU-33) > extraerCoordenadasGeoJson > retorna undefined ante geometrías inválidas o fuera de rango WGS84 1ms
   ✓ prevencionService (HU-33) > normalizarRecursosPrevencion y filtrarRecursosDeMision > separa recursos propios vinculados por misionId de los de otras misiones del evento 3ms
   ✓ prevencionService (HU-33) > normalizarRecursosPrevencion y filtrarRecursosDeMision > atribuye recursos sin misionId explícito cuando el evento tiene una sola misión 1ms
   ✓ prevencionService (HU-33) > obtenerDetalleEventoPrevencion > consulta GET /api/eventos-atp/prevencion/{id} y cachea en IndexedDB al responder 200 3ms
   ✓ prevencionService (HU-33) > obtenerDetalleEventoPrevencion > dispara handleUnauthorizedSession y retorna null ante 401 0ms
   ✓ prevencionService (HU-33) > obtenerDetalleEventoPrevencion > degrada silenciosamente a caché IndexedDB si responde 403 RBAC 1ms
   ✓ prevencionService (HU-33) > obtenerDetalleEventoPrevencion > retorna caché IndexedDB directamente cuando está offline sin llamar a la API 0ms
   ✓ prevencionService (HU-33) > obtenerContextoPrevencionMision > extrae evento, punto crítico y recursos desde mision.datosAdicionales 1ms

 ✓ src/components/misiones/__tests__/PrevencionMisionCard.test.tsx (2 tests) 285ms
   ✓ PrevencionMisionCard (HU-33) > muestra evento preventivo, punto crítico, botones de mapa y recursos trazados distinguiendo activos e insumos 268ms
   ✓ PrevencionMisionCard (HU-33) > muestra mensajes informativos offline cuando aún no hay detalle ni recursos cacheados 16ms
```

### 5.3. Ejecución de Pruebas de Tiempo Real, Notificaciones, Bandeja, Detalle y Perfil (`CP-H33-PWA-07` a `CP-H33-PWA-11`)
```bash
npm test -- -t "HU-33"
```
```bash
npx vitest run --reporter=verbose \
  src/services/__tests__/misionesService.test.ts \
  src/services/__tests__/notificacionesService.test.ts \
  src/services/__tests__/perfilTerrenoService.test.ts \
  src/context/__tests__/NotificacionesTerrenoContext.test.tsx \
  src/hooks/__tests__/useTerrenoSocket.test.ts \
  src/components/misiones/__tests__/MisionAsignadaBanner.test.tsx \
  src/app/\(terreno\)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx \
  src/app/\(terreno\)/patrulla/misiones/\[id\]/__tests__/PatrullaDetailPage.test.tsx
```
**Evidencia Obtenida:**
```text
 ✓ src/services/__tests__/misionesService.test.ts (18 tests) 34ms
   ✓ Sincronización de tipología y estado de evaluaciones desde backend > sincroniza y enriquece misión PREVENCION sin incidente previo (§3.4) y preserva estado EN_PREVENCION al aceptar (HU-33) 2ms
 ✓ src/services/__tests__/notificacionesService.test.ts (7 tests) 16ms
   ✓ notificacionesService (HU-35) > procesarPrevencionActualizada persiste misión PREVENCION en IndexedDB sin emitir ACK remoto (HU-33) 2ms
 ✓ src/services/__tests__/perfilTerrenoService.test.ts (7 tests) 16ms
   ✓ perfilTerrenoService — Estadísticas y especialidad del operador > incluye misiones PREVENCION sin filtrar tipoMision y marca estadoOperativoUnidad EN_PREVENCION (HU-33) 3ms
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (5 tests) 135ms
   ✓ NotificacionesTerrenoContext (HU-35) > procesa prevencion:actualizada para la patrulla asignada, activa alerta sin ACK remoto y navega al detalle (HU-33) 15ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (5 tests) 48ms
   ✓ useTerrenoSocket hook (H85) > suscribe a prevencion:actualizada y dispara sgrai:prevencion-actualizada y sgrai:mision-sincronizada (HU-33) 4ms
 ✓ src/components/misiones/__tests__/MisionAsignadaBanner.test.tsx (7 tests) 165ms
   ✓ MisionAsignadaBanner (HU-35) > muestra encabezado preventivo, código de evento y resumen logístico en misiones PREVENCION (HU-33) 17ms
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (4 tests) 346ms
   ✓ PatrullaMisionesPage > muestra misiones PREVENCION con insignia de prevención territorial y conteo de recursos asignados (HU-33) 37ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (8 tests) 680ms
   ✓ PatrullaMisionDetailPage > muestra tarjeta preventiva y recursos en misión PREVENCION, acepta con estado EN_PREVENCION y excluye formularios H37/H38/H39 (HU-33 / §3.4) 87ms
```

### 5.4. Ejecución de Suite Completa, ESLint, TypeCheck y Build de Producción (`CP-H33-PWA-12`)
```bash
npm test -- --run && npm run lint && npx tsc --noEmit && npm run build
```
**Evidencia Obtenida:**
```text
Test Files  64 passed (64)
     Tests  309 passed (309)
  Duration  14.12s

/home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/components/misiones/EvaluacionReporteCierreCard.tsx
   12:3  warning  'Info' is defined but never used                           @typescript-eslint/no-unused-vars
  237:9  warning  'contadorResumenClase' is assigned a value but never used  @typescript-eslint/no-unused-vars
  244:9  warning  'contadorMotivoClase' is assigned a value but never used   @typescript-eslint/no-unused-vars

✖ 3 problems (0 errors, 3 warnings)

▲ Next.js 16.3.4 (webpack)
✓ Compiled successfully in 5.1s
✓ Finished TypeScript in 4.5s
✓ Generating static pages using 11 workers (8/8) in 692ms
```

### 5.5. Verificación HTTP en Servidor Standalone PWA (`CP-H33-PWA-12`)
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
Content-Length: 12350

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
| **CA-1: Sección de asignación en vista de evento de prevención (`evento_prevencion`)** | Contrato OpenAPI incorporado (`api-generated.d.ts`) y visualización del evento preventivo y punto crítico en `PrevencionMisionCard` (la asignación pertenece a `sgrai-web`). | `CP-H33-PWA-03`, `CP-H33-PWA-05`, `CP-H33-PWA-06`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05` | Parcial | Con Observaciones |
| **CA-2: Misión `tipo_mision = 'PREVENCION'` vinculada a `evento_prevencion_id` y transición de patrulla a `EN_PREVENCION`** | Recepción, listado, detalle y aceptación de misiones `PREVENCION` sin incidente (§3.4), reflejando `EN_PREVENCION` en detalle y `/perfil`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09`, `CP-H33-PWA-10`, `CP-H33-PWA-11`, `BUG-H33-PWA-02`, `BUG-H33-PWA-04`, `BUG-H33-PWA-06` | Parcial | Con Observaciones |
| **CA-3: Selección de insumos del inventario con cantidad asignada** | Visualización en terreno de activos individuales e insumos a granel con cantidad asignada y unidad de medida trazados por `mision_id` (la selección pertenece a `sgrai-web`). | `CP-H33-PWA-02`, `CP-H33-PWA-05`, `BUG-H33-PWA-04`, `BUG-H33-PWA-05` | Parcial | Con Observaciones |
| **CA-4: Regla §3.6 de inventario (`SELECT FOR UPDATE`, stock efectivo y exclusión en mantención)** | Regla de negocio canónica implementada en `sgrai-api`; `sgrai-pwa` tipifica el contrato OpenAPI de `POST /api/eventos-atp/prevencion/{id}/recursos` y visualiza estados resultantes (`DISPONIBLE`, `BAJO_STOCK`, `ASIGNADO`, `EN_MANTENCION`). | `CP-H33-PWA-05`, `BUG-H33-PWA-04` | Cubierto (Contraparte Cliente) | Con Observaciones |
| **CA-5: Persistencia en `evento_prevencion_recurso` y actualización atómica de `cantidad_en_uso`** | Persistencia atómica en `sgrai-api`; `sgrai-pwa` consume y filtra registros por `evento_prevencion_recurso.mision_id` y los cachea en IndexedDB. | `CP-H33-PWA-02`, `CP-H33-PWA-03`, `CP-H33-PWA-04`, `BUG-H33-PWA-02`, `BUG-H33-PWA-04` | Parcial | Con Observaciones |
| **CA-6: Emisión en tiempo real de `prevencion:actualizada` y `recurso:actualizado`** | Suscripción a `prevencion:actualizada` en `socketClient.ts`, `NotificacionesTerrenoContext.tsx` y `useTerrenoSocket.ts` con alerta sensorial y refresco de vistas. Falta suscripción a `recurso:actualizado` y corrección de aislamiento/multiplicidad de recargas y URL origen. | `CP-H33-PWA-07`, `BUG-H33-PWA-01`, `BUG-H33-PWA-02`, `BUG-H33-PWA-03`, `BUG-H33-PWA-06` | Insuficiente | Incumplido |
| **CA-7: Permiso RBAC `misiones:asignar` y control de acceso en terreno** | `misiones:asignar` aplicado en `sgrai-api`/`sgrai-web`; en `sgrai-pwa` se exige `misiones:terreno:verificar` para aceptar, redirección 307 sin cookie y cierre de sesión ante 401. Persiste reintroducción de `DEV_PATRULLA_TOKEN` y brecha RBAC 403 en `GET /api/eventos-atp/prevencion/{id}`. | `CP-H33-PWA-03`, `CP-H33-PWA-08`, `CP-H33-PWA-12`, `BUG-H33-PWA-01`, `BUG-H33-PWA-04` | Parcial | Incumplido |
| **Regla §3.4: Misión preventiva sin incidente previo** | Exclusión de formularios de categorización (H37), prioridad (H38) y dictamen/cierre de incidente (H39), y persistencia válida con `incidenteId: ""` y `estadoIncidente: null`. | `CP-H33-PWA-04`, `CP-H33-PWA-08`, `CP-H33-PWA-09` | 100% | Cumplido |

---

## 7. Dictamen Final de QA

Tras la auditoría forense de código fuente, contratos OpenAPI, comportamiento en tiempo real, resiliencia offline y control de versiones de la rama `feature/h33-asignar-recursos-prevencion` en `sgrai-pwa`, se concluye que la entrega **no se encuentra en condiciones de ser fusionada hacia `develop`**. Aunque la base funcional de visualización preventiva y las pruebas unitarias locales pasan en verde, los **6 defectos abiertos** —especialmente la bifurcación errónea con 17 conflictos de fusión y regresión de HU-69/seguridad (`BUG-H33-PWA-01`), la pérdida de estado y actualizaciones en `procesarPrevencionActualizada` (`BUG-H33-PWA-02`) y el filtro fail-open con triple recarga HTTP ante eventos `prevencion:actualizada` (`BUG-H33-PWA-03`)— representan riesgos críticos y altos de integración y operación en terreno.

**Dictamen:** **RECHAZADO — CAMBIOS SOLICITADOS (`CHANGES REQUESTED`)**

