# Auditoría Técnica y Matriz de Casos de Prueba — HU-31: Asignar Asistente Social a Eventos Manuales (Contraparte de Terreno `sgrai-pwa`)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h31-asignar-asistente-eventos-manuales`  
**Historia de Usuario:** HU-31 — Asignar Asistente Social a Eventos Manuales de Asistencia Social (H28) y estandarización del catastro preliminar por familia para derivación social  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `30/11/2026 13:45 -03:00`  
**Fecha y Hora de Re-Test:** `(Pendiente)`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, React Testing Library v16.3.3, JSDOM, Fake IndexedDB, TypeScript v5 (`tsc --noEmit`), Next.js 16.3.4 (Webpack), ESLint v9  
**Dictamen de Auditoría:** **RECHAZADO — CAMBIOS SOLICITADOS (`7` defectos abiertos: `2` Críticos, `3` Altos, `2` Medios; `12` casos funcionales aprobados)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación estricta de roles del sistema SGRAI, el repositorio `sgrai-pwa` atiende exclusivamente a los roles de terreno **Patrulla Verificadora** (`PATRULLA_VERIFICADORA`) y **Delegado de Cuadrilla** (`DELEGADO_CUADRILLA`). Las vistas administrativas del rol **Encargado** —en particular `/gestion/asistente-social`, el modal selector de profesionales con rol `ASISTENTE_SOCIAL` en estado `disponible`, la mutación `PATCH /api/eventos-atp/asistencia-social/{id}` con permiso RBAC `asistencia_social:crear` y la difusión del evento WebSocket `asistencia_social:actualizada`— pertenecen a `sgrai-web` y `sgrai-api`, quedando excluidas del cliente móvil.

Dentro de la rama `feature/h31-asignar-asistente-eventos-manuales` de `sgrai-pwa`, se audita la contraparte operativa en terreno que alimenta el ciclo de derivación social hacia HU-28 / HU-31 y los ajustes técnicos incorporados en los cuatro commits de la rama:

1. **Reutilización del catastro preliminar por familia (H38 → H39) y contacto condicional:** Extracción del componente reutilizable `FamiliasTerrenoSection`, captura de datos preliminares de contacto por familia (`contactoNombre`, `contactoTelefono`, `contactoRut`) con obligatoriedad condicional al activar **Requiere Asistencia Social (Levantamiento Ficha FIBE)** en el cierre de verificación (H39), y delimitación explícita respecto a la FIBE formal.
2. **Validación de coherencia demográfica:** Restricciones de subgrupos vulnerables respecto del tamaño del núcleo familiar (`cantidadNinos + cantidadAdultosMayores <= nucleoFamiliarTotal`, `personasDiscapacitadas <= nucleoFamiliarTotal`, `personasElectrodependientes <= nucleoFamiliarTotal`) y validación Módulo 11 para RUT preliminar opcional.
3. **Alineación de `PageProps` en Cuadrilla con Next.js 16:** Actualización del tipado `params: Promise<{ id: string }>` en `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y su suite de pruebas.
4. **Aislamiento de roles:** Verificación de que no se hayan introducido vistas, rutas ni contratos del rol `ENCARGADO` en `sgrai-pwa`.

---

## 1. Resumen Ejecutivo

Durante la inspección forense y ejecución de pruebas sobre la rama `feature/h31-asignar-asistente-eventos-manuales` en `sgrai-pwa` (`4` commits sobre base `ab760b9`, `17` archivos modificados), se verificó que la suite automatizada completa (`56` archivos / `271` pruebas), el análisis de tipos TypeScript (`tsc --noEmit`) y el empaquetado productivo Next.js (`npm run build`) finalizan con código de salida `0`, y se mantiene el cumplimiento de Flat UI (`border-radius: 0`), ergonomía táctil mínima de `48px`, ausencia de emojis (`0` coincidencias) y ausencia de tipos `any` introducidos.

No obstante, la auditoría detectó **7 defectos técnicos reales** (`2` Críticos, `3` Altos y `2` Medios) que impiden aprobar la integración hacia `develop`:

- **Integración y contrato (`BUG-H31-PWA-01`, Crítico):** La rama acumula `105` commits de rezago respecto a `develop`, presenta `6` archivos con conflictos de merge, mantiene `src/types/api-generated.d.ts` desactualizado sin el campo `familias` en `CrearReporteVerificacionInput` y reintroduce llamadas `fetch()` directas con bypass `DEV_PATRULLA_TOKEN` ya erradicadas en `develop`.
- **Cálculo de prioridad y totales (`BUG-H31-PWA-02`, Crítico):** Al decrementar cualquier contador en una misión con una sola familia en `EvaluacionPrioridadCard`, `consolidarEvaluacionFamilias` descarta el decremento y congela los totales raíz y la prioridad sugerida, enviando un payload corrupto al backend.
- **Trazabilidad y reutilización H38 → H39 (`BUG-H31-PWA-03`, Alta):** `EvaluacionReporteCierreCard` no resincroniza `form.familias` cuando llega una evaluación H38 actualizada, `reporteVerificacionService.ts` descarta `familias` al hidratar/persistir el reporte cerrado y editar `personas_afectadas` manualmente produce una discrepancia silenciosa frente al recálculo del backend.
- **Validaciones de formulario y contrato RUT (`BUG-H31-PWA-04`, Alta):** `EvaluacionPrioridadCard` permite abrir el modal y lanzar un `ZodError` crudo con RUT inválido; además, `validarRutChileno` en PWA acepta prefijos no numéricos que `sgrai-api` rechaza con HTTP `400`, provocando pérdida irreversible en sincronización offline (`outbox`).
- **Usabilidad y validación de contadores (`BUG-H31-PWA-05`, Alta):** El contador de núcleo familiar permite bajar a `0` aun con `contactoObligatorio`, `FamiliasTerrenoSection` omite renderizar errores de coherencia de subgrupos y `EvaluacionReporteCierreCard` duplica la alerta de error sin enfocar el campo faltante.
- **Cobertura de pruebas, tokens CSS y linter (`BUG-H31-PWA-06`, Media):** Falta la suite unitaria del componente nuevo `FamiliasTerrenoSection.tsx`, `FamiliasTerrenoSection.module.css` usa la variable inexistente `--color-border` en `7` reglas y persiste `1` advertencia de ESLint en `CuadrillaMisionDetailPage`.
- **Documentación de usuario (`BUG-H31-PWA-07`, Media):** El manual `H39-patrulla-enviar-reporte-cerrar.md` ubicó la sección de catastro preliminar dentro de permisos de hardware y mantiene instrucciones desactualizadas respecto a `estado_terreno` y evidencia fotográfica.

| Indicador / Verificación | Resultado Auditoría Inicial (30/11/2026) | Observación Técnica |
|---|---|---|
| Total de filas en matriz (HU-31 PWA) | `19` ítems (`7` defectos + `12` casos funcionales) | `7` en estado `ABIERTO`, `12` en estado `APROBADO` |
| Defectos abiertos por severidad | `2` Crítica, `3` Alta, `2` Media | Bloquean la integración hasta subsanación y Re-Test |
| Suite automatizada completa (`npm test`) | `56` archivos / `271` tests aprobados (`10.82s`) | Sin regresiones en pruebas existentes; falta suite de `FamiliasTerrenoSection` |
| Subconjunto dirigido H31 / H38 / H39 / Cuadrilla | `10` archivos / `54` tests aprobados | `prioridad`, `reporteVerificacion`, `EvaluacionPrioridadCard`, `EvaluacionReporteCierreCard`, `ModalConfirmacionReporteCierre`, `CuadrillaDetailPage`, `PatrullaPrioridad`, `PatrullaReporteCierre` |
| Análisis estático ESLint (`npm run lint`) | `0` errores, `1` advertencia (`exit 0`) | Advertencia activa en `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx:150` (`prioridadClase`) |
| Verificación de tipos (`npx tsc --noEmit`) | `0` errores (`exit 0`) | Tipado estricto compila limpio en el estado aislado de la rama |
| Build de producción (`npm run build`) | Aprobado (`exit 0`, compilación `11.9s`) | `8/8` rutas generadas correctamente con Webpack |
| Estado frente a `develop` (`git merge-tree`) | **FALLIDO** (`105` commits detrás, `6` conflictos) | Conflictos activos en `6` archivos y desfase de contratos OpenAPI |
| Auditoría visual y estática (`src/`) | `0` emojis, `0` usos nuevos de `any`, `border-radius: 0` | `7` usos de token CSS inexistente `--color-border` en `FamiliasTerrenoSection.module.css` |

---

## 2. Registro Técnico de Defectos

### BUG-H31-PWA-01 — Divergencia severa con `develop` (`6` archivos en conflicto), OpenAPI `api-generated.d.ts` desactualizado y regresión a `fetch()` con bypass `DEV_PATRULLA_TOKEN`
- **Severidad:** Crítica (Bloqueante de integración y contrato)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/types/api-generated.d.ts` (líneas 13860–13935)
  - `src/types/offline.ts` (líneas 88–170)
  - `src/services/prioridadService.ts` (líneas 439, 651, 712–729)
  - `src/services/reporteVerificacionService.ts` (líneas 359, 423–442)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx`
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx`
  - `src/components/misiones/ModalConfirmacionReporteCierre.tsx`
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`
  - `src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx`
- **Descripción:** La rama fue creada desde `ab760b9` (`105` commits detrás de `develop`) sin integrar las correcciones certificadas de H38, H39, H41, H43 y H70, generando conflictos directos de merge en `6` archivos. Además, `src/types/api-generated.d.ts` no fue regenerado desde `sgrai-api`: `CrearReporteVerificacionInput` carece del atributo `familias` (`FamiliaAfectadaInput[]`) y no figuran los endpoints de prioridad ni `PATCH /api/eventos-atp/asistencia-social/{id}`. Simultáneamente, `src/types/offline.ts` define tipos de request a mano (`AsignarPrioridadPayload`, `ReclasificarTipologiaPayload`) y los servicios de prioridad y reporte usan `fetch()` directo junto con el bypass `esModoDemoLocal && (res.status === 401 || res.status === 403 || res.status === 404)` en lugar de `openapi-fetch` (`apiClient`).
- **Impacto:** Imposibilidad de realizar merge limpio hacia `develop`, ruptura de la garantía contractual OpenAPI y riesgo de reintroducir defectos de seguridad y RBAC ya cerrados.

---

### BUG-H31-PWA-02 — Totales y prioridad sugerida congelados al decrementar contadores de una sola familia en `EvaluacionPrioridadCard`
- **Severidad:** Crítica (Corrupción de cálculo operativo y payload)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/lib/validations/prioridad.ts` (líneas 326–359)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (líneas 502–514)
- **Descripción:** Cuando existe una única familia en `EvaluacionPrioridadCard` y el operador decrementa cualquier contador en `FamiliasTerrenoSection` (por ejemplo, baja `nucleoFamiliarTotal` de `4` a `3` y `cantidadNinos` de `2` a `1`), el manejador `onChange` invoca `consolidarEvaluacionFamilias({ ...prev, familias: familiasActualizadas })`. Como `prev` conserva los contadores globales anteriores (`sumaGlobal = 6`), se cumple `soloUnaFamilia && sumaGlobal > sumaFamilias (6 > 4)`, ejecutando la rama de compatibilidad que devuelve los totales previos sin recalcular desde `familiasActualizadas`.
- **Impacto:** El resumen consolidado (`Total personas afectadas`) y la prioridad sugerida permanecen congelados al valor más alto alcanzado (ej. `ALTA` en vez de `MEDIA`) y el payload enviado a `PATCH /api/incidentes/{id}/prioridad` transporta campos raíz (`nucleoFamiliarTotal: 4, cantidadNinos: 2`) contradictorios con `familias[0]` (`nucleoFamiliarTotal: 3, cantidadNinos: 1`).

---

### BUG-H31-PWA-03 — Pérdida y desincronización de `familias` en la reutilización H38 → H39, hidratación post-cierre y edición manual de `personas_afectadas`
- **Severidad:** Alta
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 86–125, 147–170, 298–369)
  - `src/services/reporteVerificacionService.ts` (líneas 131–171, 292–307)
- **Descripción:**
  1. `EvaluacionReporteCierreCard` solo carga `familiasPrevias` en el inicializador de `useState` (línea 101). Su `useEffect` (líneas 118–125) actualiza `personas_afectadas` cuando cambia `misionActual`, pero nunca sincroniza `form.familias` si aún no han sido editadas manualmente.
  2. `obtenerReporteVerificacionMision` (líneas 131–169) no mapea `detallesEvaluacion.familias` al reconstruir un reporte remoto de cierre, `actualizarMisionLocal` (líneas 292–307) omite `familias` en `reporteTerrenoRegistro` y `ResumenReporteTerreno` (líneas 316–368) no despliega el catastro familiar declarado tras el cierre.
  3. Cuando existen familias declaradas y el operador modifica manualmente el contador `personas_afectadas` (`+`/`-` o input), `ModalConfirmacionReporteCierre` muestra el valor manual (ej. `6`), pero `sgrai-api` (`mision.repository.ts:1466–1467`) prioriza `consolidadoFamilias.nucleoFamiliarTotal` (ej. `4`), descartando silenciosamente el número confirmado por el usuario.
- **Impacto:** Pérdida del catastro preliminar al editar H38 o sincronizar en tiempo real entre integrantes de la patrulla, ausencia de trazabilidad familiar en la vista resumen cerrada y discrepancia entre el conteo confirmado en la PWA y el persistido en PostgreSQL.

---

### BUG-H31-PWA-04 — Omisión de validación previa de RUT/familias en `EvaluacionPrioridadCard` y divergencia de validación RUT/límites PWA vs `sgrai-api`
- **Severidad:** Alta
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (líneas 293–306, 703)
  - `src/lib/validations/rut.ts` (líneas 10–14)
  - `src/lib/validations/prioridad.ts` (líneas 59, 142–157, 233–239)
- **Descripción:**
  1. `EvaluacionPrioridadCard.handlePreConfirmar` no ejecuta `validarCoherenciaFamiliaTerreno` sobre `evaluacion.familias`. Con un RUT preliminar inválido (ej. `12.345.678-0`), el botón de envío permanece activo, se abre `ModalConfirmacionPrioridad` y al confirmar `asignarPrioridadSchema.parse` arroja una cadena JSON cruda de `ZodError` al usuario.
  2. `validarRutChileno` en `src/lib/validations/rut.ts` limpia con `replace(/[^0-9kK]/g, '')` y valida como correcto un string como `"RUT: 12.345.678-5"`, enviándolo sin formatear ni normalizar. En `sgrai-api` (`familia-afectada.schema.ts:20–21`), la limpieza solo remueve `.` y `-` y exige `/^\d{7,8}[0-9K]$/`, devolviendo HTTP `400 Bad Request`. En operación offline, `useConnectivity.ts` (línea 112) clasifica HTTP `400` como `esErrorIrrecuperable` y descarta la acción del `outbox`, perdiendo el reporte.
  3. `contadorEnteroSchema` (`prioridad.ts:59`) permite hasta `999` para `personasElectrodependientes`, mientras `sgrai-api` (`familia-afectada.schema.ts:87`) fija `.max(500)`.
- **Impacto:** Experiencia degradada con errores técnicos sin formatear y pérdida silenciosa de mutaciones en cola offline ante rechazo `400` del backend.

---

### BUG-H31-PWA-05 — Deficiencias de control de límites, visibilidad de errores demográficos y alertas duplicadas en `FamiliasTerrenoSection` y `EvaluacionReporteCierreCard`
- **Severidad:** Alta
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (líneas 43–68, 268–272)
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 143–145, 206–230, 293–296, 641–652, 730–762)
- **Descripción:**
  1. `obtenerRangoContadorFamilia` (línea 52) usa `min: minimoNucleo` sin considerar `contactoObligatorio`, permitiendo decrementar `nucleoFamiliarTotal` hasta `0` cuando la derivación social está activa. Asimismo, al encender el switch FIBE en `EvaluacionReporteCierreCard` (líneas 641–652), la corrección automática a `>= 1` solo se aplica si `familiasActuales.length === 1`, dejando en `0` cualquier familia adicional heredada de H38.
  2. `FamiliasTerrenoSection` no renderiza en pantalla las claves de error `errores.cantidadNinos`, `errores.personasDiscapacitadas` ni `errores.personasElectrodependientes` devueltas por `validarCoherenciaFamiliaTerreno`.
  3. En `EvaluacionReporteCierreCard`, `formularioValido` (línea 145) y la nota orientativa inferior (líneas 730–746) ignoran las validaciones de familias y contactos obligatorios; al fallar en `handlePreConfirmar`, no realiza scroll/focus hacia el input con error y muestra el mensaje de alerta duplicado en el DOM (línea 293 y líneas 748–762).
- **Impacto:** Estados inválidos prevenibles desde los controles táctiles, ausencia de retroalimentación visual sobre incoherencias demográficas heredadas y ruido visual en pantalla móvil.

---

### BUG-H31-PWA-06 — Cobertura de pruebas incompleta (`FamiliasTerrenoSection`), token CSS inexistente `--color-border` y advertencia ESLint activa
- **Severidad:** Media
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (sin archivo `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx`)
  - `src/components/misiones/FamiliasTerrenoSection.module.css` (líneas 52, 92, 131, 168, 224, 240, 257, 296)
  - `src/lib/validations/__tests__/prioridad.test.ts`
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` (línea 150)
- **Descripción:**
  1. El nuevo componente interactivo `FamiliasTerrenoSection.tsx` (`427` líneas) no cuenta con archivo de pruebas unitarias ni de integración, y `prioridad.test.ts` omite pruebas directas para `validarCoherenciaFamiliaTerreno`, `validarFamiliasRequerimientoSocial`, `calcularLimitesFamilia` y la validación de `contactoRut` en `familiaAfectadaSchema`.
  2. `FamiliasTerrenoSection.module.css` referencia la variable inexistente `var(--color-border, #d1d5db)` en `7` reglas (en `src/styles/tokens.css` el token institucional es `--border-color-neutral: #DFE3E8`) y hardcodea `#e65100` en línea 240 en vez de `var(--color-warning, #E65100)`.
  3. `npm run lint` emite la advertencia `'prioridadClase' is assigned a value but never used` en `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx:150`, archivo modificado por esta rama.
- **Impacto:** Incumplimiento de los estándares de aseguramiento de calidad y tokens de diseño del repositorio.

---

### BUG-H31-PWA-07 — Inconsistencias y ubicación incorrecta en el manual de usuario `H39-patrulla-enviar-reporte-cerrar.md`
- **Severidad:** Media
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (líneas 44, 50–52, 62–63, 73–78)
- **Descripción:** La documentación del catastro preliminar por familia y contacto condicional fue agregada en la línea 78 bajo `## 6. Permisos de Hardware Requeridos` en lugar de formar parte de `## 4. Instrucciones Paso a Paso` (Paso 4) y `## 5. Comportamiento sin Conexión` (reglas de validación local offline). Asimismo, la línea 44 describe un selector de `Estado del terreno` ausente en el formulario actual de la rama, y la línea 52 indica que la sección de evidencia fotográfica está solo preparada como contenedor cuando ya opera con `CargaEvidenciaCard`.
- **Impacto:** Desfase entre el manual operativo de terreno y el comportamiento real de la interfaz.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H31-PWA-01 | Integración limpia con `develop`, regeneración OpenAPI (`api-generated.d.ts`) y uso de `apiClient` sin bypass demo | Contrato / Integración / Seguridad | Sistema | Crítica | Rama `feature/h31-asignar-asistente-eventos-manuales` frente a `develop` y esquema OpenAPI de `sgrai-api` | `git rev-list --left-right --count develop...HEAD`, `git merge-tree`, revisión de `api-generated.d.ts`, `offline.ts`, `prioridadService.ts` y `reporteVerificacionService.ts` | Merge sin conflictos, `CrearReporteVerificacionInput` con `familias` generado desde OpenAPI, tipos derivados y consumo vía `openapi-fetch` sin bypass `DEV_PATRULLA_TOKEN` | `105` commits detrás de `develop`, `6` archivos con conflictos de merge, `familias` ausente en `api-generated.d.ts`, DTOs manuales en `offline.ts` y `fetch()` con bypass demo en ambos servicios | ABIERTO | 30/11/2026 13:42 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-02 | Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38) | Funcional / Regresión | Unidad / Componente | Crítica | `EvaluacionPrioridadCard` con `1` familia en estado previo `nucleoFamiliarTotal: 4, cantidadNinos: 2` (`ALTA`) | Decremento en `FamiliasTerrenoSection` a `nucleoFamiliarTotal: 3, cantidadNinos: 1` vía `consolidarEvaluacionFamilias({ ...prev, familias })` | `nucleoFamiliarTotal` actualiza a `3`, `cantidadNinos` a `1`, prioridad sugerida recalcula a `MEDIA` y payload raíz coincide con `familias[0]` | `consolidarEvaluacionFamilias` retorna `obtenidoNucleo: 4`, `obtenidoNinos: 2` y `prioridadObtenida: "ALTA"`, enviando contadores raíz desincronizados respecto de `familias[0]` | ABIERTO | 30/11/2026 13:45 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-03 | Sincronización reactiva H38 → H39, hidratación de `familias` en cierre y coherencia de `personas_afectadas` | Funcional / Integración | Componente / Servicio | Alta | Misión `EN_CURSO` con actualización de H38 o reporte cerrado remoto con `detallesEvaluacion.familias` | Actualización de `misionActual` en `EvaluacionReporteCierreCard`; `obtenerReporteVerificacionMision` con `reportesTerreno` remoto; ajuste manual de `personas_afectadas` con familias declaradas | `form.familias` se sincroniza si no fue editado; `obtenerReporteVerificacionMision` y el resumen post-cierre preservan y muestran `familias`; `personas_afectadas` coincide con el consolidado enviado al backend | `useEffect` omite `form.familias`; `obtenerReporteVerificacionMision` y `actualizarMisionLocal` descartan `familias`; resumen no muestra familias; `personas_afectadas` manual diverge del recálculo del backend | ABIERTO | 30/11/2026 13:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-04 | Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites máximos entre PWA y `sgrai-api` | Funcional / Contrato / Offline | Componente / Unidad | Alta | `EvaluacionPrioridadCard` abierto y esquemas `prioridad.ts` / `rut.ts` frente a `familia-afectada.schema.ts` | `contactoRut: "12.345.678-0"` en H38; `contactoRut: "RUT: 12.345.678-5"` y `personasElectrodependientes: 600` | H38 bloquea apertura de modal con mensaje legible; PWA rechaza o normaliza RUT con prefijos antes de enviar/encolar y homologa `max(500)` en electrodependientes | H38 abre el modal y expone `ZodError` JSON crudo; PWA acepta `"RUT: 12.345.678-5"` (`pwaAcepta: true`) mientras `sgrai-api` lo rechaza (`apiAcepta: false`, HTTP `400` irrecuperable en `outbox`) | ABIERTO | 30/11/2026 13:45 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-05 | Piso mínimo de núcleo con `contactoObligatorio`, renderizado de errores demográficos y alerta única enfocada en H39 | Funcional / UX | Componente | Alta | `FamiliasTerrenoSection` con `contactoObligatorio=true` y `EvaluacionReporteCierreCard` con switch FIBE activo | Decremento de `nucleoFamiliarTotal` a `0`; familia con `cantidadNinos > nucleoFamiliarTotal`; envío con contacto incompleto | `nucleoFamiliarTotal` impide bajar de `1` en todas las familias bajo FIBE; todos los errores demográficos se muestran; alerta única con scroll/focus al campo faltante | Permite decrementar a `0`; solo corrige `familias.length === 1`; oculta errores de `cantidadNinos`/discapacidad/electrodependientes; `errorValidacion` se renderiza duplicado sin focus | ABIERTO | 30/11/2026 13:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-06 | Cobertura de pruebas de `FamiliasTerrenoSection`, tokens CSS institucionales y cero warnings ESLint en archivos tocados | Calidad / Estática / UI | Componente / Sistema | Media | Rama actual sometida a auditoría de cobertura, estilos y `npm run lint` | Búsqueda de tests `*Familia*`, revisión de `FamiliasTerrenoSection.module.css` vs `tokens.css`, ejecución `npm run lint` | Suite unitaria presente para `FamiliasTerrenoSection`, uso exclusivo de `--border-color-neutral` / `--color-warning`, `0` warnings en archivos modificados | Sin `FamiliasTerrenoSection.test.tsx`; `7` ocurrencias de `--color-border` inexistente y `#e65100` hardcodeado; `1` warning ESLint en `cuadrilla/misiones/[id]/page.tsx:150` | ABIERTO | 30/11/2026 13:41 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-07 | Consistencia operativa y estructural del manual `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` | Documentación | Sistema | Media | Manual H39 actualizado en rama frente a la UI real de `EvaluacionReporteCierreCard` | Revisión línea a línea de `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (secciones 4, 5 y 6) | Catastro preliminar y contacto condicional documentados en Paso 4 y sección offline; coincidencia exacta con campos y evidencias visibles en pantalla | Viñeta insertada en `## 6. Permisos de Hardware Requeridos`; línea 44 refiere a `Estado del terreno` inexistente en rama y línea 52 describe evidencia como contenedor pendiente | ABIERTO | 30/11/2026 13:40 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| CP-H31-PWA-01 | Validación Zod aprueba reporte H39 con `requiere_asistencia_social=true`, familia coherente y contacto preliminar válido | Funcional / Unidad | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true`, `familias: [{ nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: "Ana Veas", contactoTelefono: "+56912345678" }]` | `safeParse` retorna `success: true` conservando `familias` y datos de contacto preliminares | Prueba aprobada en `reporteVerificacion.test.ts` (`6/6` en `19ms`) | APROBADO | 30/11/2026 13:43 | N/A | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-02 | Validación Zod rechaza reporte H39 con `requiere_asistencia_social=true` sin familias o sin contacto preliminar por familia | Funcional / Negativa | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | Caso A: `requiere_asistencia_social: true, familias: []`; Caso B: `familias` sin `contactoNombre` ni `contactoTelefono` | `safeParse` retorna `success: false` exigiendo al menos una familia y contacto preliminar (`nombre >= 2`, `teléfono >= 7`) | Prueba aprobada en `reporteVerificacion.test.ts` (`6/6` en `19ms`) | APROBADO | 30/11/2026 13:43 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-03 | Validación Zod de coherencia demográfica en `familiaAfectadaSchema` para subgrupos vulnerables | Funcional / Negativa | Unidad | Alta | Esquema `familiaAfectadaSchema` importado | `nucleoFamiliarTotal: 3` con `cantidadNinos: 2 + cantidadAdultosMayores: 2`, `personasDiscapacitadas: 4` o `personasElectrodependientes: 4` (`mascotasAfectadas: 5`) | Rechaza cada exceso demográfico respecto de `nucleoFamiliarTotal` y permite mascotas independientes | Prueba aprobada en `prioridad.test.ts` (`10/10` en `21ms`) | APROBADO | 30/11/2026 13:43 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-04 | Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío | Funcional / UI / Integración | Componente | Crítica | `EvaluacionReporteCierreCard` montado con misión `EN_CURSO` y reporte H38 previo | Switch `Requiere Asistencia Social` activado, `contactoNombre: "María Pérez"`, `contactoTelefono: "+56912345678"`, confirmación en `ModalConfirmacionReporteCierre` | Modal despliega confirmación y dispara `enviarReporteVerificacionTerreno` con `requiere_asistencia_social: true` y familias declaradas | Prueba aprobada en `EvaluacionReporteCierreCard.test.tsx` (`6/6` en `989ms`) y `ModalConfirmacionReporteCierre.test.tsx` (`2/2` en `247ms`) | APROBADO | 30/11/2026 13:43 | N/A | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-05 | Envío online `POST /api/misiones/{id}/reporte` con `familias` y contacto preliminar, transición a `COMPLETADA` y liberación de patrulla | Funcional / Servicio | Servicio | Crítica | `navigator.onLine = true` y respuesta mock `201 Created` | Payload con `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true` y `familias[0]` con contacto preliminar | Servicio retorna `ok: true, offline: false`, actualiza misión a `COMPLETADA`, `estadoPatrulla: "DISPONIBLE"` y persiste en IndexedDB | Prueba aprobada en `reporteVerificacionService.test.ts` (`5/5` en `39ms`) | APROBADO | 30/11/2026 13:43 | N/A | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-06 | Encolamiento offline (`outbox`) de reporte de cierre `ENVIAR_REPORTE` y manejo de errores RBAC `403` y conflicto `409` | Resiliencia / Seguridad | Servicio | Alta | Pruebas con `navigator.onLine = false`, HTTP `403` y HTTP `409` | `dictamen: "NO_ABORDABLE"` offline; respuestas simuladas `403 Forbidden` (`reportes:crear`) y `409 Conflict` | Encola acción `ENVIAR_REPORTE` con `sincronizacionPendiente: true` offline; propaga errores descriptivos en `403` y `409` | Pruebas aprobadas en `reporteVerificacionService.test.ts` (`5/5` en `39ms`) | APROBADO | 30/11/2026 13:43 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-07 | Hidratación de contactos preliminares (`contactoNombre`, `contactoTelefono`, `contactoRut`) en `prioridadService` con alias camelCase y snake_case | Funcional / Servicio | Servicio | Alta | Reporte remoto en `mision.datosAdicionales.reportesTerreno` con `detallesEvaluacion.familias` | Lectura en `obtenerReportesPrioridadMision` con campos `contactoNombre`/`contacto_nombre`, `contactoTelefono`/`contacto_telefono` y `contactoRut`/`contacto_rut` | Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos | Verificado por inspección y regresión en `prioridadService.test.ts` (`8/8` en `22ms`) | APROBADO | 30/11/2026 13:44 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-08 | Integración en página de detalle de patrulla (`/patrulla/misiones/[id]`) para flujos H38 y H39 | Integración | Página | Alta | `PatrullaMisionDetailPage` con tipología/prioridad completadas | Ejecución de suites `PatrullaPrioridad.test.tsx` y `PatrullaReporteCierre.test.tsx` | Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a `/patrulla/misiones` | Pruebas aprobadas (`PatrullaPrioridad`: `2/2` en `366ms`; `PatrullaReporteCierre`: `2/2` en `362ms`) | APROBADO | 30/11/2026 13:44 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-09 | Compatibilidad `PageProps` con `params: Promise<{ id: string }>` en vista de detalle de cuadrilla (Next.js 16) | Compilación / Regresión | Página | Media | Vista `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y `CuadrillaDetailPage.test.tsx` | `npx tsc --noEmit`, `npm run build` y `CuadrillaDetailPage.test.tsx` | Compilación Next.js 16 sin errores de contrato `PageProps` y pruebas de rechazo/evidencia de cuadrilla en verde | `tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`) y `CuadrillaDetailPage.test.tsx` (`5/5` en `480ms`) | APROBADO | 30/11/2026 13:43 | N/A | fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16 |
| CP-H31-PWA-10 | Aislamiento estricto de roles en `sgrai-pwa` (ausencia de vistas de Encargado / `/gestion/asistente-social`) | Seguridad / Arquitectura | Sistema | Crítica | Revisión de rutas en `src/app/` y archivos modificados en la rama | Inspección de árbol `src/app/` y `git diff develop...HEAD --stat` | Cero rutas, vistas o servicios exclusivos del rol `ENCARGADO` (`/gestion/asistente-social`) dentro de `sgrai-pwa` | Verificado: rutas de `sgrai-pwa` limitadas a `/`, `/login`, `/perfil`, `/patrulla/misiones`, `/cuadrilla/misiones` | APROBADO | 30/11/2026 13:41 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-11 | Ergonomía táctil de terreno (`>= 48px`), Flat UI (`border-radius: 0`), tipografía institucional y cero emojis en UI | Diseño Institucional / UX | Componente | Alta | Componentes y hojas CSS modificados/creados en `src/` | Inspección de `FamiliasTerrenoSection.module.css` y escaneo Unicode `\p{Extended_Pictographic}` sobre `src/` | Todos los controles interactivos con `min-height: 48px`, esquinas rectas `0px`, iconografía `lucide-react` y `0` emojis | Verificado: `0` emojis en `src/`, `border-radius: 0` en todas las reglas y `min-height: 48px` en todos los botones e inputs de `FamiliasTerrenoSection` | APROBADO | 30/11/2026 13:41 | N/A | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-12 | Regresión integral de suite automatizada completa (`npm test`) y empaquetado productivo (`npm run build`) | Regresión / Build | Sistema | Crítica | Dependencias instaladas en workspace limpio sin modificaciones locales | Ejecución de `npm test` y `npm run build` | `100%` de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa | `56` test files / `271` tests aprobados (`10.82s`); `npm run build` completado (`exit 0`, `8/8` páginas estáticas) | APROBADO | 30/11/2026 13:41 | N/A | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |

---

## 4. Bloque TSV

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H31-PWA-01	Integración limpia con develop, regeneración OpenAPI (api-generated.d.ts) y uso de apiClient sin bypass demo	Contrato / Integración / Seguridad	Sistema	Crítica	Rama feature/h31-asignar-asistente-eventos-manuales frente a develop y esquema OpenAPI de sgrai-api	git rev-list --left-right --count develop...HEAD, git merge-tree, revisión de api-generated.d.ts, offline.ts, prioridadService.ts y reporteVerificacionService.ts	Merge sin conflictos, CrearReporteVerificacionInput con familias generado desde OpenAPI, tipos derivados y consumo vía openapi-fetch sin bypass DEV_PATRULLA_TOKEN	105 commits detrás de develop, 6 archivos con conflictos de merge, familias ausente en api-generated.d.ts, DTOs manuales en offline.ts y fetch() con bypass demo en ambos servicios	ABIERTO	30/11/2026 13:42	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-02	Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38)	Funcional / Regresión	Unidad / Componente	Crítica	EvaluacionPrioridadCard con 1 familia en estado previo nucleoFamiliarTotal: 4, cantidadNinos: 2 (ALTA)	Decremento en FamiliasTerrenoSection a nucleoFamiliarTotal: 3, cantidadNinos: 1 vía consolidarEvaluacionFamilias({ ...prev, familias })	nucleoFamiliarTotal actualiza a 3, cantidadNinos a 1, prioridad sugerida recalcula a MEDIA y payload raíz coincide con familias[0]	consolidarEvaluacionFamilias retorna obtenidoNucleo: 4, obtenidoNinos: 2 y prioridadObtenida: ALTA, enviando contadores raíz desincronizados respecto de familias[0]	ABIERTO	30/11/2026 13:45	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-03	Sincronización reactiva H38 -> H39, hidratación de familias en cierre y coherencia de personas_afectadas	Funcional / Integración	Componente / Servicio	Alta	Misión EN_CURSO con actualización de H38 o reporte cerrado remoto con detallesEvaluacion.familias	Actualización de misionActual en EvaluacionReporteCierreCard; obtenerReporteVerificacionMision con reportesTerreno remoto; ajuste manual de personas_afectadas con familias declaradas	form.familias se sincroniza si no fue editado; obtenerReporteVerificacionMision y el resumen post-cierre preservan y muestran familias; personas_afectadas coincide con el consolidado enviado al backend	useEffect omite form.familias; obtenerReporteVerificacionMision y actualizarMisionLocal descartan familias; resumen no muestra familias; personas_afectadas manual diverge del recálculo del backend	ABIERTO	30/11/2026 13:43	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-04	Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites máximos entre PWA y sgrai-api	Funcional / Contrato / Offline	Componente / Unidad	Alta	EvaluacionPrioridadCard abierto y esquemas prioridad.ts / rut.ts frente a familia-afectada.schema.ts	contactoRut: "12.345.678-0" en H38; contactoRut: "RUT: 12.345.678-5" y personasElectrodependientes: 600	H38 bloquea apertura de modal con mensaje legible; PWA rechaza o normaliza RUT con prefijos antes de enviar/encolar y homologa max(500) en electrodependientes	H38 abre el modal y expone ZodError JSON crudo; PWA acepta "RUT: 12.345.678-5" (pwaAcepta: true) mientras sgrai-api lo rechaza (apiAcepta: false, HTTP 400 irrecuperable en outbox)	ABIERTO	30/11/2026 13:45	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-05	Piso mínimo de núcleo con contactoObligatorio, renderizado de errores demográficos y alerta única enfocada en H39	Funcional / UX	Componente	Alta	FamiliasTerrenoSection con contactoObligatorio=true y EvaluacionReporteCierreCard con switch FIBE activo	Decremento de nucleoFamiliarTotal a 0; familia con cantidadNinos > nucleoFamiliarTotal; envío con contacto incompleto	nucleoFamiliarTotal impide bajar de 1 en todas las familias bajo FIBE; todos los errores demográficos se muestran; alerta única con scroll/focus al campo faltante	Permite decrementar a 0; solo corrige familias.length === 1; oculta errores de cantidadNinos/discapacidad/electrodependientes; errorValidacion se renderiza duplicado sin focus	ABIERTO	30/11/2026 13:43	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-06	Cobertura de pruebas de FamiliasTerrenoSection, tokens CSS institucionales y cero warnings ESLint en archivos tocados	Calidad / Estática / UI	Componente / Sistema	Media	Rama actual sometida a auditoría de cobertura, estilos y npm run lint	Búsqueda de tests *Familia*, revisión de FamiliasTerrenoSection.module.css vs tokens.css, ejecución npm run lint	Suite unitaria presente para FamiliasTerrenoSection, uso exclusivo de --border-color-neutral / --color-warning, 0 warnings en archivos modificados	Sin FamiliasTerrenoSection.test.tsx; 7 ocurrencias de --color-border inexistente y #e65100 hardcodeado; 1 warning ESLint en cuadrilla/misiones/[id]/page.tsx:150	ABIERTO	30/11/2026 13:41	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-07	Consistencia operativa y estructural del manual docs/manuals/H39-patrulla-enviar-reporte-cerrar.md	Documentación	Sistema	Media	Manual H39 actualizado en rama frente a la UI real de EvaluacionReporteCierreCard	Revisión línea a línea de docs/manuals/H39-patrulla-enviar-reporte-cerrar.md (secciones 4, 5 y 6)	Catastro preliminar y contacto condicional documentados en Paso 4 y sección offline; coincidencia exacta con campos y evidencias visibles en pantalla	Viñeta insertada en ## 6. Permisos de Hardware Requeridos; línea 44 refiere a Estado del terreno inexistente en rama y línea 52 describe evidencia como contenedor pendiente	ABIERTO	30/11/2026 13:40	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H31-PWA-01	Validación Zod aprueba reporte H39 con requiere_asistencia_social=true, familia coherente y contacto preliminar válido	Funcional / Unidad	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true, familias con nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: Ana Veas, contactoTelefono: +56912345678	safeParse retorna success: true conservando familias y datos de contacto preliminares	Prueba aprobada en reporteVerificacion.test.ts (6/6 en 19ms)	APROBADO	30/11/2026 13:43	N/A	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-02	Validación Zod rechaza reporte H39 con requiere_asistencia_social=true sin familias o sin contacto preliminar por familia	Funcional / Negativa	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	Caso A: requiere_asistencia_social: true, familias: []; Caso B: familias sin contactoNombre ni contactoTelefono	safeParse retorna success: false exigiendo al menos una familia y contacto preliminar (nombre >= 2, teléfono >= 7)	Prueba aprobada en reporteVerificacion.test.ts (6/6 en 19ms)	APROBADO	30/11/2026 13:43	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-03	Validación Zod de coherencia demográfica en familiaAfectadaSchema para subgrupos vulnerables	Funcional / Negativa	Unidad	Alta	Esquema familiaAfectadaSchema importado	nucleoFamiliarTotal: 3 con cantidadNinos: 2 + cantidadAdultosMayores: 2, personasDiscapacitadas: 4 o personasElectrodependientes: 4 (mascotasAfectadas: 5)	Rechaza cada exceso demográfico respecto de nucleoFamiliarTotal y permite mascotas independientes	Prueba aprobada en prioridad.test.ts (10/10 en 21ms)	APROBADO	30/11/2026 13:43	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-04	Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío	Funcional / UI / Integración	Componente	Crítica	EvaluacionReporteCierreCard montado con misión EN_CURSO y reporte H38 previo	Switch Requiere Asistencia Social activado, contactoNombre: María Pérez, contactoTelefono: +56912345678, confirmación en ModalConfirmacionReporteCierre	Modal despliega confirmación y dispara enviarReporteVerificacionTerreno con requiere_asistencia_social: true y familias declaradas	Prueba aprobada en EvaluacionReporteCierreCard.test.tsx (6/6 en 989ms) y ModalConfirmacionReporteCierre.test.tsx (2/2 en 247ms)	APROBADO	30/11/2026 13:43	N/A	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-05	Envío online POST /api/misiones/{id}/reporte con familias y contacto preliminar, transición a COMPLETADA y liberación de patrulla	Funcional / Servicio	Servicio	Crítica	navigator.onLine = true y respuesta mock 201 Created	Payload con dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true y familias[0] con contacto preliminar	Servicio retorna ok: true, offline: false, actualiza misión a COMPLETADA, estadoPatrulla: DISPONIBLE y persiste en IndexedDB	Prueba aprobada en reporteVerificacionService.test.ts (5/5 en 39ms)	APROBADO	30/11/2026 13:43	N/A	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-06	Encolamiento offline (outbox) de reporte de cierre ENVIAR_REPORTE y manejo de errores RBAC 403 y conflicto 409	Resiliencia / Seguridad	Servicio	Alta	Pruebas con navigator.onLine = false, HTTP 403 y HTTP 409	dictamen: NO_ABORDABLE offline; respuestas simuladas 403 Forbidden (reportes:crear) y 409 Conflict	Encola acción ENVIAR_REPORTE con sincronizacionPendiente: true offline; propaga errores descriptivos en 403 y 409	Pruebas aprobadas en reporteVerificacionService.test.ts (5/5 en 39ms)	APROBADO	30/11/2026 13:43	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-07	Hidratación de contactos preliminares (contactoNombre, contactoTelefono, contactoRut) en prioridadService con alias camelCase y snake_case	Funcional / Servicio	Servicio	Alta	Reporte remoto en mision.datosAdicionales.reportesTerreno con detallesEvaluacion.familias	Lectura en obtenerReportesPrioridadMision con campos contactoNombre/contacto_nombre, contactoTelefono/contacto_telefono y contactoRut/contacto_rut	Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos	Verificado por inspección y regresión en prioridadService.test.ts (8/8 en 22ms)	APROBADO	30/11/2026 13:44	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-08	Integración en página de detalle de patrulla (/patrulla/misiones/[id]) para flujos H38 y H39	Integración	Página	Alta	PatrullaMisionDetailPage con tipología/prioridad completadas	Ejecución de suites PatrullaPrioridad.test.tsx y PatrullaReporteCierre.test.tsx	Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a /patrulla/misiones	Pruebas aprobadas (PatrullaPrioridad: 2/2 en 366ms; PatrullaReporteCierre: 2/2 en 362ms)	APROBADO	30/11/2026 13:44	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-09	Compatibilidad PageProps con params: Promise<{ id: string }> en vista de detalle de cuadrilla (Next.js 16)	Compilación / Regresión	Página	Media	Vista src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx y CuadrillaDetailPage.test.tsx	npx tsc --noEmit, npm run build y CuadrillaDetailPage.test.tsx	Compilación Next.js 16 sin errores de contrato PageProps y pruebas de rechazo/evidencia de cuadrilla en verde	tsc --noEmit (exit 0), npm run build (exit 0) y CuadrillaDetailPage.test.tsx (5/5 en 480ms)	APROBADO	30/11/2026 13:43	N/A	fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16
CP-H31-PWA-10	Aislamiento estricto de roles en sgrai-pwa (ausencia de vistas de Encargado / /gestion/asistente-social)	Seguridad / Arquitectura	Sistema	Crítica	Revisión de rutas en src/app/ y archivos modificados en la rama	Inspección de árbol src/app/ y git diff develop...HEAD --stat	Cero rutas, vistas o servicios exclusivos del rol ENCARGADO (/gestion/asistente-social) dentro de sgrai-pwa	Verificado: rutas de sgrai-pwa limitadas a /, /login, /perfil, /patrulla/misiones, /cuadrilla/misiones	APROBADO	30/11/2026 13:41	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-11	Ergonomía táctil de terreno (>= 48px), Flat UI (border-radius: 0), tipografía institucional y cero emojis en UI	Diseño Institucional / UX	Componente	Alta	Componentes y hojas CSS modificados/creados en src/	Inspección de FamiliasTerrenoSection.module.css y escaneo Unicode \p{Extended_Pictographic} sobre src/	Todos los controles interactivos con min-height: 48px, esquinas rectas 0px, iconografía lucide-react y 0 emojis	Verificado: 0 emojis en src/, border-radius: 0 en todas las reglas y min-height: 48px en todos los botones e inputs de FamiliasTerrenoSection	APROBADO	30/11/2026 13:41	N/A	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-12	Regresión integral de suite automatizada completa (npm test) y empaquetado productivo (npm run build)	Regresión / Build	Sistema	Crítica	Dependencias instaladas en workspace limpio sin modificaciones locales	Ejecución de npm test y npm run build	100% de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa	56 test files / 271 tests aprobados (10.82s); npm run build completado (exit 0, 8/8 páginas estáticas)	APROBADO	30/11/2026 13:41	N/A	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola

### 5.1. Verificación de Divergencia y Conflictos contra `develop` (`BUG-H31-PWA-01`)

```bash
git rev-list --left-right --count develop...HEAD
git merge-tree $(git merge-base develop HEAD) develop HEAD | awk '/^changed in both/{inboth=1; file=""} inboth && /^  their/{file=$4} inboth && /^\+<<<<<<</{print "CONFLICT:", file; inboth=0}'
```

**Evidencia Obtenida:**
```text
105	4
CONFLICT: src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx
CONFLICT: src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx
CONFLICT: src/components/misiones/EvaluacionPrioridadCard.tsx
CONFLICT: src/components/misiones/EvaluacionReporteCierreCard.tsx
CONFLICT: src/components/misiones/ModalConfirmacionReporteCierre.tsx
CONFLICT: src/services/reporteVerificacionService.ts
```

### 5.2. Reproducción Determinista de `BUG-H31-PWA-02` (Decremento Congelado) y `BUG-H31-PWA-04` (Divergencia RUT)

```bash
node -e "
const esbuild = require('esbuild');
const out = esbuild.buildSync({
  entryPoints: ['src/lib/validations/prioridad.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  alias: { '@/types/offline': './src/types/offline.ts' },
});
const mod = { exports: {} };
new Function('exports', 'require', 'module', out.outputFiles[0].text)(mod.exports, require, mod);
const { consolidarEvaluacionFamilias, calcularPrioridadSugerida, familiaAfectadaSchema, VALORES_INICIALES_EVALUACION_PRIORIDAD } = mod.exports;

const estadoPrevio = {
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
  nucleoFamiliarTotal: 4,
  cantidadNinos: 2,
  viviendasAfectadas: 1,
  familias: [{ ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0], nucleoFamiliarTotal: 4, cantidadNinos: 2 }],
};
const familiasTrasDecremento = [{ ...estadoPrevio.familias[0], nucleoFamiliarTotal: 3, cantidadNinos: 1 }];
const consolidado = consolidarEvaluacionFamilias({ ...estadoPrevio, familias: familiasTrasDecremento });
console.log('TEST_DECREMENTO:', JSON.stringify({
  esperadoNucleo: 3,
  obtenidoNucleo: consolidado.nucleoFamiliarTotal,
  esperadoNinos: 1,
  obtenidoNinos: consolidado.cantidadNinos,
  prioridadObtenida: calcularPrioridadSugerida({ ...estadoPrevio, ...consolidado, familias: familiasTrasDecremento }).prioridadSugerida
}));

const rutConBasura = 'RUT: 12.345.678-5';
const resPwa = familiaAfectadaSchema.safeParse({
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
  nucleoFamiliarTotal: 2,
  contactoNombre: 'Ana Veas',
  contactoTelefono: '+56912345678',
  contactoRut: rutConBasura,
});
const limpioApi = rutConBasura.replace(/\./g, '').replace(/-/g, '').trim().toUpperCase();
const validoApi = /^\d{7,8}[0-9K]$/.test(limpioApi);
console.log('TEST_RUT_DIVERGENCIA:', JSON.stringify({
  rutIngresado: rutConBasura,
  pwaAcepta: resPwa.success,
  pwaEnviaRaw: resPwa.success ? resPwa.data.contactoRut : null,
  apiAcepta: validoApi,
}));
"
```

**Evidencia Obtenida:**
```text
TEST_DECREMENTO: {"esperadoNucleo":3,"obtenidoNucleo":4,"esperadoNinos":1,"obtenidoNinos":2,"prioridadObtenida":"ALTA"}
TEST_RUT_DIVERGENCIA: {"rutIngresado":"RUT: 12.345.678-5","pwaAcepta":true,"pwaEnviaRaw":"RUT: 12.345.678-5","apiAcepta":false}
```

### 5.3. Ejecución de Suites Automatizadas Dirigidas (Vitest)

```bash
npx vitest run \
  src/lib/validations/__tests__/prioridad.test.ts \
  src/lib/validations/__tests__/reporteVerificacion.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx \
  src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx \
  src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx \
  src/app/\(terreno\)/cuadrilla/misiones/\[id\]/__tests__/CuadrillaDetailPage.test.tsx
```

**Evidencia Obtenida:**
```text
 ✓ src/lib/validations/__tests__/prioridad.test.ts (10 tests) 21ms
 ✓ src/lib/validations/__tests__/reporteVerificacion.test.ts (6 tests) 19ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (5 tests) 39ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx (2 tests) 247ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (5 tests) 480ms
 ✓ src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx (6 tests) 989ms
 ✓ src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx (8 tests) 1165ms

 Test Files  7 passed (7)
      Tests  42 passed (42)
   Duration  3.48s
```

```bash
npx vitest run \
  src/services/__tests__/prioridadService.test.ts \
  src/app/\(terreno\)/patrulla/misiones/\[id\]/__tests__/PatrullaPrioridad.test.tsx \
  src/app/\(terreno\)/patrulla/misiones/\[id\]/__tests__/PatrullaReporteCierre.test.tsx
```

**Evidencia Obtenida:**
```text
 ✓ src/services/__tests__/prioridadService.test.ts (8 tests) 22ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (2 tests) 362ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaPrioridad.test.tsx (2 tests) 366ms

 Test Files  3 passed (3)
      Tests  12 passed (12)
   Duration  1.76s
```

### 5.4. Ejecución de Suite Completa, Linter, Tipos y Build de Producción

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build
```

**Evidencia Obtenida:**
```text
# npm test
 Test Files  56 passed (56)
      Tests  271 passed (271)
   Duration  10.82s
TEST_EXIT=0

# npx tsc --noEmit
TSC_EXIT=0

# npm run lint
/home/ds2fery/Documentos/Proyecto/sgrai-uach/web-app/src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx
  150:5  warning  'prioridadClase' is assigned a value but never used  @typescript-eslint/no-unused-vars
✖ 1 problem (0 errors, 1 warning)
LINT_EXIT=0

# npm run build
✓ Compiled successfully in 11.9s
✓ Finished TypeScript in 7.7s
✓ Generating static pages using 11 workers (8/8) in 557ms
BUILD_EXIT=0
```

### 5.5. Verificación Estática de Tokens CSS, Ausencia de Emojis y Cobertura de Pruebas (`BUG-H31-PWA-06`)

```bash
find src -iname "*Familia*"
grep -rn "color-border" src/styles/tokens.css src/components/misiones/FamiliasTerrenoSection.module.css
```

**Evidencia Obtenida:**
```text
src/components/misiones/FamiliasTerrenoSection.module.css
src/components/misiones/FamiliasTerrenoSection.tsx

src/components/misiones/FamiliasTerrenoSection.module.css:52:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:92:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:131:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:168:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:224:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:257:  border: 1px solid var(--color-border, #d1d5db);
src/components/misiones/FamiliasTerrenoSection.module.css:296:  border: 1px solid var(--color-border, #d1d5db);
```

### 5.6. Comandos de Verificación HTTP/cURL de Integración (Entorno con `sgrai-api` en `localhost:4001`)

Durante la auditoría inicial se comprobó el estado de los servicios locales:

```bash
curl -sS -m 2 -o /dev/null -w "API_4001_HTTP=%{http_code}\n" http://localhost:4001/openapi.json
```

**Evidencia Obtenida:**
```text
curl: (7) Failed to connect to localhost:4001 after 0 ms: Could not connect to server
API_4001_HTTP=000
```

Una vez desplegado `sgrai-api` en el ciclo de Re-Test, se deben ejecutar los siguientes comandos de verificación contractual extremo a extremo:

1. **Regeneración y verificación del contrato OpenAPI en `sgrai-pwa`:**
```bash
npm run api:generate
```

2. **Cierre de verificación H39 con derivación social y contacto preliminar por familia (caso feliz `201 Created`):**
```bash
curl -i -X POST "http://localhost:4001/api/misiones/<MISION_ID>/reporte" \
  -H "Authorization: Bearer <TOKEN_PATRULLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "dictamen": "REQUIERE_CUADRILLA",
    "resumen_tecnico": "Anegamiento severo en pasaje con dos viviendas comprometidas y derivación social.",
    "estado_terreno": "CRITICO",
    "personas_afectadas": 4,
    "requiere_asistencia_social": true,
    "familias": [
      {
        "id": "fam-1",
        "referencia": "Casa 14",
        "nucleoFamiliarTotal": 4,
        "cantidadNinos": 1,
        "cantidadAdultosMayores": 1,
        "personasDiscapacitadas": 0,
        "personasElectrodependientes": 0,
        "mascotasAfectadas": 1,
        "nivelCompromisoVivienda": "MODERADO",
        "contactoNombre": "Ana Veas",
        "contactoTelefono": "+56912345678",
        "contactoRut": "12345678-5"
      }
    ]
  }'
```

3. **Rechazo contractual ante `requiere_asistencia_social: true` sin contacto preliminar (`400 Bad Request`):**
```bash
curl -i -X POST "http://localhost:4001/api/misiones/<MISION_ID>/reporte" \
  -H "Authorization: Bearer <TOKEN_PATRULLA>" \
  -H "Content-Type: application/json" \
  -d '{
    "dictamen": "REQUIERE_CUADRILLA",
    "resumen_tecnico": "Anegamiento con requerimiento social sin datos de contacto preliminar.",
    "estado_terreno": "CRITICO",
    "personas_afectadas": 3,
    "requiere_asistencia_social": true,
    "familias": [
      {
        "id": "fam-1",
        "nucleoFamiliarTotal": 3,
        "cantidadNinos": 1,
        "cantidadAdultosMayores": 0,
        "personasDiscapacitadas": 0,
        "personasElectrodependientes": 0,
        "mascotasAfectadas": 0,
        "nivelCompromisoVivienda": "LEVE"
      }
    ]
  }'
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Código CA | Criterio de Aceptación / Requisito Auditado | Repositorio Responsable | Casos / Defectos Asociados en `sgrai-pwa` | Estado en `sgrai-pwa` |
|---|---|---|---|---|
| CA-01 | En `/gestion/asistente-social`, los registros `PENDIENTE` muestran la acción `'Asignar Asistente'` | `sgrai-web` (exclusivo rol `ENCARGADO`) | `CP-H31-PWA-10` | No aplica (aislamiento de rol verificado) |
| CA-02 | Al accionar, se despliega selector modal con profesionales `ASISTENTE_SOCIAL` en estado `disponible` | `sgrai-web` / `sgrai-api` | `CP-H31-PWA-10` | No aplica (aislamiento de rol verificado) |
| CA-03 | Actualización atómica en `evento_asistencia_social`: `asistente_social_id = usuario.id` y transición `PENDIENTE` → `ASIGNADO` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Fuera de alcance local (contrato OpenAPI pendiente de regeneración) |
| CA-04 | Registro de trazabilidad de asignación (`actualizado_en = CURRENT_TIMESTAMP`) | `sgrai-api` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-05 | Emisión WebSocket `asistencia_social:actualizada` hacia sala `asistente_social` y Centro de Mando | `sgrai-api` / `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-06 | Actualización inmediata del badge a `ASIGNADO` sin recargar la lista en `/gestion/asistente-social` | `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-07 | Endpoint `PATCH /api/eventos-atp/asistencia-social/{id}` protegido con permiso RBAC `asistencia_social:crear` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Contrato OpenAPI pendiente de sincronización en `sgrai-pwa` |
| INT-PWA-01 | Reutilización del catastro preliminar por familia (H38 → H39) con coherencia demográfica y delimitación respecto a FIBE | `sgrai-pwa` | `CP-H31-PWA-03`, `CP-H31-PWA-07`, `BUG-H31-PWA-02`, `BUG-H31-PWA-03`, `BUG-H31-PWA-05` | **Con observaciones (`3` defectos abiertos)** |
| INT-PWA-02 | Obligatoriedad condicional de familias y contacto preliminar (`nombre`, `teléfono`, `RUT` opcional) al activar asistencia social en H39 | `sgrai-pwa` | `CP-H31-PWA-01`, `CP-H31-PWA-02`, `CP-H31-PWA-04`, `CP-H31-PWA-05`, `BUG-H31-PWA-04`, `BUG-H31-PWA-05` | **Con observaciones (`2` defectos abiertos)** |
| INT-PWA-03 | Alineación OpenAPI, consumo vía `openapi-fetch`, integración limpia con `develop` y modo Offline-First seguro | `sgrai-pwa` | `CP-H31-PWA-06`, `CP-H31-PWA-09`, `CP-H31-PWA-12`, `BUG-H31-PWA-01`, `BUG-H31-PWA-04` | **Bloqueado (`2` defectos abiertos)** |
| INT-PWA-04 | Estándar Flat UI, ergonomía táctil (`>= 48px`), tokens CSS institucionales, cobertura de pruebas y manual operativo H39 | `sgrai-pwa` | `CP-H31-PWA-11`, `BUG-H31-PWA-06`, `BUG-H31-PWA-07` | **Con observaciones (`2` defectos abiertos)** |

