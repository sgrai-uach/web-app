# Informe de Auditoría Técnica y Matriz de Casos de Prueba (QA): HU-40 — Aceptar Asignación de Incidente por Delegado de Cuadrilla (`sgrai-pwa`)

> **Documento Oficial de Aseguramiento de Calidad (QA) — Cliente Móvil de Terreno (PWA)**  
> **Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia.  
> **Repositorio Auditado:** `sgrai-pwa` (`web-app`).  
> **Módulo:** Operaciones de Terreno / Delegado de Cuadrilla (`/cuadrilla/misiones/[id]`, `NotificacionesTerrenoProvider`, `misionesService`, `notificacionesService`, `useConnectivity`).  
> **Historia de Usuario:** HU-40 — *"Como Delegado de cuadrilla quiero aceptar la solicitud de asignación a un incidente desde el dispositivo móvil para confirmar que la cuadrilla se hará cargo de los trabajos, para notificar a la central de operaciones que la brigada inicia el desplazamiento y asume formalmente la atención de la emergencia."*  
> **Desarrollador Asignado:** `zetastormy`  
> **Responsable de Auditoría:** QA Lead — Proyecto SGRAI  
> **Rama Git Evaluada:** `feature/h40-cuadrilla-aceptar-asignacion`  
> **Entorno de Ejecución:** Linux, Node.js, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, IndexedDB (`idb` 8.0.2, `fake-indexeddb` 6.2.6), `openapi-fetch` 0.17.0, Socket.io Client 4.8.3, Vitest 3.2.7, React Testing Library 16.3.3, `sgrai-api` activo en `http://localhost:3001`.  
> **Fecha y Hora de Auditoría Inicial:** `02/12/2026 19:33 -03:00`  
> **Fecha y Hora de Re-Test:** `05/12/2026 20:31 -03:00`  
> **Estado de Certificación:** **APROBADO EN RE-TEST (`4/4` Defectos Resueltos y Cerrados; `20/20` Registros en Matriz Aprobados)**

---

## 1. Resumen Ejecutivo de Auditoría Técnica y Re-Test

Se efectuó el ciclo completo de auditoría técnica inicial (`02/12/2026 19:33 -03:00`) y **Re-Test formal** (`05/12/2026 20:31 -03:00`) para la Historia de Usuario **HU-40** sobre la rama `feature/h40-cuadrilla-aceptar-asignacion` en el repositorio `sgrai-pwa` (`web-app`).

En la auditoría inicial se levantaron **4 defectos reales** (`BUG-H40-PWA-01` a `BUG-H40-PWA-04`: `2` de severidad Alta y `2` de severidad Media). Posteriormente, el equipo de desarrollo sincronizó `origin/develop` (`chore(git): integrar origin/develop y resolver conflictos`), aplicó las correcciones integrales en `fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40`, incorporó pruebas automatizadas de regresión en `test(terreno): agregar pruebas de regresion para sockets, ACKs y reconciliacion 409 H40`, y coordinó la contraparte backend `fix(misiones,socket,openapi): reforzar RBAC aceptar mision, validar concurrencia cuadrilla y limpiar x-user-id` en `sgrai-api`.

Durante el **Re-Test formal** se verificó la subsanación completa del **100% de los defectos** (`4/4`) sin regresiones funcionales ni de contrato sobre la aplicación:

1. **Aislamiento multi-unidad, guardia de unidad desactivada y consolidación WebSocket (`BUG-H40-PWA-01`):** `NotificacionesTerrenoContext.tsx` valida `tipoMision`, `cuadrillaId` / `patrullaId` y `usuario.unidadActiva === false` tanto en el receptor `handleMisionAsignada` como en el efecto de suscripción; `socketClient.ts` y `terrenoSocket.ts` comparten una instancia única de Socket.io cuando coincide el token; y `AuthContext.logout()` desconecta explícitamente ambos gestores al cerrar sesión.
2. **Control RBAC de acuses `ACK_NOTIFICACION` y reconciliación de cuadrilla (`BUG-H40-PWA-02`):** `NotificacionesTerrenoContext.tsx` condiciona los acuses `RECIBIDA` / `LEIDA` a la posesión de `misiones:terreno:verificar` y UUID real; `notificacionesService.ts` ignora IDs no-UUID y descarta HTTP `400` / `403` sin contaminar `outbox`; y `reconciliarMisiones` sincroniza despachos `ATENCION_CUADRILLA` al reconectar mediante `sincronizarMisiones`.
3. **Consistencia UI ante `409` terminal y limpieza post-sincronización `409 EN_CURSO` (`BUG-H40-PWA-03`):** `CuadrillaMisionDetailPage` invoca `cargarDetalle(true)` en el bloque `catch` ante `MisionServiceError` con `statusCode === 409`; `useConnectivity.ts` y `aceptarMision` reconcilian con `obtenerDetalleMision(misionId)` frente a `409` idempotente `/EN_CURSO/i`, adoptan `fechaInicio` del servidor y limpian el sufijo `(Pendiente de sincronizar)`.
4. **Regeneración OpenAPI automática sin ediciones manuales (`BUG-H40-PWA-04`):** `src/types/api-generated.d.ts` fue regenerado íntegramente desde `sgrai-api`; la comparación `diff -u` contra `http://localhost:3001/openapi.json` registró `0` diferencias, restituyendo la opcionalidad de `cuadrillaId?`, `cuadrilla?` y `prioridad?` en `AceptarMisionResponse`.

| Métrica de Verificación | Auditoría Inicial (`02/12/2026`) | Re-Test Final (`05/12/2026`) | Observación Técnica |
|---|---|---|---|
| **Total de Casos en Matriz (HU-40 PWA)** | `20` (`4` Abiertos + `16` Base) | **20** (`4` Cerrados + `16` Base) | **`20/20` en estado `APROBADO` (`100%`)** |
| **Defectos Abiertos por Severidad** | `4` (`2` Alta, `2` Media, `0` Crítica) | **`0` Abiertos / `4` Resueltos** | `100%` de observaciones subsanadas y verificadas |
| **Suite Global Vitest (`npm test`)** | `62` archivos / `300` tests (`10.64s`) | **`72` archivos / `457` tests (`15.43s`)** | Cero fallos tras integración de `develop` y fixes H40 |
| **Subconjunto Focalizado HU-40 (`npx vitest run`)** | `5` archivos / `51` tests (`1.92s`) | **`8` archivos / `131` tests (`4.51s`)** | Incluye `socketClient`, `AuthContext` y `notificacionesService` |
| **Filtros Nominales (`-t "BUG-H40-PWA"` / `-t "H40"`)** | No aplicable | **`8/8` (`BUG-H40-PWA`) y `19/19` (`H40`)** | Ejecutados con `0` fallos sobre suite de `72` archivos |
| **Verificación de Tipos (`npx tsc --noEmit`)** | `0` errores (`exit code 0`) | **`0` errores (`exit code 0`)** | Contrato OpenAPI sincronizado 1:1 con `:3001` |
| **Análisis Estático ESLint (`npm run lint`)** | `0` errores / `3` advertencias | **`0` errores / `0` advertencias** | Suite completa limpia tras sincronización |
| **Build de Producción (`npm run build`)** | Aprobado (`exit code 0`, `8/8` rutas) | **Aprobado (`exit code 0`, `8/8` rutas)** | Webpack (`3.3s`), TypeScript (`4.2s`) |
| **Guardias de Fuentes y Emojis** | Aprobado | **Aprobado** | `0` usos de `next/font/google`; `0` emojis en `src/` |
| **Contrato HTTP en Vivo y OpenAPI (`:3001` / `:3099`)** | `9` cURL + `2` PWA + OpenAPI con desvío | **`9` cURL + ACK `403` + `2` PWA + OpenAPI `0` diff** | Mensajes RBAC actualizados y `diff` vacío frente a `/openapi.json` |

---

## 2. Registro Técnico de Defectos

### `BUG-H40-PWA-01`: Falta de Filtrado por Unidad y Estado Activo en `NotificacionesTerrenoContext.tsx` (Fuga Multi-Unidad y Regresión HU-82)
* **Severidad:** **Alta** (Seguridad Operativa / Integridad Multi-Unidad / Regresión HU-82)
* **Estado:** **RESUELTO (VERIFICADO EN RE-TEST)**
* **Archivos Afectados:**
  * `src/context/NotificacionesTerrenoContext.tsx` (líneas 165–218 y 295–389)
  * `src/lib/socket/socketClient.ts` (líneas 34–111)
  * `src/lib/socket/terrenoSocket.ts` (líneas 20–83)
  * `src/context/AuthContext.tsx` (líneas 220–239)
  * `src/app/(terreno)/layout.tsx` (líneas 21–24)
* **Descripción Técnica (Auditoría Inicial):**
  `handleMisionAsignada` procesaba cualquier evento `mision:asignada` recibido cuando `esCuadrilla` era `true` sin comprobar coincidencia de `payload.cuadrillaId` ni `payload.tipoMision`; el `useEffect` de suscripción no validaba `usuario.unidadActiva === false`; `TerrenoLayout` inicializaba dos conexiones Socket.io independientes (`useTerrenoSocket` y `NotificacionesTerrenoProvider`); y `AuthContext.logout()` no cerraba el socket al finalizar sesión.
* **Resolución y Verificación en Re-Test (`05/12/2026 20:31 -03:00`):**
  * `NotificacionesTerrenoContext.tsx:167-182` agrega guardas estrictas para `esCuadrilla` (descarta eventos con `tipoMision !== 'ATENCION_CUADRILLA'`, `cuadrillaId !== usuario?.unidadId` o eventos de patrulla con `patrullaId` sin `cuadrillaId`) y su contraparte equivalente para `esPatrulla`.
  * `NotificacionesTerrenoContext.tsx:296` exige `usuario.unidadActiva !== false` antes de conectar socket, unirse a salas o reconciliar despachos, respetando la baja lógica de HU-82.
  * `socketClient.ts:37-57` y `terrenoSocket.ts:20-67` comparten la instancia activa mediante `obtenerSocketTerreno()` y `establecerSocketTerreno()`, evitando abrir un segundo socket cuando coincide el JWT; `AuthContext.tsx:221-222` ejecuta `desconectarSocket()` y `desconectarSocketTerreno()` en `logout()`.
  * Verificado mediante pruebas de regresión en `NotificacionesTerrenoContext.test.tsx`, `socketClient.test.ts` y `AuthContext.test.tsx`.

---

### `BUG-H40-PWA-02`: Emisión de Acuses `notificacion:ack` y `PATCH /api/terreno/notificaciones/{id}/estado` con ID Sintético y sin Permiso RBAC en Cuadrilla
* **Severidad:** **Alta** (RBAC / Consistencia de Cola `outbox` Offline-First)
* **Estado:** **RESUELTO (VERIFICADO EN RE-TEST)**
* **Archivos Afectados:**
  * `src/context/NotificacionesTerrenoContext.tsx` (líneas 38–43, 77–81, 87–160, 179–210 y 273–292)
  * `src/services/notificacionesService.ts` (líneas 21–30, 300–328 y 347–461)
* **Descripción Técnica (Auditoría Inicial):**
  Ante eventos de cuadrilla sin `notificacionId`, `NotificacionesTerrenoContext.tsx` fabricaba un ID sintético (`notif-${misionId}-${timestamp}`) y disparaba `emitirAckRecibida` / `emitirAckLectura` sin poseer el permiso `misiones:terreno:verificar`. Las peticiones REST devolvían `HTTP 403 Forbidden` y se encolaban en `outbox` como `ACK_NOTIFICACION`. Adicionalmente, `reconciliarMisiones` omitía reconciliar misiones de cuadrilla al reconectar.
* **Resolución y Verificación en Re-Test (`05/12/2026 20:31 -03:00`):**
  * `NotificacionesTerrenoContext.tsx:77-81, 179-209, 276-283` evalúa `puedeEmitirAckPatrulla` (`esPatrulla && tienePermiso('misiones:terreno:verificar')`) y `esUuidReal()`, desactivando los acuses para cuadrillas y ante IDs sintéticos.
  * `notificacionesService.ts:28-30, 300-328, 374-461` bloquea la emisión WebSocket/HTTP/Outbox cuando `!esUuidValido(notificacionId)` y marca HTTP `400` y `403` con `descartar: true` en `enviarAckHttpConEstado` para no encolar mutaciones inválidas en IndexedDB.
  * `NotificacionesTerrenoContext.tsx:92-126` implementa reconciliación de cuadrilla invocando `sincronizarMisiones({ tipoMision: 'ATENCION_CUADRILLA', cuadrillaId: usuario.unidadId })` y filtrando despachos `DESPACHADA` con `{ permitirAck: false }`.
  * Revalidado HTTP `403` directo sobre `:3001` y pruebas automatizadas en `notificacionesService.test.ts` y `NotificacionesTerrenoContext.test.tsx`.

---

### `BUG-H40-PWA-03`: Estado Visual Desincronizado en `CuadrillaMisionDetailPage` ante `409 Conflict` Terminal y Metadatos Residuales tras Sincronización Idempotente
* **Severidad:** **Media** (Consistencia de Interfaz y Caché Offline-First)
* **Estado:** **RESUELTO (VERIFICADO EN RE-TEST)**
* **Archivos Afectados:**
  * `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (líneas 239–283)
  * `src/services/misionesService.ts` (líneas 1082–1161)
  * `src/hooks/useConnectivity.ts` (líneas 423–549)
* **Descripción Técnica (Auditoría Inicial):**
  Ante `409 Conflict` terminal (misión cancelada o cerrada concurrentemente), `CuadrillaMisionDetailPage` conservaba la vista en `Despachada` con botones activos pese a haberse refrescado IndexedDB. Además, ante `409` idempotente (`EN_CURSO`) desde `useConnectivity.sincronizar()` o `aceptarMision()`, se preservaba `fechaInicio` local y el sufijo `(Pendiente de sincronizar)` en `hitoAceptacion`.
* **Resolución y Verificación en Re-Test (`05/12/2026 20:31 -03:00`):**
  * `page.tsx:277-279` agrega `if (err instanceof MisionServiceError && err.statusCode === 409) { await cargarDetalle(true); }` en `handleAceptarAsignacion`, actualizando de inmediato el estado visual en DOM.
  * `useConnectivity.ts:458-515` y `misionesService.ts:1099-1149` consultan `obtenerDetalleMision(misionId)` cuando detectan `409` idempotente `/EN_CURSO/i`, priorizan `fechaInicio`, estados y actualización del servidor, y normalizan `hitoAceptacion` removiendo `(Pendiente de sincronizar)` con `sincronizacionPendiente: false`.
  * Verificado mediante pruebas automatizadas específicas en `CuadrillaDetailPage.test.tsx`, `misionesService.test.ts` y `useConnectivity.test.ts`.

---

### `BUG-H40-PWA-04`: Edición Manual de `src/types/api-generated.d.ts` con Divergencia de Opcionalidad y Esquemas frente a `sgrai-api`
* **Severidad:** **Media** (Contrato OpenAPI y Cumplimiento de Normativa `AGENTS.md §3`)
* **Estado:** **RESUELTO (VERIFICADO EN RE-TEST)**
* **Archivos Afectados:**
  * `src/types/api-generated.d.ts` (líneas 18660–18725)
  * `src/services/misionesService.ts` (líneas 270–283)
* **Descripción Técnica (Auditoría Inicial):**
  `src/types/api-generated.d.ts` había sido editado manualmente marcando `cuadrillaId` y `cuadrilla` como propiedades obligatorias y restringiendo `incidente.prioridad` respecto al esquema real expuesto por `sgrai-api`.
* **Resolución y Verificación en Re-Test (`05/12/2026 20:31 -03:00`):**
  * `src/types/api-generated.d.ts` fue regenerado mediante `npm run api:generate`, restituyendo `cuadrillaId?: string | null`, `cuadrilla?: { ... } | null` y `incidente.prioridad?: string` en `AceptarMisionResponse`, además de limpiar parámetros innecesarios en `misionesService.ts:273-283`.
  * Verificado en vivo ejecutando `npx openapi-typescript` contra `http://localhost:3001/openapi.json` y comparando con `diff -u` (`0` líneas de diferencia) junto a `npx tsc --noEmit` (`exit 0`).

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|:---:|:---:|:---:|---|
| `BUG-H40-PWA-01` | Aislamiento por `cuadrillaId`/`patrullaId`, bloqueo en cuadrilla desactivada (HU-82) y consolidación de Socket.io en `NotificacionesTerrenoContext` | Seguridad / Tiempo Real | Integración / Contexto | Alta | Operador `DELEGADO_CUADRILLA` activo (`unidadId: cuad-A`) o desactivado (`unidadActiva: false`) conectado a `NotificacionesTerrenoProvider` | Evento `mision:asignada` dirigido a `cuad-B` o `VERIFICACION` de patrulla, sesión con `unidadActiva: false` y `logout()` | Descartar alertas de otras unidades/roles, omitir suscripción si `!unidadActiva` y compartir instancia única limpia al cerrar sesión | Filtros por unidad/tipo aplicados, `!unidadActiva` bloquea suscripción/alertas, socket compartido verificado en `socketClient.test.ts` y `logout()` desconecta ambos gestores | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40 |
| `BUG-H40-PWA-02` | Omisión de acuses `ACK_NOTIFICACION` con ID sintético y sin permiso `misiones:terreno:verificar` en cuadrilla, y reconciliación al reconectar | RBAC / Offline-First | Integración / Servicio | Alta | Sesión `DELEGADO_CUADRILLA` (`andres.morales@valdivia.cl`) sin permiso `misiones:terreno:verificar` recibiendo `mision:asignada` sin `notificacionId` | `PATCH /api/terreno/notificaciones/notif-.../estado` (`403`/`400`), evento `mision:asignada` sin UUID y reconexión en `NotificacionesTerrenoContext` | No emitir `notificacion:ack` ni `PATCH` HTTP sin UUID válido y permiso; descartar `400`/`403` sin encolar `ACK_NOTIFICACION` en `outbox`; reconciliar asignaciones de cuadrilla | Cuadrilla omite acuses, `enviarAckHttpConEstado` descarta `400`/`403` sin encolar en `outbox` y `reconciliarMisiones` sincroniza `ATENCION_CUADRILLA` sin ACKs | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40 |
| `BUG-H40-PWA-03` | Refresco automático de UI ante conflicto terminal `409` y reconciliación de `fechaInicio`/`hitoAceptacion` tras `409 EN_CURSO` en `outbox` | Consistencia UI / Offline | Componente / Hook | Media | Misión `DESPACHADA` en UI cancelada/cerrada en servidor (`409` terminal) o misión aceptada offline sincronizada con `409 EN_CURSO` | `MisionServiceError(409)` en `CuadrillaMisionDetailPage` y respuesta `409` (`/EN_CURSO/i`) en `useConnectivity.sincronizar()` y `aceptarMision()` | Recargar el detalle en UI para retirar botones de despacho ante `409` terminal; consultar `obtenerDetalleMision` y limpiar `(Pendiente de sincronizar)` en `409 EN_CURSO` | `cargarDetalle(true)` actualiza la UI a `CANCELADA` retirando botones; `useConnectivity` y `aceptarMision` adoptan `fechaInicio` del servidor y limpian glosa pendiente | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40 |
| `BUG-H40-PWA-04` | Regeneración automática de `src/types/api-generated.d.ts` desde OpenAPI oficial de `sgrai-api` sin ediciones manuales | Contrato OpenAPI / Tipado | Estática / Integración | Media | Servidor `sgrai-api` activo en `http://localhost:3001/openapi.json` y cliente `src/types/api-generated.d.ts` | Comparación `diff -u` entre `src/types/api-generated.d.ts` y `npx openapi-typescript http://localhost:3001/openapi.json` | Tipos `cuadrillaId?`, `cuadrilla?` e `incidente.prioridad` generados automáticamente coincidiendo 1:1 con `/openapi.json` | Archivo regenerado con `npm run api:generate`; `diff -u` contra `/openapi.json` en `:3001` arrojó `0` diferencias y `npx tsc --noEmit` finalizó en `0` | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40 |
| `CP-H40-PWA-01` | Renderizado de ficha de incidente y botón principal `'Aceptar Asignación'` junto a `'Rechazar Misión'` en estado `DESPACHADA` | Funcional / UI (CA-1, CA-2) | Componente / Integración | Crítica | Misión `70000000-0000-4000-8000-000000000001` en estado `DESPACHADA`, `esCuadrilla: true`, `unidadActiva: true` y permiso `misiones:terreno:ejecutar` | Renderizado de `CuadrillaMisionDetailPage` con `misionDespachada` (`INC-2026-0001`) | Muestra ficha de incidente, tarjeta `Acciones de Despacho` con botones `Aceptar Asignación` y `Rechazar Misión`, manteniendo oculto `formularios-reporte-tecnico` | Ambos botones renderizados y accesibles; sección `formularios-reporte-tecnico` ausente en DOM mientras permanece `DESPACHADA` | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-02` | Ocultamiento de `'Aceptar Asignación'` cuando falta el permiso RBAC `misiones:terreno:ejecutar` o la cuadrilla está desactivada (`unidadActiva: false`) | Seguridad / RBAC (CA-2, CA-7) | Componente / UI | Crítica | Misión `DESPACHADA` con `unidadActiva: false` (`DESACTIVADA`) o sin permiso `misiones:terreno:ejecutar` | Renderizado de `CuadrillaMisionDetailPage` en modo `DESACTIVADA` o `tienePermiso: () => false` | El botón `Aceptar Asignación` no debe renderizarse en el DOM | `queryByRole('button', { name: /Aceptar Asignación/i })` retorna `null` en ambos escenarios | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-03` | Invocación online a `POST /api/misiones/{id}/aceptar` para cuadrilla y actualización local a `EN_CURSO`, `EN_MISION`, `EN_ATENCION` y `fechaInicio` | Funcional / Integración (CA-3, CA-4) | Servicio / API Client | Crítica | `navigator.onLine = true`, misión `ATENCION_CUADRILLA` en `DESPACHADA` | `aceptarMision(id, { misionActual, tipoUnidad: 'cuadrilla', coordenadas: { latitud: -39.819588, longitud: -73.245209 } })` | Invoca `apiClient.POST('/api/misiones/{id}/aceptar')`, guarda `estado: 'EN_CURSO'`, `fechaInicio`, `estadoCuadrilla: 'EN_MISION'`, `estadoIncidente: 'EN_ATENCION'` y `hitoAceptacion: 'Asignación Aceptada por Cuadrilla'` sin encolar | Petición ejecutada con payload tipado, retornando `enColaOffline: false` y estados canónicos persistidos en IndexedDB | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-04` | Transición de vista a `'Faena en Curso'`, estados canónicos, etiqueta `'Inicio de trayecto'`, Toast `'Asignación aceptada'` y habilitación de reportes/evidencia | Funcional / UI (CA-6) | Componente / Integración | Crítica | Misión `DESPACHADA` y servicio `aceptarMision` respondiendo `200 OK` | Clic en botón `Aceptar Asignación` dentro de `CuadrillaMisionDetailPage` con `ToastProvider` | Oculta botones de despacho, muestra `Faena en Curso`, `En curso`, `En misión`, `En atención`, `Inicio de trayecto`, Toast `Asignación aceptada` y habilita `formularios-reporte-tecnico` y `Evidencia Multimedia` | Todos los textos, estados canónicos, toast y módulos técnicos post-aceptación verificados en DOM tras el clic | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-05` | Captura GPS no bloqueante (`obtenerCoordenadasOpcionales`) y sanitización de rango WGS84 (`validarPayloadAceptarMision`) antes de enviar/encolar | Robustez / Contrato | Servicio / Unitaria | Alta | Dispositivo sin API `geolocation` o coordenadas fuera de rango WGS84 | `validarPayloadAceptarMision({ latitud: 999, longitud: -73.24 })` y `obtenerCoordenadasOpcionales(10)` | Descarta coordenadas inválidas retornando `{}` y resuelve `{}` tras timeout sin bloquear el flujo de aceptación | Retorna `{}` de forma segura tanto en latitud fuera de rango como ante ausencia/demora de GPS | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-06` | Aceptación optimista en modo offline persistiendo `EN_CURSO` en IndexedDB, encolando `ACEPTAR_MISION` y limpiando aviso al sincronizar | Offline-First / Persistencia | Servicio / Componente | Crítica | `navigator.onLine = false` y misión `DESPACHADA` disponible en caché | Clic en `Aceptar Asignación` offline y evento posterior `window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'))` | Persiste `EN_CURSO`, `estadoCuadrilla: 'EN_MISION'`, `estadoIncidente: 'EN_ATENCION'`, `sincronizacionPendiente: true`, encola `ACEPTAR_MISION`, muestra toast `Guardado sin conexión` y remueve `Pendiente de sincronizar` tras sync | Encolamiento verificado en `outbox`, toast de advertencia y banner offline desplegados y removidos limpiamente al sincronizar | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-07` | Drenaje de acción `ACEPTAR_MISION` en `useConnectivity` actualizando `fechaInicio`, `estadoCuadrilla` y `estadoIncidente` desde respuesta `200 OK` | Offline-First / Sincronización | Hook / IndexedDB | Crítica | Acción `ACEPTAR_MISION` en `outbox` y `navigator.onLine = true` | `useConnectivity.sincronizar()` con respuesta `200` incluyendo `mision.fechaInicio`, `cuadrilla.estado: 'EN_MISION'`, `incidente.estado: 'EN_ATENCION'`, `hito.descripcion` | Ejecuta `POST /api/misiones/{id}/aceptar`, elimina ítem de `outbox` y actualiza IndexedDB con `sincronizacionPendiente: false` y datos del servidor | Acción procesada y persistida con `fechaInicio: '2026-11-22T14:00:00.000Z'` y estados canónicos de cuadrilla e incidente | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40) |
| `CP-H40-PWA-08` | Manejo idempotente ante `409 Conflict` confirmando estado `EN_CURSO` con Toast informativo `'Misión ya en curso'` sin encolar en `outbox` | Concurrencia / Idempotencia | Servicio / Componente | Alta | Misión ya aceptada concurrentemente (`EN_CURSO`) en servidor | `aceptarMision` y clic en UI recibiendo `409` (`"La misión ya se encuentra en estado EN_CURSO."`) | Retorna `yaAceptadaPreviamente: true`, `estado: 'EN_CURSO'`, `EN_MISION`, `EN_ATENCION`, despliega `Faena en Curso` y Toast `Misión ya en curso` sin encolar | Transición idempotente verificada en servicio y componente sin inserción en `outbox` | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-09` | Rechazo controlado ante `403 Forbidden` o `409` terminal sin encolar en `outbox`, manteniendo alerta accesible en pantalla | Seguridad / Manejo de Errores | Servicio / Componente | Alta | Respuesta HTTP `403` o `409` con estado terminal (`RECHAZADA`) | `aceptarMision` con `403`/`409` y clic en `CuadrillaMisionDetailPage` con `MisionServiceError(403)` | Lanza `MisionServiceError`, no encola en `outbox`, muestra toast `No se pudo aceptar la asignación` y preserva alerta `role="alert"` sin pasar a `Faena en Curso` | Excepción lanzada, `encolarAccionOutbox` no invocado y UI permanece fuera de `Faena en Curso` | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40) |
| `CP-H40-PWA-10` | Verificación en vivo de contrato HTTP, validación y RBAC en `POST /api/misiones/{id}/aceptar` contra `sgrai-api` (`:3001`) | Seguridad / Contrato API (CA-3, CA-7) | Integración / Sistema | Crítica | Servidor `sgrai-api` activo en `http://localhost:3001` con usuarios `andres.morales@valdivia.cl`, `matias.patrulla@valdivia.cl`, `callcenter@valdivia.cl` y `admin@valdivia.cl` | Peticiones `POST /api/misiones/{id}/aceptar`: sin token (`401`), UUID inválido (`400`), `latitud: 999` (`400`), UUID inexistente (`404`), `CALL_CENTER` (`403`), `PATRULLA` (`403`), otra cuadrilla (`403`), `EN_CURSO` (`409`), incidente `RESUELTO` (`409`) | Aplicación estricta de JWT (`401`), Zod (`400`), existencia (`404`), RBAC `misiones:terreno:ejecutar` o `misiones:terreno:verificar` y pertenencia a cuadrilla (`403`) e invariantes de estado (`409`) | Todas las 9 peticiones respondieron con los códigos HTTP y mensajes JSON exactos esperados (incluyendo RBAC actualizado para `CALL_CENTER`) | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(misiones,socket,openapi): reforzar RBAC aceptar mision, validar concurrencia cuadrilla y limpiar x-user-id |
| `CP-H40-PWA-11` | Protección perimetral en `src/proxy.ts` redirigiendo rutas protegidas de cuadrilla hacia `/terreno/login` sin cookie `sgrai_auth_token` | Seguridad / Perímetro | Sistema / Middleware | Alta | Build productivo compilado (`npm run build`) y servido vía `next start` | `GET /terreno/login` y `GET /terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001` sin cookie | `/terreno/login` responde `HTTP 200 OK` y la ruta protegida responde `HTTP 307 Temporary Redirect` con `location: /terreno/login?returnUrl=...` | Respuestas `200 OK` y `307 Temporary Redirect` hacia `/terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001` verificadas | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-12` | Cumplimiento de ergonomía táctil Flat UI (`min-height: 56px`, `border-radius: 0px`), uso exclusivo de `lucide-react` y ausencia total de emojis | Usabilidad / Diseño Terreno | Estática / CSS / UI | Media | Estilos en `MisionDetailLayout.module.css`, componente `CuadrillaMisionDetailPage` y árbol `src/` | Inspección de `.actionPrimaryButton`, prueba DOM `emojiRegex` y `rg` Unicode en `src/` | Altura mínima `>= 48px` (`56px`), esquinas rectas a `0px`, cero emojis en `src/` y cero advertencias en código de HU-40 | `.actionPrimaryButton` posee `min-height: 56px` y `border-radius: 0px`; `rg` retorna `NO_EMOJIS_IN_SRC` | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40) |
| `CP-H40-PWA-13` | Auto-alojamiento de tipografía Noto Sans (`next/font/local`), verificación TypeScript (`tsc --noEmit`), ESLint (`npm run lint`) y build (`npm run build`) | Estática / Build | Sistema | Crítica | Rama `feature/h40-cuadrilla-aceptar-asignacion` actualizada tras integración y fixes | `grep -rn "next/font/google" src`, `npx tsc --noEmit`, `npm run lint`, `npm run build` | `0` usos de `next/font/google`, `0` errores TS, `0` errores/advertencias ESLint y build productivo limpio con salida webpack | `OK: sin Google Fonts`, `tsc --noEmit` exit `0`, `npm run lint` (`0` errors, `0` warnings), `npm run build` exit `0` (`8/8` rutas) | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40 |
| `CP-H40-PWA-14` | Ejecución completa de la suite Vitest verificando ausencia de regresiones en flujos de Patrulla (`H36`), Cuadrilla (`H41`/`H68`) y conectividad | Regresión / Automatización | Unitaria / Integración | Alta | Suite completa de `sgrai-pwa` (`72` archivos) tras integración de `develop` y fixes | `npm test`, suite focalizada de `8` archivos (`131` tests) y filtros `-t "BUG-H40-PWA"` / `-t "H40"` | `100%` de pruebas aprobadas sin regresiones en flujos previos ni nuevos tests | `72/72` archivos y `457/457` pruebas globales aprobadas (`15.43s`); `8/8` suites focalizadas (`131/131` tests) aprobadas | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | test(terreno): agregar pruebas de regresion para sockets, ACKs y reconciliacion 409 H40 |
| `CP-H40-PWA-15` | Revisión de manual de usuario (`H40-aceptar-mision-cuadrilla.md`) y documentación técnica (`contratos-terreno.md`, `components.md`, `H40` plan) | Documentación (`AGENTS.md §5`) | Documentación | Media | Documentación agregada en `docs/` | Revisión de `docs/manuals/H40-aceptar-mision-cuadrilla.md`, `docs/api/contratos-terreno.md` (§2.1.b) y `docs/design/components.md` (§7) | Inclusión obligatoria de sección `Comportamiento sin Conexión`, permisos GPS/RBAC (`misiones:terreno:ejecutar`), contrato HTTP y componentes compartidos | Secciones obligatorias completas y consistentes con textos de interfaz y endpoints | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | docs(cuadrilla): agregar manual de usuario H40 y actualizar contratos API, componentes y matriz QA |
| `CP-H40-PWA-16` | Suscripción de sala `cuadrilla:{id}`, aislamiento multi-unidad, bloqueo de ACKs de patrulla, reconciliación `ATENCION_CUADRILLA` y navegación a `/cuadrilla/misiones/{id}` | Tiempo Real / Unitaria | Contexto / Componente | Alta | `NotificacionesTerrenoProvider` con `esCuadrilla: true`, `unidadId: 'cuadrilla-uuid-555'` y mocks de `socketClient`, `misionesService` y `notificacionesService` | Emisión de eventos de otra cuadrilla, `VERIFICACION` de patrulla, `ATENCION_CUADRILLA` propio y clic en `btn-ver-mision-banner` | Ignora eventos ajenos/patrulla, invoca `unirseASalaCuadrilla` y `sincronizarMisiones`, omite `emitirAckLectura`, navega a `/cuadrilla/misiones/{id}` y llama `salirDeSalaCuadrilla` | Prueba de integración en `NotificacionesTerrenoContext.test.tsx` aprobada sin emisión de ACKs inválidos y con aislamiento verificado | APROBADO | 02/12/2026 19:33 | 05/12/2026 20:31 | test(terreno): agregar pruebas de regresion para sockets, ACKs y reconciliacion 409 H40 |

---

## 4. Bloque TSV para Google Sheets

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H40-PWA-01	Aislamiento por cuadrillaId/patrullaId, bloqueo en cuadrilla desactivada (HU-82) y consolidación de Socket.io en NotificacionesTerrenoContext	Seguridad / Tiempo Real	Integración / Contexto	Alta	Operador DELEGADO_CUADRILLA activo (unidadId: cuad-A) o desactivado (unidadActiva: false) conectado a NotificacionesTerrenoProvider	Evento mision:asignada dirigido a cuad-B o VERIFICACION de patrulla, sesión con unidadActiva: false y logout()	Descartar alertas de otras unidades/roles, omitir suscripción si !unidadActiva y compartir instancia única limpia al cerrar sesión	Filtros por unidad/tipo aplicados, !unidadActiva bloquea suscripción/alertas, socket compartido verificado en socketClient.test.ts y logout() desconecta ambos gestores	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40
BUG-H40-PWA-02	Omisión de acuses ACK_NOTIFICACION con ID sintético y sin permiso misiones:terreno:verificar en cuadrilla, y reconciliación al reconectar	RBAC / Offline-First	Integración / Servicio	Alta	Sesión DELEGADO_CUADRILLA (andres.morales@valdivia.cl) sin permiso misiones:terreno:verificar recibiendo mision:asignada sin notificacionId	PATCH /api/terreno/notificaciones/notif-.../estado (403/400), evento mision:asignada sin UUID y reconexión en NotificacionesTerrenoContext	No emitir notificacion:ack ni PATCH HTTP sin UUID válido y permiso; descartar 400/403 sin encolar ACK_NOTIFICACION en outbox; reconciliar asignaciones de cuadrilla	Cuadrilla omite acuses, enviarAckHttpConEstado descarta 400/403 sin encolar en outbox y reconciliarMisiones sincroniza ATENCION_CUADRILLA sin ACKs	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40
BUG-H40-PWA-03	Refresco automático de UI ante conflicto terminal 409 y reconciliación de fechaInicio/hitoAceptacion tras 409 EN_CURSO en outbox	Consistencia UI / Offline	Componente / Hook	Media	Misión DESPACHADA en UI cancelada/cerrada en servidor (409 terminal) o misión aceptada offline sincronizada con 409 EN_CURSO	MisionServiceError(409) en CuadrillaMisionDetailPage y respuesta 409 (/EN_CURSO/i) en useConnectivity.sincronizar() y aceptarMision()	Recargar el detalle en UI para retirar botones de despacho ante 409 terminal; consultar obtenerDetalleMision y limpiar (Pendiente de sincronizar) en 409 EN_CURSO	cargarDetalle(true) actualiza la UI a CANCELADA retirando botones; useConnectivity y aceptarMision adoptan fechaInicio del servidor y limpian glosa pendiente	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40
BUG-H40-PWA-04	Regeneración automática de src/types/api-generated.d.ts desde OpenAPI oficial de sgrai-api sin ediciones manuales	Contrato OpenAPI / Tipado	Estática / Integración	Media	Servidor sgrai-api activo en http://localhost:3001/openapi.json y cliente src/types/api-generated.d.ts	Comparación diff -u entre src/types/api-generated.d.ts y npx openapi-typescript http://localhost:3001/openapi.json	Tipos cuadrillaId?, cuadrilla? e incidente.prioridad generados automáticamente coincidiendo 1:1 con /openapi.json	Archivo regenerado con npm run api:generate; diff -u contra /openapi.json en :3001 arrojó 0 diferencias y npx tsc --noEmit finalizó en 0	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40
CP-H40-PWA-01	Renderizado de ficha de incidente y botón principal 'Aceptar Asignación' junto a 'Rechazar Misión' en estado DESPACHADA	Funcional / UI (CA-1, CA-2)	Componente / Integración	Crítica	Misión 70000000-0000-4000-8000-000000000001 en estado DESPACHADA, esCuadrilla: true, unidadActiva: true y permiso misiones:terreno:ejecutar	Renderizado de CuadrillaMisionDetailPage con misionDespachada (INC-2026-0001)	Muestra ficha de incidente, tarjeta Acciones de Despacho con botones Aceptar Asignación y Rechazar Misión, manteniendo oculto formularios-reporte-tecnico	Ambos botones renderizados y accesibles; sección formularios-reporte-tecnico ausente en DOM mientras permanece DESPACHADA	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-02	Ocultamiento de 'Aceptar Asignación' cuando falta el permiso RBAC misiones:terreno:ejecutar o la cuadrilla está desactivada (unidadActiva: false)	Seguridad / RBAC (CA-2, CA-7)	Componente / UI	Crítica	Misión DESPACHADA con unidadActiva: false (DESACTIVADA) o sin permiso misiones:terreno:ejecutar	Renderizado de CuadrillaMisionDetailPage en modo DESACTIVADA o tienePermiso: () => false	El botón Aceptar Asignación no debe renderizarse en el DOM	queryByRole('button', { name: /Aceptar Asignación/i }) retorna null en ambos escenarios	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-03	Invocación online a POST /api/misiones/{id}/aceptar para cuadrilla y actualización local a EN_CURSO, EN_MISION, EN_ATENCION y fechaInicio	Funcional / Integración (CA-3, CA-4)	Servicio / API Client	Crítica	navigator.onLine = true, misión ATENCION_CUADRILLA en DESPACHADA	aceptarMision(id, { misionActual, tipoUnidad: 'cuadrilla', coordenadas: { latitud: -39.819588, longitud: -73.245209 } })	Invoca apiClient.POST('/api/misiones/{id}/aceptar'), guarda estado: 'EN_CURSO', fechaInicio, estadoCuadrilla: 'EN_MISION', estadoIncidente: 'EN_ATENCION' y hitoAceptacion: 'Asignación Aceptada por Cuadrilla' sin encolar	Petición ejecutada con payload tipado, retornando enColaOffline: false y estados canónicos persistidos en IndexedDB	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-04	Transición de vista a 'Faena en Curso', estados canónicos, etiqueta 'Inicio de trayecto', Toast 'Asignación aceptada' y habilitación de reportes/evidencia	Funcional / UI (CA-6)	Componente / Integración	Crítica	Misión DESPACHADA y servicio aceptarMision respondiendo 200 OK	Clic en botón Aceptar Asignación dentro de CuadrillaMisionDetailPage con ToastProvider	Oculta botones de despacho, muestra Faena en Curso, En curso, En misión, En atención, Inicio de trayecto, Toast Asignación aceptada y habilita formularios-reporte-tecnico y Evidencia Multimedia	Todos los textos, estados canónicos, toast y módulos técnicos post-aceptación verificados en DOM tras el clic	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-05	Captura GPS no bloqueante (obtenerCoordenadasOpcionales) y sanitización de rango WGS84 (validarPayloadAceptarMision) antes de enviar/encolar	Robustez / Contrato	Servicio / Unitaria	Alta	Dispositivo sin API geolocation o coordenadas fuera de rango WGS84	validarPayloadAceptarMision({ latitud: 999, longitud: -73.24 }) y obtenerCoordenadasOpcionales(10)	Descarta coordenadas inválidas retornando {} y resuelve {} tras timeout sin bloquear el flujo de aceptación	Retorna {} de forma segura tanto en latitud fuera de rango como ante ausencia/demora de GPS	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-06	Aceptación optimista en modo offline persistiendo EN_CURSO en IndexedDB, encolando ACEPTAR_MISION y limpiando aviso al sincronizar	Offline-First / Persistencia	Servicio / Componente	Crítica	navigator.onLine = false y misión DESPACHADA disponible en caché	Clic en Aceptar Asignación offline y evento posterior window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'))	Persiste EN_CURSO, estadoCuadrilla: 'EN_MISION', estadoIncidente: 'EN_ATENCION', sincronizacionPendiente: true, encola ACEPTAR_MISION, muestra toast Guardado sin conexión y remueve Pendiente de sincronizar tras sync	Encolamiento verificado en outbox, toast de advertencia y banner offline desplegados y removidos limpiamente al sincronizar	APROBADO	02/12/2026 19:33	05/12/2026 20:31	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-07	Drenaje de acción ACEPTAR_MISION en useConnectivity actualizando fechaInicio, estadoCuadrilla y estadoIncidente desde respuesta 200 OK	Offline-First / Sincronización	Hook / IndexedDB	Crítica	Acción ACEPTAR_MISION en outbox y navigator.onLine = true	useConnectivity.sincronizar() con respuesta 200 incluyendo mision.fechaInicio, cuadrilla.estado: 'EN_MISION', incidente.estado: 'EN_ATENCION', hito.descripcion	Ejecuta POST /api/misiones/{id}/aceptar, elimina ítem de outbox y actualiza IndexedDB con sincronizacionPendiente: false y datos del servidor	Acción procesada y persistida con fechaInicio: '2026-11-22T14:00:00.000Z' y estados canónicos de cuadrilla e incidente	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(misiones): generalizar aceptarMision y sincronizacion offline para cuadrilla (H40)
CP-H40-PWA-08	Manejo idempotente ante 409 Conflict confirmando estado EN_CURSO con Toast informativo 'Misión ya en curso' sin encolar en outbox	Concurrencia / Idempotencia	Servicio / Componente	Alta	Misión ya aceptada concurrentemente (EN_CURSO) en servidor	aceptarMision y clic en UI recibiendo 409 ("La misión ya se encuentra en estado EN_CURSO.")	Retorna yaAceptadaPreviamente: true, estado: 'EN_CURSO', EN_MISION, EN_ATENCION, despliega Faena en Curso y Toast Misión ya en curso sin encolar	Transición idempotente verificada en servicio y componente sin inserción en outbox	APROBADO	02/12/2026 19:33	05/12/2026 20:31	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-09	Rechazo controlado ante 403 Forbidden o 409 terminal sin encolar en outbox, manteniendo alerta accesible en pantalla	Seguridad / Manejo de Errores	Servicio / Componente	Alta	Respuesta HTTP 403 o 409 con estado terminal (RECHAZADA)	aceptarMision con 403/409 y clic en CuadrillaMisionDetailPage con MisionServiceError(403)	Lanza MisionServiceError, no encola en outbox, muestra toast No se pudo aceptar la asignación y preserva alerta role="alert" sin pasar a Faena en Curso	Excepción lanzada, encolarAccionOutbox no invocado y UI permanece fuera de Faena en Curso	APROBADO	02/12/2026 19:33	05/12/2026 20:31	test(cuadrilla): agregar pruebas unitarias y de integracion para aceptacion de asignacion (H40)
CP-H40-PWA-10	Verificación en vivo de contrato HTTP, validación y RBAC en POST /api/misiones/{id}/aceptar contra sgrai-api (:3001)	Seguridad / Contrato API (CA-3, CA-7)	Integración / Sistema	Crítica	Servidor sgrai-api activo en http://localhost:3001 con usuarios andres.morales@valdivia.cl, matias.patrulla@valdivia.cl, callcenter@valdivia.cl y admin@valdivia.cl	Peticiones POST /api/misiones/{id}/aceptar: sin token (401), UUID inválido (400), latitud: 999 (400), UUID inexistente (404), CALL_CENTER (403), PATRULLA (403), otra cuadrilla (403), EN_CURSO (409), incidente RESUELTO (409)	Aplicación estricta de JWT (401), Zod (400), existencia (404), RBAC misiones:terreno:ejecutar o misiones:terreno:verificar y pertenencia a cuadrilla (403) e invariantes de estado (409)	Todas las 9 peticiones respondieron con los códigos HTTP y mensajes JSON exactos esperados (incluyendo RBAC actualizado para CALL_CENTER)	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(misiones,socket,openapi): reforzar RBAC aceptar mision, validar concurrencia cuadrilla y limpiar x-user-id
CP-H40-PWA-11	Protección perimetral en src/proxy.ts redirigiendo rutas protegidas de cuadrilla hacia /terreno/login sin cookie sgrai_auth_token	Seguridad / Perímetro	Sistema / Middleware	Alta	Build productivo compilado (npm run build) y servido vía next start	GET /terreno/login y GET /terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001 sin cookie	/terreno/login responde HTTP 200 OK y la ruta protegida responde HTTP 307 Temporary Redirect con location: /terreno/login?returnUrl=...	Respuestas 200 OK y 307 Temporary Redirect hacia /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001 verificadas	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-12	Cumplimiento de ergonomía táctil Flat UI (min-height: 56px, border-radius: 0px), uso exclusivo de lucide-react y ausencia total de emojis	Usabilidad / Diseño Terreno	Estática / CSS / UI	Media	Estilos en MisionDetailLayout.module.css, componente CuadrillaMisionDetailPage y árbol src/	Inspección de .actionPrimaryButton, prueba DOM emojiRegex y rg Unicode en src/	Altura mínima >= 48px (56px), esquinas rectas a 0px, cero emojis en src/ y cero advertencias en código de HU-40	.actionPrimaryButton posee min-height: 56px y border-radius: 0px; rg retorna NO_EMOJIS_IN_SRC	APROBADO	02/12/2026 19:33	05/12/2026 20:31	feat(cuadrilla): extraer MisionDespachoActionsCard, integrar Aceptar Asignacion y toasts homologados (H40)
CP-H40-PWA-13	Auto-alojamiento de tipografía Noto Sans (next/font/local), verificación TypeScript (tsc --noEmit), ESLint (npm run lint) y build (npm run build)	Estática / Build	Sistema	Crítica	Rama feature/h40-cuadrilla-aceptar-asignacion actualizada tras integración y fixes	grep -rn "next/font/google" src, npx tsc --noEmit, npm run lint, npm run build	0 usos de next/font/google, 0 errores TS, 0 errores/advertencias ESLint y build productivo limpio con salida webpack	OK: sin Google Fonts, tsc --noEmit exit 0, npm run lint (0 errors, 0 warnings), npm run build exit 0 (8/8 rutas)	APROBADO	02/12/2026 19:33	05/12/2026 20:31	fix(terreno,types): regenerar tipos OpenAPI y resolver observaciones QA H40
CP-H40-PWA-14	Ejecución completa de la suite Vitest verificando ausencia de regresiones en flujos de Patrulla (H36), Cuadrilla (H41/H68) y conectividad	Regresión / Automatización	Unitaria / Integración	Alta	Suite completa de sgrai-pwa (72 archivos) tras integración de develop y fixes	npm test, suite focalizada de 8 archivos (131 tests) y filtros -t "BUG-H40-PWA" / -t "H40"	100% de pruebas aprobadas sin regresiones en flujos previos ni nuevos tests	72/72 archivos y 457/457 pruebas globales aprobadas (15.43s); 8/8 suites focalizadas (131/131 tests) aprobadas	APROBADO	02/12/2026 19:33	05/12/2026 20:31	test(terreno): agregar pruebas de regresion para sockets, ACKs y reconciliacion 409 H40
CP-H40-PWA-15	Revisión de manual de usuario (H40-aceptar-mision-cuadrilla.md) y documentación técnica (contratos-terreno.md, components.md, H40 plan)	Documentación (AGENTS.md §5)	Documentación	Media	Documentación agregada en docs/	Revisión de docs/manuals/H40-aceptar-mision-cuadrilla.md, docs/api/contratos-terreno.md (§2.1.b) y docs/design/components.md (§7)	Inclusión obligatoria de sección Comportamiento sin Conexión, permisos GPS/RBAC (misiones:terreno:ejecutar), contrato HTTP y componentes compartidos	Secciones obligatorias completas y consistentes con textos de interfaz y endpoints	APROBADO	02/12/2026 19:33	05/12/2026 20:31	docs(cuadrilla): agregar manual de usuario H40 y actualizar contratos API, componentes y matriz QA
CP-H40-PWA-16	Suscripción de sala cuadrilla:{id}, aislamiento multi-unidad, bloqueo de ACKs de patrulla, reconciliación ATENCION_CUADRILLA y navegación a /cuadrilla/misiones/{id}	Tiempo Real / Unitaria	Contexto / Componente	Alta	NotificacionesTerrenoProvider con esCuadrilla: true, unidadId: 'cuadrilla-uuid-555' y mocks de socketClient, misionesService y notificacionesService	Emisión de eventos de otra cuadrilla, VERIFICACION de patrulla, ATENCION_CUADRILLA propio y clic en btn-ver-mision-banner	Ignora eventos ajenos/patrulla, invoca unirseASalaCuadrilla y sincronizarMisiones, omite emitirAckLectura, navega a /cuadrilla/misiones/{id} y llama salirDeSalaCuadrilla	Prueba de integración en NotificacionesTerrenoContext.test.tsx aprobada sin emisión de ACKs inválidos y con aislamiento verificado	APROBADO	02/12/2026 19:33	05/12/2026 20:31	test(terreno): agregar pruebas de regresion para sockets, ACKs y reconciliacion 409 H40
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola (Re-Test)

Todos los comandos fueron ejecutados desde la raíz del repositorio `web-app`.

### 5.1. Ejecución de Pruebas Automatizadas Focalizadas (Vitest `-t`)

```bash
npm test -- -t "BUG-H40-PWA"
```

**Salida Observada:**
```text
 ✓ src/lib/socket/__tests__/socketClient.test.ts (5 tests | 4 skipped) 7ms
 ✓ src/services/__tests__/notificacionesService.test.ts (10 tests | 9 skipped) 12ms
 ✓ src/services/__tests__/misionesService.test.ts (44 tests | 43 skipped) 12ms
 ✓ src/context/__tests__/AuthContext.test.tsx (10 tests | 9 skipped) 77ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests | 19 skipped) 76ms
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (8 tests | 6 skipped) 168ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (18 tests | 17 skipped) 650ms

 Test Files  7 passed | 65 skipped (72)
      Tests  8 passed | 449 skipped (457)
   Duration  12.22s (transform 5.82s, setup 18.24s, collect 28.82s, tests 1.00s, environment 91.54s, prepare 11.18s)
```

```bash
npm test -- -t "H40"
```

**Salida Observada:**
```text
 Test Files  7 passed | 65 skipped (72)
      Tests  19 passed | 438 skipped (457)
   Duration  11.36s (transform 5.31s, setup 16.74s, collect 27.61s, tests 2.29s, environment 80.58s, prepare 9.82s)
```

```bash
npm test -- -t "Aceptación de Asignación \(H40\)"
```

**Salida Observada:**
```text
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (18 tests | 11 skipped) 1395ms

 Test Files  1 passed | 71 skipped (72)
      Tests  7 passed | 450 skipped (457)
   Duration  9.96s (transform 5.89s, setup 14.48s, collect 25.85s, tests 1.40s, environment 71.61s, prepare 8.47s)
```

```bash
npm test -- -t "aceptarMision — Delegado de Cuadrilla \(H40\)"
```

**Salida Observada:**
```text
 ✓ src/services/__tests__/misionesService.test.ts (44 tests | 40 skipped) 16ms

 Test Files  1 passed | 71 skipped (72)
      Tests  4 passed | 453 skipped (457)
   Duration  10.03s (transform 4.82s, setup 14.95s, collect 24.51s, tests 16ms, environment 74.25s, prepare 8.91s)
```

### 5.2. Ejecución de Suites Completas Vinculadas a HU-40 y Suite Global

```bash
npx vitest run \
  'src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx' \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts \
  src/context/__tests__/NotificacionesTerrenoContext.test.tsx \
  src/context/__tests__/AuthContext.test.tsx \
  src/lib/socket/__tests__/socketClient.test.ts \
  src/services/__tests__/notificacionesService.test.ts \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx'
```

**Salida Observada:**
```text
 ✓ src/lib/socket/__tests__/socketClient.test.ts (5 tests) 15ms
 ✓ src/services/__tests__/notificacionesService.test.ts (10 tests) 23ms
 ✓ src/services/__tests__/misionesService.test.ts (44 tests) 74ms
 ✓ src/context/__tests__/AuthContext.test.tsx (10 tests) 95ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (20 tests) 207ms
 ✓ src/context/__tests__/NotificacionesTerrenoContext.test.tsx (8 tests) 175ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (16 tests) 1124ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (18 tests) 1416ms

 Test Files  8 passed (8)
      Tests  131 passed (131)
   Duration  4.51s (transform 3.08s, setup 1.91s, collect 7.10s, tests 3.13s, environment 7.76s, prepare 1.01s)
```

```bash
npm test
```

**Salida Observada:**
```text
 Test Files  72 passed (72)
      Tests  457 passed (457)
   Duration  15.43s (transform 8.38s, setup 19.42s, collect 36.79s, tests 38.18s, environment 90.61s, prepare 11.88s)
```

### 5.3. Verificación de Calidad Estática, Fuentes Locales, Tipos y Build de Producción

```bash
npx tsc --noEmit
npm run lint
npm run build
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n '[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]' src/ || echo "NO_EMOJIS_IN_SRC"
```

**Salidas Observadas:**
```text
npx tsc --noEmit -> exit code 0

npm run lint -> exit code 0 (0 errors, 0 warnings)

npm run build ->
▲ Next.js 16.3.4 (webpack)
- Environments: .env.local
✓ Running next.config.ts took 21ms
✓ Compiled successfully in 3.3s
✓ Finished TypeScript in 4.2s
✓ Generating static pages using 11 workers (8/8) in 616ms
Route (app): /, /_not-found, /cuadrilla/misiones, /cuadrilla/misiones/[id], /login, /manifest.webmanifest, /patrulla/misiones, /patrulla/misiones/[id], /perfil

OK: sin Google Fonts
NO_EMOJIS_IN_SRC
```

### 5.4. Verificación de Contrato OpenAPI Vivo frente a `src/types/api-generated.d.ts` (`BUG-H40-PWA-04`)

```bash
curl -s http://localhost:3001/openapi.json -o /tmp/openapi-check-h40.json && \
npx openapi-typescript /tmp/openapi-check-h40.json -o /tmp/api-generated-live-h40.d.ts >/dev/null 2>&1 && \
diff -u src/types/api-generated.d.ts /tmp/api-generated-live-h40.d.ts && echo "OPENAPI_EXACT_MATCH_EXIT_0"
```

**Resultado Observado en Re-Test:**
```text
OPENAPI_EXACT_MATCH_EXIT_0
```

Extracto verificado en `src/types/api-generated.d.ts` (`AceptarMisionResponse`):
```ts
cuadrillaId?: string | null;
...
cuadrilla?: {
    id: string;
    nombre: string;
    estado: string;
    delegacionId?: string | null;
} | null;
...
incidente: {
    id: string;
    codigo: string;
    estado: string;
    prioridad?: string;
};
```

### 5.5. Pruebas de Integración con cURL sobre `sgrai-api` (`:3001`) y PWA (`next start`)

#### Autenticación de `DELEGADO_CUADRILLA` (`andres.morales@valdivia.cl`) y Verificación RBAC
```bash
curl -s -X POST http://localhost:3001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"andres.morales@valdivia.cl","password":"Valdivia2026!"}'
```
**Respuesta Obtenida (`200 OK`, extracto de `usuario`):**
```json
{
  "id": "00000000-0000-4000-8000-000000000006",
  "rut": "16.789.012-3",
  "nombre": "Andrés Morales Ríos",
  "email": "andres.morales@valdivia.cl",
  "rolCodigo": "DELEGADO_CUADRILLA",
  "permisos": [
    "recursos:leer",
    "misiones:leer",
    "reportes:crear",
    "misiones:terreno:ejecutar"
  ],
  "unidadId": "c1e10000-0000-4000-8000-000000000005",
  "unidadNombre": "Cuadrilla EST Mitigación Costera Niebla",
  "unidadActiva": true
}
```

#### Verificación RBAC de Acuses en `sgrai-api` y Protección del Cliente PWA (`BUG-H40-PWA-02`)
```bash
curl -s -i -X PATCH "http://localhost:3001/api/terreno/notificaciones/notif-f4140000-0000-4000-8000-000000000001-1700000000000/estado" \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"estado":"RECIBIDA"}'
```
**Respuesta Obtenida (`403 Forbidden`, bloqueada por cliente PWA sin envío ni encolamiento):**
```http
HTTP/1.1 403 Forbidden
content-type: application/json

{"message":"Acceso denegado. Se requiere el permiso 'misiones:terreno:verificar' para gestionar notificaciones de terreno."}
```

#### Validación, RBAC y Conflictos en `POST /api/misiones/{id}/aceptar`
```bash
# 1. Sin cabecera Bearer (401)
curl -s -i -X POST http://localhost:3001/api/misiones/70000000-0000-4000-8000-000000000001/aceptar \
  -H "Content-Type: application/json" -d '{}'

# 2. UUID inválido (400)
curl -s -i -X POST http://localhost:3001/api/misiones/uuid-invalido/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 3. Latitud WGS84 fuera de rango (400)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{"latitud":999,"longitud":-73.245209}'

# 4. Misión inexistente (404)
curl -s -i -X POST http://localhost:3001/api/misiones/99999999-9999-4999-8999-999999999999/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 5. Delegado intentando aceptar misión de otra cuadrilla (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $DELEGADO_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 6. Patrulla verificadora intentando aceptar misión de cuadrilla (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $PATRULLA_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 7. Rol Call Center sin permiso de terreno (403)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $CALL_TOKEN" \
  -H "Content-Type: application/json" -d '{}'

# 8. Conflicto idempotente sobre misión ya EN_CURSO (409)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000002/aceptar \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"latitud":-39.819588,"longitud":-73.245209}'

# 9. Conflicto terminal sobre incidente ya RESUELTO (409)
curl -s -i -X POST http://localhost:3001/api/misiones/d1e10000-0000-4000-8000-000000000004/aceptar \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{}'
```

**Respuestas Obtenidas en Re-Test:**
```text
1. HTTP/1.1 401 Unauthorized -> {"message":"Se requiere cabecera de autenticación Authorization: Bearer <token>."}
2. HTTP/1.1 400 Bad Request -> {"message":"El identificador de la misión proporcionado no es un UUID válido.","errors":[{"campo":"id","mensaje":"El identificador de la misión debe ser un UUID válido."}]}
3. HTTP/1.1 400 Bad Request -> {"message":"Datos de entrada inválidos.","errors":[{"campo":"latitud","mensaje":"La latitud no puede ser mayor a 90."}]}
4. HTTP/1.1 404 Not Found -> {"message":"No se encontró ninguna misión con el identificador proporcionado."}
5. HTTP/1.1 403 Forbidden -> {"message":"No está autorizado para aceptar una misión asignada a otra cuadrilla operativa."}
6. HTTP/1.1 403 Forbidden -> {"message":"No cuenta con el permiso requerido: misiones:terreno:ejecutar"}
7. HTTP/1.1 403 Forbidden -> {"message":"No cuenta con el permiso requerido: misiones:terreno:ejecutar o misiones:terreno:verificar"}
8. HTTP/1.1 409 Conflict -> {"message":"La misión no puede ser aceptada porque su estado actual es 'EN_CURSO'. Solo se pueden aceptar misiones en estado 'DESPACHADA'."}
9. HTTP/1.1 409 Conflict -> {"message":"El incidente asociado no se encuentra en un estado válido para atención (estado actual: 'RESUELTO')."}
```

#### Protección Perimetral PWA (`next start` tras nuevo build)
```bash
curl -s -i http://localhost:3099/terreno/login | head -n 8
curl -s -i http://localhost:3099/terreno/cuadrilla/misiones/f4140000-0000-4000-8000-000000000001 | head -n 8
```

**Respuestas Obtenidas en Re-Test:**
```http
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding

HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fcuadrilla%2Fmisiones%2Ff4140000-0000-4000-8000-000000000001
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (CA) — HU-40 | Responsabilidad Arquitectónica | Casos Asociados | Dictamen de Auditoría |
|---|---|---|---|
| **CA-1:** La aplicación móvil de cuadrilla (`sgrai-pwa`) debe mostrar la pantalla de solicitud de misión con el detalle del incidente a atender. | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `MisionDetalleHeaderCard`) | `CP-H40-PWA-01`, `CP-H40-PWA-11`, `CP-H40-PWA-16` | **Cumplido** |
| **CA-2:** Debe proveer un botón principal y accesible `'Aceptar Asignación'`. | `sgrai-pwa` (`MisionDespachoActionsCard`, `.actionPrimaryButton`) | `CP-H40-PWA-01`, `CP-H40-PWA-02`, `CP-H40-PWA-12` | **Cumplido** (`56px`, `border-radius: 0px`) |
| **CA-3:** Al presionar `'Aceptar Asignación'`, la PWA debe llamar al endpoint `POST /api/misiones/{id}/aceptar`. | `sgrai-pwa` (`misionesService.aceptarMision`, `useConnectivity`) | `CP-H40-PWA-03`, `CP-H40-PWA-05`, `CP-H40-PWA-06`, `CP-H40-PWA-07`, `BUG-H40-PWA-04` | **Cumplido en Re-Test** (`BUG-H40-PWA-04` cerrado; OpenAPI exacto) |
| **CA-4:** La API debe ejecutar transacción atómica (`DESPACHADA` a `EN_CURSO`, `fecha_inicio`, `cuadrilla = EN_MISION`, `incidente = EN_ATENCION`, hito `'Asignación Aceptada por Cuadrilla'`). | `sgrai-api` (transacción) y `sgrai-pwa` (persistencia y mapeo) | `CP-H40-PWA-03`, `CP-H40-PWA-04`, `CP-H40-PWA-08`, `BUG-H40-PWA-03` | **Cumplido en Re-Test** (`BUG-H40-PWA-03` cerrado) |
| **CA-5:** El sistema debe emitir notificación WebSocket `incidente:actualizado` y `mision:actualizada` al Centro de Mando. | `sgrai-api` (emisión) / `sgrai-web` (Kanban) / `sgrai-pwa` (`NotificacionesTerrenoContext`, `useTerrenoSocket`) | `CP-H40-PWA-16`, `BUG-H40-PWA-01`, `BUG-H40-PWA-02` | **Cumplido en Cliente PWA en Re-Test** (`BUG-H40-PWA-01` y `02` cerrados) |
| **CA-6:** La PWA debe cambiar a la pantalla de misión activa en terreno habilitando el registro de llegada y reportes. | `sgrai-pwa` (`CuadrillaMisionDetailPage`, `MisionEstadoActivoCard`, `CierreMisionCuadrillaCard`, `CargaEvidenciaCard`) | `CP-H40-PWA-04`, `CP-H40-PWA-06`, `CP-H40-PWA-08`, `BUG-H40-PWA-03` | **Parcial / Dependiente de H42** (transiciona a `Faena en Curso` habilitando evidencia H43 e informe de cierre H68; registro de llegada pertenece a rama independiente HU-42) |
| **CA-7:** El endpoint debe requerir el permiso RBAC `misiones:terreno:ejecutar`. | `sgrai-api` (guard RBAC) y `sgrai-pwa` (`tienePermiso('misiones:terreno:ejecutar')`) | `CP-H40-PWA-02`, `CP-H40-PWA-09`, `CP-H40-PWA-10` | **Cumplido** |

---

## 7. Dictamen Final de Auditoría (Re-Test)

De acuerdo con la evidencia técnica recopilada tras el Re-Test sobre la rama `feature/h40-cuadrilla-aceptar-asignacion` (`05/12/2026 20:31 -03:00`), la totalidad de los **4 defectos detectados** (`BUG-H40-PWA-01`, `BUG-H40-PWA-02`, `BUG-H40-PWA-03` y `BUG-H40-PWA-04`) han sido resueltos y validados, alcanzando `20/20` casos aprobados en la matriz consolidada (`72/72` archivos y `457/457` pruebas Vitest en verde, `0` errores/advertencias ESLint, `0` errores TypeScript, build productivo exitoso y contrato OpenAPI sincronizado 1:1 con `sgrai-api`).

**Dictamen:** **APROBADO EN RE-TEST — Rama certificada para integración (`merge`) hacia `develop`.**
