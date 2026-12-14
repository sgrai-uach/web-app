# Auditoría Técnica y Matriz de Casos de Prueba — HU-[86]: Resolución Formal de Incidentes como Resueltos (`sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H86-resolucion-formal-de-incidentes-resueltos`  
**Historia de Usuario:** HU-[86] — Declarar formalmente un incidente como resuelto en el tablero Kanban una vez atendida la emergencia  
**Desarrollador Asignado:** `Jonagu1`  
**Responsable de Auditoría:** QA Lead — Proyecto SGRAI  
**Fecha y Hora de Auditoría Inicial:** `13/12/2026 20:40 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, Next.js 16.3.4 (Webpack), ESLint 9, TypeScript (`tsc --noEmit`), Zod v4.5.4  
**Dictamen de Auditoría:** **CAMBIOS SOLICITADOS (`5` defectos abiertos: `3` de severidad Alta, `1` de severidad Media, `1` de severidad Baja; `11` casos base aprobados)**

---

## Alcance Arquitectónico en `sgrai-pwa`

De acuerdo con la separación de responsabilidades establecida para SGRAI (`AGENTS.md §1`, `GEMINI.md §1`), el cliente móvil de terreno (`sgrai-pwa`) atiende exclusivamente a los roles **`PATRULLA_VERIFICADORA`** y **`DELEGADO_CUADRILLA`**. Las vistas del Centro de Mando (`/gestion/centro-incidentes`, botón y modal **Resolver incidente**) residen en `sgrai-web`, mientras que la lógica de transición transaccional `PATCH /api/incidentes/{id}` (`EN_ATENCION` $\rightarrow$ `RESUELTO`, validación `409 Conflict` ante misiones abiertas o ausencia de misiones, `fecha_cierre = CURRENT_TIMESTAMP`, permiso `incidentes:kanban`) reside en `sgrai-api`.

Dentro de `sgrai-pwa`, la auditoría sobre la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` evalúa:

- La actualización documental introducida en `docs/manuals/H68-cierre-mision-cuadrilla.md` (referencia explícita a la acción **Resolver incidente** en `/gestion/centro-incidentes` una vez cerradas todas las misiones tácticas).
- El cumplimiento del ciclo de vida del incidente (Regla Crítica §3.1: `REPORTADO` $\rightarrow$ `VERIFICANDO` $\rightarrow$ `EN_ATENCION` $\rightarrow$ `RESUELTO`) garantizando que el cierre de faena de cuadrilla (HU-68) no cierre automáticamente el incidente.
- La exclusión perimetral RBAC de roles administrativos/oficina (`ENCARGADO`, `ADMIN`, `CALL_CENTER`) en `AuthContext` y `src/proxy.ts`.
- La sincronización en tiempo real ante el evento WebSocket `incidente:actualizado` con `nuevoEstado: 'RESUELTO'` (CA-4), la representación visual y bloqueo operativo cuando `estadoIncidente` es terminal (`RESUELTO` / `NO_ABORDABLE`), la convergencia de la cola offline (`outbox` / `useConnectivity.ts`) ante rechazos `409 Conflict` y la alineación del contrato OpenAPI (`src/types/api-generated.d.ts`).

---

## 1. Resumen Ejecutivo

La revisión forense de la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` en `sgrai-pwa` constató que el historial de cambios respecto a `develop` se limita a un único commit documental (`docs(manuales): referenciar resolucion formal H86 en cierre de cuadrilla` sobre `docs/manuals/H68-cierre-mision-cuadrilla.md`). Si bien la suite existente de pruebas unitarias, compilación estática, linter y empaquetado productivo finaliza sin errores, la auditoría técnica identificó **5 defectos reales** (`3` Altos, `1` Medio y `1` Bajo) que impiden certificar la integración completa de HU-[86] en el cliente de terreno.

| Indicador / Verificación | Resultado Auditoría Inicial (`13/12/2026`) | Observación Técnica |
|---|---|---|
| Total de casos en matriz (HU-[86] PWA) | `16` casos (`5` defectos + `11` casos base) | `5` en estado `ABIERTO`; `11` en estado `APROBADO` |
| Defectos abiertos por severidad | `0` Crítica, `3` Alta, `1` Media, `1` Baja | Bloquean entrega WebSocket CA-4, manejo de estado `RESUELTO`, rollback offline y contrato OpenAPI |
| Suite automatizada completa (`npm test -- --run`) | **APROBADO** (`70` archivos / `403` tests en `18.25s`) | Ejecución íntegra sin pruebas omitidas |
| Subconjunto dirigido HU-86 (`npx vitest run`, 5 suites) | **APROBADO** (`5` archivos / `18` tests en `2.10s`) | `useTerrenoSocket`, `useMisionesSocket`, `labels`, `ModalConfirmacionCierreCuadrilla`, `CuadrillaCierreMision` |
| Subconjunto de soporte (`npx vitest run`, 7 suites) | **APROBADO** (`7` archivos / `80` tests en `3.12s`) | `AuthContext`, `misionesService`, `useConnectivity`, `cierreCuadrillaService`, `reporteVerificacionService`, `PatrullaReporteCierre`, `formatters` |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`exit 0`, `0` errores) | Contratos vigentes compilan sin uso de `any` en código productivo |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`exit 0`, `0` errores, `0` advertencias) | Sin incidencias de estilo ni importaciones prohibidas |
| Build de producción (`npm run build` Webpack) | **APROBADO** (`exit 0`, compilado en `17.0s`, `8/8` rutas) | Noto Sans auto-alojada; sin dependencias externas a Google Fonts |
| Verificación estática de emojis y fuentes (`src/`) | **APROBADO** (`NO_EMOJIS_IN_SRC`, `NO_GOOGLE_FONTS`) | Uso exclusivo de `lucide-react` y `next/font/local` |
| Verificación HTTP perimetral (`node .next/standalone/server.js`) | **APROBADO** (`307` sin cookie; `200` con cookie; manifest `200`) | Servidor `sgrai-api` no activo en esta sesión; contrato backend verificado por inspección cruzada |

---

## 2. Registro Técnico de Defectos

### `BUG-H86-PWA-01` — Desconexión WebSocket para el evento `incidente:actualizado` (CA-4): salas sin emisión hacia terreno, omisión en `useMisionesSocket.ts` y ausencia de filtrado de payload

- **Severidad:** **Alta** (Incumplimiento de reactividad en tiempo real — CA-4)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/hooks/useTerrenoSocket.ts` (líneas 29–44, 59–65, 91–99)
  - `src/hooks/useMisionesSocket.ts` (líneas 43–44, 100–105)
  - `src/lib/socket/terrenoSocket.ts` (línea 58) vs `src/lib/socket/client.ts` (línea 23)
- **Pasos para reproducir:**
  1. Iniciar sesión en `sgrai-pwa` como `PATRULLA_VERIFICADORA` o `DELEGADO_CUADRILLA` y abrir `/terreno/cuadrilla/misiones/[id]` o `/terreno`.
  2. Desde el tablero Kanban (`sgrai-web`), confirmar la resolución formal del incidente asociado mediante `PATCH /api/incidentes/{id}` con `{ "estado": "RESUELTO" }`.
  3. Inspeccionar la recepción del evento `incidente:actualizado` en las sesiones de terreno conectadas.
- **Comportamiento actual:**
  - `useTerrenoSocket.ts` se suscribe únicamente a la sala `patrulla:${unidadId}` o `cuadrilla:${unidadId}`, registrando `socket.on('incidente:actualizado', manejarSincronizacionMision)` (línea 94). Sin embargo, en `sgrai-api` (`src/lib/socket/index.ts`, líneas 196 y 242–250), `notificarIncidenteActualizado` emite `incidente:actualizado` únicamente a `["sala:encargados", "encargado", "mapa"]`, por lo que las unidades de terreno nunca reciben el evento.
  - Por su parte, `useMisionesSocket.ts` (consumido por `TerrenoHomePage`, `PatrullaMisionesPage` y `CuadrillaMisionesPage` sobre una instancia separada en `client.ts` con `path: '/socket.io/'`) no registra ningún listener para `incidente:actualizado`.
  - Adicionalmente, `manejarSincronizacionMision` (líneas 59–65) no desenrolla el envoltorio `{ evento, datos }` emitido por `sgrai-api` ni inspecciona `nuevoEstado: 'RESUELTO'` o el `id` del incidente para notificar al operador o discriminar si corresponde a la misión visible.
- **Comportamiento esperado:**
  - Las unidades de terreno con misiones vinculadas deben recibir `incidente:actualizado` (ya sea mediante propagación del servidor a sus salas operativas `patrulla:{id}`/`cuadrilla:{id}` o mediante canal operativo autorizado), unificando el listener en la PWA para refrescar el detalle/bandeja y notificar la resolución formal del incidente (`nuevoEstado === 'RESUELTO'`).
- **Remediación técnica requerida:**
  1. Coordinar con `sgrai-api` la emisión de `incidente:actualizado` hacia las salas `patrulla:{id}` y `cuadrilla:{id}` de las misiones asociadas cuando ocurra `PATCH /api/incidentes/{id}`.
  2. En `useTerrenoSocket.ts` y `useMisionesSocket.ts`, estandarizar el cliente Socket.io (`path: '/socket.io'`), escuchar `incidente:actualizado` soportando tanto `{ evento, datos }` como payload plano `{ id, codigo, nuevoEstado }`, y despachar evento específico para actualizar la caché local y alertar en UI si el incidente en pantalla pasó a `RESUELTO`.

---

### `BUG-H86-PWA-02` — Omisión del estado terminal `RESUELTO` (`datosAdicionales.estadoIncidente`) en vistas de terreno y omisión de estados de incidente en `labels.ts`

- **Severidad:** **Alta** (Inconsistencia funcional de UI y riesgo de acciones sobre incidentes cerrados)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 228–249, 438–442)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (líneas 155–196, 415–419)
  - `src/components/misiones/MisionDetalleShared.tsx` (líneas 78–170, 193–256)
  - `src/lib/utils/chipVariants.ts` (líneas 7–23: `obtenerVarianteChipEstadoIncidente` sin uso en `src/`)
  - `src/lib/utils/labels.ts` (líneas 6–23)
- **Pasos para reproducir:**
  1. Consultar en `sgrai-pwa` el detalle de una misión cuyo incidente asociado ya figura con `incidente.estado = 'RESUELTO'` en `GET /api/misiones/{id}` (guardado por `obtenerDetalleMision` en `datosAdicionales.estadoIncidente`, línea 609 de `misionesService.ts`).
  2. Observar los badges de estado de la ficha de misión, la tarjeta `MisionEstadoActivoCard` y las guardas de habilitación de botones operativos.
  3. Invocar `formatearEstado('EN_ATENCION')` y `formatearEstado('RESUELTO')` desde `src/lib/utils/formatters.ts`.
- **Comportamiento actual:**
  - Ninguna vista o componente de `sgrai-pwa` lee `mision.datosAdicionales?.estadoIncidente` ni utiliza el helper `obtenerVarianteChipEstadoIncidente` ya definido en `src/lib/utils/chipVariants.ts`.
  - Cuando el incidente ya fue cerrado como `RESUELTO` (o `NO_ABORDABLE`), la cabecera de detalle no muestra el estado del incidente, `MisionEstadoActivoCard` mantiene textos fijos (`{ etiqueta: 'Incidente', valor: 'Verificando' }` o `'En atención'`) y las guardas `mostrarBotonAceptar`, `esRechazable`, `puedeAdjuntarEvidencia` y `puedeEjecutarCierre` no bloquean acciones si una misión quedó desfasada en caché local.
  - En `src/lib/utils/labels.ts`, `ETIQUETAS_ESTADO` define `NO_ABORDABLE`, pero omite `REPORTADO`, `VERIFICANDO`, `EN_ATENCION` y `RESUELTO`; como resultado, `formatearEstado('EN_ATENCION')` devuelve `'En atencion'` sin tilde ortográfica.
- **Comportamiento esperado:**
  - `ETIQUETAS_ESTADO` debe mapear explícitamente `'REPORTADO'`, `'VERIFICANDO'`, `'EN_ATENCION'` (`'En atención'`) y `'RESUELTO'` (`'Resuelto'`).
  - Las vistas de detalle (`PatrullaMisionDetailPage`, `CuadrillaMisionDetailPage`, `MisionDetalleHeaderCard`) deben renderizar el estado del incidente cuando esté disponible usando `obtenerVarianteChipEstadoIncidente`, bloquear acciones operativas si `estadoIncidente` es `'RESUELTO'` o `'NO_ABORDABLE'` y mostrar aviso informativo de solo lectura.
- **Remediación técnica requerida:**
  1. Incorporar `REPORTADO`, `VERIFICANDO`, `EN_ATENCION` (`'En atención'`) y `RESUELTO` (`'Resuelto'`) en `ETIQUETAS_ESTADO` (`src/lib/utils/labels.ts`) con su prueba unitaria en `labels.test.ts`.
  2. Consumir `datosAdicionales.estadoIncidente` en `MisionDetalleHeaderCard` / vistas de detalle mediante `<Chip variant={obtenerVarianteChipEstadoIncidente(...)} />` e impedir mutaciones operativas cuando `estadoIncidente === 'RESUELTO' || estadoIncidente === 'NO_ABORDABLE'`.

---

### `BUG-H86-PWA-03` — Falta de rollback y reconciliación en `useConnectivity.ts` ante `409 Conflict` / `4xx` en `AJUSTAR_PRIORIDAD` y retención infinita de `ACTUALIZAR_TIPOLOGIA` ante incidentes resueltos (`RESUELTO`)

- **Severidad:** **Alta** (Corrupción de estado offline en IndexedDB y bloqueo permanente de cola causal `outbox`)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/hooks/useConnectivity.ts` (líneas 283–310, 372–421)
- **Pasos para reproducir:**
  1. Sin conectividad (`navigator.onLine = false`), ejecutar desde Patrulla Verificadora un cambio de tipología (`ACTUALIZAR_TIPOLOGIA`) o ajuste de prioridad (`AJUSTAR_PRIORIDAD`).
  2. Antes de recuperar señal, el incidente concluye en el servidor como `RESUELTO` (HU-86) o `NO_ABORDABLE` (HU-39).
  3. Restablecer conexión y ejecutar `sincronizar()` en `useConnectivity.ts`, simulando respuestas `409 Conflict` de `sgrai-api`.
- **Comportamiento actual:**
  - En `AJUSTAR_PRIORIDAD` (líneas 372–421), ante `esConflictoTerminal || esErrorIrrecuperable` (`409`/`422`), `prioridadServidor` conserva `local.prioridad` (el valor optimista rechazado por el backend), no revierte `reportesPrioridad` / `prioridadEvaluada` / `ultimoReportePrioridad`, no llama a `obtenerDetalleMision` para reconciliar con el servidor y no emite `sgrai:sync-error`.
  - En la evaluación de `res.status === 409` (línea 296), `else if (accion.tipo !== 'ACTUALIZAR_TIPOLOGIA') { esConflictoTerminal = true; }` excluye cualquier `409` sobre `ACTUALIZAR_TIPOLOGIA`, provocando que un `409` por incidente cerrado (`RESUELTO` / `NO_ABORDABLE`) retorne `procesada = false`, quede atrapado indefinidamente en `outbox` y bloquee la clave causal de la misión/incidente en `sincronizarColaOutbox`.
- **Comportamiento esperado:**
  - Para `ACTUALIZAR_TIPOLOGIA` con `409 Conflict`, solo debe posponerse el reintento si el servidor indica que la misión aún está pendiente de aceptación (`DESPACHADA`); cualquier conflicto por incidente terminal (`RESUELTO`, `NO_ABORDABLE`, `EN_ATENCION`) debe tratarse como conflicto terminal con rollback.
  - Para `AJUSTAR_PRIORIDAD` ante conflicto terminal o error `4xx`, la cola debe revertir el estado optimista local en IndexedDB y `localStorage`, reconciliar con `obtenerDetalleMision` y despachar `sgrai:sync-error`.
- **Remediación técnica requerida:**
  1. Inspeccionar el mensaje del cuerpo `409` para `ACTUALIZAR_TIPOLOGIA` en `useConnectivity.ts` (diferenciando dependencia de `ACEPTAR_MISION` frente a incidente cerrado/resuelto).
  2. Implementar el rollback completo en `AJUSTAR_PRIORIDAD` (limpiando `prioridad`, `prioridadEvaluada`, `versionReportePrioridad`, `ultimoReportePrioridad` y `reportesPrioridad` no sincronizados en IndexedDB y `sgrai_evaluaciones_mision_v1`), invocar `obtenerDetalleMision` y emitir `sgrai:sync-error`, agregando regresión en `useConnectivity.test.ts`.

---

### `BUG-H86-PWA-04` — Desincronización del contrato OpenAPI `src/types/api-generated.d.ts` respecto a `sgrai-api` en rama `feature/H86-resolucion-formal-de-incidentes-resueltos`

- **Severidad:** **Media** (Incumplimiento de estándar de contrato OpenAPI — `AGENTS.md §3`, `GEMINI.md §5`)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/types/api-generated.d.ts` (líneas 2156–2163 y sección `components.schemas`)
- **Pasos para reproducir:**
  1. Comparar `src/types/api-generated.d.ts` de `sgrai-pwa` frente a la especificación registrada en `sgrai-api/src/lib/openapi/index.ts` (líneas 1079–1129) y `sgrai-web/src/types/api-generated.d.ts` en la rama `feature/H86-resolucion-formal-de-incidentes-resueltos`.
- **Comportamiento actual:**
  - En `sgrai-pwa/src/types/api-generated.d.ts` (línea 2161), el path `"/api/incidentes/{id}"` declara `patch?: never;` y omite los esquemas `ResolverIncidenteInput`, `ResolverIncidenteResponse`, `ResolverIncidenteConflicto` y `MisionResolucionEstado`, además de presentar diferencias en propiedades agregadas previamente a `/api/incidentes` y `/api/recuperacion`.
- **Comportamiento esperado:**
  - `src/types/api-generated.d.ts` debe regenerarse mediante `npm run api:generate` desde la especificación OpenAPI vigente de `sgrai-api` en la rama de la historia, manteniendo paridad 1:1 de esquemas entre los clientes del ecosistema.
- **Remediación técnica requerida:**
  1. Levantar `sgrai-api` en la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` y ejecutar `npm run api:generate` en `web-app`.
  2. Verificar `npx tsc --noEmit` y `npm test -- --run` tras la regeneración.

---

### `BUG-H86-PWA-05` — Inconsistencia documental de HU-86 en `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` y omisión de contrato WebSocket `incidente:actualizado` en `docs/api/contratos-terreno.md`

- **Severidad:** **Baja** (Documentación técnica y manuales de usuario)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (línea 3)
  - `docs/api/contratos-terreno.md` (líneas 226–227 y Sección 3: líneas 397–447)
- **Pasos para reproducir:**
  1. Contrastar el alcance de `docs/manuals/H68-cierre-mision-cuadrilla.md` (línea 40) con `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (línea 3) y `docs/api/contratos-terreno.md` (líneas 226–227 y 397–447).
- **Comportamiento actual:**
  - `H39-patrulla-enviar-reporte-cerrar.md` (línea 3) y `contratos-terreno.md` (líneas 226–227) mantienen el rótulo `"H39 (fusión H39 / H86)"` asociando HU-86 al cierre de patrulla en terreno en lugar de la resolución formal como `RESUELTO` en Centro de Mando.
  - La Sección 3 de `contratos-terreno.md` documenta `mision:asignada`, `telemetria:posicion` y `cuadrilla:actualizada`, pero omite el contrato del evento `incidente:actualizado` (suscrito en `src/hooks/useTerrenoSocket.ts:94`) con su payload `{ id, codigo, nuevoEstado: 'RESUELTO' }`.
- **Comportamiento esperado:**
  - Separar claramente la referencia de H39 respecto de HU-86 (resolución formal del incidente en estado `EN_ATENCION` $\rightarrow$ `RESUELTO`) y documentar el contrato de `incidente:actualizado` en `docs/api/contratos-terreno.md §3`.
- **Remediación técnica requerida:**
  1. Corregir la referencia `"H39 (fusión H39 / H86)"` en `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` y `docs/api/contratos-terreno.md` (dejando trazabilidad explícita hacia `NO_ABORDABLE` en H39 frente a `RESUELTO` en H86).
  2. Agregar la subsección de evento WebSocket `incidente:actualizado` en `docs/api/contratos-terreno.md §3`.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H86-PWA-01` | Recepción en tiempo real de `incidente:actualizado` (`nuevoEstado: 'RESUELTO'`) en `useTerrenoSocket.ts` y `useMisionesSocket.ts` (CA-4) | Tiempo Real / WebSocket | Integración / Hook | Alta | Usuario patrulla o cuadrilla conectado vía Socket.io a su sala de unidad (`patrulla:{id}` o `cuadrilla:{id}`) | Evento `incidente:actualizado` con `{ evento: 'incidente:actualizado', datos: { id, codigo, nuevoEstado: 'RESUELTO' } }` emitido tras `PATCH /api/incidentes/{id}` | Las salas de unidades reciben `incidente:actualizado`, ambos hooks procesan `{ evento, datos }` unificadamente y notifican/refrescan misiones afectadas | `sgrai-api` solo emite a `sala:encargados`, `encargado` y `mapa`; `useMisionesSocket.ts` no escucha `incidente:actualizado`; `useTerrenoSocket.ts` no desenrolla `datos` ni discrimina `RESUELTO` | ABIERTO | 13/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H86-PWA-02` | Representación visual del estado terminal `RESUELTO` (`datosAdicionales.estadoIncidente`), bloqueo operativo de UI y mapeo de estados en `labels.ts` | Funcional / UI / UX | Componentes / Utilidades | Alta | Misión cargada mediante `obtenerDetalleMision` con `incidente.estado: 'RESUELTO'` y llamada a `formatearEstado('EN_ATENCION')` | `mision.datosAdicionales.estadoIncidente = 'RESUELTO'`; llamadas a `formatearEstado('EN_ATENCION')` y `obtenerVarianteChipEstadoIncidente('RESUELTO')` | Vistas de detalle exhiben chip `Resuelto`, bloquean acciones operativas sobre incidentes cerrados y `ETIQUETAS_ESTADO` retorna `'En atención'` con tilde | Ningún componente consume `estadoIncidente` ni `obtenerVarianteChipEstadoIncidente`; `MisionEstadoActivoCard` hardcodea texto; `formatearEstado('EN_ATENCION')` retorna `'En atencion'` sin tilde | ABIERTO | 13/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H86-PWA-03` | Rollback y reconciliación en `useConnectivity.ts` ante rechazo `409 Conflict` cuando el incidente ya está `RESUELTO` para `AJUSTAR_PRIORIDAD` y `ACTUALIZAR_TIPOLOGIA` | Offline-First / Resiliencia | Hook / IndexedDB | Alta | Mutaciones `AJUSTAR_PRIORIDAD` o `ACTUALIZAR_TIPOLOGIA` encoladas en `outbox` mientras el incidente cerró en servidor como `RESUELTO` | `PATCH /api/incidentes/{id}/prioridad` y `PATCH /api/incidentes/{id}/tipologia` respondiendo `HTTP 409 Conflict` durante `sincronizar()` | Ambas acciones ejecutan rollback local, purgan `outbox`, invocan `obtenerDetalleMision` para reconciliar y emiten `sgrai:sync-error` | `AJUSTAR_PRIORIDAD` mantiene `local.prioridad` optimista sin reconciliar ni emitir `sgrai:sync-error`; `ACTUALIZAR_TIPOLOGIA` retorna `procesada=false` y queda bloqueando la cola indefinidamente | ABIERTO | 13/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H86-PWA-04` | Sincronización del contrato OpenAPI `src/types/api-generated.d.ts` con `sgrai-api` (`PATCH /api/incidentes/{id}` y esquemas HU-86) | Contrato / Tipado | Estática / Sistema | Media | Especificación OpenAPI actualizada en `sgrai-api` (`feature/H86-resolucion-formal-de-incidentes-resueltos`) | Inspección de `src/types/api-generated.d.ts` (líneas 2156–2163) frente a `../api/src/lib/openapi/index.ts` y `../web/src/types/api-generated.d.ts` | `api-generated.d.ts` incluye operación `patch` en `/api/incidentes/{id}` y esquemas `ResolverIncidenteInput`, `ResolverIncidenteResponse`, `ResolverIncidenteConflicto`, `MisionResolucionEstado` | `src/types/api-generated.d.ts` mantiene `patch?: never;` en `/api/incidentes/{id}` y carece de los 4 esquemas de HU-86 | ABIERTO | 13/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H86-PWA-05` | Coherencia documental entre `H39-patrulla-enviar-reporte-cerrar.md`, `H68-cierre-mision-cuadrilla.md` y contrato WebSocket en `contratos-terreno.md` | Documentación | Documental | Baja | Documentación en `docs/manuals/` y `docs/api/contratos-terreno.md` | Revisión de `H39-patrulla-enviar-reporte-cerrar.md:3` y `contratos-terreno.md:226-227, 397-447` | Referencias H39/H86 consistentes con el ciclo ICS y evento `incidente:actualizado` documentado en Sección 3 | H39 y `contratos-terreno.md` aún indican `"fusión H39 / H86"` y Sección 3 omite la especificación de `incidente:actualizado` | ABIERTO | 13/12/2026 20:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H86-PWA-01` | Verificación de referencia operativa HU-86 en `docs/manuals/H68-cierre-mision-cuadrilla.md` frente a `sgrai-web` | Documentación / Consistencia | Documental | Alta | Rama `feature/H86-resolucion-formal-de-incidentes-resueltos` con commit `docs(manuales)` | Inspección de `docs/manuals/H68-cierre-mision-cuadrilla.md:40` vs `../web/src/components/mando/IncidenteCard.tsx:457` y manual H86 web | Ruta `/gestion/centro-incidentes`, acción **Resolver incidente** y precondición de misiones cerradas coinciden literalmente | Coincidencia exacta con ruta `/gestion/centro-incidentes`, botón `Resolver incidente` y regla de misiones tácticas cerradas | APROBADO | 13/12/2026 20:40 | N/A | docs(manuales): referenciar resolucion formal H86 en cierre de cuadrilla |
| `CP-H86-PWA-02` | Aviso de continuidad del incidente en `ModalConfirmacionCierreCuadrilla` (sin cierre automático a `RESUELTO`) | Regla de Negocio ICS / UI | Componente | Crítica | Delegado de cuadrilla confirmando cierre en `CuadrillaMisionDetailPage` | Renderizado de `ModalConfirmacionCierreCuadrilla` (`ModalConfirmacionCierreCuadrilla.test.tsx`) | Muestra nota explícita aclarando que el incidente permanece en evaluación del Centro de Mando para su resolución definitiva | Nota verificada en `ModalConfirmacionCierreCuadrilla.tsx:113-117`; prueba aprobada en `163ms` | APROBADO | 13/12/2026 20:40 | N/A | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H86-PWA-03` | Preservación de `estadoIncidente` en `EN_ATENCION` al ejecutar `cerrarMisionCuadrilla` (`POST /api/misiones/{id}/cerrar`) | Regla de Negocio ICS (Regla §3.1) | Servicio | Crítica | Misión de cuadrilla `EN_CURSO` con incidente en `EN_ATENCION` | `cerrarMisionCuadrilla` online y offline en `cierreCuadrillaService.test.ts` | Transiciona `mision.estado = 'COMPLETADA'` y `estadoCuadrilla = 'DISPONIBLE'`, preservando `estadoIncidente` en `'EN_ATENCION'` | Verificado en `cierreCuadrillaService.ts:563-575` y `cierreCuadrillaService.test.ts` (`5/5` tests en `15ms`) | APROBADO | 13/12/2026 20:40 | N/A | feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68) |
| `CP-H86-PWA-04` | Exclusión perimetral RBAC de rol `ENCARGADO` / `ADMIN` y ausencia de vistas Kanban `/gestion/centro-incidentes` en `sgrai-pwa` (`AGENTS.md §1`) | Seguridad / RBAC (CA-1, CA-5) | Unitaria / Integración | Crítica | Usuario con rol de oficina (`ENCARGADO`, `CALL_CENTER`, `ADMIN`) intentando autenticarse o navegar en PWA | `AuthContext.test.tsx` (`9` tests) e inspección de rutas en `src/app/` | Rechaza login con `403`, redirige a `/gestion` preservando cookie y no existen rutas `/gestion/*` en `src/app/` | `AuthContext.test.tsx` aprueba `9/9` en `110ms`; árbol `src/app/` solo expone `/`, `/login`, `/perfil`, `/patrulla/*` y `/cuadrilla/*` | APROBADO | 13/12/2026 20:40 | N/A | fix(patrulla): resolver observaciones QA H39 (RBAC estricto, estado_terreno, outbox/rollback, apiClient y reactividad) |
| `CP-H86-PWA-05` | Protección perimetral SSR en `src/proxy.ts` para rutas de terreno sin sesión y con cookie autenticada | Seguridad / Perímetro | Sistema / HTTP | Alta | Build standalone ejecutando en puerto local `3099` | `curl -i` hacia `/terreno/patrulla/misiones/{id}`, `/terreno/cuadrilla/misiones/{id}` (con/sin cookie) y `/terreno/manifest.webmanifest` | Sin cookie retorna `307 Temporary Redirect` a `/terreno/login?returnUrl=...`; con cookie retorna `200 OK`; manifest retorna `200 OK` | `HTTP/1.1 307 Temporary Redirect` sin cookie, `HTTP/1.1 200 OK` con cookie y manifest `application/manifest+json` verificados | APROBADO | 13/12/2026 20:40 | N/A | feat(patrulla): implementar aceptacion de mision con soporte offline e idempotencia (H36) |
| `CP-H86-PWA-06` | Rollback seguro en `useConnectivity.ts` ante `409 Conflict` terminal para `CERRAR_FAENA`, `ENVIAR_REPORTE`, `ACEPTAR_MISION` y `RECHAZAR_MISION` | Offline-First / Concurrencia | Hook / IndexedDB | Crítica | Acciones encoladas en `outbox` sincronizando contra servidor que responde `409 Conflict` | `useConnectivity.test.ts` (`18` tests en `255ms`) | Revierte estado optimista local, purga `outbox`, reconcilia con `obtenerDetalleMision` y notifica `sgrai:sync-error` | `useConnectivity.test.ts` aprueba `18/18` casos en `255ms` sin estados fantasma | APROBADO | 13/12/2026 20:40 | N/A | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H86-PWA-07` | Rechazo controlado en línea ante `409 Conflict` en servicios de misión y reporte sin encolar mutación inválida en `outbox` | Manejo de Errores / Contrato HTTP | Servicio | Alta | Dispositivo online recibiendo `409 Conflict` desde API (ej. incidente ya cerrado o misión finalizada) | `cerrarMisionCuadrilla`, `enviarReporteVerificacionTerreno`, `rechazarMision`, `reclasificarTipologiaEnTerreno` | Lanza excepción tipada sin llamar a `encolarAccionOutbox`; `cerrarMisionCuadrilla` y `aceptarMisionPatrulla` (no `EN_CURSO`) refrescan `obtenerDetalleMision` | Verificado en `misionesService.test.ts` (`30/30`), `cierreCuadrillaService.test.ts` (`5/5`) y `reporteVerificacionService.test.ts` (`5/5`) | APROBADO | 13/12/2026 20:40 | N/A | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |
| `CP-H86-PWA-08` | Mapeo semántico de chips institucionales para estado `RESUELTO` (`variant: 'success'`) en `chipVariants.ts` | UI / Estándar Visual | Unitaria | Media | Módulo `src/lib/utils/chipVariants.ts` | Llamada `obtenerVarianteChipEstadoIncidente('RESUELTO')` y `'NO_ABORDABLE'` | `RESUELTO` mapea a `'success'` y `NO_ABORDABLE` a `'danger'` en paridad 1:1 con `sgrai-web` | Verificado en `src/lib/utils/chipVariants.ts:7-23` | APROBADO | 13/12/2026 20:40 | N/A | feat(ui): implementar componente Chip institucional y estandarizar badges semanticos |
| `CP-H86-PWA-09` | Cierre de ciclos operativos de patrulla/cuadrilla y detención limpia de telemetría GPS (`useTelemetry.ts`) al pasar misión a `COMPLETADA` | Tiempo Real / Hardware | Hook / Integración | Alta | Misión transicionando de `EN_CURSO` a `COMPLETADA` / `FINALIZADA` antes de la resolución formal H86 | `CuadrillaDetailPage.test.tsx`, `PatrullaReporteCierre.test.tsx`, `CuadrillaCierreMision.test.tsx` | Al finalizar la misión, `useTelemetry` detiene el sondeo GPS (`INACTIVO`) y redirige a bandeja liberando la unidad | `CuadrillaCierreMision.test.tsx` (`3/3`) y `PatrullaReporteCierre.test.tsx` (`3/3`) aprobados | APROBADO | 13/12/2026 20:40 | N/A | fix(telemetria): corregir condiciones de carrera, reutilizacion Socket.io y saneamiento WGS84 en useTelemetry (H70) |
| `CP-H86-PWA-10` | Cumplimiento técnico de calidad UI/Build: cero emojis en `src/`, Noto Sans local (`next/font/local`), `tsc`, `eslint` y build Webpack | Estática / Build / Diseño | Sistema | Alta | Repositorio `web-app` en rama `feature/H86-resolucion-formal-de-incidentes-resueltos` | `npx tsc --noEmit`, `npm run lint`, `npm run build`, escaneos `rg` de emojis y `next/font/google` | `0` errores TS, `0` errores/warnings ESLint, build `8/8` rutas exitoso, `NO_EMOJIS_IN_SRC` y `NO_GOOGLE_FONTS` | Todas las verificaciones estáticas y de build aprobadas con código `0` (`17.0s` compilación) | APROBADO | 13/12/2026 20:40 | N/A | fix(build): auto-alojar Noto Sans y documentar incidente de Google Fonts |
| `CP-H86-PWA-11` | Regresión integral de la suite automatizada de `sgrai-pwa` (Vitest + React Testing Library) | Regresión | Unitaria / Integración | Crítica | Entorno Vitest v3.2.7 con `fake-indexeddb` y JSDOM | Ejecución completa `npm test -- --run` y subconjunto dirigido | `100%` de suites y pruebas existentes en verde sin regresiones tras cambios de la rama | `70` archivos / `403` pruebas aprobadas en `18.25s`; suite focalizada `5/5` archivos (`18` tests) en `2.10s` | APROBADO | 13/12/2026 20:40 | N/A | fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05) |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H86-PWA-01	Recepción en tiempo real de incidente:actualizado (nuevoEstado: 'RESUELTO') en useTerrenoSocket.ts y useMisionesSocket.ts (CA-4)	Tiempo Real / WebSocket	Integración / Hook	Alta	Usuario patrulla o cuadrilla conectado vía Socket.io a su sala de unidad (patrulla:{id} o cuadrilla:{id})	Evento incidente:actualizado con { evento: 'incidente:actualizado', datos: { id, codigo, nuevoEstado: 'RESUELTO' } } emitido tras PATCH /api/incidentes/{id}	Las salas de unidades reciben incidente:actualizado, ambos hooks procesan { evento, datos } unificadamente y notifican/refrescan misiones afectadas	sgrai-api solo emite a sala:encargados, encargado y mapa; useMisionesSocket.ts no escucha incidente:actualizado; useTerrenoSocket.ts no desenrolla datos ni discrimina RESUELTO	ABIERTO	13/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H86-PWA-02	Representación visual del estado terminal RESUELTO (datosAdicionales.estadoIncidente), bloqueo operativo de UI y mapeo de estados en labels.ts	Funcional / UI / UX	Componentes / Utilidades	Alta	Misión cargada mediante obtenerDetalleMision con incidente.estado: 'RESUELTO' y llamada a formatearEstado('EN_ATENCION')	mision.datosAdicionales.estadoIncidente = 'RESUELTO'; llamadas a formatearEstado('EN_ATENCION') y obtenerVarianteChipEstadoIncidente('RESUELTO')	Vistas de detalle exhiben chip Resuelto, bloquean acciones operativas sobre incidentes cerrados y ETIQUETAS_ESTADO retorna 'En atención' con tilde	Ningún componente consume estadoIncidente ni obtenerVarianteChipEstadoIncidente; MisionEstadoActivoCard hardcodea texto; formatearEstado('EN_ATENCION') retorna 'En atencion' sin tilde	ABIERTO	13/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H86-PWA-03	Rollback y reconciliación en useConnectivity.ts ante rechazo 409 Conflict cuando el incidente ya está RESUELTO para AJUSTAR_PRIORIDAD y ACTUALIZAR_TIPOLOGIA	Offline-First / Resiliencia	Hook / IndexedDB	Alta	Mutaciones AJUSTAR_PRIORIDAD o ACTUALIZAR_TIPOLOGIA encoladas en outbox mientras el incidente cerró en servidor como RESUELTO	PATCH /api/incidentes/{id}/prioridad y PATCH /api/incidentes/{id}/tipologia respondiendo HTTP 409 Conflict durante sincronizar()	Ambas acciones ejecutan rollback local, purgan outbox, invocan obtenerDetalleMision para reconciliar y emiten sgrai:sync-error	AJUSTAR_PRIORIDAD mantiene local.prioridad optimista sin reconciliar ni emitir sgrai:sync-error; ACTUALIZAR_TIPOLOGIA retorna procesada=false y queda bloqueando la cola indefinidamente	ABIERTO	13/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H86-PWA-04	Sincronización del contrato OpenAPI src/types/api-generated.d.ts con sgrai-api (PATCH /api/incidentes/{id} y esquemas HU-86)	Contrato / Tipado	Estática / Sistema	Media	Especificación OpenAPI actualizada en sgrai-api (feature/H86-resolucion-formal-de-incidentes-resueltos)	Inspección de src/types/api-generated.d.ts (líneas 2156-2163) frente a ../api/src/lib/openapi/index.ts y ../web/src/types/api-generated.d.ts	api-generated.d.ts incluye operación patch en /api/incidentes/{id} y esquemas ResolverIncidenteInput, ResolverIncidenteResponse, ResolverIncidenteConflicto, MisionResolucionEstado	src/types/api-generated.d.ts mantiene patch?: never; en /api/incidentes/{id} y carece de los 4 esquemas de HU-86	ABIERTO	13/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H86-PWA-05	Coherencia documental entre H39-patrulla-enviar-reporte-cerrar.md, H68-cierre-mision-cuadrilla.md y contrato WebSocket en contratos-terreno.md	Documentación	Documental	Baja	Documentación en docs/manuals/ y docs/api/contratos-terreno.md	Revisión de H39-patrulla-enviar-reporte-cerrar.md:3 y contratos-terreno.md:226-227, 397-447	Referencias H39/H86 consistentes con el ciclo ICS y evento incidente:actualizado documentado en Sección 3	H39 y contratos-terreno.md aún indican "fusión H39 / H86" y Sección 3 omite la especificación de incidente:actualizado	ABIERTO	13/12/2026 20:40	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H86-PWA-01	Verificación de referencia operativa HU-86 en docs/manuals/H68-cierre-mision-cuadrilla.md frente a sgrai-web	Documentación / Consistencia	Documental	Alta	Rama feature/H86-resolucion-formal-de-incidentes-resueltos con commit docs(manuales)	Inspección de docs/manuals/H68-cierre-mision-cuadrilla.md:40 vs ../web/src/components/mando/IncidenteCard.tsx:457 y manual H86 web	Ruta /gestion/centro-incidentes, acción Resolver incidente y precondición de misiones cerradas coinciden literalmente	Coincidencia exacta con ruta /gestion/centro-incidentes, botón Resolver incidente y regla de misiones tácticas cerradas	APROBADO	13/12/2026 20:40	N/A	docs(manuales): referenciar resolucion formal H86 en cierre de cuadrilla
CP-H86-PWA-02	Aviso de continuidad del incidente en ModalConfirmacionCierreCuadrilla (sin cierre automático a RESUELTO)	Regla de Negocio ICS / UI	Componente	Crítica	Delegado de cuadrilla confirmando cierre en CuadrillaMisionDetailPage	Renderizado de ModalConfirmacionCierreCuadrilla (ModalConfirmacionCierreCuadrilla.test.tsx)	Muestra nota explícita aclarando que el incidente permanece en evaluación del Centro de Mando para su resolución definitiva	Nota verificada en ModalConfirmacionCierreCuadrilla.tsx:113-117; prueba aprobada en 163ms	APROBADO	13/12/2026 20:40	N/A	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H86-PWA-03	Preservación de estadoIncidente en EN_ATENCION al ejecutar cerrarMisionCuadrilla (POST /api/misiones/{id}/cerrar)	Regla de Negocio ICS (Regla §3.1)	Servicio	Crítica	Misión de cuadrilla EN_CURSO con incidente en EN_ATENCION	cerrarMisionCuadrilla online y offline en cierreCuadrillaService.test.ts	Transiciona mision.estado = 'COMPLETADA' y estadoCuadrilla = 'DISPONIBLE', preservando estadoIncidente en 'EN_ATENCION'	Verificado en cierreCuadrillaService.ts:563-575 y cierreCuadrillaService.test.ts (5/5 tests en 15ms)	APROBADO	13/12/2026 20:40	N/A	feat(cuadrilla): implementar servicio cierreCuadrilla, soporte offline outbox y socket cuadrilla:actualizada (H68)
CP-H86-PWA-04	Exclusión perimetral RBAC de rol ENCARGADO / ADMIN y ausencia de vistas Kanban /gestion/centro-incidentes en sgrai-pwa (AGENTS.md §1)	Seguridad / RBAC (CA-1, CA-5)	Unitaria / Integración	Crítica	Usuario con rol de oficina (ENCARGADO, CALL_CENTER, ADMIN) intentando autenticarse o navegar en PWA	AuthContext.test.tsx (9 tests) e inspección de rutas en src/app/	Rechaza login con 403, redirige a /gestion preservando cookie y no existen rutas /gestion/* en src/app/	AuthContext.test.tsx aprueba 9/9 en 110ms; árbol src/app/ solo expone /, /login, /perfil, /patrulla/* y /cuadrilla/*	APROBADO	13/12/2026 20:40	N/A	fix(patrulla): resolver observaciones QA H39 (RBAC estricto, estado_terreno, outbox/rollback, apiClient y reactividad)
CP-H86-PWA-05	Protección perimetral SSR en src/proxy.ts para rutas de terreno sin sesión y con cookie autenticada	Seguridad / Perímetro	Sistema / HTTP	Alta	Build standalone ejecutando en puerto local 3099	curl -i hacia /terreno/patrulla/misiones/{id}, /terreno/cuadrilla/misiones/{id} (con/sin cookie) y /terreno/manifest.webmanifest	Sin cookie retorna 307 Temporary Redirect a /terreno/login?returnUrl=...; con cookie retorna 200 OK; manifest retorna 200 OK	HTTP/1.1 307 Temporary Redirect sin cookie, HTTP/1.1 200 OK con cookie y manifest application/manifest+json verificados	APROBADO	13/12/2026 20:40	N/A	feat(patrulla): implementar aceptacion de mision con soporte offline e idempotencia (H36)
CP-H86-PWA-06	Rollback seguro en useConnectivity.ts ante 409 Conflict terminal para CERRAR_FAENA, ENVIAR_REPORTE, ACEPTAR_MISION y RECHAZAR_MISION	Offline-First / Concurrencia	Hook / IndexedDB	Crítica	Acciones encoladas en outbox sincronizando contra servidor que responde 409 Conflict	useConnectivity.test.ts (18 tests en 255ms)	Revierte estado optimista local, purga outbox, reconcilia con obtenerDetalleMision y notifica sgrai:sync-error	useConnectivity.test.ts aprueba 18/18 casos en 255ms sin estados fantasma	APROBADO	13/12/2026 20:40	N/A	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H86-PWA-07	Rechazo controlado en línea ante 409 Conflict en servicios de misión y reporte sin encolar mutación inválida en outbox	Manejo de Errores / Contrato HTTP	Servicio	Alta	Dispositivo online recibiendo 409 Conflict desde API (ej. incidente ya cerrado o misión finalizada)	cerrarMisionCuadrilla, enviarReporteVerificacionTerreno, rechazarMision, reclasificarTipologiaEnTerreno	Lanza excepción tipada sin llamar a encolarAccionOutbox; cerrarMisionCuadrilla y aceptarMisionPatrulla (no EN_CURSO) refrescan obtenerDetalleMision	Verificado en misionesService.test.ts (30/30), cierreCuadrillaService.test.ts (5/5) y reporteVerificacionService.test.ts (5/5)	APROBADO	13/12/2026 20:40	N/A	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
CP-H86-PWA-08	Mapeo semántico de chips institucionales para estado RESUELTO (variant: 'success') en chipVariants.ts	UI / Estándar Visual	Unitaria	Media	Módulo src/lib/utils/chipVariants.ts	Llamada obtenerVarianteChipEstadoIncidente('RESUELTO') y 'NO_ABORDABLE'	RESUELTO mapea a 'success' y NO_ABORDABLE a 'danger' en paridad 1:1 con sgrai-web	Verificado en src/lib/utils/chipVariants.ts:7-23	APROBADO	13/12/2026 20:40	N/A	feat(ui): implementar componente Chip institucional y estandarizar badges semanticos
CP-H86-PWA-09	Cierre de ciclos operativos de patrulla/cuadrilla y detención limpia de telemetría GPS (useTelemetry.ts) al pasar misión a COMPLETADA	Tiempo Real / Hardware	Hook / Integración	Alta	Misión transicionando de EN_CURSO a COMPLETADA / FINALIZADA antes de la resolución formal H86	CuadrillaDetailPage.test.tsx, PatrullaReporteCierre.test.tsx, CuadrillaCierreMision.test.tsx	Al finalizar la misión, useTelemetry detiene el sondeo GPS (INACTIVO) y redirige a bandeja liberando la unidad	CuadrillaCierreMision.test.tsx (3/3) y PatrullaReporteCierre.test.tsx (3/3) aprobados	APROBADO	13/12/2026 20:40	N/A	fix(telemetria): corregir condiciones de carrera, reutilizacion Socket.io y saneamiento WGS84 en useTelemetry (H70)
CP-H86-PWA-10	Cumplimiento técnico de calidad UI/Build: cero emojis en src/, Noto Sans local (next/font/local), tsc, eslint y build Webpack	Estática / Build / Diseño	Sistema	Alta	Repositorio web-app en rama feature/H86-resolucion-formal-de-incidentes-resueltos	npx tsc --noEmit, npm run lint, npm run build, escaneos rg de emojis y next/font/google	0 errores TS, 0 errores/warnings ESLint, build 8/8 rutas exitoso, NO_EMOJIS_IN_SRC y NO_GOOGLE_FONTS	Todas las verificaciones estáticas y de build aprobadas con código 0 (17.0s compilación)	APROBADO	13/12/2026 20:40	N/A	fix(build): auto-alojar Noto Sans y documentar incidente de Google Fonts
CP-H86-PWA-11	Regresión integral de la suite automatizada de sgrai-pwa (Vitest + React Testing Library)	Regresión	Unitaria / Integración	Crítica	Entorno Vitest v3.2.7 con fake-indexeddb y JSDOM	Ejecución completa npm test -- --run y subconjunto dirigido	100% de suites y pruebas existentes en verde sin regresiones tras cambios de la rama	70 archivos / 403 pruebas aprobadas en 18.25s; suite focalizada 5/5 archivos (18 tests) en 2.10s	APROBADO	13/12/2026 20:40	N/A	fix(terreno): resolver observaciones QA de HU-68 (BUG-H68-PWA-01..05)
```

---

## 5. Guía de Ejecución y Replicabilidad Paso a Paso

Todos los comandos siguientes fueron ejecutados directamente sobre la rama `feature/H86-resolucion-formal-de-incidentes-resueltos` en el directorio `web-app`.

### 5.1 Suite completa de pruebas automatizadas (Vitest)

```bash
npm test -- --run
```

Salida observada:

```text
 Test Files  70 passed (70)
      Tests  403 passed (403)
   Start at  20:35:11
   Duration  18.25s (transform 6.78s, setup 20.66s, collect 36.80s, tests 39.00s, environment 107.64s, prepare 12.29s)
```

### 5.2 Ejecución filtrada por patrón de pruebas (`npm test -- -t "..."`)

```bash
npm test -- -t "useTerrenoSocket|useMisionesSocket|useConnectivity|CierreMisionCuadrilla|CuadrillaMisionDetailPage|PatrullaMisionDetailPage|labels" --run
```

Salida observada:

```text
 Test Files  11 passed | 59 skipped (70)
      Tests  72 passed | 331 skipped (403)
   Start at  20:39:28
   Duration  19.94s (transform 15.42s, setup 27.12s, collect 72.15s, tests 20.96s, environment 118.68s, prepare 14.78s)
```

### 5.3 Ejecución directa de suites focalizadas en sockets, etiquetas y cierre de cuadrilla

```bash
npx vitest run \
  src/hooks/__tests__/useTerrenoSocket.test.ts \
  src/hooks/__tests__/useMisionesSocket.test.ts \
  src/lib/utils/__tests__/labels.test.ts \
  src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx \
  "src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx"
```

Salida observada:

```text
 ✓ src/lib/utils/__tests__/labels.test.ts (5 tests) 5ms
 ✓ src/hooks/__tests__/useMisionesSocket.test.ts (4 tests) 29ms
 ✓ src/hooks/__tests__/useTerrenoSocket.test.ts (5 tests) 32ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionCierreCuadrilla.test.tsx (1 test) 163ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaCierreMision.test.tsx (3 tests) 361ms

 Test Files  5 passed (5)
      Tests  18 passed (18)
   Start at  20:40:01
   Duration  2.10s (transform 613ms, setup 627ms, collect 1.74s, tests 590ms, environment 2.84s, prepare 377ms)
```

### 5.4 Ejecución de suites de soporte (RBAC, servicios, conectividad offline y reportes)

```bash
npx vitest run \
  src/context/__tests__/AuthContext.test.tsx \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/services/__tests__/cierreCuadrillaService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  "src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx" \
  src/lib/utils/__tests__/formatters.test.ts
```

Salida observada:

```text
 ✓ src/lib/utils/__tests__/formatters.test.ts (10 tests) 9ms
 ✓ src/services/__tests__/cierreCuadrillaService.test.ts (5 tests) 15ms
 ✓ src/services/__tests__/misionesService.test.ts (30 tests) 65ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (5 tests) 35ms
 ✓ src/context/__tests__/AuthContext.test.tsx (9 tests) 110ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (18 tests) 255ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (3 tests) 608ms

 Test Files  7 passed (7)
      Tests  80 passed (80)
   Start at  20:40:18
   Duration  3.12s (transform 1.45s, setup 1.38s, collect 3.45s, tests 1.10s, environment 5.53s, prepare 692ms)
```

### 5.5 Verificación estática TypeScript, ESLint, Build productivo y reglas UI

```bash
npx tsc --noEmit
npm run lint
npm run build
rg -n '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' src/ || echo "NO_EMOJIS_IN_SRC"
rg -n "next/font/google" src/ || echo "NO_GOOGLE_FONTS"
```

Salidas observadas:
- `npx tsc --noEmit`: código de salida `0`.
- `npm run lint`: código de salida `0` (`0` errores, `0` advertencias).
- `npm run build` (Next.js 16.3.4 Webpack): código de salida `0` (`✓ Compiled successfully in 17.0s`, `✓ Finished TypeScript in 5.9s`, `✓ Generating static pages using 11 workers (8/8)`).
- Emojis y fuentes: `NO_EMOJIS_IN_SRC` y `NO_GOOGLE_FONTS`.

### 5.6 Verificación HTTP en vivo contra servidor standalone `sgrai-pwa` (puerto `3099`)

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
Date: Sun, 13 Dec 2026 23:40:04 GMT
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
Date: Sun, 13 Dec 2026 23:40:04 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 3 — Acceso autenticado con cookie a detalle de misión de cuadrilla (`200 OK` + precarga Noto Sans local)

```bash
curl -sS -i -H "Cookie: sgrai_auth_token=jwt-qa-h86" \
  http://127.0.0.1:3099/terreno/cuadrilla/misiones/70000000-0000-4000-8000-000000000002 | head -n 10
```

Respuesta HTTP real observada:

```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
Link: </terreno/_next/static/media/10feed5d5dd084de-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/1d02f490f5cc37ac-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/cb57c6a98d46fca0-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/e19986ff22578d0b-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2", </terreno/_next/static/media/fd476b27505e146e-s.p.woff2>; rel=preload; as="font"; crossorigin=""; type="font/woff2"
X-Powered-By: Next.js
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Sun, 13 Dec 2026 23:40:04 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

#### Caso 4 — Manifiesto PWA público (`200 OK`)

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

### 5.7 Protocolo cURL de integración cruzada contra `sgrai-api` (referencia para entorno integrado)

*(Durante esta auditoría aislada de `sgrai-pwa`, el servidor `sgrai-api` no se encontraba ejecutándose localmente; el contrato `PATCH /api/incidentes/{id}` fue verificado mediante inspección de `../api/src/app/api/incidentes/[id]/route.ts`, `../api/src/modules/incidentes/resolucion-incidente.*` y pruebas de contrato en `sgrai-pwa`. Para validar el flujo E2E en entorno con `sgrai-api` activo en `http://localhost:4001`, ejecutar:)*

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
# Esperado con todas las misiones COMPLETADA/CANCELADA: HTTP 200 OK (estado: "RESUELTO", fechaCierre != null)
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación (HU-[86])

| Criterio de Aceptación / Regla Operativa | Responsabilidad Arquitectónica | Cobertura y Hallazgos en `sgrai-pwa` | Estado | Referencias |
|---|---|---|---|---|
| **CA-1:** En columna `En Atención` (`/gestion/centro-incidentes`), habilitar acción o arrastre a `Resuelto` | `sgrai-web` (Centro de Mando) | Fuera de alcance directo en PWA (`AGENTS.md §1`). `AuthContext` bloquea roles de oficina y `H68-cierre-mision-cuadrilla.md` referencia correctamente `/gestion/centro-incidentes` y la acción **Resolver incidente**. | **Cubierto en alcance PWA** | `CP-H86-PWA-01`, `CP-H86-PWA-04` |
| **CA-2:** Validación estricta en backend: solo transiciona a `RESUELTO` si todas las misiones están `COMPLETADA` o `CANCELADA`; `409 Conflict` en caso contrario | `sgrai-api` (Backend) + Resiliencia PWA | En línea, servicios PWA manejan `409` correctamente (`CP-H86-PWA-07`), pero `useConnectivity.ts` carece de rollback para `AJUSTAR_PRIORIDAD` y bloquea `ACTUALIZAR_TIPOLOGIA` ante `409` por estado terminal. | **Con observaciones (`ABIERTO`)** | `BUG-H86-PWA-03`, `CP-H86-PWA-06`, `CP-H86-PWA-07` |
| **CA-3:** Al confirmar resolución, `incidente.estado = 'RESUELTO'` y `fecha_cierre = CURRENT_TIMESTAMP` | `sgrai-api` + UI/Estado PWA | `cierreCuadrillaService` mantiene el incidente en `EN_ATENCION` tras cierre de cuadrilla (sin auto-cierre). Sin embargo, las vistas de detalle PWA ignoran `datosAdicionales.estadoIncidente = 'RESUELTO'` y `labels.ts` omite los estados de incidente. | **Con observaciones (`ABIERTO`)** | `BUG-H86-PWA-02`, `CP-H86-PWA-02`, `CP-H86-PWA-03`, `CP-H86-PWA-08` |
| **CA-4:** Emisión WebSocket `incidente:actualizado` (`{ id, codigo, nuevoEstado: 'RESUELTO' }`) hacia todas las salas operativas | `sgrai-api` + `sgrai-pwa` (`useTerrenoSocket`, `useMisionesSocket`) | `useTerrenoSocket.ts` escucha `incidente:actualizado` pero solo se une a salas de unidad (`patrulla:{id}`/`cuadrilla:{id}`) donde `sgrai-api` no emite el evento; `useMisionesSocket.ts` omite el listener y no se desenrolla `{ evento, datos }`. | **No cumplido (`ABIERTO`)** | `BUG-H86-PWA-01`, `BUG-H86-PWA-05` |
| **CA-5:** `PATCH /api/incidentes/{id}` requiere permiso `incidentes:kanban` | `sgrai-api` + RBAC PWA | `AuthContext` prohíbe acceso de `ENCARGADO` a la PWA (`403` / redirección a `/gestion`); `src/proxy.ts` protege rutas privadas (`307`). | **Cubierto en alcance PWA** | `CP-H86-PWA-04`, `CP-H86-PWA-05` |
| **Regla §3.1, OpenAPI (`AGENTS.md §3`) y Calidad Técnica** | Transversal (`sgrai-pwa`) | Suite Vitest (`70/70`, `403` tests), `tsc`, `eslint` y `build` verdes; `src/types/api-generated.d.ts` desincronizado respecto a `PATCH /api/incidentes/{id}` y documentación H39/WebSocket inconsistente. | **Con observaciones (`ABIERTO`)** | `BUG-H86-PWA-04`, `BUG-H86-PWA-05`, `CP-H86-PWA-09`, `CP-H86-PWA-10`, `CP-H86-PWA-11` |

