# Auditoría Técnica, Re-Test y Matriz de Casos de Prueba — HU-[86]: Resolución Formal de Incidentes como Resueltos (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H86-resolucion-formal-de-incidentes-resueltos`  
**Historia de Usuario:** HU-[86] — Declarar formalmente un incidente como resuelto en el tablero Kanban una vez atendida la emergencia  
**Desarrollador Asignado:** `Jonagu1`  
**Responsable de Auditoría:** QA Lead — Proyecto SGRAI  
**Fecha y Hora de Ejecución Inicial:** `13/12/2026 20:40 -03:00`  
**Fecha y Hora de Re-Test:** `15/12/2026 15:45 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), ESLint 9, TypeScript (`tsc --noEmit`), Zod v4.5.4  
**Dictamen Final de Re-Test:** **APROBADO (`0` defectos abiertos; `5/5` defectos corregidos y verificados; `11/11` casos base aprobados; `84/84` suites y `586/586` pruebas unitarias/integración en verde)**

---

## Alcance Arquitectónico en `sgrai-pwa`

De acuerdo con la separación de responsabilidades establecida para SGRAI (`AGENTS.md §1`, `GEMINI.md §1`), el cliente móvil de terreno (`sgrai-pwa`) atiende exclusivamente a los roles **`PATRULLA_VERIFICADORA`** y **`DELEGADO_CUADRILLA`**. Las vistas del Centro de Mando (`/gestion/centro-incidentes`, botón y modal **Resolver incidente**) residen en `sgrai-web`, mientras que la lógica de transición transaccional `PATCH /api/incidentes/{id}` (`EN_ATENCION` → `RESUELTO`, validación `409 Conflict` ante misiones activas o ausencia de misiones efectivas, `fecha_cierre = CURRENT_TIMESTAMP`, permiso `incidentes:kanban`) reside en `sgrai-api`.

Dentro de `sgrai-pwa`, el alcance técnico auditado y verificado en Re-Test sobre la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` comprende:

- Coherencia documental entre `docs/manuals/H68-cierre-mision-cuadrilla.md`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` y `docs/api/contratos-terreno.md` respecto a la separación entre `NO_ABORDABLE` (H39) y la resolución formal `RESUELTO` desde `/gestion/centro-incidentes` (HU-86).
- Cumplimiento estricto del ciclo de vida del incidente (Regla Crítica §3.1: `REPORTADO` → `VERIFICANDO` → `EN_ATENCION` → `RESUELTO`) garantizando que el cierre de faena de cuadrilla (HU-68) mantenga el incidente en `EN_ATENCION`.
- Exclusión perimetral RBAC de roles de oficina (`ENCARGADO`, `ADMIN`, `CALL_CENTER`) en `AuthContext` y validación JWT perimetral en `src/proxy.ts`.
- Recepción en tiempo real del evento WebSocket `incidente:actualizado` (`nuevoEstado: 'RESUELTO'`) desde `sgrai-api` hacia salas de unidades (`patrulla:{id}`, `cuadrilla:{id}`), normalización unificada (`{ evento, datos }` y plano) en `useTerrenoSocket.ts` y `useMisionesSocket.ts`, estandarización del path `/socket.io/` y propagación de eventos locales en la PWA (CA-4).
- Representación visual del estado del incidente en `MisionDetalleHeaderCard` (`Chip` con `obtenerVarianteChipEstadoIncidente`), aviso de solo lectura `MisionIncidenteCerradoNotice`, bloqueo de acciones operativas sobre incidentes cerrados (`RESUELTO` / `NO_ABORDABLE`) en vistas de patrulla y cuadrilla, y mapeo ortográfico en `ETIQUETAS_ESTADO` (`labels.ts`).
- Convergencia de la cola offline (`outbox` / `useConnectivity.ts`) mediante rollback completo, reconciliación con `obtenerDetalleMision` y notificación `sgrai:sync-error` ante rechazos `409 Conflict` o `4xx` en `ACTUALIZAR_TIPOLOGIA` y `AJUSTAR_PRIORIDAD`.
- Sincronización 1:1 del contrato OpenAPI en `src/types/api-generated.d.ts` respecto a `sgrai-api` y `sgrai-web`.

---

## 1. Resumen Ejecutivo de Auditoría y Re-Test

Tras el primer ciclo de auditoría (`13/12/2026 20:40`), en el cual se reportaron `5` defectos bloqueantes (`3` Altos, `1` Medio, `1` Bajo), el equipo de desarrollo integró las correcciones en `sgrai-pwa` (`fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato`) junto con el ajuste coordinado de emisión a salas de unidades y OpenAPI en `sgrai-api` (`fix(incidentes): corregir resolucion HU-86 con misiones rechazadas, OpenAPI y salas de unidades`). El Re-Test ejecutado el `15/12/2026 15:45` confirma la remediación íntegra de los `5` defectos sin regresiones.

| Indicador / Verificación | Auditoría Inicial (`13/12/2026`) | Resultado Re-Test (`15/12/2026`) | Dictamen |
|---|---|---|---|
| Total de casos en matriz (HU-[86] PWA) | `16` (`5` `ABIERTO`, `11` `APROBADO`) | `16` (`16` `APROBADO`, `0` `ABIERTO`) | **APROBADO** |
| Defectos abiertos por severidad | `0` Crítica, `3` Alta, `1` Media, `1` Baja | `0` Crítica, `0` Alta, `0` Media, `0` Baja | **APROBADO** |
| Suite automatizada completa (`npm test -- --run`) | `70` archivos / `403` tests (`18.25s`) | `84` archivos / `586` tests (`20.22s`) | **APROBADO** |
| Subconjunto dirigido HU-86 (`npx vitest run`, 8 suites) | `5` archivos / `18` tests (`2.10s`) | `8` archivos / `68` tests (`2.61s`) | **APROBADO** |
| Subconjunto filtrado (`npm test -- -t "..." --run`) | `11` passed / `59` skipped (`72` tests) | `14` passed / `70` skipped (`133` tests) | **APROBADO** |
| Suites de soporte PWA (`npx vitest run`, 9 suites) | `7` archivos / `80` tests (`3.12s`) | `9` archivos / `158` tests (`3.89s`) | **APROBADO** |
| Verificación cruzada en `sgrai-api` (5 suites HU-86) | Inspección estática previa | `5` archivos / `43` tests (`1.10s`) | **APROBADO** |
| Verificación de tipos (`npx tsc --noEmit`) | `exit 0`, `0` errores | `exit 0`, `0` errores | **APROBADO** |
| Análisis estático ESLint (`npm run lint`) | `exit 0`, `0` errores, `0` advertencias | `exit 0`, `0` errores, `0` advertencias | **APROBADO** |
| Build de producción (`npm run build` Webpack) | `exit 0` (`17.0s`, `8/8` rutas) | `exit 0` (`5.9s` compilación, `32s` total, `8/8` rutas) | **APROBADO** |
| Paridad OpenAPI (`src/types/api-generated.d.ts`) | Desincronizado (`patch?: never`) | Diff `0` bytes vs `sgrai-web`; incluye `PATCH /api/incidentes/{id}` | **APROBADO** |
| Reglas estáticas UI/Fuentes (`src/`) | `NO_EMOJIS_IN_SRC`, `NO_GOOGLE_FONTS`, `0` `any` | `NO_EMOJIS_IN_SRC`, `NO_GOOGLE_FONTS`, `0` `any` | **APROBADO** |
| Verificación HTTP perimetral (`node .next/standalone/server.js`) | `307` sin cookie; `200` con cookie; manifest `200` | `307` sin cookie; `307` rol `ENCARGADO`; `200` JWT `DELEGADO_CUADRILLA`; manifest `200` | **APROBADO** |

---

## 2. Registro Técnico de Defectos y Verificación de Correcciones

### `BUG-H86-PWA-01` — Desconexión WebSocket para el evento `incidente:actualizado` (CA-4): salas sin emisión hacia terreno, omisión en `useMisionesSocket.ts` y ausencia de filtrado de payload

- **Severidad:** **Alta** (Incumplimiento de reactividad en tiempo real — CA-4)
- **Estado:** `APROBADO` *(Corregido y verificado en Re-Test el `15/12/2026 15:45`)*
- **Archivos afectados:**
  - `src/lib/utils/incidenteSocket.ts` (nuevo adaptador de normalización `normalizarIncidenteActualizado`)
  - `src/hooks/useTerrenoSocket.ts` (`manejarIncidenteActualizado`, suscripción a `incidente:actualizado`)
  - `src/hooks/useMisionesSocket.ts` (`handleIncidenteActualizado`, callback `onIncidenteActualizado`, evento `incidente:actualizado`)
  - `src/lib/socket/terrenoSocket.ts` y `src/lib/socket/socketClient.ts` (path unificado `/socket.io/`)
  - Coordinación verificada en `../api/src/modules/incidentes/resolucion-incidente.repository.ts`, `../api/src/modules/incidentes/resolucion-incidente.service.ts` y `../api/src/lib/socket/index.ts`
- **Hallazgo original (`13/12/2026`):**
  - `sgrai-api` solo emitía `incidente:actualizado` a `["sala:encargados", "encargado", "mapa"]`, sin propagar a salas `patrulla:{id}` ni `cuadrilla:{id}`. `useMisionesSocket.ts` no registraba listener para `incidente:actualizado`, `useTerrenoSocket.ts` no desenrollaba `{ evento, datos }`, y existía discrepancia de path (`/socket.io` vs `/socket.io/`).
- **Verificación de corrección en Re-Test (`15/12/2026`):**
  - En `sgrai-api` (`fix(incidentes): corregir resolucion HU-86 con misiones rechazadas, OpenAPI y salas de unidades`), `resolverIncidenteRepo` recopila todas las salas `patrulla:{id}` y `cuadrilla:{id}` de las misiones asociadas y `notificarIncidenteActualizado` difunde el payload `{ evento, datos, emitidoEn }` hacia salas de mando y unidades válidas (`socket-rooms.test.ts`: `12/12` pruebas aprobadas).
  - En `sgrai-pwa` (`fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato`), `normalizarIncidenteActualizado` desempaqueta `{ evento, datos }`, `{ data }` y payload plano, normaliza `nuevoEstado` a mayúsculas y descarta payloads inválidos.
  - Tanto `useTerrenoSocket.ts` como `useMisionesSocket.ts` consumen el adaptador, despachan `sgrai:incidente-actualizado`, emiten `sgrai:incidente-resuelto` cuando `nuevoEstado === 'RESUELTO'` y disparan `sgrai:mision-sincronizada`, limpiando correctamente todos los listeners al desmontarse.
  - `terrenoSocket.ts` y `socketClient.ts` quedan homologados con `path: '/socket.io/'`.
  - Verificado con `useTerrenoSocket.test.ts` (`9/9` tests), `useMisionesSocket.test.ts` (`6/6` tests) y `terrenoSocket.test.ts` (`3/3` tests).

---

### `BUG-H86-PWA-02` — Omisión del estado terminal `RESUELTO` (`datosAdicionales.estadoIncidente`) en vistas de terreno y omisión de estados de incidente en `labels.ts`

- **Severidad:** **Alta** (Inconsistencia funcional de UI y riesgo de acciones sobre incidentes cerrados)
- **Estado:** `APROBADO` *(Corregido y verificado en Re-Test el `15/12/2026 15:45`)*
- **Archivos afectados:**
  - `src/lib/utils/labels.ts` y `src/lib/utils/__tests__/labels.test.ts`
  - `src/components/misiones/MisionDetalleShared.tsx` y `src/components/misiones/__tests__/MisionDetalleShared.test.tsx`
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx`
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`
- **Hallazgo original (`13/12/2026`):**
  - `ETIQUETAS_ESTADO` omitía `REPORTADO`, `VERIFICANDO`, `EN_ATENCION` y `RESUELTO` (`formatearEstado('EN_ATENCION')` retornaba `'En atencion'` sin tilde). Las vistas de detalle y `MisionDetalleHeaderCard` no consumían `datosAdicionales.estadoIncidente` ni `obtenerVarianteChipEstadoIncidente`, manteniendo etiquetas fijas y permitiendo mutaciones sobre incidentes ya cerrados.
- **Verificación de corrección en Re-Test (`15/12/2026`):**
  - `src/lib/utils/labels.ts` mapea explícitamente `REPORTADO: 'Reportado'`, `VERIFICANDO: 'Verificando'`, `EN_ATENCION: 'En atención'` y `RESUELTO: 'Resuelto'`, validado en `labels.test.ts` (`7/7` tests).
  - `MisionDetalleHeaderCard` renderiza `<Chip data-testid="chip-estado-incidente-mision" variant={obtenerVarianteChipEstadoIncidente(estadoIncidente)} size="md">Incidente: {formatearEstado(estadoIncidente)}</Chip>` e incorpora el banner informativo `MisionIncidenteCerradoNotice` (`data-testid="aviso-incidente-cerrado"`), validado en `MisionDetalleShared.test.tsx` (`8/8` tests).
  - Tanto `PatrullaMisionDetailPage` como `CuadrillaMisionDetailPage` calculan `esIncidenteCerrado` para `RESUELTO` y `NO_ABORDABLE`, bloquean `mostrarBotonAceptar`, `esRechazable`, `mostrarFormulariosTecnicos`, `puedeReportarLlegada`, `puedeAdjuntarEvidencia`, `puedeSolicitarApoyo` y `puedeCerrarMision`, activan `esSoloLectura = true` y reemplazan valores fijos en `MisionEstadoActivoCard` por `formatearEstado(estadoIncidente)`.

---

### `BUG-H86-PWA-03` — Falta de rollback y reconciliación en `useConnectivity.ts` ante `409 Conflict` / `4xx` en `AJUSTAR_PRIORIDAD` y retención infinita de `ACTUALIZAR_TIPOLOGIA` ante incidentes resueltos (`RESUELTO`)

- **Severidad:** **Alta** (Corrupción de estado offline en IndexedDB y bloqueo permanente de cola causal `outbox`)
- **Estado:** `APROBADO` *(Corregido y verificado en Re-Test el `15/12/2026 15:45`)*
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts`
  - `src/hooks/__tests__/useConnectivity.test.ts`
- **Hallazgo original (`13/12/2026`):**
  - En `useConnectivity.ts`, `ACTUALIZAR_TIPOLOGIA` excluía todo `409 Conflict` dejando atrapadas en `outbox` mutaciones rechazadas por incidente cerrado (`RESUELTO` / `NO_ABORDABLE`); `AJUSTAR_PRIORIDAD` conservaba `local.prioridad` optimista ante `409` / `4xx`, no limpiaba caché ni `localStorage` (`sgrai_evaluaciones_mision_v1`), no reconciliaba con `obtenerDetalleMision` y no emitía `sgrai:sync-error`.
- **Verificación de corrección en Re-Test (`15/12/2026`):**
  - En `res.status === 409` para `ACTUALIZAR_TIPOLOGIA`, `useConnectivity.ts` inspecciona el cuerpo JSON y solo difiere la acción si el mensaje indica explícitamente misión pendiente de aceptación (`DESPACHADA`); cualquier conflicto por incidente terminal se clasifica como `esConflictoTerminal = true`, ejecuta rollback en `datosAdicionales`, elimina la acción en `outbox`, reconcilia vía `obtenerDetalleMision` y despacha `sgrai:sync-error`.
  - Para `AJUSTAR_PRIORIDAD` ante `esConflictoTerminal || esErrorIrrecuperable`, el hook consulta `obtenerDetalleMision`, restaura la prioridad real o el último reporte sincronizado, depura los campos optimistas en IndexedDB y `localStorage['sgrai_evaluaciones_mision_v1']`, elimina el ítem del `outbox` y emite `sgrai:sync-error`.
  - Validado con `useConnectivity.test.ts` (`31/31` pruebas aprobadas en `210ms`, incluyendo ambas regresiones HU-86).

---

### `BUG-H86-PWA-04` — Desincronización del contrato OpenAPI `src/types/api-generated.d.ts` respecto a `sgrai-api` en rama `feature/H86-resolucion-formal-de-incidentes-resueltos`

- **Severidad:** **Media** (Incumplimiento de estándar de contrato OpenAPI — `AGENTS.md §3`, `GEMINI.md §5`)
- **Estado:** `APROBADO` *(Corregido y verificado en Re-Test el `15/12/2026 15:45`)*
- **Archivos afectados:**
  - `src/types/api-generated.d.ts` (líneas 2275–2350 y `components.schemas` líneas 21739–21796)
- **Hallazgo original (`13/12/2026`):**
  - El archivo generado en `sgrai-pwa` mantenía `patch?: never;` en `"/api/incidentes/{id}"` y omitía los esquemas de HU-86.
- **Verificación de corrección en Re-Test (`15/12/2026`):**
  - `src/types/api-generated.d.ts` fue regenerado e incorpora la operación `patch` de `"/api/incidentes/{id}"` (`200`, `400`, `401`, `403`, `404`, `409`, `500`) junto con `ResolverIncidenteInput`, `ResolverIncidenteResponse`, `ResolverIncidenteConflicto` y `MisionResolucionEstado`.
  - La comparación `diff -u ../web/src/types/api-generated.d.ts src/types/api-generated.d.ts` entrega `0` diferencias y `npx tsc --noEmit` finaliza con código `0`.

---

### `BUG-H86-PWA-05` — Inconsistencia documental de HU-86 en `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` y omisión de contrato WebSocket `incidente:actualizado` en `docs/api/contratos-terreno.md`

- **Severidad:** **Baja** (Documentación técnica y manuales de usuario)
- **Estado:** `APROBADO` *(Corregido y verificado en Re-Test el `15/12/2026 15:45`)*
- **Archivos afectados:**
  - `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (línea 3)
  - `docs/api/contratos-terreno.md` (líneas 429–430 y Sección 3 líneas 613–633)
- **Hallazgo original (`13/12/2026`):**
  - Ambos documentos mantenían el rótulo `"H39 (fusión H39 / H86)"` y la especificación WebSocket en `contratos-terreno.md` omitía el evento `incidente:actualizado`.
- **Verificación de corrección en Re-Test (`15/12/2026`):**
  - `H39-patrulla-enviar-reporte-cerrar.md:3` y `contratos-terreno.md:429-430` delimitan explícitamente que el dictamen `NO_ABORDABLE` pertenece a H39 y que la resolución formal `RESUELTO` desde `EN_ATENCION` corresponde a HU-86 en Centro de Mando.
  - `docs/api/contratos-terreno.md:613-633` documenta íntegramente `incidente:actualizado` (salas de destino, envoltorio `{ evento, datos, emitidoEn }`, compatibilidad plana, despacho de `sgrai:incidente-actualizado` / `sgrai:incidente-resuelto` / `sgrai:mision-sincronizada`, modo solo lectura y reconciliación tras reconexión).

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H86-PWA-01` | Recepción en tiempo real de `incidente:actualizado` (`nuevoEstado: 'RESUELTO'`) en `useTerrenoSocket.ts` y `useMisionesSocket.ts` (CA-4) | Tiempo Real / WebSocket | Integración / Hook | Alta | Usuario patrulla o cuadrilla conectado vía Socket.io a su sala de unidad (`patrulla:{id}` o `cuadrilla:{id}`) con `path: '/socket.io/'` | Evento `incidente:actualizado` con `{ evento: 'incidente:actualizado', datos: { id, codigo, nuevoEstado: 'RESUELTO' }, emitidoEn }` y payload plano | Las salas de unidades reciben `incidente:actualizado`, ambos hooks normalizan `{ evento, datos }` y payload plano, despachan `sgrai:incidente-actualizado` / `sgrai:incidente-resuelto` / `sgrai:mision-sincronizada` | Verificado en `useTerrenoSocket.test.ts` (`9/9`), `useMisionesSocket.test.ts` (`6/6`), `terrenoSocket.test.ts` (`3/3`) y emisión de salas en `socket-rooms.test.ts` (`12/12`) | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |
| `BUG-H86-PWA-02` | Representación visual del estado terminal `RESUELTO` (`datosAdicionales.estadoIncidente`), bloqueo operativo de UI y mapeo de estados en `labels.ts` | Funcional / UI / UX | Componentes / Utilidades | Alta | Misión cargada mediante `obtenerDetalleMision` con `incidente.estado: 'RESUELTO'` o `'NO_ABORDABLE'` y llamada a `formatearEstado` | `mision.datosAdicionales.estadoIncidente = 'RESUELTO'`; `formatearEstado('EN_ATENCION')` y `obtenerVarianteChipEstadoIncidente('RESUELTO')` | Vistas de detalle exhiben chip `Incidente: Resuelto` (`success`), aviso de solo lectura, bloquean botones operativos y `ETIQUETAS_ESTADO` retorna `'En atención'` con tilde | Verificado `MisionDetalleShared.test.tsx` (`8/8`), `labels.test.ts` (`7/7`) y guardas `esIncidenteCerrado` en vistas de detalle patrulla y cuadrilla | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |
| `BUG-H86-PWA-03` | Rollback y reconciliación en `useConnectivity.ts` ante rechazo `409 Conflict` cuando el incidente ya está `RESUELTO` para `AJUSTAR_PRIORIDAD` y `ACTUALIZAR_TIPOLOGIA` | Offline-First / Resiliencia | Hook / IndexedDB | Alta | Mutaciones `AJUSTAR_PRIORIDAD` o `ACTUALIZAR_TIPOLOGIA` encoladas en `outbox` mientras el incidente cerró en servidor como `RESUELTO` | `PATCH /api/incidentes/{id}/prioridad` y `PATCH /api/incidentes/{id}/tipologia` respondiendo `HTTP 409 Conflict` durante `sincronizar()` | Ambas acciones ejecutan rollback en IndexedDB y `localStorage`, purgan `outbox`, invocan `obtenerDetalleMision` para reconciliar y emiten `sgrai:sync-error` | Verificado en `useConnectivity.test.ts` (`31/31` en `210ms`): `ACTUALIZAR_TIPOLOGIA` diferencia `DESPACHADA` vs `RESUELTO` y `AJUSTAR_PRIORIDAD` revierte estado completo | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |
| `BUG-H86-PWA-04` | Sincronización del contrato OpenAPI `src/types/api-generated.d.ts` con `sgrai-api` (`PATCH /api/incidentes/{id}` y esquemas HU-86) | Contrato / Tipado | Estática / Sistema | Media | Especificación OpenAPI actualizada en `sgrai-api` (`feature/H86-resolucion-formal-de-incidentes-resueltos`) | Inspección y `diff -u` de `src/types/api-generated.d.ts` frente a `../web/src/types/api-generated.d.ts` y `../api/src/lib/openapi/index.ts` | `api-generated.d.ts` incluye operación `patch` en `/api/incidentes/{id}` y esquemas `ResolverIncidenteInput`, `ResolverIncidenteResponse`, `ResolverIncidenteConflicto`, `MisionResolucionEstado` | Contrato regenerado con paridad de `0` diferencias respecto a `sgrai-web`, incluyendo los 4 esquemas HU-86 y compilación `tsc --noEmit` en `0` | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |
| `BUG-H86-PWA-05` | Coherencia documental entre `H39-patrulla-enviar-reporte-cerrar.md`, `H68-cierre-mision-cuadrilla.md` y contrato WebSocket en `contratos-terreno.md` | Documentación | Documental | Baja | Documentación en `docs/manuals/` y `docs/api/contratos-terreno.md` | Revisión de `H39-patrulla-enviar-reporte-cerrar.md:3` y `contratos-terreno.md:429-430, 613-633` | Referencias H39/H86 consistentes con el ciclo ICS y evento `incidente:actualizado` documentado en Sección 3 | H39 delimita `NO_ABORDABLE` frente a HU-86 (`RESUELTO`) y `contratos-terreno.md` especifica `incidente:actualizado`, salas, payload y comportamiento PWA | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |
| `CP-H86-PWA-01` | Verificación de referencia operativa HU-86 en `docs/manuals/H68-cierre-mision-cuadrilla.md` frente a `sgrai-web` | Documentación / Consistencia | Documental | Alta | Rama `feature/H86-resolucion-formal-de-incidentes-resueltos` con manual H68 vigente | Inspección de `docs/manuals/H68-cierre-mision-cuadrilla.md:40` vs alcance de Centro de Mando HU-86 | Ruta `/gestion/centro-incidentes`, acción **Resolver incidente** y precondición de misiones cerradas coinciden literalmente | Coincidencia exacta con ruta `/gestion/centro-incidentes`, botón `Resolver incidente` y regla de misiones tácticas cerradas | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | docs(manuales): referenciar resolucion formal H86 en cierre de cuadrilla |
| `CP-H86-PWA-02` | Aviso de continuidad del incidente en `ModalConfirmacionCierreCuadrilla` (sin cierre automático a `RESUELTO`) | Regla de Negocio ICS / UI | Componente | Crítica | Delegado de cuadrilla confirmando cierre en `CuadrillaMisionDetailPage` | Renderizado de `ModalConfirmacionCierreCuadrilla` (`ModalConfirmacionCierreCuadrilla.test.tsx`) | Muestra nota explícita aclarando que el incidente permanece en evaluación del Centro de Mando para su resolución definitiva | Nota verificada en `ModalConfirmacionCierreCuadrilla.tsx`; prueba aprobada en `210ms` durante Re-Test | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H86-PWA-03` | Preservación de `estadoIncidente` en `EN_ATENCION` al ejecutar `cerrarMisionCuadrilla` (`POST /api/misiones/{id}/cerrar`) | Regla de Negocio ICS (Regla §3.1) | Servicio | Crítica | Misión de cuadrilla `EN_CURSO` con incidente en `EN_ATENCION` | `cerrarMisionCuadrilla` online y offline en `cierreCuadrillaService.test.ts` | Transiciona `mision.estado = 'COMPLETADA'` y `estadoCuadrilla = 'DISPONIBLE'`, preservando `estadoIncidente` en `'EN_ATENCION'` | Verificado en `cierreCuadrillaService.ts` y `cierreCuadrillaService.test.ts` (`5/5` tests en `21ms`) | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H86-PWA-04` | Exclusión perimetral RBAC de rol `ENCARGADO` / `ADMIN` y ausencia de vistas Kanban `/gestion/centro-incidentes` en `sgrai-pwa` (`AGENTS.md §1`) | Seguridad / RBAC (CA-1, CA-5) | Unitaria / Integración | Crítica | Usuario con rol de oficina (`ENCARGADO`, `CALL_CENTER`, `ADMIN`) intentando autenticarse o navegar en PWA | `AuthContext.test.tsx` (`11` tests) e inspección de rutas en `src/app/` | Rechaza login con `403`, redirige a `/gestion` preservando cookie y no existen rutas `/gestion/*` en `src/app/` | `AuthContext.test.tsx` aprueba `11/11` en `91ms`; árbol `src/app/` solo expone `/`, `/login`, `/perfil`, `/patrulla/*` y `/cuadrilla/*` | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(patrulla): resolver observaciones QA H39 (RBAC estricto, estado_terreno, outbox/rollback, apiClient y reactividad) |
| `CP-H86-PWA-05` | Protección perimetral SSR en `src/proxy.ts` para rutas de terreno sin sesión, rol de oficina (`ENCARGADO`) y rol de terreno | Seguridad / Perímetro | Sistema / HTTP | Alta | Build standalone ejecutando en puerto local `3099` | `curl -i` hacia `/terreno/patrulla/misiones/{id}`, `/terreno/cuadrilla/misiones/{id}` (sin cookie, JWT `ENCARGADO`, JWT `DELEGADO_CUADRILLA`) y manifest | Sin cookie y con rol `ENCARGADO` retorna `307` (`motivo=rol_no_terreno`); con JWT terreno retorna `200 OK`; manifest `200 OK` | `307 Temporary Redirect` sin cookie, `307` con `motivo=rol_no_terreno` para `ENCARGADO`, `200 OK` para `DELEGADO_CUADRILLA` y manifest `application/manifest+json` verificados; `proxy.test.ts` `7/7` | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno |
| `CP-H86-PWA-06` | Rollback seguro en `useConnectivity.ts` ante `409 Conflict` terminal para `CERRAR_FAENA`, `ENVIAR_REPORTE`, `ACEPTAR_MISION` y `RECHAZAR_MISION` | Offline-First / Concurrencia | Hook / IndexedDB | Crítica | Acciones encoladas en `outbox` sincronizando contra servidor que responde `409 Conflict` | `useConnectivity.test.ts` (`31` tests en `210ms`) | Revierte estado optimista local, purga `outbox`, reconcilia con `obtenerDetalleMision` y notifica `sgrai:sync-error` | `useConnectivity.test.ts` aprueba `31/31` casos en `210ms` sin estados fantasma | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H86-PWA-07` | Rechazo controlado en línea ante `409 Conflict` en servicios de misión y reporte sin encolar mutación inválida en `outbox` | Manejo de Errores / Contrato HTTP | Servicio | Alta | Dispositivo online recibiendo `409 Conflict` desde API (ej. incidente ya cerrado o misión finalizada) | `misionesService.test.ts` (`65`), `cierreCuadrillaService.test.ts` (`5`), `reporteVerificacionService.test.ts` (`6`) | Lanza excepción tipada sin llamar a `encolarAccionOutbox`; servicios de cierre y aceptación no `EN_CURSO` refrescan `obtenerDetalleMision` | Verificado en `misionesService.test.ts` (`65/65`), `cierreCuadrillaService.test.ts` (`5/5`) y `reporteVerificacionService.test.ts` (`6/6`) | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H86-PWA-08` | Mapeo semántico de chips institucionales para estado `RESUELTO` (`variant: 'success'`) en `chipVariants.ts` | UI / Estándar Visual | Unitaria | Media | Módulo `src/lib/utils/chipVariants.ts` conectado a `MisionDetalleHeaderCard` | Llamada `obtenerVarianteChipEstadoIncidente('RESUELTO')` y render en `MisionDetalleShared.test.tsx` | `RESUELTO` mapea a `'success'` y `NO_ABORDABLE` a `'danger'` en paridad 1:1 con `sgrai-web` | Verificado en `chipVariants.ts` y renderizado de `chip-estado-incidente-mision` con variante `success` en `MisionDetalleShared.test.tsx` | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | feat(ui): implementar componente Chip institucional y estandarizar badges semanticos |
| `CP-H86-PWA-09` | Cierre de ciclos operativos de patrulla/cuadrilla y detención limpia de telemetría GPS (`useTelemetry.ts`) al pasar misión a `COMPLETADA` | Tiempo Real / Hardware | Hook / Integración | Alta | Misión transicionando de `EN_CURSO` a `COMPLETADA` / `FINALIZADA` antes de la resolución formal H86 | `CuadrillaDetailPage.test.tsx` (`33`), `PatrullaDetailPage.test.tsx` (`17`), `PatrullaReporteCierre.test.tsx` (`3`), `CuadrillaCierreMision.test.tsx` (`3`) | Al finalizar la misión, `useTelemetry` detiene el sondeo GPS (`INACTIVO`) y redirige a bandeja liberando la unidad | Cuatro suites integradas aprobadas (`56/56` tests totales en verde sin regresiones) | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(telemetria): corregir condiciones de carrera, reutilizacion Socket.io y saneamiento WGS84 en useTelemetry (H70) |
| `CP-H86-PWA-10` | Cumplimiento técnico de calidad UI/Build: cero emojis en `src/`, Noto Sans local (`next/font/local`), `tsc`, `eslint` y build Webpack | Estática / Build / Diseño | Sistema | Alta | Repositorio `web-app` en rama `feature/H86-resolucion-formal-de-incidentes-resueltos` | `npx tsc --noEmit`, `npm run lint`, `npm run build`, escaneos `rg` de emojis, `any` y `next/font/google` | `0` errores TS, `0` errores/warnings ESLint, build `8/8` rutas exitoso, `NO_EMOJIS_IN_SRC`, `NO_GOOGLE_FONTS` y `0` `any` productivos | Todas las verificaciones estáticas y de build aprobadas con código `0` (`5.9s` compilación Webpack, `32s` build total) | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(build): auto-alojar Noto Sans y documentar incidente de Google Fonts |
| `CP-H86-PWA-11` | Regresión integral de la suite automatizada de `sgrai-pwa` (Vitest + React Testing Library) y verificación cruzada de backend HU-86 | Regresión | Unitaria / Integración | Crítica | Entorno Vitest v3.2.7 con `fake-indexeddb` y JSDOM en `web-app` y suites HU-86 en `../api` | `npm test -- --run`, `npm test -- -t "..." --run`, `npx vitest run` (8 suites HU-86 + 5 suites `sgrai-api`) | `100%` de suites y pruebas existentes en verde tras los fixes sin casos omitidos en corrida completa | `84/84` archivos (`586/586` pruebas) en `20.22s`; focalizada `8/8` (`68` tests) en `2.61s`; backend `5/5` (`43` tests) en `1.10s` | APROBADO | 13/12/2026 20:40 | 15/12/2026 15:45 | fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H86-PWA-01	Recepción en tiempo real de incidente:actualizado (nuevoEstado: 'RESUELTO') en useTerrenoSocket.ts y useMisionesSocket.ts (CA-4)	Tiempo Real / WebSocket	Integración / Hook	Alta	Usuario patrulla o cuadrilla conectado vía Socket.io a su sala de unidad (patrulla:{id} o cuadrilla:{id}) con path: '/socket.io/'	Evento incidente:actualizado con { evento: 'incidente:actualizado', datos: { id, codigo, nuevoEstado: 'RESUELTO' }, emitidoEn } y payload plano	Las salas de unidades reciben incidente:actualizado, ambos hooks normalizan { evento, datos } y payload plano, despachan sgrai:incidente-actualizado / sgrai:incidente-resuelto / sgrai:mision-sincronizada	Verificado en useTerrenoSocket.test.ts (9/9), useMisionesSocket.test.ts (6/6), terrenoSocket.test.ts (3/3) y emisión de salas en socket-rooms.test.ts (12/12)	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
BUG-H86-PWA-02	Representación visual del estado terminal RESUELTO (datosAdicionales.estadoIncidente), bloqueo operativo de UI y mapeo de estados en labels.ts	Funcional / UI / UX	Componentes / Utilidades	Alta	Misión cargada mediante obtenerDetalleMision con incidente.estado: 'RESUELTO' o 'NO_ABORDABLE' y llamada a formatearEstado	mision.datosAdicionales.estadoIncidente = 'RESUELTO'; formatearEstado('EN_ATENCION') y obtenerVarianteChipEstadoIncidente('RESUELTO')	Vistas de detalle exhiben chip Incidente: Resuelto (success), aviso de solo lectura, bloquean botones operativos y ETIQUETAS_ESTADO retorna 'En atención' con tilde	Verificado MisionDetalleShared.test.tsx (8/8), labels.test.ts (7/7) y guardas esIncidenteCerrado en vistas de detalle patrulla y cuadrilla	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
BUG-H86-PWA-03	Rollback y reconciliación en useConnectivity.ts ante rechazo 409 Conflict cuando el incidente ya está RESUELTO para AJUSTAR_PRIORIDAD y ACTUALIZAR_TIPOLOGIA	Offline-First / Resiliencia	Hook / IndexedDB	Alta	Mutaciones AJUSTAR_PRIORIDAD o ACTUALIZAR_TIPOLOGIA encoladas en outbox mientras el incidente cerró en servidor como RESUELTO	PATCH /api/incidentes/{id}/prioridad y PATCH /api/incidentes/{id}/tipologia respondiendo HTTP 409 Conflict durante sincronizar()	Ambas acciones ejecutan rollback en IndexedDB y localStorage, purgan outbox, invocan obtenerDetalleMision para reconciliar y emiten sgrai:sync-error	Verificado en useConnectivity.test.ts (31/31 en 210ms): ACTUALIZAR_TIPOLOGIA diferencia DESPACHADA vs RESUELTO y AJUSTAR_PRIORIDAD revierte estado completo	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
BUG-H86-PWA-04	Sincronización del contrato OpenAPI src/types/api-generated.d.ts con sgrai-api (PATCH /api/incidentes/{id} y esquemas HU-86)	Contrato / Tipado	Estática / Sistema	Media	Especificación OpenAPI actualizada en sgrai-api (feature/H86-resolucion-formal-de-incidentes-resueltos)	Inspección y diff -u de src/types/api-generated.d.ts frente a ../web/src/types/api-generated.d.ts y ../api/src/lib/openapi/index.ts	api-generated.d.ts incluye operación patch en /api/incidentes/{id} y esquemas ResolverIncidenteInput, ResolverIncidenteResponse, ResolverIncidenteConflicto, MisionResolucionEstado	Contrato regenerado con paridad de 0 diferencias respecto a sgrai-web, incluyendo los 4 esquemas HU-86 y compilación tsc --noEmit en 0	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
BUG-H86-PWA-05	Coherencia documental entre H39-patrulla-enviar-reporte-cerrar.md, H68-cierre-mision-cuadrilla.md y contrato WebSocket en contratos-terreno.md	Documentación	Documental	Baja	Documentación en docs/manuals/ y docs/api/contratos-terreno.md	Revisión de H39-patrulla-enviar-reporte-cerrar.md:3 y contratos-terreno.md:429-430, 613-633	Referencias H39/H86 consistentes con el ciclo ICS y evento incidente:actualizado documentado en Sección 3	H39 delimita NO_ABORDABLE frente a HU-86 (RESUELTO) y contratos-terreno.md especifica incidente:actualizado, salas, payload y comportamiento PWA	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
CP-H86-PWA-01	Verificación de referencia operativa HU-86 en docs/manuals/H68-cierre-mision-cuadrilla.md frente a sgrai-web	Documentación / Consistencia	Documental	Alta	Rama feature/H86-resolucion-formal-de-incidentes-resueltos con manual H68 vigente	Inspección de docs/manuals/H68-cierre-mision-cuadrilla.md:40 vs alcance de Centro de Mando HU-86	Ruta /gestion/centro-incidentes, acción Resolver incidente y precondición de misiones cerradas coinciden literalmente	Coincidencia exacta con ruta /gestion/centro-incidentes, botón Resolver incidente y regla de misiones tácticas cerradas	APROBADO	13/12/2026 20:40	15/12/2026 15:45	docs(manuales): referenciar resolucion formal H86 en cierre de cuadrilla
CP-H86-PWA-02	Aviso de continuidad del incidente en ModalConfirmacionCierreCuadrilla (sin cierre automático a RESUELTO)	Regla de Negocio ICS / UI	Componente	Crítica	Delegado de cuadrilla confirmando cierre en CuadrillaMisionDetailPage	Renderizado de ModalConfirmacionCierreCuadrilla (ModalConfirmacionCierreCuadrilla.test.tsx)	Muestra nota explícita aclarando que el incidente permanece en evaluación del Centro de Mando para su resolución definitiva	Nota verificada en ModalConfirmacionCierreCuadrilla.tsx; prueba aprobada en 210ms durante Re-Test	APROBADO	13/12/2026 20:40	15/12/2026 15:45	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H86-PWA-03	Preservación de estadoIncidente en EN_ATENCION al ejecutar cerrarMisionCuadrilla (POST /api/misiones/{id}/cerrar)	Regla de Negocio ICS (Regla §3.1)	Servicio	Crítica	Misión de cuadrilla EN_CURSO con incidente en EN_ATENCION	cerrarMisionCuadrilla online y offline en cierreCuadrillaService.test.ts	Transiciona mision.estado = 'COMPLETADA' y estadoCuadrilla = 'DISPONIBLE', preservando estadoIncidente en 'EN_ATENCION'	Verificado en cierreCuadrillaService.ts y cierreCuadrillaService.test.ts (5/5 tests en 21ms)	APROBADO	13/12/2026 20:40	15/12/2026 15:45	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H86-PWA-04	Exclusión perimetral RBAC de rol ENCARGADO / ADMIN y ausencia de vistas Kanban /gestion/centro-incidentes en sgrai-pwa (AGENTS.md §1)	Seguridad / RBAC (CA-1, CA-5)	Unitaria / Integración	Crítica	Usuario con rol de oficina (ENCARGADO, CALL_CENTER, ADMIN) intentando autenticarse o navegar en PWA	AuthContext.test.tsx (11 tests) e inspección de rutas en src/app/	Rechaza login con 403, redirige a /gestion preservando cookie y no existen rutas /gestion/* en src/app/	AuthContext.test.tsx aprueba 11/11 en 91ms; árbol src/app/ solo expone /, /login, /perfil, /patrulla/* y /cuadrilla/*	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(patrulla): resolver observaciones QA H39 (RBAC estricto, estado_terreno, outbox/rollback, apiClient y reactividad)
CP-H86-PWA-05	Protección perimetral SSR en src/proxy.ts para rutas de terreno sin sesión, rol de oficina (ENCARGADO) y rol de terreno	Seguridad / Perímetro	Sistema / HTTP	Alta	Build standalone ejecutando en puerto local 3099	curl -i hacia /terreno/patrulla/misiones/{id}, /terreno/cuadrilla/misiones/{id} (sin cookie, JWT ENCARGADO, JWT DELEGADO_CUADRILLA) y manifest	Sin cookie y con rol ENCARGADO retorna 307 (motivo=rol_no_terreno); con JWT terreno retorna 200 OK; manifest 200 OK	307 Temporary Redirect sin cookie, 307 con motivo=rol_no_terreno para ENCARGADO, 200 OK para DELEGADO_CUADRILLA y manifest application/manifest+json verificados; proxy.test.ts 7/7	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno
CP-H86-PWA-06	Rollback seguro en useConnectivity.ts ante 409 Conflict terminal para CERRAR_FAENA, ENVIAR_REPORTE, ACEPTAR_MISION y RECHAZAR_MISION	Offline-First / Concurrencia	Hook / IndexedDB	Crítica	Acciones encoladas en outbox sincronizando contra servidor que responde 409 Conflict	useConnectivity.test.ts (31 tests en 210ms)	Revierte estado optimista local, purga outbox, reconcilia con obtenerDetalleMision y notifica sgrai:sync-error	useConnectivity.test.ts aprueba 31/31 casos en 210ms sin estados fantasma	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H86-PWA-07	Rechazo controlado en línea ante 409 Conflict en servicios de misión y reporte sin encolar mutación inválida en outbox	Manejo de Errores / Contrato HTTP	Servicio	Alta	Dispositivo online recibiendo 409 Conflict desde API (ej. incidente ya cerrado o misión finalizada)	misionesService.test.ts (65), cierreCuadrillaService.test.ts (5), reporteVerificacionService.test.ts (6)	Lanza excepción tipada sin llamar a encolarAccionOutbox; servicios de cierre y aceptación no EN_CURSO refrescan obtenerDetalleMision	Verificado en misionesService.test.ts (65/65), cierreCuadrillaService.test.ts (5/5) y reporteVerificacionService.test.ts (6/6)	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H86-PWA-08	Mapeo semántico de chips institucionales para estado RESUELTO (variant: 'success') en chipVariants.ts	UI / Estándar Visual	Unitaria	Media	Módulo src/lib/utils/chipVariants.ts conectado a MisionDetalleHeaderCard	Llamada obtenerVarianteChipEstadoIncidente('RESUELTO') y render en MisionDetalleShared.test.tsx	RESUELTO mapea a 'success' y NO_ABORDABLE a 'danger' en paridad 1:1 con sgrai-web	Verificado en chipVariants.ts y renderizado de chip-estado-incidente-mision con variante success en MisionDetalleShared.test.tsx	APROBADO	13/12/2026 20:40	15/12/2026 15:45	feat(ui): implementar componente Chip institucional y estandarizar badges semanticos
CP-H86-PWA-09	Cierre de ciclos operativos de patrulla/cuadrilla y detención limpia de telemetría GPS (useTelemetry.ts) al pasar misión a COMPLETADA	Tiempo Real / Hardware	Hook / Integración	Alta	Misión transicionando de EN_CURSO a COMPLETADA / FINALIZADA antes de la resolución formal H86	CuadrillaDetailPage.test.tsx (33), PatrullaDetailPage.test.tsx (17), PatrullaReporteCierre.test.tsx (3), CuadrillaCierreMision.test.tsx (3)	Al finalizar la misión, useTelemetry detiene el sondeo GPS (INACTIVO) y redirige a bandeja liberando la unidad	Cuatro suites integradas aprobadas (56/56 tests totales en verde sin regresiones)	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(telemetria): corregir condiciones de carrera, reutilizacion Socket.io y saneamiento WGS84 en useTelemetry (H70)
CP-H86-PWA-10	Cumplimiento técnico de calidad UI/Build: cero emojis en src/, Noto Sans local (next/font/local), tsc, eslint y build Webpack	Estática / Build / Diseño	Sistema	Alta	Repositorio web-app en rama feature/H86-resolucion-formal-de-incidentes-resueltos	npx tsc --noEmit, npm run lint, npm run build, escaneos rg de emojis, any y next/font/google	0 errores TS, 0 errores/warnings ESLint, build 8/8 rutas exitoso, NO_EMOJIS_IN_SRC, NO_GOOGLE_FONTS y 0 any productivos	Todas las verificaciones estáticas y de build aprobadas con código 0 (5.9s compilación Webpack, 32s build total)	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(build): auto-alojar Noto Sans y documentar incidente de Google Fonts
CP-H86-PWA-11	Regresión integral de la suite automatizada de sgrai-pwa (Vitest + React Testing Library) y verificación cruzada de backend HU-86	Regresión	Unitaria / Integración	Crítica	Entorno Vitest v3.2.7 con fake-indexeddb y JSDOM en web-app y suites HU-86 en ../api	npm test -- --run, npm test -- -t "..." --run, npx vitest run (8 suites HU-86 + 5 suites sgrai-api)	100% de suites y pruebas existentes en verde tras los fixes sin casos omitidos en corrida completa	84/84 archivos (586/586 pruebas) en 20.22s; focalizada 8/8 (68 tests) en 2.61s; backend 5/5 (43 tests) en 1.10s	APROBADO	13/12/2026 20:40	15/12/2026 15:45	fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato
```

---

## 5. Guía de Ejecución y Replicabilidad Paso a Paso (Evidencias de Re-Test)

Todos los comandos siguientes fueron ejecutados directamente sobre la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` en `web-app` tras la aplicación del commit de corrección `fix(terreno): sincronizar resolucion HU-86 en sockets, UI, cola offline y contrato`.

### 5.1 Suite completa de pruebas automatizadas (Vitest)

```bash
npm test -- --run
```

Salida observada:

```text
 Test Files  84 passed (84)
      Tests  586 passed (586)
   Start at  15:43:18
   Duration  20.22s (transform 9.19s, setup 23.82s, collect 52.32s, tests 53.76s, environment 103.73s, prepare 13.52s)
```

### 5.2 Ejecución filtrada por patrón de pruebas (`npm test -- -t "..."`)

```bash
npm test -- -t "HU-86|useTerrenoSocket|useMisionesSocket|useConnectivity|MisionDetalleShared|CierreMisionCuadrilla|CuadrillaMisionDetailPage|PatrullaMisionDetailPage|labels" --run
```

Salida observada:

```text
 Test Files  14 passed | 70 skipped (84)
      Tests  133 passed | 453 skipped (586)
   Start at  15:43:55
   Duration  15.41s (transform 6.48s, setup 20.07s, collect 44.31s, tests 21.46s, environment 93.22s, prepare 11.99s)
```

### 5.3 Ejecución directa de suites focalizadas en correcciones HU-86

```bash
npx vitest run \
  src/hooks/__tests__/useTerrenoSocket.test.ts \
  src/hooks/__tests__/useMisionesSocket.test.ts \
  src/lib/socket/__tests__/terrenoSocket.test.ts \
  src/lib/utils/__tests__/labels.test.ts \
  src/components/misiones/__tests__/MisionDetalleShared.test.tsx \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx"
```

Salida observada:

```text
 ✓ src/lib/socket/__tests__/terrenoSocket.test.ts (3 tests) 8ms
 ✓ src/lib/utils/__tests__/labels.test.ts (7 tests) 6ms
 ✓ src/hooks/__tests__/useMisionesSocket.test.ts (6 tests) 51ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (9 tests) 56ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx (1 test) 210ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (31 tests) 210ms
 ✓ src/components/misiones/__tests__/MisionDetalleShared.test.tsx (8 tests) 303ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx (3 tests) 428ms

 Test Files  8 passed (8)
      Tests  68 passed (68)
   Start at  15:43:52
   Duration  2.61s (transform 1.50s, setup 1.30s, collect 3.95s, tests 1.27s, environment 5.69s, prepare 770ms)
```

### 5.4 Ejecución de suites de soporte (RBAC, proxy SSR, servicios y páginas de detalle)

```bash
npx vitest run \
  src/context/__tests__/AuthContext.test.tsx \
  src/__tests__/proxy.test.ts \
  src/services/__tests__/misionesService.test.ts \
  src/services/__tests__/cierreCuadrillaService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  "src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx" \
  "src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx" \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx" \
  src/lib/utils/__tests__/formatters.test.ts
```

Salida observada:

```text
 ✓ src/lib/utils/__tests__/formatters.test.ts (11 tests) 7ms
 ✓ src/__tests__/proxy.test.ts (7 tests) 20ms
 ✓ src/services/__tests__/cierreCuadrillaService.test.ts (5 tests) 21ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (6 tests) 43ms
 ✓ src/services/__tests__/misionesService.test.ts (65 tests) 136ms
 ✓ src/context/__tests__/AuthContext.test.tsx (11 tests) 91ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (3 tests) 649ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (17 tests) 735ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (33 tests) 1472ms

 Test Files  9 passed (9)
      Tests  158 passed (158)
   Start at  15:44:19
   Duration  3.89s (transform 1.99s, setup 2.31s, collect 5.46s, tests 3.17s, environment 6.84s, prepare 863ms)
```

### 5.5 Verificación cruzada en `sgrai-api` (salas WebSocket, OpenAPI y resolución HU-86)

```bash
cd ../api && npx vitest run \
  src/lib/socket/__tests__/socket-rooms.test.ts \
  src/app/openapi.json/__tests__/route.test.ts \
  "src/app/api/incidentes/[id]/__tests__/route.test.ts" \
  src/modules/incidentes/__tests__/resolucion-incidente.service.test.ts \
  src/modules/incidentes/__tests__/resolucion-incidente.repository.test.ts
```

Salida observada:

```text
 ✓ src/modules/incidentes/__tests__/resolucion-incidente.repository.test.ts (12 tests) 11ms
 ✓ src/modules/incidentes/__tests__/resolucion-incidente.service.test.ts (3 tests) 9ms
 ✓ src/app/api/incidentes/[id]/__tests__/route.test.ts (15 tests) 17ms
 ✓ src/lib/socket/__tests__/socket-rooms.test.ts (12 tests) 15ms
 ✓ src/app/openapi.json/__tests__/route.test.ts (1 test) 189ms

 Test Files  5 passed (5)
      Tests  43 passed (43)
   Start at  15:44:24
   Duration  1.10s
```

### 5.6 Verificación estática TypeScript, ESLint, Build productivo, paridad OpenAPI y reglas UI

```bash
npx tsc --noEmit
npm run lint
npm run build
diff -u ../web/src/types/api-generated.d.ts src/types/api-generated.d.ts
rg -n '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' src/ || echo "NO_EMOJIS_IN_SRC"
rg -n "next/font/google" src/ || echo "NO_GOOGLE_FONTS"
rg -n '\bany\b' src/ --glob '!src/types/**' --glob '!**/__tests__/**'
```

Salidas observadas:
- `npx tsc --noEmit`: código de salida `0`.
- `npm run lint`: código de salida `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js 16.3.4 Webpack): código de salida `0` (`✓ Compiled successfully in 5.9s`, `✓ Finished TypeScript in 6.0s`, `✓ Generating static pages using 11 workers (8/8) in 919ms`).
- `diff -u ../web/src/types/api-generated.d.ts src/types/api-generated.d.ts`: salida vacía (`0` diferencias entre ambos clientes).
- Escaneos de emojis, fuentes externas y `any`: `NO_EMOJIS_IN_SRC`, `NO_GOOGLE_FONTS` y cero usos de `any` en código productivo (`src/app/manifest.ts` solo declara `purpose: 'any'` en metadatos de íconos PWA).

### 5.7 Verificación HTTP en vivo contra servidor standalone `sgrai-pwa` (puerto `3099`)

Inicio de servidor standalone generado por `npm run build`:

```bash
PORT=3099 HOSTNAME=127.0.0.1 node .next/standalone/server.js
```

#### Caso 1 — Acceso sin cookie a ruta de Patrulla Verificadora (`307 Temporary Redirect`)

```bash
curl -sS -i http://127.0.0.1:3099/terreno/patrulla/misiones/60000000-0000-4000-8000-000000000001 | head -n 10
```

Respuesta HTTP real observada:

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones%2F60000000-0000-4000-8000-000000000001
Date: Tue, 15 Dec 2026 18:45:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 2 — Acceso sin cookie a ruta de Delegado de Cuadrilla (`307 Temporary Redirect`)

```bash
curl -sS -i http://127.0.0.1:3099/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000002 | head -n 10
```

Respuesta HTTP real observada:

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000002
Date: Tue, 15 Dec 2026 18:45:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 3 — Bloqueo perimetral SSR para cookie de rol de oficina `ENCARGADO` (`307 Temporary Redirect`)

```bash
JWT_ENCARGADO=$(node -e 'const h=Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");const p=Buffer.from(JSON.stringify({sub:"enc-1",rolCodigo:"ENCARGADO",exp:4102444800})).toString("base64url");console.log(h+"."+p+".sig")')
curl -sS -i -H "Cookie: sgrai_auth_token=$JWT_ENCARGADO" \
  http://127.0.0.1:3099/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000002 | head -n 10
```

Respuesta HTTP real observada:

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?motivo=rol_no_terreno&returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2F70000000-0000-4000-8000-000000000002
Date: Tue, 15 Dec 2026 18:45:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 4 — Acceso autenticado con JWT de `DELEGADO_CUADRILLA` (`200 OK` + precarga Noto Sans local)

```bash
JWT_CUADRILLA=$(node -e 'const h=Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");const p=Buffer.from(JSON.stringify({sub:"cua-1",rolCodigo:"DELEGADO_CUADRILLA",exp:4102444800})).toString("base64url");console.log(h+"."+p+".sig")')
curl -sS -i -H "Cookie: sgrai_auth_token=$JWT_CUADRILLA" \
  http://127.0.0.1:3099/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000002 | head -n 12
```

Respuesta HTTP real observada:

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
Link: </terreno/_next/static/media/10feed5d5dd084de-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/1d02f490f5cc37ac-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/cb57c6a98d46fca0-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/e19986ff22578d0b-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/fd476b27505e146e-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2"
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Tue, 15 Dec 2026 18:45:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 5 — Manifiesto PWA público (`200 OK`)

```bash
curl -sS -i http://127.0.0.1:3099/terreno/manifest.webmanifest
```

Respuesta HTTP/JSON real observada:

```http
HTTP/1.1 200 OK
vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch
x-nextjs-cache: HIT
cache-control: public, max-age=0, must-revalidate
content-type: application/manifest+json
```

```json
{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL","icons":[{"src":"/terreno/favicon-16x16.png","sizes":"16x16","type":"image/png"},{"src":"/terreno/favicon-32x32.png","sizes":"32x32","type":"image/png"},{"src":"/terreno/android-chrome-192x192.png","sizes":"192x192","type":"image/png","purpose":"any"},{"src":"/terreno/android-chrome-512x512.png","sizes":"512x512","type":"image/png","purpose":"any"},{"src":"/terreno/icons/maskable-512x512.png","sizes":"512x512","type":"image/png","purpose":"maskable"},{"src":"/terreno/apple-touch-icon.png","sizes":"180x180","type":"image/png"}]}
```

### 5.8 Protocolo cURL de integración cruzada contra `sgrai-api` (referencia para entorno integrado)

*(Durante este Re-Test aislado en `sgrai-pwa`, el servidor `sgrai-api` no se encontraba ejecutándose como proceso de red local; el contrato backend de `PATCH /api/incidentes/{id}` y la difusión a salas de unidades fueron verificados mediante las suites unitarias/integración de `../api` en 5.5 y paridad OpenAPI en 5.6. Para validar el flujo E2E en entorno con `sgrai-api` activo en `http://localhost:4001`, ejecutar:)*

1. **Autenticación de funcionario de terreno (verificación RBAC negativo en `PATCH /api/incidentes/{id}` — CA-5):**

```bash
TOKEN_PATRULLA=$(curl -sS -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"patrulla@valdivia.cl","password":"<PASSWORD>"}' | jq -r '.data.token')

curl -sS -i -X PATCH http://localhost:4001/api/incidentes/<INCIDENTE_UUID> \
  -H "Authorization: Bearer $TOKEN_PATRULLA" \
  -H "Content-Type: application/json" \
  -d '{"estado":"RESUELTO"}'
# Esperado: HTTP 403 Forbidden (falta permiso incidentes:kanban)
```

2. **Resolución formal con rol Encargado (`200 OK` vs `409 Conflict` con misiones abiertas — CA-2, CA-3):**

```bash
TOKEN_ENCARGADO=$(curl -sS -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"encargado@valdivia.cl","password":"<PASSWORD>"}' | jq -r '.data.token')

curl -sS -i -X PATCH http://localhost:4001/api/incidentes/<INCIDENTE_UUID> \
  -H "Authorization: Bearer $TOKEN_ENCARGADO" \
  -H "Content-Type: application/json" \
  -d '{"estado":"RESUELTO"}'
# Esperado con misión EN_CURSO/DESPACHADA: HTTP 409 Conflict (codigo: "MISIONES_ABIERTAS")
# Esperado con todas las misiones terminales y al menos una COMPLETADA/CANCELADA: HTTP 200 OK (estado: "RESUELTO", fechaCierre != null)
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación (HU-[86])

| Criterio de Aceptación / Regla Operativa | Responsabilidad Arquitectónica | Cobertura y Evidencia Verificada en Re-Test (`sgrai-pwa`) | Estado | Referencias |
|---|---|---|---|---|
| **CA-1:** En columna `En Atención` (`/gestion/centro-incidentes`), habilitar acción o arrastre a `Resuelto` | `sgrai-web` (Centro de Mando) | Fuera de alcance directo en PWA (`AGENTS.md §1`). `AuthContext` y `src/proxy.ts` excluyen roles de oficina (`ENCARGADO` → `307 motivo=rol_no_terreno`) y `H68-cierre-mision-cuadrilla.md` referencia correctamente `/gestion/centro-incidentes` y **Resolver incidente**. | **Aprobado (en alcance PWA)** | `CP-H86-PWA-01`, `CP-H86-PWA-04`, `CP-H86-PWA-05` |
| **CA-2:** Validación estricta en backend: solo transiciona a `RESUELTO` si las misiones están cerradas; `409 Conflict` en caso contrario | `sgrai-api` + Resiliencia Offline PWA | Servicios en línea y `useConnectivity.ts` (`ACTUALIZAR_TIPOLOGIA` y `AJUSTAR_PRIORIDAD`) ejecutan rollback en IndexedDB y `localStorage`, purgan `outbox`, reconcilian vía `obtenerDetalleMision` y emiten `sgrai:sync-error` ante `409 Conflict` por incidente terminal. | **Aprobado** | `BUG-H86-PWA-03`, `CP-H86-PWA-06`, `CP-H86-PWA-07` |
| **CA-3:** Al confirmar resolución, `incidente.estado = 'RESUELTO'` y `fecha_cierre = CURRENT_TIMESTAMP` | `sgrai-api` + UI/Estado PWA | `cierreCuadrillaService` preserva `EN_ATENCION` al cerrar cuadrilla (`CP-H86-PWA-03`). `ETIQUETAS_ESTADO` mapea estados con tilde correcta; `MisionDetalleHeaderCard` exhibe `<Chip />` `Incidente: Resuelto`, `MisionIncidenteCerradoNotice` informa solo lectura y las vistas bloquean acciones en `RESUELTO` / `NO_ABORDABLE`. | **Aprobado** | `BUG-H86-PWA-02`, `CP-H86-PWA-02`, `CP-H86-PWA-03`, `CP-H86-PWA-08` |
| **CA-4:** Emisión WebSocket `incidente:actualizado` (`{ id, codigo, nuevoEstado: 'RESUELTO' }`) hacia todas las salas operativas | `sgrai-api` + `sgrai-pwa` (`useTerrenoSocket`, `useMisionesSocket`) | `sgrai-api` difunde `incidente:actualizado` a salas `patrulla:{id}` y `cuadrilla:{id}` (`socket-rooms.test.ts`). `normalizarIncidenteActualizado`, `useTerrenoSocket` y `useMisionesSocket` (con path `/socket.io/`) procesan formato envuelto y plano y emiten `sgrai:incidente-actualizado`, `sgrai:incidente-resuelto` y `sgrai:mision-sincronizada`. | **Aprobado** | `BUG-H86-PWA-01`, `BUG-H86-PWA-05` |
| **CA-5:** `PATCH /api/incidentes/{id}` requiere permiso `incidentes:kanban` | `sgrai-api` + RBAC PWA | `AuthContext` y `src/proxy.ts` prohíben acceso de roles administrativos/oficina en la PWA (`403` / redirección `307`). Suites backend de ruta verifican `403` sin `incidentes:kanban`. | **Aprobado** | `CP-H86-PWA-04`, `CP-H86-PWA-05` |
| **Regla §3.1, OpenAPI (`AGENTS.md §3`) y Calidad Técnica** | Transversal (`sgrai-pwa`) | Suite Vitest (`84/84` archivos, `586/586` pruebas), `tsc`, `eslint` y `build` verdes; `src/types/api-generated.d.ts` sincronizado con `sgrai-web` / `sgrai-api` (`PATCH /api/incidentes/{id}` y esquemas HU-86); documentación H39/H68/WebSocket consistente. | **Aprobado** | `BUG-H86-PWA-04`, `BUG-H86-PWA-05`, `CP-H86-PWA-09`, `CP-H86-PWA-10`, `CP-H86-PWA-11` |
