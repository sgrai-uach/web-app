# Auditoría Técnica y Matriz de Casos de Prueba — HU-[75]: Cerrar Operativo de Recuperación (Cliente Terreno `sgrai-pwa`)

**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/H75-cerrar-operativo-recuperacion`  
**Historia de Usuario:** HU-[75] — *"Como Encargado Quiero decretar la conclusión formal de un operativo de recuperación una vez entregadas las ayudas o rehabilitado el sector. Para cerrar el evento en el sistema, liberar los recursos y devolver al inventario los insumos remanentes no consumidos."*  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** Liderazgo de Aseguramiento de Calidad (QA Lead)  
**Fecha y Hora de Auditoría Inicial:** `30/11/2026 13:15 -03:00`  
**Fecha y Hora de Re-Test:** `(Pendiente)`  
**Entorno de Ejecución:** Linux, Node.js, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript 5, Vitest v3.2.7, React Testing Library, ESLint 9  
**Dictamen de Auditoría Inicial:** **RECHAZADO — CAMBIOS SOLICITADOS (`6` defectos abiertos: `1` Crítico, `3` Altos, `2` Medios; `14` casos aprobados de `20`)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación de responsabilidades de SGRAI, la acción **'Declarar Concluido'** del rol `ENCARGADO`, el modal de cierre formal en Centro de Mando, la transacción atómica `POST /api/eventos-atp/recuperacion/[id]/cerrar` (actualización de `recuperacion.estado = 'COMPLETADA'`, reintegro atómico de `recurso.cantidad_en_uso` y transición de patrullas a `DISPONIBLE`) y la emisión WebSocket hacia las salas `encargado` y `mapa` residen en `sgrai-web` y `sgrai-api`.

En el cliente móvil de terreno `sgrai-pwa` (restringido exclusivamente a `PATRULLA_VERIFICADORA` y `DELEGADO_CUADRILLA`), la rama `feature/H75-cerrar-operativo-recuperacion` implementa la contraparte operativa de campo para misiones de tipo `RECUPERACION`:

- Preservación de `tipoMision` y `fechaCierre` en `MisionLocal`, `sincronizarMisiones` y `obtenerDetalleMision`.
- Identificación visual con el chip `Recuperación operativa` en `MisionCard` y exclusión de formularios de triage de incidentes (`tipología`, `prioridad` y `reporte de verificación`) en `PatrullaMisionDetailPage`.
- Aceptación de misiones `RECUPERACION` (`POST /api/misiones/{id}/aceptar`) manteniendo estado de patrulla `EN_RECUPERACION` y textos específicos de recuperación.
- Formulario de cierre en terreno (`RecuperacionReporteCierreCard` + `ModalConfirmacionCierreRecuperacion` + `reporteRecuperacionService.ts`) para informar al Centro de Mando el resumen de cierre y consumo de insumos asignados vía `POST /api/misiones/{id}/reportar-cierre-recuperacion`, con respaldo Offline-First (`REPORTAR_CIERRE_RECUPERACION`).
- Actualización reactiva en `PatrullaMisionesPage`, `PatrullaMisionDetailPage`, `TerrenoResumenOperativo` y `TerrenoSiguienteMision` frente a `sgrai:mision-sincronizada`, reflejando el estado `COMPLETADA` y disponibilidad de la patrulla tras el decreto formal de cierre.

---

## 1. Resumen Ejecutivo

La auditoría forense de los `23` archivos modificados en la rama `feature/H75-cerrar-operativo-recuperacion` confirma una separación de roles correcta (sin vistas administrativas de `ENCARGADO` en `sgrai-pwa`), compilación limpia de TypeScript (`tsc --noEmit`), build productivo de Next.js exitoso (`npm run build`), ausencia total de emojis en componentes UI y cero errores de ESLint.

Sin embargo, la rama **no cumple los criterios de salida para integración en `develop`** debido a `6` defectos reales verificados (`1` Crítico, `3` Altos y `2` Medios): la suite de pruebas automatizadas falla (`npm test` finaliza con exit code `1` por desactualización de `PatrullaRecuperacion.test.tsx`), el servicio crítico `reporteRecuperacionService.ts` carece completamente de pruebas unitarias y de validación Zod previa al encolado en IndexedDB, existe una brecha de control RBAC en `PatrullaMisionDetailPage` al omitir `tienePermisoCrearReporte`, se detectaron fallas severas de consistencia Offline-First (sobrescritura destructiva del reporte pendiente en `obtenerDetalleMision`, corrupción de estado ICS al aceptar `RECUPERACION` offline y reconciliación incompleta en `useConnectivity.ts`), existe una condición de carrera en eventos tiempo real que genera doble recarga/doble toast sumada a la falta de escucha de `recuperacion:actualizada`, `api-generated.d.ts` fue parcheado manualmente omitiendo el campo `recuperacion` en `GET /api/misiones/{id}`, y la documentación H75 (manual de usuario y contrato de terreno) quedó obsoleta tras incorporar el formulario interactivo de cierre en terreno.

| Indicador / Verificación | Resultado Auditoría Inicial (`30/11/2026`) | Observación Técnica |
|---|---|---|
| Total de casos en matriz (HU-75 PWA) | `20` casos | `6` defectos `ABIERTO` + `14` casos base `APROBADO` |
| Tasa de aprobación (% Pass) | `70.0%` (`14 / 20`) | Bloqueada para integración por defecto crítico y defectos altos |
| Defectos abiertos por severidad | `1` Crítica, `3` Alta, `2` Media | `BUG-H75-PWA-01` a `BUG-H75-PWA-06` |
| Suite automatizada completa (`npm test`) | **FALLIDO** (`1` archivo fallido / `52` aprobados; `240 / 241` tests) | Falla `PatrullaRecuperacion.test.tsx:125` (`recuperacion-en-curso-resumen`) |
| Subconjunto H75 (`6` archivos de prueba) | **FALLIDO** (`5 / 6` archivos; `30 / 31` tests en `3.03s`) | Ausencia de suite para `reporteRecuperacionService.ts` y caso outbox en `useConnectivity.test.ts` |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias, exit `0`) | Cumplimiento limpio en toda la base de código |
| Comprobación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, exit `0`) | Depende de casts manuales en `misionesService.ts` por contrato incompleto |
| Build de producción (`npm run build`) | **APROBADO** (exit `0`, compilación `4.8s`, TS `4.4s`, `8/8` páginas) | Empaquetado Webpack Next.js 16.3.4 sin errores |
| Prohibición de emojis en archivos H75 (`src/`) | **APROBADO** (`0` coincidencias) | Uso exclusivo de iconografía `lucide-react` |

---

## 2. Registro Técnico de Defectos

### `BUG-H75-PWA-01` — Fallo de la suite automatizada (`PatrullaRecuperacion.test.tsx`) por `data-testid` obsoleto y ausencia de pruebas unitarias para `reporteRecuperacionService.ts`, `ModalConfirmacionCierreRecuperacion.tsx` y flujo `REPORTAR_CIERRE_RECUPERACION` en `useConnectivity.ts`

- **Severidad:** Crítica (Bloqueante de CI / Integración)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx` (línea 125)
  - `src/services/reporteRecuperacionService.ts` (líneas 1–181; sin archivo `src/services/__tests__/reporteRecuperacionService.test.ts`)
  - `src/hooks/useConnectivity.ts` (líneas 203–222) y `src/hooks/__tests__/useConnectivity.test.ts`
  - `src/components/misiones/ModalConfirmacionCierreRecuperacion.tsx` (líneas 1–74)
- **Descripción Técnica:**
  1. En el commit `feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts`, `RecuperacionMisionEstadoCard.tsx` dejó de renderizar la tarjeta pasiva con `data-testid="recuperacion-en-curso-resumen"` y pasó a montar `RecuperacionReporteCierreCard` (`data-testid="recuperacion-reporte-cierre-card"`). Sin embargo, `PatrullaRecuperacion.test.tsx:125` sigue consultando `screen.getByTestId('recuperacion-en-curso-resumen')`, rompiendo `npm test` (`1 failed | 52 passed (53)`).
  2. El servicio `src/services/reporteRecuperacionService.ts` (encargado de validaciones, captura GPS, envío HTTP y encolado Offline-First en IndexedDB) fue incorporado sin su correspondiente archivo de pruebas unitarias, y el nuevo caso `accion.tipo === 'REPORTAR_CIERRE_RECUPERACION'` en `src/hooks/useConnectivity.ts` tampoco cuenta con cobertura en `useConnectivity.test.ts`.
- **Comportamiento Esperado:** `npm test` debe concluir con `100%` de suites en verde (`exit code 0`), y tanto `reporteRecuperacionService.ts` como `ModalConfirmacionCierreRecuperacion.tsx` y la sincronización de `REPORTAR_CIERRE_RECUPERACION` deben contar con pruebas unitarias cubriendo caminos felices, errores `4xx`, modo offline y casos de borde.

---

### `BUG-H75-PWA-02` — Ausencia de control RBAC (`reportes:crear`) en `PatrullaMisionDetailPage` para cierre de recuperación, omisión de validación Zod/stock antes de encolar en IndexedDB y desfase reactivo en inputs de consumo

- **Severidad:** Alta (Seguridad RBAC / Integridad de Inventario / Validación Offline)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 457–470 vs. líneas 257–259 y 621)
  - `src/services/reporteRecuperacionService.ts` (líneas 48–70 y 159–164)
  - `src/components/misiones/RecuperacionReporteCierreCard.tsx` (líneas 57–65 y 262–281)
- **Descripción Técnica:**
  1. **Brecha RBAC en vista de detalle:** En `page.tsx:463-467`, `RecuperacionMisionEstadoCard` recibe `deshabilitado={esSoloLectura}` sin comprobar `!tienePermisoCrearReporte` (a diferencia de `EvaluacionReporteCierreCard` en línea 621: `deshabilitado={esSoloLectura || !tienePermisoCrearReporte}`) ni verificar `tieneUnidadAsignada` antes de exponer la sección interactiva (a diferencia de línea 259). Un usuario sin permiso de reporte puede completar y enviar/encolar el cierre desde cliente.
  2. **Ausencia de validación Zod antes de persistir en `outbox`:** `reporteRecuperacionService.ts` únicamente valida `resumenLimpio.length < 10`. No emplea un esquema Zod para validar `resumenCierre.length <= 2000`, formato UUID de `recursoId`, `cantidadConsumida` como entero no negativo (`>= 0`) ni la restricción de negocio `cantidadConsumida <= cantidadAsignada` respecto a `misionBase.datosAdicionales.recuperacion.recursos`. Un payload malformado o fuera de rango puede persistirse en IndexedDB y generar inconsistencias o bloqueos en el reintegro de inventario.
  3. **Estado inicial estático y ergonomía en input numérico:** En `RecuperacionReporteCierreCard.tsx:57-65`, `consumosPorRecurso` solo se inicializa en el primer render mediante `useState`, por lo que si `misionActual` cambia de misión o recibe asignaciones actualizadas vía WebSocket (`cantidadAsignada` menor a la previa), los valores en estado quedan desfasados. Además, en `onChange` (líneas 269–278), vaciar el campo (`""`) fuerza inmediatamente `0`, dificultando la edición táctil con teclado móvil.
- **Comportamiento Esperado:** Restringir la edición/envío en `PatrullaMisionDetailPage` con `deshabilitado={esSoloLectura || !tienePermisoCrearReporte}`, crear un esquema Zod en `src/lib/validations/reporteRecuperacion.ts` invocado antes del envío/encolado en `reporteRecuperacionService.ts` (validando límites de texto, enteros no negativos y tope contra `cantidadAsignada`), y sincronizar el estado de insumos con `misionActual.id`/`recursos` permitiendo edición vacía controlada antes de confirmar.

---

### `BUG-H75-PWA-03` — Sobrescritura destructiva del reporte offline en `obtenerDetalleMision`, corrupción de estado ICS (`EN_VERIFICACION`/`VERIFICANDO`) al aceptar `RECUPERACION` sin conexión y reconciliación incompleta en `useConnectivity.ts` / `ConnectionStatusBadge`

- **Severidad:** Alta (Consistencia Offline-First en IndexedDB y Reglas ICS)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/services/misionesService.ts` (líneas 327–329, 430–434, 486–490, 681–695)
  - `src/hooks/useConnectivity.ts` (líneas 203–222)
  - `src/services/offlineQueue.ts` (líneas 15–36)
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 416–424, 466)
- **Descripción Técnica:**
  1. **Pérdida del reporte offline en `obtenerDetalleMision`:** Cuando una patrulla envía el reporte de cierre de recuperación sin conexión, `reporteRecuperacionService.ts:172-173` guarda la misión en IndexedDB con `estado: 'EN_CURSO'`, `sincronizacionPendiente: true` y `datosAdicionales.recuperacion.reportePatrulla`. Si antes de vaciarse el `outbox` se ejecuta `obtenerDetalleMision(id)`, la condición `mantenerOptimista` (`misionesService.ts:327-329`) evalúa `d.estado === 'DESPACHADA'`, resultando `false`. Con ello, las líneas 430–434 sobrescriben `datosAdicionales.recuperacion` con la versión remota (`reportePatrulla: null`) y limpian `sincronizacionPendiente: false`, haciendo desaparecer el reporte pendiente de la UI y habilitando envíos duplicados. Adicionalmente, `recuperacion` no está respaldado en `CLAVES_EVALUACION_CACHEABLES` (`offlineQueue.ts:15-36`).
  2. **Estado ICS erróneo al aceptar `RECUPERACION` offline:** En `misionesService.ts:688-693`, la rama optimista offline de `aceptarMisionPatrulla` omite la discriminación por `tipoMision === 'RECUPERACION'` (sí implementada en las ramas online y `409`), asignando `estadoPatrulla: 'EN_VERIFICACION'` y `estadoIncidente: 'VERIFICANDO'` a una misión de recuperación que no tiene incidente asociado.
  3. **Reconciliación incompleta en `useConnectivity.ts`:** En el bloque `REPORTAR_CIERRE_RECUPERACION` (`useConnectivity.ts:203-222`), si la API responde `200 OK`, no se actualiza `reportePatrulla` con el objeto devuelto por el servidor (`reportadoPor` queda `null`); y si la API responde un error terminal (`400`/`403`/`404`/`409`/`422`), la acción se elimina del `outbox` y se apaga `sincronizacionPendiente` **sin refrescar `obtenerDetalleMision(misionId)` ni limpiar el `reportePatrulla` optimista**, dejando a la patrulla viendo falsamente `"Pendiente de confirmación"` sobre un reporte rechazado.
  4. **Desfase de `ConnectionStatusBadge` y copy erróneo:** En `page.tsx:466`, `onReporteEnviado` no invoca `void actualizarPendientes()`, por lo que `ConnectionStatusBadge` no refleja inmediatamente la tarea encolada hasta el polling de 15s. Además, el banner de línea 419 muestra el mensaje fijo *"La aceptación fue guardada en la cola local..."* incluso cuando lo pendiente de sincronizar es el reporte de cierre de recuperación.
- **Comportamiento Esperado:** Preservar `reportePatrulla` optimista en `obtenerDetalleMision` mientras exista `sincronizacionPendiente` y el servidor aún reporte `reportePatrulla == null`; usar `estadoPatrulla: 'EN_RECUPERACION'` (sin `estadoIncidente`) en la aceptación offline de `RECUPERACION`; actualizar o reconciliar con `obtenerDetalleMision` en `useConnectivity.ts` según éxito/rechazo; llamar `actualizarPendientes()` en `onReporteEnviado` y diferenciar el mensaje del banner offline.

---

### `BUG-H75-PWA-04` — Falta de suscripción al evento WebSocket `recuperacion:actualizada` en `useTerrenoSocket.ts` y condición de carrera con doble `GET` / doble toast o falso positivo en `PatrullaMisionDetailPage`

- **Severidad:** Alta (Tiempo Real WebSocket / Concurrencia y UX de Notificaciones)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/hooks/useTerrenoSocket.ts` (líneas 78–97)
  - `src/app/(terreno)/patrulla/misiones/[id]/page.tsx` (líneas 127–157)
- **Descripción Técnica:**
  1. `useTerrenoSocket.ts` no se suscribe al evento `recuperacion:actualizada` (CA-4 de HU-75). Aunque el cierre formal del Encargado emite `mision:actualizada` y `patrulla:actualizada` a la sala de la patrulla, cualquier emisión de `recuperacion:actualizada` dirigida a la unidad es ignorada por el cliente.
  2. En `page.tsx:131-150`, `handleMisionSincronizada` no filtra `event.detail` por `misionId` ni posee bloqueo contra ejecuciones concurrentes. Cuando el Centro de Mando cierra el operativo, `sgrai-api` emite de forma consecutiva `mision:actualizada` y `patrulla:actualizada` (y potencialmente `patrulla:liberada`); ambos eventos disparan `sgrai:mision-sincronizada` antes de que React complete el primer re-render, provocando que ambas invocaciones lean `estadoAnterior === 'EN_CURSO'`, ejecuten dos llamadas concurrentes a `GET /api/misiones/{id}` y muestren dos notificaciones *toast* consecutivas `"Misión completada"`.
  3. Si `sgrai:mision-sincronizada` (por ejemplo vía `visibilitychange`) se dispara mientras `mision` aún es `null` durante la carga inicial de una misión histórica ya `COMPLETADA`, `estadoAnterior === ''` cumple `pasoAFinalizada = true` y dispara un *toast* falso positivo anunciando una conclusión reciente.
- **Comportamiento Esperado:** Suscribir y limpiar `socket.on('recuperacion:actualizada', manejarSincronizacionMision)` en `useTerrenoSocket.ts`; utilizar una referencia (`useRef`) para rastrear el último estado conocido y evitar solicitudes/toasts duplicados, exigiendo `estadoAnterior !== ''` para disparar el toast de transición y filtrando por `misionId` cuando `event.detail` lo incluya.

---

### `BUG-H75-PWA-05` — Contrato OpenAPI `api-generated.d.ts` editado manualmente e incompleto (ausencia de `recuperacion` en `GET /api/misiones/{id}` y de `fechaCierre` en listado) con tipos de request/response duplicados manualmente

- **Severidad:** Media (Contrato OpenAPI y Tipado Estricto)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `src/types/api-generated.d.ts` (líneas 3500–3700 y 4076–4150)
  - `src/services/misionesService.ts` (líneas 266, 276–279, 430–431)
  - `src/types/offline.ts` (líneas 20–46)
  - `src/services/reporteRecuperacionService.ts` (líneas 17–24)
- **Descripción Técnica:**
  1. El diff de `src/types/api-generated.d.ts` evidencia un parche manual puntual únicamente sobre `POST /api/misiones/{id}/reportar-cierre-recuperacion` (sin comentarios OpenAPI/JSDoc generados por `openapi-typescript`), sin regenerar el contrato completo desde `sgrai-api` (`npm run api:generate`).
  2. Debido a ello, el tipo de respuesta de `GET /api/misiones/{id}` no declara la propiedad `recuperacion` y `GET /api/misiones` no declara `fechaCierre`, obligando a casts inseguros en `misionesService.ts` (`(d as { recuperacion?: unknown }).recuperacion` y `(item as Record<string, unknown>).fechaCierre`).
  3. Las interfaces `ReportePatrullaRecuperacionLocal`, `RecursoRecuperacionMisionItem`, `RecuperacionMisionDetalleLocal` y `ReportarCierreRecuperacionInput` fueron escritas a mano en lugar de derivarse de `paths['/api/misiones/{id}/reportar-cierre-recuperacion']` y `paths['/api/misiones/{id}']`.
- **Comportamiento Esperado:** Regenerar `src/types/api-generated.d.ts` desde el esquema OpenAPI vigente de `sgrai-api` mediante `npm run api:generate`, eliminar los casts forzados en `misionesService.ts` y derivar los tipos de request/response de cierre de recuperación directamente desde `paths[...]` en `api-generated.d.ts`.

---

### `BUG-H75-PWA-06` — Desactualización crítica del manual H75 y contrato de terreno respecto al flujo de cierre en terreno, uso de token CSS inexistente `--color-border` y clases CSS huérfanas

- **Severidad:** Media (Documentación Operativa y Sistema de Diseño CSS)
- **Estado:** `ABIERTO`
- **Archivos afectados:**
  - `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` (líneas 17–46)
  - `docs/api/contratos-terreno.md` (sección 2 y línea 5)
  - `src/components/misiones/RecuperacionReporteCierreCard.module.css` (líneas 6, 16, 53)
  - `src/components/misiones/RecuperacionMisionEstadoCard.module.css` (líneas 7–24)
- **Descripción Técnica:**
  1. `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` describe la tarjeta pasiva anterior (*"Operativo de recuperación en ejecución"*) eliminada en el penúltimo commit, omitiendo por completo el formulario interactivo *"Cierre de Operativo en Terreno"*, el registro de insumos consumidos/remanentes, el modal *"Confirmar envío de reporte de cierre"*, la cola offline `REPORTAR_CIERRE_RECUPERACION` y la captura GPS asociada a dicho envío.
  2. `docs/api/contratos-terreno.md` no documenta el endpoint `POST /api/misiones/{id}/reportar-cierre-recuperacion` (request body, response `200`, reglas de validación, códigos de error `400`/`401`/`403`/`404`/`409` y cola offline `REPORTAR_CIERRE_RECUPERACION`), y mantiene en línea 5 un enlace absoluto local del desarrollador (`file:///home/zetastormy/...`).
  3. `RecuperacionReporteCierreCard.module.css` referencia la variable inexistente `var(--color-border, #dfe3e8)` en lugar del token oficial `var(--border-color-neutral, #DFE3E8)` definido en `src/styles/tokens.css:102`, y omite `border-radius: var(--radius-none, 0px)` explícito en sus contenedores. Además, `RecuperacionMisionEstadoCard.module.css` conserva las clases sin uso `.infoBox` e `.infoIcon` (líneas 7–24).
- **Comportamiento Esperado:** Actualizar `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md` y `docs/api/contratos-terreno.md` al flujo real vigente (incluyendo ruta relativa en línea 5), migrar `--color-border` a `--border-color-neutral`, declarar `--radius-none` explícitamente y eliminar las clases CSS huérfanas.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H75-PWA-01 | Ejecución de suite `PatrullaRecuperacion.test.tsx` y cobertura unitaria de `reporteRecuperacionService.ts` / `useConnectivity.ts` | Funcional / Unitaria / Regresión | Integración / Unitaria | Crítica | Rama `feature/H75-cerrar-operativo-recuperacion` con `RecuperacionMisionEstadoCard` refactorizado | Comandos `npm test` y verificación de archivos en `src/services/__tests__/` y `src/hooks/__tests__/` | 100% de pruebas en verde (`exit code 0`) y pruebas unitarias dedicadas para `reporteRecuperacionService.ts`, `ModalConfirmacionCierreRecuperacion.tsx` y `REPORTAR_CIERRE_RECUPERACION` en `useConnectivity` | `npm test` falla (`exit 1`, `1 failed / 52 passed`, `240/241` tests): `PatrullaRecuperacion.test.tsx:125` no encuentra `recuperacion-en-curso-resumen`; `reporteRecuperacionService.test.ts` no existe | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-02 | Validación RBAC (`reportes:crear`) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos | Seguridad / RBAC / Validación | Integración / Unitaria | Alta | Operador patrulla autenticado sin permiso `reportes:crear` o envío con `consumos` inválidos (`<0`, `>cantidadAsignada`, texto `>2000`) | Inspección de `page.tsx:457-470`, `reporteRecuperacionService.ts:48-70` y `RecuperacionReporteCierreCard.tsx:57-65,269-279` | Formulario bloqueado sin `reportes:crear`; payload validado con Zod antes de encolar en `outbox` rechazando cantidades fuera de `[0, cantidadAsignada]`; inputs sincronizados ante cambios de misión | `RecuperacionMisionEstadoCard` no valida `!tienePermisoCrearReporte`; `reporteRecuperacionService.ts` carece de Zod y acepta consumos negativos o superiores al asignado; `useState` no resincroniza `recursos` | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-03 | Integridad Offline-First en `obtenerDetalleMision`, aceptación offline de `RECUPERACION`, reconciliación en `useConnectivity` y `ConnectionStatusBadge` | Offline-First / Resiliencia / ICS | Integración | Alta | Dispositivo sin cobertura celular (`navigator.onLine = false`) ejecutando aceptación o reporte de cierre de recuperación | Flujo `reportarCierreRecuperacionTerreno` -> `obtenerDetalleMision` -> reconexión en `useConnectivity`; flujo `aceptarMisionPatrulla` offline con `tipoMision: 'RECUPERACION'` | Reporte offline preservado ante `GET /api/misiones/{id}`; aceptación offline fija `EN_RECUPERACION` sin `estadoIncidente`; `useConnectivity` sincroniza `reportadoPor` o revierte ante `4xx`; `ConnectionStatusBadge` actualiza pendientes al instante | `obtenerDetalleMision` sobrescribe `reportePatrulla` optimista con `null`; aceptación offline fija `EN_VERIFICACION`/`VERIFICANDO`; `useConnectivity` no refresca ante rechazo `4xx`; `onReporteEnviado` omite `actualizarPendientes()` | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-04 | Escucha WebSocket de `recuperacion:actualizada` en `useTerrenoSocket.ts` y control de concurrencia / falsos positivos de toast en `PatrullaDetailPage` | Tiempo Real / Concurrencia | Integración | Alta | Patrulla suscrita a `patrulla:{id}` viendo detalle de misión `RECUPERACION` al recibir eventos simultáneos de cierre | Inspección de `useTerrenoSocket.ts:78-97` y disparo consecutivo de `mision:actualizada` + `patrulla:actualizada` o carga inicial de misión `COMPLETADA` | Suscripción activa a `recuperacion:actualizada`; filtrado por `misionId`; una sola recarga y un único toast al transicionar de `EN_CURSO` a `COMPLETADA`; cero toasts al abrir historial cerrado | `useTerrenoSocket.ts` omite `recuperacion:actualizada`; `handleMisionSincronizada` carece de filtro y guard de concurrencia produciendo doble `GET` / doble toast y falso positivo cuando `mision === null` | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-05 | Sincronización íntegra del contrato `api-generated.d.ts` con OpenAPI de `sgrai-api` y derivación de tipos en servicios/offline | Contrato / Tipado | Estática / Integración | Media | Contrato `src/types/api-generated.d.ts` frente a campos consumidos en `misionesService.ts` y `reporteRecuperacionService.ts` | Inspección de `git diff develop...HEAD -- src/types/api-generated.d.ts`, `misionesService.ts:266,430-431` y `offline.ts:20-46` | `api-generated.d.ts` regenerado con `npm run api:generate` incluyendo `recuperacion` en `GET /api/misiones/{id}` y `fechaCierre` en listado; cero casts forzados y tipos derivados desde `paths[...]` | Parche manual incompleto solo en `/reportar-cierre-recuperacion`; `GET /api/misiones/{id}` omite `recuperacion`, forzando casts `(d as { recuperacion?: unknown })` e interfaces manuales en `offline.ts` | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H75-PWA-06 | Alineación documental de manual H75 / `contratos-terreno.md` con flujo real y cumplimiento de tokens CSS (`--border-color-neutral`, `--radius-none`) | Documentación / UI CSS | Documentación / Estática | Media | Archivos `docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md`, `docs/api/contratos-terreno.md` y módulos CSS de `Recuperacion*` | Revisión de secciones del manual, tabla de endpoints en `contratos-terreno.md` y `src/styles/tokens.css` | Manual describe formulario de cierre en terreno, consumos, modal, outbox y GPS; contrato documenta `POST /api/misiones/{id}/reportar-cierre-recuperacion`; CSS usa `--border-color-neutral` y sin clases muertas | Manual describe tarjeta pasiva obsoleta y omite cierre en terreno/offline/GPS; contrato omite el nuevo endpoint y tiene ruta absoluta en línea 5; CSS usa `--color-border` inexistente y deja `.infoBox`/`.infoIcon` sin uso | ABIERTO | 30/11/2026 13:15 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| CP-H75-PWA-01 | Preservación de `tipoMision` y `fechaCierre` en `MisionLocal`, `sincronizarMisiones` y `obtenerDetalleMision` | Funcional / Unitaria | Unitaria | Alta | `misionesService.ts` consumiendo respuestas de `GET /api/misiones` y `GET /api/misiones/{id}` | Respuestas mock con `tipoMision: 'RECUPERACION'` y `fechaCierre: '2026-11-20T16:30:00Z'` | `MisionLocal` persiste `tipoMision`, `fechaCierre` y `datosAdicionales.tipoMision` en IndexedDB sin truncar valores | Verificado en `misionesService.ts:255,265-267,471,485` y suite `misionesService.test.ts` (`14/14` aprobadas en `17ms`) | APROBADO | 30/11/2026 13:15 | N/A | feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75) |
| CP-H75-PWA-02 | Aceptación online de misión `RECUPERACION` manteniendo `estadoPatrulla = 'EN_RECUPERACION'` sin forzar `estadoIncidente` | Funcional / ICS | Unitaria | Alta | Misión `RECUPERACION` en estado `DESPACHADA` sin incidente asociado (`incidenteId: ''`) y conexión activa | `POST /api/misiones/mis-rec-01/aceptar` con `incidente: null`, `patrulla.estado: 'EN_RECUPERACION'`, HTTP `200` | `resultado.mision.estado === 'EN_CURSO'`, `estadoPatrulla === 'EN_RECUPERACION'` y `estadoIncidente === undefined` | `misionesService.test.ts` (`14/14` aprobadas en `17ms`) verifica transición ICS exacta para `RECUPERACION` | APROBADO | 30/11/2026 13:15 | N/A | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-03 | Renderizado de chip `'Recuperación operativa'` y actualización automática al recibir `sgrai:mision-sincronizada` en bandeja de patrulla | Funcional / Tiempo Real | Componentes | Alta | `PatrullaMisionesPage` montado con `useAuth` patrulla activa y `sincronizarMisiones` mockeado | Misión `MIS-REC-001` (`RECUPERACION`, `EN_CURSO` -> `COMPLETADA`) + `CustomEvent('sgrai:mision-sincronizada')` | Muestra chip `Recuperación operativa` en `MisionCard` y actualiza estado a `Finalizada` al recibir evento de sincronización | `PatrullaMisionesPage.test.tsx` aprueba `4/4` casos en `255ms` validando chip y transición a `Finalizada` | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-04 | Aceptación de misión `RECUPERACION` desde detalle mostrando textos operativos de recuperación y vista `'En Trayecto / Recuperación'` | Funcional / UI | Componentes | Alta | `PatrullaMisionDetailPage` con misión `RECUPERACION` en estado `DESPACHADA` y permiso `misiones:terreno:verificar` | Clic en botón `Aceptar Misión` con mock `aceptarMisionPatrulla` devolviendo `EN_CURSO` y `EN_RECUPERACION` | Despliega descripción específica de recuperación antes de aceptar y transiciona a `'En Trayecto / Recuperación'` con patrulla `'En recuperación'` | `PatrullaDetailPage.test.tsx` aprueba `8/8` casos en `424ms`, incluyendo flujo de aceptación `RECUPERACION` | APROBADO | 30/11/2026 13:15 | N/A | fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa |
| CP-H75-PWA-05 | Renderizado de `RecuperacionMisionEstadoCard` en estado `EN_CURSO` exponiendo el formulario de cierre en terreno | UI / Componentes | Componentes | Alta | Misión `RECUPERACION` en estado `EN_CURSO` pasada a `RecuperacionMisionEstadoCard` | Prop `mision` (`MIS-REC-101`, `estado: 'EN_CURSO'`, `tipoMision: 'RECUPERACION'`) | Renderiza `recuperacion-reporte-cierre-card`, título `'Cierre de Operativo en Terreno'`, chip `'En ejecución'` y botón `'Enviar Reporte de Cierre'` | `RecuperacionMisionEstadoCard.test.tsx` aprueba caso 1/2 (`2/2` en `172ms`) | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts |
| CP-H75-PWA-06 | Renderizado de `RecuperacionMisionEstadoCard` en estado `COMPLETADA` confirmando cierre formal, fecha de cierre y disponibilidad | UI / Componentes | Componentes | Alta | Misión `RECUPERACION` en estado `COMPLETADA` con `fechaCierre` informada | Prop `mision` (`estado: 'COMPLETADA'`, `fechaCierre: '2026-11-20T16:30:00Z'`) | Muestra `recuperacion-concluida-resumen`, chip `'Finalizada'`, `'Disponible para nueva asignación'`, fecha de cierre formateada y banner de confirmación | `RecuperacionMisionEstadoCard.test.tsx` aprueba caso 2/2 (`2/2` en `172ms`) | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-07 | Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío con Toast | Funcional / UI | Componentes | Alta | `RecuperacionReporteCierreCard` montado con `Frazadas Térmicas` (`cantidadAsignada: 10`) y `reportePatrulla: null` | Intento vacío -> resumen válido (49 chars) + consumo `7` -> confirmación en `ModalConfirmacionCierreRecuperacion` | Rechaza resumen `<10` chars; abre modal resumiendo `7 de 10 un.` y `3 un.` remanente; envía payload esperado, dispara `showSuccess` e invoca `onReporteEnviado` | `RecuperacionReporteCierreCard.test.tsx` aprueba caso 1/2 (`2/2` en `264ms`) | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts |
| CP-H75-PWA-08 | Visualización de resumen `'Pendiente de confirmación'` con desglose de consumido y devolución cuando ya existe `reportePatrulla` | Funcional / UI | Componentes | Media | `RecuperacionReporteCierreCard` montado con `reportePatrulla` ya registrado (`cantidadConsumida: 8` de `10`) | Prop `misionActual` con `reportePatrulla.resumen` y `consumos: [{ cantidadConsumida: 8 }]` | Oculta el formulario editable y muestra `resumen-reporte-cierre-recuperacion`, chip `'Pendiente de confirmación'` y `'Consumido: 8 / 10 un. (Devolver: 2 un.)'` | `RecuperacionReporteCierreCard.test.tsx` aprueba caso 2/2 (`2/2` en `264ms`) | APROBADO | 30/11/2026 13:15 | N/A | test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts |
| CP-H75-PWA-09 | Exclusión de formularios de triage de incidentes en detalle de misiones de tipo `RECUPERACION` | Funcional / Regla ICS | Componentes | Alta | `PatrullaMisionDetailPage` con `mision.tipoMision === 'RECUPERACION'` en `EN_CURSO` o `COMPLETADA` | Evaluación de `mostrarFormulariosTecnicos = !esRecuperacion && ...` en `page.tsx:257-259` | No monta `formularios-reporte-tecnico` (categorización, prioridad ni informe de verificación de incidentes) | Verificado en `page.tsx:257-259` y confirmado en DOM renderizado de `PatrullaRecuperacion.test.tsx` | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-10 | Sincronización reactiva de KPIs (`TerrenoResumenOperativo`) y tarjeta de inicio (`TerrenoSiguienteMision`) ante `sgrai:mision-sincronizada` | Integración / UI | Componentes | Media | Componentes de inicio montados para patrulla activa con misión `RECUPERACION` | Listeners `sgrai:mision-sincronizada` en `TerrenoResumenOperativo.tsx:101` y `TerrenoSiguienteMision.tsx:35,73` | Refresca métricas y lista de misiones en atención sin restringir `tipoMision` en patrullas (incluye `RECUPERACION`) | Inspeccionado en ambos componentes; `TerrenoHomePage.test.tsx` aprueba en suite global (`240/241`) | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-11 | Separación arquitectónica de roles: ausencia de vistas del rol `ENCARGADO` o cierres administrativos en `sgrai-pwa` | Seguridad / Arquitectura | Estática | Alta | Repositorio `sgrai-pwa` (`web-app`) auditado en rama `feature/H75-cerrar-operativo-recuperacion` | Revisión de rutas `src/app/` y `git diff --stat develop...HEAD` (`23` archivos) | Cero vistas de `ENCARGADO` y ninguna llamada directa desde cliente móvil a `POST /api/eventos-atp/recuperacion/[id]/cerrar` | Confirmado: las rutas corresponden únicamente a `patrulla` y `cuadrilla`; cierre formal delegado a `sgrai-web`/`sgrai-api` | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75) |
| CP-H75-PWA-12 | Análisis estático ESLint (`npm run lint`) y verificación estricta de tipos TypeScript (`npx tsc --noEmit`) | Estática / Calidad | Estática | Media | Dependencias instaladas en `web-app` sobre `HEAD` de rama H75 | Comandos `npm run lint` y `npx tsc --noEmit` | Exit code `0`, cero errores/advertencias de ESLint y cero errores de compilación TypeScript | Ambos comandos finalizaron con `exit code 0`, `0` errores y `0` advertencias | APROBADO | 30/11/2026 13:15 | N/A | test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts |
| CP-H75-PWA-13 | Compilación productiva Next.js 16.3.4 (`npm run build`) y generación de rutas estáticas y dinámicas | Compilación / Build | Sistema | Alta | Código fuente completo en `feature/H75-cerrar-operativo-recuperacion` | Comando `npm run build` (`next build --webpack`) | Compilación exitosa, validación TS verde y prerenderizado completo de rutas (`8/8`) con `exit code 0` | `Compiled successfully in 4.8s`, `Finished TypeScript in 4.4s`, `Generating static pages (8/8) in 642ms`, `exit code 0` | APROBADO | 30/11/2026 13:15 | N/A | test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts |
| CP-H75-PWA-14 | Estándares UI/UX de terreno: cero emojis en código fuente H75, uso exclusivo de `lucide-react` y objetivo táctil primario `>= 48px` | UI / UX / Accesibilidad | Estática | Media | Archivos `.tsx` y `.css` añadidos/modificados en la rama H75 | Escaneo Unicode de emojis en los 13 archivos fuente H75 e inspección de `Button.module.css` (`size="lg"`) | `0` emojis, iconos exclusivamente `lucide-react` y botón primario `Enviar Reporte de Cierre` con altura `>= 48px` (`54px`) | `Total emojis in H75 files: 0`; botón primario utiliza `size="lg"` (`min-height: 54px`) y `border-radius: var(--radius-none, 0px)` | APROBADO | 30/11/2026 13:15 | N/A | feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H75-PWA-01	Ejecución de suite PatrullaRecuperacion.test.tsx y cobertura unitaria de reporteRecuperacionService.ts / useConnectivity.ts	Funcional / Unitaria / Regresión	Integración / Unitaria	Crítica	Rama feature/H75-cerrar-operativo-recuperacion con RecuperacionMisionEstadoCard refactorizado	Comandos npm test y verificación de archivos en src/services/__tests__/ y src/hooks/__tests__/	100% de pruebas en verde (exit code 0) y pruebas unitarias dedicadas para reporteRecuperacionService.ts, ModalConfirmacionCierreRecuperacion.tsx y REPORTAR_CIERRE_RECUPERACION en useConnectivity	npm test falla (exit 1, 1 failed / 52 passed, 240/241 tests): PatrullaRecuperacion.test.tsx:125 no encuentra recuperacion-en-curso-resumen; reporteRecuperacionService.test.ts no existe	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-02	Validación RBAC (reportes:crear) en detalle de recuperación, esquema Zod previo a IndexedDB y sincronización reactiva de consumos	Seguridad / RBAC / Validación	Integración / Unitaria	Alta	Operador patrulla autenticado sin permiso reportes:crear o envío con consumos inválidos (<0, >cantidadAsignada, texto >2000)	Inspección de page.tsx:457-470, reporteRecuperacionService.ts:48-70 y RecuperacionReporteCierreCard.tsx:57-65,269-279	Formulario bloqueado sin reportes:crear; payload validado con Zod antes de encolar en outbox rechazando cantidades fuera de [0, cantidadAsignada]; inputs sincronizados ante cambios de misión	RecuperacionMisionEstadoCard no valida !tienePermisoCrearReporte; reporteRecuperacionService.ts carece de Zod y acepta consumos negativos o superiores al asignado; useState no resincroniza recursos	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-03	Integridad Offline-First en obtenerDetalleMision, aceptación offline de RECUPERACION, reconciliación en useConnectivity y ConnectionStatusBadge	Offline-First / Resiliencia / ICS	Integración	Alta	Dispositivo sin cobertura celular (navigator.onLine = false) ejecutando aceptación o reporte de cierre de recuperación	Flujo reportarCierreRecuperacionTerreno -> obtenerDetalleMision -> reconexión en useConnectivity; flujo aceptarMisionPatrulla offline con tipoMision: RECUPERACION	Reporte offline preservado ante GET /api/misiones/{id}; aceptación offline fija EN_RECUPERACION sin estadoIncidente; useConnectivity sincroniza reportadoPor o revierte ante 4xx; ConnectionStatusBadge actualiza pendientes al instante	obtenerDetalleMision sobrescribe reportePatrulla optimista con null; aceptación offline fija EN_VERIFICACION/VERIFICANDO; useConnectivity no refresca ante rechazo 4xx; onReporteEnviado omite actualizarPendientes()	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-04	Escucha WebSocket de recuperacion:actualizada en useTerrenoSocket.ts y control de concurrencia / falsos positivos de toast en PatrullaDetailPage	Tiempo Real / Concurrencia	Integración	Alta	Patrulla suscrita a patrulla:{id} viendo detalle de misión RECUPERACION al recibir eventos simultáneos de cierre	Inspección de useTerrenoSocket.ts:78-97 y disparo consecutivo de mision:actualizada + patrulla:actualizada o carga inicial de misión COMPLETADA	Suscripción activa a recuperacion:actualizada; filtrado por misionId; una sola recarga y un único toast al transicionar de EN_CURSO a COMPLETADA; cero toasts al abrir historial cerrado	useTerrenoSocket.ts omite recuperacion:actualizada; handleMisionSincronizada carece de filtro y guard de concurrencia produciendo doble GET / doble toast y falso positivo cuando mision === null	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-05	Sincronización íntegra del contrato api-generated.d.ts con OpenAPI de sgrai-api y derivación de tipos en servicios/offline	Contrato / Tipado	Estática / Integración	Media	Contrato src/types/api-generated.d.ts frente a campos consumidos en misionesService.ts y reporteRecuperacionService.ts	Inspección de git diff develop...HEAD -- src/types/api-generated.d.ts, misionesService.ts:266,430-431 y offline.ts:20-46	api-generated.d.ts regenerado con npm run api:generate incluyendo recuperacion en GET /api/misiones/{id} y fechaCierre en listado; cero casts forzados y tipos derivados desde paths[...]	Parche manual incompleto solo en /reportar-cierre-recuperacion; GET /api/misiones/{id} omite recuperacion, forzando casts (d as { recuperacion?: unknown }) e interfaces manuales en offline.ts	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H75-PWA-06	Alineación documental de manual H75 / contratos-terreno.md con flujo real y cumplimiento de tokens CSS (--border-color-neutral, --radius-none)	Documentación / UI CSS	Documentación / Estática	Media	Archivos docs/manuals/H75-cierre-operativo-recuperacion-patrulla.md, docs/api/contratos-terreno.md y módulos CSS de Recuperacion*	Revisión de secciones del manual, tabla de endpoints en contratos-terreno.md y src/styles/tokens.css	Manual describe formulario de cierre en terreno, consumos, modal, outbox y GPS; contrato documenta POST /api/misiones/{id}/reportar-cierre-recuperacion; CSS usa --border-color-neutral y sin clases muertas	Manual describe tarjeta pasiva obsoleta y omite cierre en terreno/offline/GPS; contrato omite el nuevo endpoint y tiene ruta absoluta en línea 5; CSS usa --color-border inexistente y deja .infoBox/.infoIcon sin uso	ABIERTO	30/11/2026 13:15	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H75-PWA-01	Preservación de tipoMision y fechaCierre en MisionLocal, sincronizarMisiones y obtenerDetalleMision	Funcional / Unitaria	Unitaria	Alta	misionesService.ts consumiendo respuestas de GET /api/misiones y GET /api/misiones/{id}	Respuestas mock con tipoMision: RECUPERACION y fechaCierre: 2026-11-20T16:30:00Z	MisionLocal persiste tipoMision, fechaCierre y datosAdicionales.tipoMision en IndexedDB sin truncar valores	Verificado en misionesService.ts:255,265-267,471,485 y suite misionesService.test.ts (14/14 aprobadas en 17ms)	APROBADO	30/11/2026 13:15	N/A	feat(misiones): preservar tipoMision y fechaCierre en MisionLocal y misionesService (H75)
CP-H75-PWA-02	Aceptación online de misión RECUPERACION manteniendo estadoPatrulla = EN_RECUPERACION sin forzar estadoIncidente	Funcional / ICS	Unitaria	Alta	Misión RECUPERACION en estado DESPACHADA sin incidente asociado (incidenteId vacío) y conexión activa	POST /api/misiones/mis-rec-01/aceptar con incidente: null, patrulla.estado: EN_RECUPERACION, HTTP 200	resultado.mision.estado === EN_CURSO, estadoPatrulla === EN_RECUPERACION y estadoIncidente === undefined	misionesService.test.ts (14/14 aprobadas en 17ms) verifica transición ICS exacta para RECUPERACION	APROBADO	30/11/2026 13:15	N/A	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-03	Renderizado de chip Recuperación operativa y actualización automática al recibir sgrai:mision-sincronizada en bandeja de patrulla	Funcional / Tiempo Real	Componentes	Alta	PatrullaMisionesPage montado con useAuth patrulla activa y sincronizarMisiones mockeado	Misión MIS-REC-001 (RECUPERACION, EN_CURSO -> COMPLETADA) + CustomEvent(sgrai:mision-sincronizada)	Muestra chip Recuperación operativa en MisionCard y actualiza estado a Finalizada al recibir evento de sincronización	PatrullaMisionesPage.test.tsx aprueba 4/4 casos en 255ms validando chip y transición a Finalizada	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-04	Aceptación de misión RECUPERACION desde detalle mostrando textos operativos de recuperación y vista En Trayecto / Recuperación	Funcional / UI	Componentes	Alta	PatrullaMisionDetailPage con misión RECUPERACION en estado DESPACHADA y permiso misiones:terreno:verificar	Clic en botón Aceptar Misión con mock aceptarMisionPatrulla devolviendo EN_CURSO y EN_RECUPERACION	Despliega descripción específica de recuperación antes de aceptar y transiciona a En Trayecto / Recuperación con patrulla En recuperación	PatrullaDetailPage.test.tsx aprueba 8/8 casos en 424ms, incluyendo flujo de aceptación RECUPERACION	APROBADO	30/11/2026 13:15	N/A	fix(patrulla): soportar aceptacion y textos de misiones RECUPERACION en sgrai-pwa
CP-H75-PWA-05	Renderizado de RecuperacionMisionEstadoCard en estado EN_CURSO exponiendo el formulario de cierre en terreno	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado EN_CURSO pasada a RecuperacionMisionEstadoCard	Prop mision (MIS-REC-101, estado: EN_CURSO, tipoMision: RECUPERACION)	Renderiza recuperacion-reporte-cierre-card, título Cierre de Operativo en Terreno, chip En ejecución y botón Enviar Reporte de Cierre	RecuperacionMisionEstadoCard.test.tsx aprueba caso 1/2 (2/2 en 172ms)	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts
CP-H75-PWA-06	Renderizado de RecuperacionMisionEstadoCard en estado COMPLETADA confirmando cierre formal, fecha de cierre y disponibilidad	UI / Componentes	Componentes	Alta	Misión RECUPERACION en estado COMPLETADA con fechaCierre informada	Prop mision (estado: COMPLETADA, fechaCierre: 2026-11-20T16:30:00Z)	Muestra recuperacion-concluida-resumen, chip Finalizada, Disponible para nueva asignación, fecha de cierre formateada y banner de confirmación	RecuperacionMisionEstadoCard.test.tsx aprueba caso 2/2 (2/2 en 172ms)	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-07	Validación de resumen mínimo de 10 caracteres, apertura de modal de confirmación, cálculo de remanente y envío con Toast	Funcional / UI	Componentes	Alta	RecuperacionReporteCierreCard montado con Frazadas Térmicas (cantidadAsignada: 10) y reportePatrulla: null	Intento vacío -> resumen válido (49 chars) + consumo 7 -> confirmación en ModalConfirmacionCierreRecuperacion	Rechaza resumen <10 chars; abre modal resumiendo 7 de 10 un. y 3 un. remanente; envía payload esperado, dispara showSuccess e invoca onReporteEnviado	RecuperacionReporteCierreCard.test.tsx aprueba caso 1/2 (2/2 en 264ms)	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts
CP-H75-PWA-08	Visualización de resumen Pendiente de confirmación con desglose de consumido y devolución cuando ya existe reportePatrulla	Funcional / UI	Componentes	Media	RecuperacionReporteCierreCard montado con reportePatrulla ya registrado (cantidadConsumida: 8 de 10)	Prop misionActual con reportePatrulla.resumen y consumos: [{ cantidadConsumida: 8 }]	Oculta el formulario editable y muestra resumen-reporte-cierre-recuperacion, chip Pendiente de confirmación y Consumido: 8 / 10 un. (Devolver: 2 un.)	RecuperacionReporteCierreCard.test.tsx aprueba caso 2/2 (2/2 en 264ms)	APROBADO	30/11/2026 13:15	N/A	test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts
CP-H75-PWA-09	Exclusión de formularios de triage de incidentes en detalle de misiones de tipo RECUPERACION	Funcional / Regla ICS	Componentes	Alta	PatrullaMisionDetailPage con mision.tipoMision === RECUPERACION en EN_CURSO o COMPLETADA	Evaluación de mostrarFormulariosTecnicos = !esRecuperacion && ... en page.tsx:257-259	No monta formularios-reporte-tecnico (categorización, prioridad ni informe de verificación de incidentes)	Verificado en page.tsx:257-259 y confirmado en DOM renderizado de PatrullaRecuperacion.test.tsx	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-10	Sincronización reactiva de KPIs (TerrenoResumenOperativo) y tarjeta de inicio (TerrenoSiguienteMision) ante sgrai:mision-sincronizada	Integración / UI	Componentes	Media	Componentes de inicio montados para patrulla activa con misión RECUPERACION	Listeners sgrai:mision-sincronizada en TerrenoResumenOperativo.tsx:101 y TerrenoSiguienteMision.tsx:35,73	Refresca métricas y lista de misiones en atención sin restringir tipoMision en patrullas (incluye RECUPERACION)	Inspeccionado en ambos componentes; TerrenoHomePage.test.tsx aprueba en suite global (240/241)	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-11	Separación arquitectónica de roles: ausencia de vistas del rol ENCARGADO o cierres administrativos en sgrai-pwa	Seguridad / Arquitectura	Estática	Alta	Repositorio sgrai-pwa (web-app) auditado en rama feature/H75-cerrar-operativo-recuperacion	Revisión de rutas src/app/ y git diff --stat develop...HEAD (23 archivos)	Cero vistas de ENCARGADO y ninguna llamada directa desde cliente móvil a POST /api/eventos-atp/recuperacion/[id]/cerrar	Confirmado: las rutas corresponden únicamente a patrulla y cuadrilla; cierre formal delegado a sgrai-web/sgrai-api	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): soportar misiones de recuperacion y sincronizacion en tiempo real (H75)
CP-H75-PWA-12	Análisis estático ESLint (npm run lint) y verificación estricta de tipos TypeScript (npx tsc --noEmit)	Estática / Calidad	Estática	Media	Dependencias instaladas en web-app sobre HEAD de rama H75	Comandos npm run lint y npx tsc --noEmit	Exit code 0, cero errores/advertencias de ESLint y cero errores de compilación TypeScript	Ambos comandos finalizaron con exit code 0, 0 errores y 0 advertencias	APROBADO	30/11/2026 13:15	N/A	test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts
CP-H75-PWA-13	Compilación productiva Next.js 16.3.4 (npm run build) y generación de rutas estáticas y dinámicas	Compilación / Build	Sistema	Alta	Código fuente completo en feature/H75-cerrar-operativo-recuperacion	Comando npm run build (next build --webpack)	Compilación exitosa, validación TS verde y prerenderizado completo de rutas (8/8) con exit code 0	Compiled successfully in 4.8s, Finished TypeScript in 4.4s, Generating static pages (8/8) in 642ms, exit code 0	APROBADO	30/11/2026 13:15	N/A	test(patrulla): cubrir formulario de cierre de recuperacion en terreno y toasts
CP-H75-PWA-14	Estándares UI/UX de terreno: cero emojis en código fuente H75, uso exclusivo de lucide-react y objetivo táctil primario >= 48px	UI / UX / Accesibilidad	Estática	Media	Archivos .tsx y .css añadidos/modificados en la rama H75	Escaneo Unicode de emojis en los 13 archivos fuente H75 e inspección de Button.module.css (size="lg")	0 emojis, iconos exclusivamente lucide-react y botón primario Enviar Reporte de Cierre con altura >= 48px (54px)	Total emojis in H75 files: 0; botón primario utiliza size="lg" (min-height: 54px) y border-radius: var(--radius-none, 0px)	APROBADO	30/11/2026 13:15	N/A	feat(patrulla): implementar cierre de recuperacion en terreno reutilizando componentes H39 y toasts
```

---

## 5. Guía de Ejecución y Replicabilidad Paso a Paso

Todos los comandos se ejecutan desde la raíz del repositorio `web-app` (`sgrai-pwa`) sobre la rama `feature/H75-cerrar-operativo-recuperacion`.

### 5.1 Ejecución de la suite completa de Vitest (`npm test`)

```bash
npm test
```

Salida real obtenida (`30/11/2026 13:14:55`):

```text
 RUN  v3.2.7 /home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app

 FAIL  src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx > PatrullaMisionDetailPage — Misión de Recuperación (H75) > muestra el estado de recuperación sin formularios de triage y transiciona a COMPLETADA al recibir sgrai:mision-sincronizada
TestingLibraryElementError: Unable to find an element by: [data-testid="recuperacion-en-curso-resumen"]
 ❯ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx:124:11

 Test Files  1 failed | 52 passed (53)
      Tests  1 failed | 240 passed (241)
   Start at  13:14:55
   Duration  12.64s (transform 6.61s, setup 17.17s, collect 27.70s, tests 25.32s, environment 79.33s, prepare 9.29s)
```

### 5.2 Ejecución dirigida de las suites asociadas a HU-75

```bash
npm test -- \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx' \
  src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx \
  src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx \
  'src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx' \
  'src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx' \
  src/services/__tests__/misionesService.test.ts
```

Salida real obtenida (`30/11/2026 13:15:54`):

```text
 ✓ src/services/__tests__/misionesService.test.ts (14 tests) 17ms
 ✓ src/components/misiones/__tests__/RecuperacionMisionEstadoCard.test.tsx (2 tests) 172ms
 ✓ src/components/misiones/__tests__/RecuperacionReporteCierreCard.test.tsx (2 tests) 264ms
 ✓ src/app/(terreno)/patrulla/misiones/__tests__/PatrullaMisionesPage.test.tsx (4 tests) 255ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaDetailPage.test.tsx (8 tests) 424ms
 ❯ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaRecuperacion.test.tsx (1 test | 1 failed) 1069ms
   × PatrullaMisionDetailPage — Misión de Recuperación (H75) > muestra el estado de recuperación sin formularios de triage y transiciona a COMPLETADA al recibir sgrai:mision-sincronizada
     → Unable to find an element by: [data-testid="recuperacion-en-curso-resumen"]

 Test Files  1 failed | 5 passed (6)
      Tests  1 failed | 30 passed (31)
   Start at  13:15:54
   Duration  3.03s
```

Comandos filtrados individuales por caso de prueba (`npm test -- -t`):

```bash
npm test -- -t "RecuperacionMisionEstadoCard"
npm test -- -t "RecuperacionReporteCierreCard"
npm test -- -t "mantiene estadoPatrulla EN_RECUPERACION"
npm test -- -t "acepta una misión de RECUPERACION"
npm test -- -t "muestra el estado de recuperación sin formularios de triage"
```

### 5.3 Verificación estática (ESLint, TypeScript, Build de producción y auditoría de emojis/CSS)

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Salidas reales obtenidas (`30/11/2026`):
- `npm run lint`: `exit code 0` (`0` errores, `0` advertencias).
- `npx tsc --noEmit`: `exit code 0` (`0` errores).
- `npm run build`: `exit code 0` (`✓ Compiled successfully in 4.8s`, `✓ Finished TypeScript in 4.4s`, `✓ Generating static pages using 11 workers (8/8) in 642ms`).

Auditoría de emojis y `border-radius` sobre los archivos H75:

```bash
grep -rn "border-radius" src/components/misiones/Recuperacion*.css
grep -rn "color-border" src/components/misiones/Recuperacion*.css
```

Salidas observadas:
- `RecuperacionMisionEstadoCard.module.css`: líneas 14 y 33 usan `border-radius: var(--radius-none, 0px)`.
- `RecuperacionReporteCierreCard.module.css`: líneas 6, 16 y 53 utilizan `var(--color-border, #dfe3e8)` (token indefinido en `src/styles/tokens.css`, origen de `BUG-H75-PWA-06`).

### 5.4 Verificación de contratos HTTP (`cURL`) contra `sgrai-api`

Comprobación de disponibilidad de servicios locales en la sesión del `30/11/2026 13:17`:

```bash
curl -s -o /dev/null -w "4001:%{http_code}\n" --max-time 2 http://localhost:4001/openapi.json || true
curl -s -o /dev/null -w "3001:%{http_code}\n" --max-time 2 http://localhost:3001/openapi.json || true
curl -s -o /dev/null -w "3002:%{http_code}\n" --max-time 2 http://localhost:3002/terreno/login || true
```

Salida real obtenida (`30/11/2026 13:17`):

```text
4001:000
3001:000
3002:000
```

*(Sin procesos locales activos en los puertos `4001`, `3001` ni `3002` durante la sesión de auditoría; la verificación de integración HTTP en vivo contra `sgrai-api` queda sujeta a ejecución en ambiente de pruebas durante el ciclo de Re-Test con los comandos replicables siguientes.)*

#### 1) Autenticación de Patrulla Verificadora (`POST /api/seguridad/login`)

```bash
TOKEN=$(curl -s -X POST http://localhost:4001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"francisca.patrulla@valdivia.cl","password":"Valdivia2026!"}' \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token || '');")
```

#### 2) Consulta de detalle de misión de recuperación (`GET /api/misiones/{id}`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075 \
  -H "Authorization: Bearer $TOKEN"
```

#### 3) Aceptación de misión de recuperación (`POST /api/misiones/{id}/aceptar`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075/aceptar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"latitud":-39.819588,"longitud":-73.245209}'
```

#### 4) Reporte de cierre de recuperación desde terreno (`POST /api/misiones/{id}/reportar-cierre-recuperacion`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/misiones/60000000-0000-4000-8000-000000000075/reportar-cierre-recuperacion \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resumenCierre": "Se entregaron 7 frazadas termicas a 3 familias del sector Collico y se verifico rehabilitacion del acceso.",
    "consumos": [
      {
        "recursoId": "11111111-1111-4111-8111-111111111111",
        "cantidadConsumida": 7
      }
    ],
    "latitud": -39.819588,
    "longitud": -73.245209
  }'
```

Respuesta contractual esperada (`200 OK`, según `src/types/api-generated.d.ts:4110-4136`):

```json
{
  "message": "Reporte de cierre enviado al Centro de Mando. Pendiente de confirmación formal.",
  "data": {
    "misionId": "60000000-0000-4000-8000-000000000075",
    "recuperacionId": "rec-op-100",
    "reportePatrulla": {
      "resumen": "Se entregaron 7 frazadas termicas a 3 familias del sector Collico y se verifico rehabilitacion del acceso.",
      "consumos": [
        {
          "recursoId": "11111111-1111-4111-8111-111111111111",
          "cantidadConsumida": 7
        }
      ],
      "reportadoEn": "2026-11-30T16:15:00.000Z",
      "reportadoPor": {
        "id": "00000000-0000-4000-8000-000000000004",
        "nombre": "Francisca Patrulla"
      }
    }
  }
}
```

#### 5) Control RBAC negativo desde rol Patrulla hacia cierre formal exclusivo de Encargado (`POST /api/eventos-atp/recuperacion/{id}/cerrar`)

```bash
curl -s -w "\nHTTP_STATUS:%{http_code}\n" -X POST \
  http://localhost:4001/api/eventos-atp/recuperacion/rec-op-100/cerrar \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"resumenCierre":"Intento no autorizado desde rol patrulla verificadora"}'
```

Respuesta contractual esperada: `HTTP 403 Forbidden` (acceso restringido al rol `ENCARGADO` en `sgrai-web`/`sgrai-api`).

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación / Regla (HU-75) | Responsabilidad Arquitectónica | Cobertura en `sgrai-pwa` | Estado Auditoría Inicial | Referencia |
|---|---|---|---|---|
| **CA-1:** En el detalle del operativo `EN_EJECUCION`, acción `'Declarar Concluido'` disponible para `ENCARGADO` | `sgrai-web` (Centro de Mando) | Fuera de alcance en PWA (`CP-H75-PWA-11`). En terreno se habilita la vista operativa `RECUPERACION` y el reporte preliminar de cierre hacia Centro de Mando (`CP-H75-PWA-05`, `CP-H75-PWA-09`), con brecha RBAC pendiente en `BUG-H75-PWA-02` | Observado (Pendiente Fix RBAC) | `CP-H75-PWA-05`, `CP-H75-PWA-09`, `CP-H75-PWA-11`, `BUG-H75-PWA-02` |
| **CA-2:** Confirmación explícita mediante modal requiriendo resumen de cierre | `sgrai-web` (Encargado) + contraparte terreno en `sgrai-pwa` | `ModalConfirmacionCierreRecuperacion` solicita confirmación explícita con resumen mínimo de 10 caracteres y cálculo de consumidos/remanentes (`CP-H75-PWA-07`), pendiente de validación Zod y cobertura unitaria | Observado (Pendiente Fix Validación/Tests) | `CP-H75-PWA-07`, `CP-H75-PWA-08`, `BUG-H75-PWA-01`, `BUG-H75-PWA-02` |
| **CA-3:** Transacción atómica en API: `recuperacion.estado = 'COMPLETADA'`, reintegro de `recurso.cantidad_en_uso` y transición de patrullas a `DISPONIBLE` | `sgrai-api` (Backend / PostgreSQL) + reflejo terreno en `sgrai-pwa` | La PWA muestra `Finalizada` y `'Disponible para nueva asignación'` al cerrarse (`CP-H75-PWA-06`), y envía consumos desde terreno para evitar desajustes de stock, pero presenta fallas Offline-First en `obtenerDetalleMision`, `aceptarMisionPatrulla` offline y `useConnectivity.ts` | Fallido (Defectos Offline / Integridad) | `CP-H75-PWA-01`, `CP-H75-PWA-02`, `CP-H75-PWA-06`, `BUG-H75-PWA-02`, `BUG-H75-PWA-03` |
| **CA-4:** Emisión WebSocket `recuperacion:actualizada` a salas `encargado` y `mapa` (y sincronización hacia patrulla) | `sgrai-api` (Socket.io) + escucha reactiva en `sgrai-pwa` | Listado e inicio reaccionan a `sgrai:mision-sincronizada` (`CP-H75-PWA-03`, `CP-H75-PWA-10`), pero `useTerrenoSocket.ts` omite `recuperacion:actualizada` y `PatrullaMisionDetailPage` presenta condición de carrera con doble `GET`/doble toast y falso positivo | Fallido (Defecto Tiempo Real) | `CP-H75-PWA-03`, `CP-H75-PWA-10`, `BUG-H75-PWA-04` |
| **Calidad, Contratos OpenAPI, Testing y Documentación de Terreno** | Transversal (`sgrai-pwa`) | `lint`, `tsc` y `build` verdes (`CP-H75-PWA-12`, `CP-H75-PWA-13`, `CP-H75-PWA-14`), pero `npm test` falla por `PatrullaRecuperacion.test.tsx`, falta suite de `reporteRecuperacionService.ts`, `api-generated.d.ts` está incompleto y el manual H75 / `contratos-terreno.md` están desactualizados | Fallido (Bloqueante CI / Docs / Contrato) | `BUG-H75-PWA-01`, `BUG-H75-PWA-05`, `BUG-H75-PWA-06`, `CP-H75-PWA-12`, `CP-H75-PWA-13`, `CP-H75-PWA-14` |

