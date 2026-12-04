# Auditoría Técnica y Matriz de Casos de Prueba — HU-31: Asignar Asistente Social a Eventos Manuales (Contraparte de Terreno `sgrai-pwa`)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h31-asignar-asistente-eventos-manuales`  
**Historia de Usuario:** HU-31 — Asignar Asistente Social a Eventos Manuales de Asistencia Social (H28) y estandarización del catastro preliminar por familia para derivación social  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `30/11/2026 13:45 -03:00`  
**Fecha y Hora de Re-Test:** `02/12/2026 18:36 -03:00`  
**Entorno de Ejecución:** Linux, Node.js, Vitest v3.2.7, React Testing Library v16.3.3, JSDOM, Fake IndexedDB, TypeScript v5 (`tsc --noEmit`), Next.js 16.3.4 (Webpack), ESLint v9  
**Dictamen de Auditoría:** **RECHAZADO — CAMBIOS SOLICITADOS (`2` defectos abiertos: `1` Alto residual y `1` Medio; `6` defectos subsanados y `12` casos funcionales aprobados)**

---

## Alcance Arquitectónico en `sgrai-pwa`

Conforme a la separación estricta de roles del sistema SGRAI, el repositorio `sgrai-pwa` atiende exclusivamente a los roles de terreno **Patrulla Verificadora** (`PATRULLA_VERIFICADORA`) y **Delegado de Cuadrilla** (`DELEGADO_CUADRILLA`). Las vistas administrativas del rol **Encargado** —en particular `/gestion/asistente-social`, el modal selector de profesionales con rol `ASISTENTE_SOCIAL` en estado `disponible`, la mutación `PATCH /api/eventos-atp/asistencia-social/{id}` con permiso RBAC `asistencia_social:crear` y la difusión del evento WebSocket `asistencia_social:actualizada`— pertenecen a `sgrai-web` y `sgrai-api`, quedando excluidas del cliente móvil.

Dentro de la rama `feature/h31-asignar-asistente-eventos-manuales` de `sgrai-pwa`, se audita la contraparte operativa en terreno que alimenta el ciclo de derivación social hacia HU-28 / HU-31 y los ajustes técnicos incorporados en la rama:

1. **Reutilización del catastro preliminar por familia (H38 → H39) y contacto condicional:** Extracción del componente reutilizable `FamiliasTerrenoSection`, captura de datos preliminares de contacto por familia (`contactoNombre`, `contactoTelefono`, `contactoRut`) con obligatoriedad condicional al activar **Requiere Asistencia Social (Levantamiento Ficha FIBE)** en el cierre de verificación (H39), y delimitación explícita respecto a la FIBE formal.
2. **Validación de coherencia demográfica:** Restricciones de subgrupos vulnerables respecto del tamaño del núcleo familiar (`cantidadNinos + cantidadAdultosMayores <= nucleoFamiliarTotal`, `personasDiscapacitadas <= nucleoFamiliarTotal`, `personasElectrodependientes <= nucleoFamiliarTotal` con tope `500`) y validación Módulo 11 para RUT preliminar opcional.
3. **Alineación de `PageProps` en Cuadrilla con Next.js 16:** Actualización del tipado `params: Promise<{ id: string }>` en `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y su suite de pruebas.
4. **Aislamiento de roles:** Verificación de que no se hayan introducido vistas, rutas ni contratos del rol `ENCARGADO` en `sgrai-pwa`.

---

## 1. Resumen Ejecutivo

En el ciclo de **Re-Test** ejecutado el `02/12/2026` tras la integración de `develop` y la aplicación del commit `fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)`, se verificó la **subsanación íntegra de 6 de los 7 defectos** levantados en la auditoría inicial (`BUG-H31-PWA-01`, `BUG-H31-PWA-02`, `BUG-H31-PWA-04`, `BUG-H31-PWA-05`, `BUG-H31-PWA-06` y `BUG-H31-PWA-07`), junto con el paso en verde de la suite completa (`71` archivos / `412` tests en `22.88s`), verificación estricta de tipos TypeScript (`0` errores), ESLint (`0` errores y `0` advertencias), build productivo Next.js (`exit 0`, `8/8` rutas), integración sin conflictos con `develop` (`0` conflictos) y cumplimiento de diseño institucional (`0` emojis, `border-radius: 0`, tipografía local Noto Sans sin `next/font/google`).

Sin embargo, durante la verificación forense de paridad con `sgrai-api` persistió **1 defecto residual de severidad Alta (`BUG-H31-PWA-03`)** y se identificó **1 defecto de severidad Media (`BUG-H31-PWA-08`)** que impiden otorgar la aprobación definitiva hasta su corrección:

- **Pérdida silenciosa de `personas_afectadas` manual ante familia vacía (`BUG-H31-PWA-03`, Alta — Residual):** Aunque se implementó la sincronización de `familias`, el mapeo post-cierre y el modo solo lectura cuando `sumaIntegrantesFamilias > 0`, cualquier evaluación previa H38 sin integrantes declarados (o una tarjeta de familia vacía en H39 con `nucleoFamiliarTotal = 0`) mantiene `tieneFamiliasDeclaradas === false`. Esto permite editar `personas_afectadas` manualmente (ej. `7`) y confirmarlo en el modal, pero `reporteVerificacionService.ts` envía igual `familias: [{ nucleoFamiliarTotal: 0, ... }]`, provocando que `sgrai-api` (`mision.repository.ts:1457-1467`) descarte el conteo manual y persista `0` en PostgreSQL.
- **Brecha residual de validación previa de esquema raíz y longitud máxima de contacto (`BUG-H31-PWA-08`, Media):** `evaluacionTerrenoBaseSchema` en `src/lib/validations/prioridad.ts:259` mantiene `personasElectrodependientes` con límite `999` en el total raíz mientras `sgrai-api` (`prioridad.schema.ts:99`) exige `max(500)`; además, los campos `contactoNombre`, `contactoTelefono` y `contactoRut` en `FamiliasTerrenoSection.tsx` carecen de atributo `maxLength` y validación preventiva en `validarCoherenciaFamiliaTerreno`, permitiendo que cadenas extensas abran el modal de H38 y disparen un `ZodError` sin formatear al confirmar.

| Indicador / Verificación | Auditoría Inicial (`30/11/2026`) | Re-Test (`02/12/2026`) | Observación Técnica |
|---|---|---|---|
| Total de ítems en matriz (HU-31 PWA) | `19` ítems (`7` defectos + `12` casos) | `20` ítems (`8` defectos + `12` casos) | `6` defectos `CORREGIDO`, `2` `ABIERTO` (`0` Críticos), `12` `APROBADO` |
| Defectos abiertos por severidad | `2` Crítica, `3` Alta, `2` Media | `0` Crítica, `1` Alta, `1` Media | Bloqueantes Críticos subsanados; resta cierre de `BUG-H31-PWA-03` y `08` |
| Suite automatizada completa (`npm test`) | `56` archivos / `271` tests (`10.82s`) | `71` archivos / `412` tests (`22.88s`) | `100%` en verde, incluye nueva suite `FamiliasTerrenoSection.test.tsx` (`4/4`) |
| Subconjunto dirigido H31 / H38 / H39 / Cuadrilla | `10` archivos / `54` tests | `11` archivos / `76` tests (`3.33s`) | `76/76` aprobados incluyendo regresiones de `BUG-H31-PWA-02`, `03`, `04`, `05`, `06` |
| Análisis estático ESLint (`npm run lint`) | `0` errores, `1` advertencia (`exit 0`) | `0` errores, `0` advertencias (`exit 0`) | Eliminada advertencia `prioridadClase` en `cuadrilla/misiones/[id]/page.tsx` |
| Verificación de tipos (`npx tsc --noEmit`) | `0` errores (`exit 0`) | `0` errores (`exit 0`) | Tipado estricto derivado de OpenAPI compilado sin errores |
| Build de producción (`npm run build`) | Aprobado (`exit 0`, `11.9s`) | Aprobado (`exit 0`, `20.4s`) | `8/8` rutas generadas correctamente con Next.js 16.3.4 (Webpack) |
| Estado frente a `develop` (`git merge-tree`) | **FALLIDO** (`105` detrás, `6` conflictos) | **APROBADO** (`0` detrás, `0` conflictos) | `develop` integrado limpiamente y OpenAPI `api-generated.d.ts` regenerado |
| Auditoría visual y estática (`src/`) | `7` usos de `--color-border` inexistente | **Limpio (`0` hallazgos)** | `0` emojis, `0` `any`, `0` `next/font/google`, `0` bypass demo, tokens CSS válidos |

---

## 2. Registro Técnico de Defectos

### BUG-H31-PWA-01 — Divergencia severa con `develop` (`6` archivos en conflicto), OpenAPI `api-generated.d.ts` desactualizado y regresión a `fetch()` con bypass `DEV_PATRULLA_TOKEN`
- **Severidad:** Crítica (Bloqueante de integración y contrato)
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivos auditados:**
  - `src/types/api-generated.d.ts` (líneas 6275–6835, 11602–11700, 15046–15575)
  - `src/types/offline.ts` (líneas 88–206)
  - `src/services/prioridadService.ts` (líneas 1, 429–435, 506–527, 622–628)
  - `src/services/reporteVerificacionService.ts` (líneas 1, 257–274, 414–422)
  - `src/services/misionesService.ts` (líneas 268–274)
- **Evidencia de Remediación en Re-Test:**
  - `git merge-tree $(git merge-base develop HEAD) develop HEAD` reportó `0` conflictos (`git rev-list --left-right --count develop...HEAD`: `0 7`).
  - `api-generated.d.ts` fue regenerado incluyendo `FamiliaAfectadaInput`, `CrearReporteVerificacionInput.familias`, los endpoints `/api/incidentes/{id}/prioridad` y `/api/eventos-atp/asistencia-social/{id}`.
  - `offline.ts` deriva `TipoIncidenteCatalogoItem`, `ReclasificarTipologiaPayload`, `CalcularPrioridadPayload`, `AsignarPrioridadPayload` y `CrearReporteVerificacionPayload` desde OpenAPI; `prioridadService.ts` y `reporteVerificacionService.ts` consumen `apiClient` (`openapi-fetch`) sin `fetch()` directo ni bypass `DEV_PATRULLA_TOKEN` (`0` coincidencias en `src/services/`).

---

### BUG-H31-PWA-02 — Totales y prioridad sugerida congelados al decrementar contadores de una sola familia en `EvaluacionPrioridadCard`
- **Severidad:** Crítica (Corrupción de cálculo operativo y payload)
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivos auditados:**
  - `src/lib/validations/prioridad.ts` (líneas 327–372)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (líneas 563–577)
  - `src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx` (líneas 457–493)
  - `src/lib/validations/__tests__/prioridad.test.ts` (líneas 85–103)
- **Evidencia de Remediación en Re-Test:**
  - Se eliminó la rama de prevalencia global en `consolidarEvaluacionFamilias`, calculando todos los totales agregados (`nucleoFamiliarTotal`, `cantidadNinos`, `cantidadAdultosMayores`, `personasDiscapacitadas`, `personasElectrodependientes`, `mascotasAfectadas`, `viviendasAfectadas`, `nivelCompromisoVivienda`) directamente desde `evaluacion.familias`.
  - Verificado en ejecución Node (`RETEST_DECREMENTO`: `esperadoNucleo: 3, obtenidoNucleo: 3, esperadoNinos: 1, obtenidoNinos: 1`) y en la prueba de regresión de `EvaluacionPrioridadCard.test.tsx` (`ALTA` → `MEDIA` al decrementar).

---

### BUG-H31-PWA-03 — Pérdida y desincronización de `familias` en la reutilización H38 → H39, hidratación post-cierre y envío de familia vacía (`nucleoFamiliarTotal: 0`) sobrescribiendo `personas_afectadas` manual
- **Severidad:** Alta
- **Estado:** **ABIERTO (Residual detectado en Re-Test — `02/12/2026 18:34`)**
- **Archivos afectados:**
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 101–128, 154–183, 248–253, 881–889)
  - `src/services/reporteVerificacionService.ts` (líneas 246–274)
- **Avances verificados en Re-Test:**
  - `EvaluacionReporteCierreCard.tsx` incorpora `familiasEditadasManualmente` y sincroniza `form.familias` cuando llega un reporte H38 actualizado.
  - `reporteVerificacionService.ts` (`obtenerReporteVerificacionMision` y `actualizarMisionLocal`) preserva `detallesEvaluacion.familias`, y `ResumenReporteTerreno` renderiza el listado `Catastro Preliminar por Familia` (`data-testid="resumen-familias-cierre"`).
  - Cuando existen familias con integrantes (`sumaIntegrantesFamilias > 0`), el campo `personas_afectadas` queda bloqueado en modo `readOnly`.
- **Defecto residual abierto:**
  - `EvaluacionPrioridadCard` inicializa toda evaluación H38 con `VALORES_INICIALES_EVALUACION_PRIORIDAD.familias`, que contiene una familia placeholder vacía (`id: 'fam-1'`, `nucleoFamiliarTotal: 0`, `nivelCompromisoVivienda: 'SIN_DANO'`). Si la patrulla envía H38 sin agregar integrantes (o en H39 agrega una familia sin incrementar su núcleo desde `0` con FIBE desactivado), `EvaluacionReporteCierreCard` (líneas 252–253) evalúa `tieneFamiliasDeclaradas === false` y mantiene editable `personas_afectadas`.
  - Al ingresar manualmente `personas_afectadas: 7`, el modal confirma `Personas Damnificadas: 7`, pero `reporteVerificacionService.ts` (líneas 268–270) incluye `familias: [{ id: 'fam-1', nucleoFamiliarTotal: 0, ... }]` en `payloadMutacion`. En `sgrai-api` (`mision.repository.ts:1457–1467`), la presencia de `familias.length > 0` fuerza `personasAfectadasFinal = consolidadoFamilias.nucleoFamiliarTotal` (`0`), sobrescribiendo silenciosamente `7` con `0` en base de datos (`TEST_0_FAMILIA_VS_MANUAL`).
- **Impacto:** Pérdida silenciosa del conteo de personas damnificadas en PostgreSQL y discordancia entre el resumen local de la PWA (`7`) y el registro oficial del Centro de Mando (`0`).

---

### BUG-H31-PWA-04 — Omisión de validación previa de RUT/familias en `EvaluacionPrioridadCard` y divergencia de validación RUT/límites PWA vs `sgrai-api`
- **Severidad:** Alta
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivos auditados:**
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (líneas 348–364)
  - `src/lib/validations/rut.ts` (líneas 10–14)
  - `src/lib/validations/prioridad.ts` (líneas 61–65, 133, 154, 183–189)
  - `src/services/reporteVerificacionService.ts` (líneas 246–255)
  - `src/lib/validations/__tests__/prioridad.test.ts` (líneas 200–257)
- **Evidencia de Remediación en Re-Test:**
  - `EvaluacionPrioridadCard.handlePreConfirmar` ejecuta `validarCoherenciaFamiliaTerreno(fam, false)` bloqueando la apertura del modal y enfocando `#fam-contacto-rut-${fam.id}` ante RUT inválido (verificado en `EvaluacionPrioridadCard.test.tsx`).
  - `validarRutChileno` homologa la expresión regular estricta `/^\d{7,8}[0-9K]$/` (rechaza `"RUT: 12.345.678-5"`), y tanto `familiaAfectadaSchema` como `reporteVerificacionService.ts` normalizan el RUT válido vía `formatearRut(..., false)` (`"12345678-5"`).
  - `contadorElectrodependientesSchema`, `FamiliasTerrenoSection.tsx` y `validarCoherenciaFamiliaTerreno` restringen `personasElectrodependientes <= 500` por familia (verificado en `RETEST_RUT_Y_LIMITES`).

---

### BUG-H31-PWA-05 — Deficiencias de control de límites, visibilidad de errores demográficos y alertas duplicadas en `FamiliasTerrenoSection` y `EvaluacionReporteCierreCard`
- **Severidad:** Alta
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivos auditados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (líneas 43–69, 274–293)
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (líneas 255–291, 351–361, 842–848, 932–950)
  - `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx` (líneas 25–80)
  - `src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx` (líneas 349–422)
- **Evidencia de Remediación en Re-Test:**
  - `obtenerRangoContadorFamilia` impone `min: Math.max(contactoObligatorio ? 1 : 0, minimoNucleo)` y el switch FIBE corrige a `1` todas las familias con `nucleoFamiliarTotal < 1` cuando hay múltiples hogares.
  - `FamiliasTerrenoSection` renderiza `errores.cantidadNinos`, `errores.personasDiscapacitadas` y `errores.personasElectrodependientes`.
  - `EvaluacionReporteCierreCard` incluye `errorFamiliasValidacion` en `formularioValido` y la nota guía, enfoca el campo de contacto inválido mediante `scrollIntoView`/`focus` y suprime el bloque duplicado de alerta (verificado con `expect(alertasFamilia).toHaveLength(1)`).

---

### BUG-H31-PWA-06 — Cobertura de pruebas incompleta (`FamiliasTerrenoSection`), token CSS inexistente `--color-border` y advertencia ESLint activa
- **Severidad:** Media
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivos auditados:**
  - `src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx` (nuevo, `4/4` tests aprobados)
  - `src/components/misiones/FamiliasTerrenoSection.module.css` (líneas 52, 92, 131, 168, 224, 240, 257, 296)
  - `src/lib/validations/__tests__/prioridad.test.ts` (`12/12` tests aprobados)
  - `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx`
- **Evidencia de Remediación en Re-Test:**
  - `FamiliasTerrenoSection.test.tsx` cubre piso mínimo FIBE, tope `500` de electrodependientes, mensajes de coherencia demográfica, RUT inválido y alta/baja de familias (`4/4` en `335ms`).
  - `FamiliasTerrenoSection.module.css` migrado a `var(--border-color-neutral, #DFE3E8)` y `var(--color-warning, #E65100)` (`0` coincidencias de tokens inválidos o colores hardcodeados).
  - `npm run lint` finalizó con `0` errores y `0` advertencias (`exit 0`).

---

### BUG-H31-PWA-07 — Inconsistencias y ubicación incorrecta en el manual de usuario `H39-patrulla-enviar-reporte-cerrar.md`
- **Severidad:** Media
- **Estado:** **CORREGIDO (Verificado en Re-Test — `02/12/2026 18:35`)**
- **Archivo auditado:** `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` (líneas 44, 50–56, 66–68, 77–81)
- **Evidencia de Remediación en Re-Test:**
  - La documentación de catastro preliminar por familia y contacto condicional se reubicó dentro de `## 4. Instrucciones Paso a Paso` (Paso 4) y en `## 5. Comportamiento sin Conexión` (`1. Validación Local Previa`), actualizando la descripción de `CargaEvidenciaCard` (H43) y alineando el selector `Estado del terreno` con la interfaz restaurada desde `develop`.

---

### BUG-H31-PWA-08 — Tope `max(999)` en esquema raíz `personasElectrodependientes` (`prioridad.ts`) y ausencia de límites/validación preventiva de longitud en campos de contacto (`FamiliasTerrenoSection`)
- **Severidad:** Media
- **Estado:** **ABIERTO (Detectado en Re-Test — `02/12/2026 18:36`)**
- **Archivos afectados:**
  - `src/lib/validations/prioridad.ts` (líneas 190–202, 259)
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (líneas 355–420)
- **Descripción:**
  1. En `src/lib/validations/prioridad.ts:259`, el atributo agregado raíz `personasElectrodependientes` de `evaluacionTerrenoBaseSchema` sigue utilizando `contadorEnteroSchema` (`max(999)`), permitiendo que la suma de `2` familias (`300 + 300 = 600`) apruebe `asignarPrioridadSchema` en PWA mientras `sgrai-api` (`prioridad.schema.ts:99`) limita `personasElectrodependientes` raíz a `.max(500)`.
  2. En `src/components/misiones/FamiliasTerrenoSection.tsx` (líneas 355–420), los `<input>` de `contactoNombre`, `contactoTelefono` y `contactoRut` omiten atributos `maxLength` (`150`, `50` y `20`), y `validarCoherenciaFamiliaTerreno` no verifica el máximo de caracteres de nombre/teléfono, provocando que entradas extensas superen `handlePreConfirmar` en H38 y disparen un `ZodError` sin formatear al confirmar (`CHECK_EDGE_CASES`).
- **Impacto:** Posible rechazo HTTP `400` del backend ante sumas multi-familia `> 500` y exposición de error Zod crudo en UI ante nombres o teléfonos que excedan el máximo contractual.

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-H31-PWA-03 | Sincronización reactiva H38 → H39, hidratación post-cierre y consistencia de `familias` vacías (`nucleoFamiliarTotal: 0`) vs `personas_afectadas` manual | Funcional / Integración | Componente / Servicio | Alta | Misión `EN_CURSO` con H38 sin integrantes (`fam-1.nucleoFamiliarTotal: 0`) o tarjeta familiar vacía en H39 | Edición manual de `personas_afectadas: 7` con `familias: [{ id: "fam-1", nucleoFamiliarTotal: 0 }]` y `requiere_asistencia_social: false` | Sincronización H38→H39, preservación post-cierre y consistencia estricta entre `personas_afectadas` confirmado en UI y el persistido por `sgrai-api` | Sync H38→H39 y resumen post-cierre corregidos, pero `reporteVerificacionService` envía `familias` con `nucleo: 0` junto a `personas_afectadas: 7`, sobrescrito a `0` en `sgrai-api` (`TEST_0_FAMILIA_VS_MANUAL`) | ABIERTO | 30/11/2026 13:43 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-08 | Homologación raíz de `personasElectrodependientes <= 500` en `prioridad.ts` y tope `maxLength` en inputs de contacto de `FamiliasTerrenoSection` | Funcional / Contrato | Unidad / Componente | Media | `asignarPrioridadSchema` con `2` familias (`300 + 300 = 600` electrodependientes) y `contactoNombre` de `155` caracteres | `personasElectrodependientes: 600` en raíz y `contactoNombre: "A".repeat(155)` en `validarCoherenciaFamiliaTerreno` y `FamiliasTerrenoSection` | PWA aplica tope `500` también en raíz y previene o valida longitudes máximas de contacto antes de abrir el modal | `asignarPrioridadSchema` acepta `600` en raíz (`API` exige `<= 500`) y `validarCoherenciaFamiliaTerreno` retorna `[]` para `155` chars mientras `Zod` rechaza al confirmar (`CHECK_EDGE_CASES`) | ABIERTO | 02/12/2026 18:36 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| BUG-H31-PWA-01 | Integración limpia con `develop`, regeneración OpenAPI (`api-generated.d.ts`) y uso de `apiClient` sin bypass demo | Contrato / Integración / Seguridad | Sistema | Crítica | Rama `feature/h31-asignar-asistente-eventos-manuales` integrada con `develop` y OpenAPI de `sgrai-api` | `git merge-tree`, `git rev-list --left-right --count develop...HEAD`, inspección de `api-generated.d.ts`, `offline.ts` y servicios | Merge sin conflictos, `CrearReporteVerificacionInput.familias` generado, tipos derivados y consumo vía `openapi-fetch` sin bypass `DEV_PATRULLA_TOKEN` | `0` commits detrás de `develop`, `0` conflictos, `api-generated.d.ts` regenerado, `offline.ts` derivado de OpenAPI y `apiClient` sin bypass demo (`0` hallazgos) | CORREGIDO | 30/11/2026 13:42 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-02 | Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38) | Funcional / Regresión | Unidad / Componente | Crítica | `EvaluacionPrioridadCard` con `1` familia en estado previo `nucleoFamiliarTotal: 4, cantidadNinos: 2, discapacidad: 1` (`ALTA`) | Decremento en `FamiliasTerrenoSection` a `nucleoFamiliarTotal: 3, cantidadNinos: 2, discapacidad: 0` vía `consolidarEvaluacionFamilias` | Totales globales recalculados estrictamente desde `familias` y prioridad actualizada (`ALTA` → `MEDIA`) | `RETEST_DECREMENTO` confirma `nucleo: 3, ninos: 1`; `EvaluacionPrioridadCard.test.tsx` (`12/12`) verifica transición `ALTA` → `MEDIA` y `prioridad.test.ts` (`12/12`) aprueba | CORREGIDO | 30/11/2026 13:45 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-04 | Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites por familia (`500`) entre PWA y `sgrai-api` | Funcional / Contrato / Offline | Componente / Unidad | Alta | `EvaluacionPrioridadCard` abierto y esquemas `prioridad.ts` / `rut.ts` frente a `familia-afectada.schema.ts` | `contactoRut: "12.345.678-0"` en UI; `contactoRut: "RUT: 12.345.678-5"`, `"12.345.678-5"` y `personasElectrodependientes: 501` | H38 bloquea modal y enfoca input; PWA rechaza prefijos basura, normaliza RUT válido (`12345678-5`) y bloquea `> 500` electrodependientes | `EvaluacionPrioridadCard.test.tsx` valida bloqueo de modal; `RETEST_RUT_Y_LIMITES` confirma rechazo de basura, normalización `12345678-5` y rechazo de `501` (`prioridad.test.ts` `12/12`) | CORREGIDO | 30/11/2026 13:45 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-05 | Piso mínimo de núcleo con `contactoObligatorio`, renderizado de errores demográficos y alerta única enfocada en H39 | Funcional / UX | Componente | Alta | `FamiliasTerrenoSection` con `contactoObligatorio=true` y `EvaluacionReporteCierreCard` con switch FIBE activo | Decremento bajo `1`; `2` familias con `nucleo: 0` al activar FIBE; errores `cantidadNinos`/discapacidad/electrodependientes; contacto vacío | Piso `1` bajo FIBE, corrección multi-familia, renderizado completo de errores demográficos y alerta única con focus | `FamiliasTerrenoSection.test.tsx` (`4/4`) y `EvaluacionReporteCierreCard.test.tsx` (`8/8`) verifican piso `1`, corrección de Familia #2, alertas demográficas y alerta única | CORREGIDO | 30/11/2026 13:43 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-06 | Cobertura de pruebas de `FamiliasTerrenoSection`, tokens CSS institucionales y cero warnings ESLint | Calidad / Estática / UI | Componente / Sistema | Media | Rama actualizada con suite nueva, CSS Module corregido y `npm run lint` | Existencia y ejecución de `FamiliasTerrenoSection.test.tsx`, grep de tokens CSS y `npm run lint` | Suite unitaria presente, uso exclusivo de `--border-color-neutral` / `--color-warning` y `0` warnings en ESLint | `FamiliasTerrenoSection.test.tsx` aprueba `4/4` (`335ms`); `0` tokens CSS inválidos; `npm run lint` finaliza con `0` errores y `0` advertencias | CORREGIDO | 30/11/2026 13:41 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| BUG-H31-PWA-07 | Consistencia operativa y estructural del manual `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` | Documentación | Sistema | Media | Manual H39 actualizado frente a UI actual tras integrar `develop` | Revisión de secciones `4`, `5` y `6` de `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` | Catastro preliminar y contacto condicional ubicados en Paso 4 y sección offline; coherencia total con `estado_terreno` y `CargaEvidenciaCard` | Documentación reubicada en Paso 4 (líneas 50–56) y Validación Local Previa (línea 67), alineada con `Select` de `Estado del terreno` y carga multimedia H43 | CORREGIDO | 30/11/2026 13:40 | 02/12/2026 18:35 | fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07) |
| CP-H31-PWA-01 | Validación Zod aprueba reporte H39 con `requiere_asistencia_social=true`, familia coherente y contacto preliminar válido | Funcional / Unidad | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true`, `familias: [{ nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: "Ana Veas", contactoTelefono: "+56912345678" }]` | `safeParse` retorna `success: true` conservando `familias` y datos de contacto preliminares | Prueba aprobada en `reporteVerificacion.test.ts` (`7/7` en `19ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-02 | Validación Zod rechaza reporte H39 con `requiere_asistencia_social=true` sin familias o sin contacto preliminar por familia | Funcional / Negativa | Unidad | Crítica | Esquema `crearReporteVerificacionSchema` importado | Caso A: `requiere_asistencia_social: true, familias: []`; Caso B: `familias` sin `contactoNombre` ni `contactoTelefono` | `safeParse` retorna `success: false` exigiendo al menos una familia y contacto preliminar (`nombre >= 2`, `teléfono >= 7`) | Prueba aprobada en `reporteVerificacion.test.ts` (`7/7` en `19ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-03 | Validación Zod de coherencia demográfica en `familiaAfectadaSchema` para subgrupos vulnerables | Funcional / Negativa | Unidad | Alta | Esquema `familiaAfectadaSchema` importado | `nucleoFamiliarTotal: 3` con `cantidadNinos: 2 + cantidadAdultosMayores: 2`, `personasDiscapacitadas: 4` o `personasElectrodependientes: 4` (`mascotasAfectadas: 5`) | Rechaza cada exceso demográfico respecto de `nucleoFamiliarTotal` y permite mascotas independientes | Prueba aprobada en `prioridad.test.ts` (`12/12` en `24ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-04 | Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío | Funcional / UI / Integración | Componente | Crítica | `EvaluacionReporteCierreCard` montado con misión `EN_CURSO` y reporte H38 previo | Switch `Requiere Asistencia Social` activado, `contactoNombre: "María Pérez"`, `contactoTelefono: "+56912345678"`, confirmación en `ModalConfirmacionReporteCierre` | Modal despliega confirmación y dispara `enviarReporteVerificacionTerreno` con `requiere_asistencia_social: true` y familias declaradas | Prueba aprobada en `EvaluacionReporteCierreCard.test.tsx` (`8/8` en `1101ms`) y `ModalConfirmacionReporteCierre.test.tsx` (`2/2` en `197ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-05 | Envío online `POST /api/misiones/{id}/reporte` con `familias` y contacto preliminar, transición a `COMPLETADA` y liberación de patrulla | Funcional / Servicio | Servicio | Crítica | `navigator.onLine = true` y mock `apiClient.POST` `201 Created` | Payload con `dictamen: "REQUIERE_CUADRILLA"`, `requiere_asistencia_social: true` y `familias[0]` con contacto preliminar | Servicio retorna `ok: true, offline: false`, actualiza misión a `COMPLETADA`, `estadoPatrulla: "DISPONIBLE"` y persiste en IndexedDB | Prueba aprobada en `reporteVerificacionService.test.ts` (`5/5` en `27ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |
| CP-H31-PWA-06 | Encolamiento offline (`outbox`) de reporte de cierre `ENVIAR_REPORTE` y manejo de errores RBAC `403` y conflicto `409` | Resiliencia / Seguridad | Servicio | Alta | Pruebas con `navigator.onLine = false`, HTTP `403` y HTTP `409` | `dictamen: "NO_ABORDABLE"` offline; respuestas simuladas `403 Forbidden` (`reportes:crear`) y `409 Conflict` | Encola acción `ENVIAR_REPORTE` con `sincronizacionPendiente: true` offline; propaga errores descriptivos en `403` y `409` | Pruebas aprobadas en `reporteVerificacionService.test.ts` (`5/5` en `27ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-07 | Hidratación de contactos preliminares (`contactoNombre`, `contactoTelefono`, `contactoRut`) en `prioridadService` con alias camelCase y snake_case | Funcional / Servicio | Servicio | Alta | Reporte remoto en `mision.datosAdicionales.reportesTerreno` con `detallesEvaluacion.familias` | Lectura en `obtenerReportesPrioridadMision` con campos `contactoNombre`/`contacto_nombre`, `contactoTelefono`/`contacto_telefono` y `contactoRut`/`contacto_rut` | Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos | Prueba aprobada en `prioridadService.test.ts` (`8/8` en `25ms`) | APROBADO | 30/11/2026 13:44 | 02/12/2026 18:33 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-08 | Integración en página de detalle de patrulla (`/patrulla/misiones/[id]`) para flujos H38 y H39 | Integración | Página | Alta | `PatrullaMisionDetailPage` con tipología/prioridad completadas | Ejecución de suites `PatrullaPrioridad.test.tsx` y `PatrullaReporteCierre.test.tsx` | Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a `/patrulla/misiones` | Pruebas aprobadas (`PatrullaPrioridad`: `4/4` en `953ms`; `PatrullaReporteCierre`: `3/3` en `980ms`) | APROBADO | 30/11/2026 13:44 | 02/12/2026 18:33 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-09 | Compatibilidad `PageProps` con `params: Promise<{ id: string }>` en vista de detalle de cuadrilla (Next.js 16) | Compilación / Regresión | Página | Media | Vista `src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx` y `CuadrillaDetailPage.test.tsx` | `npx tsc --noEmit`, `npm run build` y `CuadrillaDetailPage.test.tsx` | Compilación Next.js 16 sin errores de contrato `PageProps` y pruebas de rechazo/evidencia/cierre de cuadrilla en verde | `tsc --noEmit` (`exit 0`), `npm run build` (`exit 0`) y `CuadrillaDetailPage.test.tsx` (`11/11` en `810ms`) | APROBADO | 30/11/2026 13:43 | 02/12/2026 18:33 | fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16 |
| CP-H31-PWA-10 | Aislamiento estricto de roles en `sgrai-pwa` (ausencia de vistas de Encargado / `/gestion/asistente-social`) | Seguridad / Arquitectura | Sistema | Crítica | Revisión de rutas en `src/app/` y archivos modificados en la rama | Inspección de árbol `src/app/` y `git diff develop...HEAD --stat` | Cero rutas, vistas o servicios exclusivos del rol `ENCARGADO` (`/gestion/asistente-social`) dentro de `sgrai-pwa` | Verificado: rutas de `sgrai-pwa` limitadas a `/`, `/login`, `/perfil`, `/patrulla/misiones`, `/cuadrilla/misiones` | APROBADO | 30/11/2026 13:41 | 02/12/2026 18:35 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-11 | Ergonomía táctil de terreno (`>= 48px`), Flat UI (`border-radius: 0`), tipografía local Noto Sans y cero emojis en UI | Diseño Institucional / UX | Componente | Alta | Componentes y hojas CSS modificados/creados en `src/` | Inspección de `FamiliasTerrenoSection.module.css`, grep `next/font/google` y escaneo Unicode `\p{Extended_Pictographic}` sobre `src/` | Todos los controles interactivos con `min-height: 48px`, esquinas rectas `0px`, iconografía `lucide-react`, sin `next/font/google` y `0` emojis | Verificado: `0` emojis en `src/`, `OK: sin Google Fonts`, `border-radius: 0`, `min-height: 48px` y tokens `--border-color-neutral` / `--color-warning` | APROBADO | 30/11/2026 13:41 | 02/12/2026 18:31 | feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39 |
| CP-H31-PWA-12 | Regresión integral de suite automatizada completa (`npm test`) y empaquetado productivo (`npm run build`) | Regresión / Build | Sistema | Crítica | Dependencias instaladas en workspace limpio sin modificaciones locales | Ejecución de `npm test` y `npm run build` | `100%` de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa | `71` test files / `412` tests aprobados (`22.88s`); `npm run build` completado (`exit 0`, `8/8` páginas estáticas) | APROBADO | 30/11/2026 13:41 | 02/12/2026 18:32 | test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39 |

---

## 4. Bloque TSV

````tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H31-PWA-03	Sincronización reactiva H38 -> H39, hidratación post-cierre y consistencia de familias vacías (nucleoFamiliarTotal: 0) vs personas_afectadas manual	Funcional / Integración	Componente / Servicio	Alta	Misión EN_CURSO con H38 sin integrantes (fam-1.nucleoFamiliarTotal: 0) o tarjeta familiar vacía en H39	Edición manual de personas_afectadas: 7 con familias: [{ id: "fam-1", nucleoFamiliarTotal: 0 }] y requiere_asistencia_social: false	Sincronización H38->H39, preservación post-cierre y consistencia estricta entre personas_afectadas confirmado en UI y el persistido por sgrai-api	Sync H38->H39 y resumen post-cierre corregidos, pero reporteVerificacionService envía familias con nucleo: 0 junto a personas_afectadas: 7, sobrescrito a 0 en sgrai-api (TEST_0_FAMILIA_VS_MANUAL)	ABIERTO	30/11/2026 13:43	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-08	Homologación raíz de personasElectrodependientes <= 500 en prioridad.ts y tope maxLength en inputs de contacto de FamiliasTerrenoSection	Funcional / Contrato	Unidad / Componente	Media	asignarPrioridadSchema con 2 familias (300 + 300 = 600 electrodependientes) y contactoNombre de 155 caracteres	personasElectrodependientes: 600 en raíz y contactoNombre: "A".repeat(155) en validarCoherenciaFamiliaTerreno y FamiliasTerrenoSection	PWA aplica tope 500 también en raíz y previene o valida longitudes máximas de contacto antes de abrir el modal	asignarPrioridadSchema acepta 600 en raíz (API exige <= 500) y validarCoherenciaFamiliaTerreno retorna [] para 155 chars mientras Zod rechaza al confirmar (CHECK_EDGE_CASES)	ABIERTO	02/12/2026 18:36	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H31-PWA-01	Integración limpia con develop, regeneración OpenAPI (api-generated.d.ts) y uso de apiClient sin bypass demo	Contrato / Integración / Seguridad	Sistema	Crítica	Rama feature/h31-asignar-asistente-eventos-manuales integrada con develop y OpenAPI de sgrai-api	git merge-tree, git rev-list --left-right --count develop...HEAD, inspección de api-generated.d.ts, offline.ts y servicios	Merge sin conflictos, CrearReporteVerificacionInput.familias generado, tipos derivados y consumo vía openapi-fetch sin bypass DEV_PATRULLA_TOKEN	0 commits detrás de develop, 0 conflictos, api-generated.d.ts regenerado, offline.ts derivado de OpenAPI y apiClient sin bypass demo (0 hallazgos)	CORREGIDO	30/11/2026 13:42	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-02	Recálculo de totales consolidados y prioridad sugerida al decrementar contadores de una sola familia (H38)	Funcional / Regresión	Unidad / Componente	Crítica	EvaluacionPrioridadCard con 1 familia en estado previo nucleoFamiliarTotal: 4, cantidadNinos: 2, discapacidad: 1 (ALTA)	Decremento en FamiliasTerrenoSection a nucleoFamiliarTotal: 3, cantidadNinos: 2, discapacidad: 0 vía consolidarEvaluacionFamilias	Totales globales recalculados estrictamente desde familias y prioridad actualizada (ALTA -> MEDIA)	RETEST_DECREMENTO confirma nucleo: 3, ninos: 1; EvaluacionPrioridadCard.test.tsx (12/12) verifica transición ALTA -> MEDIA y prioridad.test.ts (12/12) aprueba	CORREGIDO	30/11/2026 13:45	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-04	Validación previa de RUT preliminar en H38 y paridad estricta de RUT y límites por familia (500) entre PWA y sgrai-api	Funcional / Contrato / Offline	Componente / Unidad	Alta	EvaluacionPrioridadCard abierto y esquemas prioridad.ts / rut.ts frente a familia-afectada.schema.ts	contactoRut: "12.345.678-0" en UI; contactoRut: "RUT: 12.345.678-5", "12.345.678-5" y personasElectrodependientes: 501	H38 bloquea modal y enfoca input; PWA rechaza prefijos basura, normaliza RUT válido (12345678-5) y bloquea > 500 electrodependientes	EvaluacionPrioridadCard.test.tsx valida bloqueo de modal; RETEST_RUT_Y_LIMITES confirma rechazo de basura, normalización 12345678-5 y rechazo de 501 (prioridad.test.ts 12/12)	CORREGIDO	30/11/2026 13:45	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-05	Piso mínimo de núcleo con contactoObligatorio, renderizado de errores demográficos y alerta única enfocada en H39	Funcional / UX	Componente	Alta	FamiliasTerrenoSection con contactoObligatorio=true y EvaluacionReporteCierreCard con switch FIBE activo	Decremento bajo 1; 2 familias con nucleo: 0 al activar FIBE; errores cantidadNinos/discapacidad/electrodependientes; contacto vacío	Piso 1 bajo FIBE, corrección multi-familia, renderizado completo de errores demográficos y alerta única con focus	FamiliasTerrenoSection.test.tsx (4/4) y EvaluacionReporteCierreCard.test.tsx (8/8) verifican piso 1, corrección de Familia #2, alertas demográficas y alerta única	CORREGIDO	30/11/2026 13:43	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-06	Cobertura de pruebas de FamiliasTerrenoSection, tokens CSS institucionales y cero warnings ESLint	Calidad / Estática / UI	Componente / Sistema	Media	Rama actualizada con suite nueva, CSS Module corregido y npm run lint	Existencia y ejecución de FamiliasTerrenoSection.test.tsx, grep de tokens CSS y npm run lint	Suite unitaria presente, uso exclusivo de --border-color-neutral / --color-warning y 0 warnings en ESLint	FamiliasTerrenoSection.test.tsx aprueba 4/4 (335ms); 0 tokens CSS inválidos; npm run lint finaliza con 0 errores y 0 advertencias	CORREGIDO	30/11/2026 13:41	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
BUG-H31-PWA-07	Consistencia operativa y estructural del manual docs/manuals/H39-patrulla-enviar-reporte-cerrar.md	Documentación	Sistema	Media	Manual H39 actualizado frente a UI actual tras integrar develop	Revisión de secciones 4, 5 y 6 de docs/manuals/H39-patrulla-enviar-reporte-cerrar.md	Catastro preliminar y contacto condicional ubicados en Paso 4 y sección offline; coherencia total con estado_terreno y CargaEvidenciaCard	Documentación reubicada en Paso 4 (líneas 50-56) y Validación Local Previa (línea 67), alineada con Select de Estado del terreno y carga multimedia H43	CORREGIDO	30/11/2026 13:40	02/12/2026 18:35	fix(pwa): resolver observaciones QA de HU-31 (BUG-H31-PWA-01..07)
CP-H31-PWA-01	Validación Zod aprueba reporte H39 con requiere_asistencia_social=true, familia coherente y contacto preliminar válido	Funcional / Unidad	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true, familias con nucleoFamiliarTotal: 4, cantidadNinos: 1, contactoNombre: Ana Veas, contactoTelefono: +56912345678	safeParse retorna success: true conservando familias y datos de contacto preliminares	Prueba aprobada en reporteVerificacion.test.ts (7/7 en 19ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-02	Validación Zod rechaza reporte H39 con requiere_asistencia_social=true sin familias o sin contacto preliminar por familia	Funcional / Negativa	Unidad	Crítica	Esquema crearReporteVerificacionSchema importado	Caso A: requiere_asistencia_social: true, familias: []; Caso B: familias sin contactoNombre ni contactoTelefono	safeParse retorna success: false exigiendo al menos una familia y contacto preliminar (nombre >= 2, teléfono >= 7)	Prueba aprobada en reporteVerificacion.test.ts (7/7 en 19ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-03	Validación Zod de coherencia demográfica en familiaAfectadaSchema para subgrupos vulnerables	Funcional / Negativa	Unidad	Alta	Esquema familiaAfectadaSchema importado	nucleoFamiliarTotal: 3 con cantidadNinos: 2 + cantidadAdultosMayores: 2, personasDiscapacitadas: 4 o personasElectrodependientes: 4 (mascotasAfectadas: 5)	Rechaza cada exceso demográfico respecto de nucleoFamiliarTotal y permite mascotas independientes	Prueba aprobada en prioridad.test.ts (12/12 en 24ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-04	Flujo UI completo de cierre H39 con switch FIBE activo, ingreso de contacto preliminar, modal con resumen familiar y envío	Funcional / UI / Integración	Componente	Crítica	EvaluacionReporteCierreCard montado con misión EN_CURSO y reporte H38 previo	Switch Requiere Asistencia Social activado, contactoNombre: María Pérez, contactoTelefono: +56912345678, confirmación en ModalConfirmacionReporteCierre	Modal despliega confirmación y dispara enviarReporteVerificacionTerreno con requiere_asistencia_social: true y familias declaradas	Prueba aprobada en EvaluacionReporteCierreCard.test.tsx (8/8 en 1101ms) y ModalConfirmacionReporteCierre.test.tsx (2/2 en 197ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-05	Envío online POST /api/misiones/{id}/reporte con familias y contacto preliminar, transición a COMPLETADA y liberación de patrulla	Funcional / Servicio	Servicio	Crítica	navigator.onLine = true y mock apiClient.POST 201 Created	Payload con dictamen: REQUIERE_CUADRILLA, requiere_asistencia_social: true y familias[0] con contacto preliminar	Servicio retorna ok: true, offline: false, actualiza misión a COMPLETADA, estadoPatrulla: DISPONIBLE y persiste en IndexedDB	Prueba aprobada en reporteVerificacionService.test.ts (5/5 en 27ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
CP-H31-PWA-06	Encolamiento offline (outbox) de reporte de cierre ENVIAR_REPORTE y manejo de errores RBAC 403 y conflicto 409	Resiliencia / Seguridad	Servicio	Alta	Pruebas con navigator.onLine = false, HTTP 403 y HTTP 409	dictamen: NO_ABORDABLE offline; respuestas simuladas 403 Forbidden (reportes:crear) y 409 Conflict	Encola acción ENVIAR_REPORTE con sincronizacionPendiente: true offline; propaga errores descriptivos en 403 y 409	Pruebas aprobadas en reporteVerificacionService.test.ts (5/5 en 27ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-07	Hidratación de contactos preliminares (contactoNombre, contactoTelefono, contactoRut) en prioridadService con alias camelCase y snake_case	Funcional / Servicio	Servicio	Alta	Reporte remoto en mision.datosAdicionales.reportesTerreno con detallesEvaluacion.familias	Lectura en obtenerReportesPrioridadMision con campos contactoNombre/contacto_nombre, contactoTelefono/contacto_telefono y contactoRut/contacto_rut	Mapea y preserva los contactos preliminares por familia sin pérdida de datos al leer reportes previos	Prueba aprobada en prioridadService.test.ts (8/8 en 25ms)	APROBADO	30/11/2026 13:44	02/12/2026 18:33	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-08	Integración en página de detalle de patrulla (/patrulla/misiones/[id]) para flujos H38 y H39	Integración	Página	Alta	PatrullaMisionDetailPage con tipología/prioridad completadas	Ejecución de suites PatrullaPrioridad.test.tsx y PatrullaReporteCierre.test.tsx	Paso 2 actualiza badge de prioridad y Paso 3 abre automáticamente, envía reporte y redirige a /patrulla/misiones	Pruebas aprobadas (PatrullaPrioridad: 4/4 en 953ms; PatrullaReporteCierre: 3/3 en 980ms)	APROBADO	30/11/2026 13:44	02/12/2026 18:33	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-09	Compatibilidad PageProps con params: Promise<{ id: string }> en vista de detalle de cuadrilla (Next.js 16)	Compilación / Regresión	Página	Media	Vista src/app/(terreno)/cuadrilla/misiones/[id]/page.tsx y CuadrillaDetailPage.test.tsx	npx tsc --noEmit, npm run build y CuadrillaDetailPage.test.tsx	Compilación Next.js 16 sin errores de contrato PageProps y pruebas de rechazo/evidencia/cierre de cuadrilla en verde	tsc --noEmit (exit 0), npm run build (exit 0) y CuadrillaDetailPage.test.tsx (11/11 en 810ms)	APROBADO	30/11/2026 13:43	02/12/2026 18:33	fix(cuadrilla): alinear tipado Promise de PageProps con Next.js 16
CP-H31-PWA-10	Aislamiento estricto de roles en sgrai-pwa (ausencia de vistas de Encargado / /gestion/asistente-social)	Seguridad / Arquitectura	Sistema	Crítica	Revisión de rutas en src/app/ y archivos modificados en la rama	Inspección de árbol src/app/ y git diff develop...HEAD --stat	Cero rutas, vistas o servicios exclusivos del rol ENCARGADO (/gestion/asistente-social) dentro de sgrai-pwa	Verificado: rutas de sgrai-pwa limitadas a /, /login, /perfil, /patrulla/misiones, /cuadrilla/misiones	APROBADO	30/11/2026 13:41	02/12/2026 18:35	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-11	Ergonomía táctil de terreno (>= 48px), Flat UI (border-radius: 0), tipografía local Noto Sans y cero emojis en UI	Diseño Institucional / UX	Componente	Alta	Componentes y hojas CSS modificados/creados en src/	Inspección de FamiliasTerrenoSection.module.css, grep next/font/google y escaneo Unicode \p{Extended_Pictographic} sobre src/	Todos los controles interactivos con min-height: 48px, esquinas rectas 0px, iconografía lucide-react, sin next/font/google y 0 emojis	Verificado: 0 emojis en src/, OK: sin Google Fonts, border-radius: 0, min-height: 48px y tokens --border-color-neutral / --color-warning	APROBADO	30/11/2026 13:41	02/12/2026 18:31	feat(pwa): reutilizar catastro preliminar por familia y exigir contacto condicional en cierre H39
CP-H31-PWA-12	Regresión integral de suite automatizada completa (npm test) y empaquetado productivo (npm run build)	Regresión / Build	Sistema	Crítica	Dependencias instaladas en workspace limpio sin modificaciones locales	Ejecución de npm test y npm run build	100% de archivos de prueba aprobados y compilación Webpack + TypeScript exitosa	71 test files / 412 tests aprobados (22.88s); npm run build completado (exit 0, 8/8 páginas estáticas)	APROBADO	30/11/2026 13:41	02/12/2026 18:32	test(pwa): actualizar y ampliar pruebas de contacto condicional y cierre H39
````

---

## 5. Guía de Ejecución Paso a Paso y Evidencias de Consola (Re-Test `02/12/2026`)

### 5.1. Verificación de Integración y Conflictos contra `develop` (`BUG-H31-PWA-01`)

```bash
git rev-list --left-right --count develop...HEAD
git merge-tree $(git merge-base develop HEAD) develop HEAD | grep -E "^(changed in both|<<<<<<<|=======|>>>>>>>)" || echo "OK: 0 conflicts with develop"
```

**Evidencia Obtenida:**
```text
0	7
OK: 0 conflicts with develop
```

### 5.2. Verificación Determinista de Fixes (`BUG-H31-PWA-02`, `BUG-H31-PWA-04`) y Reproducción de Defectos Abiertos (`BUG-H31-PWA-03`, `BUG-H31-PWA-08`)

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
const { consolidarEvaluacionFamilias, calcularPrioridadSugerida, familiaAfectadaSchema, asignarPrioridadSchema, validarCoherenciaFamiliaTerreno, VALORES_INICIALES_EVALUACION_PRIORIDAD } = mod.exports;

// 1) Re-Test BUG-H31-PWA-02
const estadoPrevio = {
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
  nucleoFamiliarTotal: 4,
  cantidadNinos: 2,
  personasDiscapacitadas: 1,
  viviendasAfectadas: 1,
  familias: [{ ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0], nucleoFamiliarTotal: 4, cantidadNinos: 2, personasDiscapacitadas: 1 }],
};
const familiasTrasDecremento = [{ ...estadoPrevio.familias[0], nucleoFamiliarTotal: 3, cantidadNinos: 1, personasDiscapacitadas: 0 }];
const consolidado = consolidarEvaluacionFamilias({ ...estadoPrevio, familias: familiasTrasDecremento });
console.log('RETEST_DECREMENTO:', JSON.stringify({
  esperadoNucleo: 3,
  obtenidoNucleo: consolidado.nucleoFamiliarTotal,
  esperadoNinos: 1,
  obtenidoNinos: consolidado.cantidadNinos,
  prioridadObtenida: calcularPrioridadSugerida({ ...estadoPrevio, ...consolidado, familias: familiasTrasDecremento }).prioridadSugerida
}));

// 2) Re-Test BUG-H31-PWA-04
const resBasura = familiaAfectadaSchema.safeParse({
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
  nucleoFamiliarTotal: 2,
  contactoNombre: 'Ana Veas',
  contactoTelefono: '+56912345678',
  contactoRut: 'RUT: 12.345.678-5',
});
const resValido = familiaAfectadaSchema.safeParse({
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
  nucleoFamiliarTotal: 2,
  contactoNombre: 'Ana Veas',
  contactoTelefono: '+56912345678',
  contactoRut: '12.345.678-5',
});
const resElectro501 = familiaAfectadaSchema.safeParse({
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
  nucleoFamiliarTotal: 600,
  personasElectrodependientes: 501,
});
console.log('RETEST_RUT_Y_LIMITES:', JSON.stringify({
  basuraAceptada: resBasura.success,
  rutNormalizado: resValido.success ? resValido.data.contactoRut : null,
  electro501Aceptado: resElectro501.success,
}));

// 3) Reproducción BUG-H31-PWA-08
const fam1 = { ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0], id: 'f1', nucleoFamiliarTotal: 300, personasElectrodependientes: 300 };
const fam2 = { ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0], id: 'f2', nucleoFamiliarTotal: 300, personasElectrodependientes: 300 };
const resElectro600 = asignarPrioridadSchema.safeParse({
  ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
  familias: [fam1, fam2],
  nucleoFamiliarTotal: 600,
  personasElectrodependientes: 600,
  viviendasAfectadas: 2,
  prioridad: 'CRITICA',
  prioridadSugerida: 'CRITICA',
});
const famNombreLargo = { ...fam1, nucleoFamiliarTotal: 2, personasElectrodependientes: 0, contactoNombre: 'A'.repeat(155) };
console.log('CHECK_EDGE_CASES:', JSON.stringify({
  pwaAceptaElectro600Raiz: resElectro600.success,
  preConfirmErroresNombre155: Object.keys(validarCoherenciaFamiliaTerreno(famNombreLargo, false)),
  zodAceptaNombre155: asignarPrioridadSchema.safeParse({
    ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
    familias: [famNombreLargo],
    nucleoFamiliarTotal: 2,
    prioridad: 'BAJA',
    prioridadSugerida: 'BAJA',
  }).success,
}));
"
```

**Evidencia Obtenida:**
```text
RETEST_DECREMENTO: {"esperadoNucleo":3,"obtenidoNucleo":3,"esperadoNinos":1,"obtenidoNinos":1,"prioridadObtenida":"BAJA"}
RETEST_RUT_Y_LIMITES: {"basuraAceptada":false,"rutNormalizado":"12345678-5","electro501Aceptado":false}
CHECK_EDGE_CASES: {"pwaAceptaElectro600Raiz":true,"preConfirmErroresNombre155":[],"zodAceptaNombre155":false}
```

```bash
node -e "
const esbuild = require('esbuild');
const outPwa = esbuild.buildSync({
  entryPoints: ['src/lib/validations/reporteVerificacion.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  alias: { '@/types/offline': './src/types/offline.ts' },
});
const pwaMod = { exports: {} };
new Function('exports', 'require', 'module', outPwa.outputFiles[0].text)(pwaMod.exports, require, pwaMod);
const parsed = pwaMod.exports.crearReporteVerificacionSchema.safeParse({
  dictamen: 'REQUIERE_CUADRILLA',
  resumen_tecnico: 'Anegamiento en calzada principal con corte temporal.',
  estado_terreno: 'CRITICO',
  personas_afectadas: 7,
  requiere_asistencia_social: false,
  familias: [
    {
      id: 'fam-1',
      referencia: '',
      nucleoFamiliarTotal: 0,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 0,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: 'SIN_DANO',
      contactoNombre: '',
      contactoTelefono: '',
      contactoRut: '',
    }
  ]
});
const sumaFamiliasApi = parsed.success && parsed.data.familias.length > 0
  ? parsed.data.familias.reduce((a, f) => a + f.nucleoFamiliarTotal, 0)
  : null;
console.log('TEST_0_FAMILIA_VS_MANUAL:', JSON.stringify({
  pwaValidadoOk: parsed.success,
  pwaPersonasAfectadas: parsed.success ? parsed.data.personas_afectadas : null,
  pwaEnviaFamiliasLength: parsed.success ? parsed.data.familias.length : null,
  apiSobrescribePersonasCon: sumaFamiliasApi,
}));
"
```

**Evidencia Obtenida:**
```text
TEST_0_FAMILIA_VS_MANUAL: {"pwaValidadoOk":true,"pwaPersonasAfectadas":7,"pwaEnviaFamiliasLength":1,"apiSobrescribePersonasCon":0}
```

### 5.3. Ejecución de Suites Automatizadas Dirigidas (Vitest)

```bash
npx vitest run \
  src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx \
  src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx \
  src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx \
  src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx \
  src/lib/validations/__tests__/prioridad.test.ts \
  src/lib/validations/__tests__/reporteVerificacion.test.ts \
  src/services/__tests__/prioridadService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  src/app/\(terreno\)/patrulla/misiones/\[id\]/__tests__/PatrullaPrioridad.test.tsx \
  src/app/\(terreno\)/patrulla/misiones/\[id\]/__tests__/PatrullaReporteCierre.test.tsx \
  src/app/\(terreno\)/cuadrilla/misiones/\[id\]/__tests__/CuadrillaDetailPage.test.tsx
```

**Evidencia Obtenida:**
```text
 ✓ src/lib/validations/__tests__/reporteVerificacion.test.ts (7 tests) 19ms
 ✓ src/lib/validations/__tests__/prioridad.test.ts (12 tests) 24ms
 ✓ src/services/__tests__/prioridadService.test.ts (8 tests) 25ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (5 tests) 27ms
 ✓ src/components/misiones/__tests__/ModalConfirmacionReporteCierre.test.tsx (2 tests) 197ms
 ✓ src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx (4 tests) 335ms
 ✓ src/app/(terreno)/cuadrilla/misiones/[id]/__tests__/CuadrillaDetailPage.test.tsx (11 tests) 810ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaPrioridad.test.tsx (4 tests) 953ms
 ✓ src/app/(terreno)/patrulla/misiones/[id]/__tests__/PatrullaReporteCierre.test.tsx (3 tests) 980ms
 ✓ src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx (8 tests) 1101ms
 ✓ src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx (12 tests) 1212ms

 Test Files  11 passed (11)
      Tests  76 passed (76)
   Duration  3.33s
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
 Test Files  71 passed (71)
      Tests  412 passed (412)
   Duration  22.88s
TEST_EXIT=0

# npx tsc --noEmit
TSC_EXIT=0

# npm run lint
LINT_EXIT=0

# npm run build
✓ Compiled successfully in 20.4s
✓ Finished TypeScript in 20.9s
✓ Generating static pages using 11 workers (8/8) in 2.4s
BUILD_EXIT=0
```

### 5.5. Verificación Estática de Tokens CSS, Ausencia de Emojis, Fuentes y Bypass Demo

```bash
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
grep -rn "color-border\|#e65100\|#d1d5db" src/components/misiones/FamiliasTerrenoSection.module.css || echo "OK: sin tokens invalidos"
grep -rn "DEV_PATRULLA_TOKEN\|esModoDemoLocal" src/services/ || echo "OK: sin bypass demo en services"
```

**Evidencia Obtenida:**
```text
OK: sin Google Fonts
OK: sin tokens invalidos
OK: sin bypass demo en services
Total emojis: 0
No any added
```

### 5.6. Comandos de Verificación HTTP/cURL de Integración (Entorno con `sgrai-api` en `localhost:4001`)

Durante el ciclo de Re-Test se comprobó el estado del servidor local `sgrai-api`:

```bash
curl -sS -m 2 -o /dev/null -w "API_4001_HTTP=%{http_code}\n" http://localhost:4001/openapi.json
```

**Evidencia Obtenida:**
```text
curl: (7) Failed to connect to localhost:4001 after 0 ms: Could not connect to server
API_4001_HTTP=000
```

Con `sgrai-api` levantado en `localhost:4001`, ejecutar la validación extrema a extremo tras cerrar `BUG-H31-PWA-03` y `BUG-H31-PWA-08`:

1. **Cierre H39 con derivación social y contacto preliminar por familia (caso feliz `201 Created`):**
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

2. **Rechazo contractual ante `requiere_asistencia_social: true` sin contacto preliminar (`400 Bad Request`):**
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
| CA-03 | Actualización atómica en `evento_asistencia_social`: `asistente_social_id = usuario.id` y transición `PENDIENTE` → `ASIGNADO` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Fuera de alcance local (contrato OpenAPI sincronizado) |
| CA-04 | Registro de trazabilidad de asignación (`actualizado_en = CURRENT_TIMESTAMP`) | `sgrai-api` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-05 | Emisión WebSocket `asistencia_social:actualizada` hacia sala `asistente_social` y Centro de Mando | `sgrai-api` / `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-06 | Actualización inmediata del badge a `ASIGNADO` sin recargar la lista en `/gestion/asistente-social` | `sgrai-web` | `CP-H31-PWA-10` | No aplica en cliente PWA |
| CA-07 | Endpoint `PATCH /api/eventos-atp/asistencia-social/{id}` protegido con permiso RBAC `asistencia_social:crear` | `sgrai-api` | `CP-H31-PWA-10`, `BUG-H31-PWA-01` | Contrato OpenAPI sincronizado en `sgrai-pwa` |
| INT-PWA-01 | Reutilización del catastro preliminar por familia (H38 → H39) con coherencia demográfica y delimitación respecto a FIBE | `sgrai-pwa` | `CP-H31-PWA-03`, `CP-H31-PWA-07`, `BUG-H31-PWA-02`, `BUG-H31-PWA-03`, `BUG-H31-PWA-05`, `BUG-H31-PWA-08` | **Con observaciones (`BUG-H31-PWA-03` y `08` abiertos)** |
| INT-PWA-02 | Obligatoriedad condicional de familias y contacto preliminar (`nombre`, `teléfono`, `RUT` opcional) al activar asistencia social en H39 | `sgrai-pwa` | `CP-H31-PWA-01`, `CP-H31-PWA-02`, `CP-H31-PWA-04`, `CP-H31-PWA-05`, `BUG-H31-PWA-04`, `BUG-H31-PWA-05`, `BUG-H31-PWA-08` | **Con observación menor (`BUG-H31-PWA-08` abierto)** |
| INT-PWA-03 | Alineación OpenAPI, consumo vía `openapi-fetch`, integración limpia con `develop` y modo Offline-First seguro | `sgrai-pwa` | `CP-H31-PWA-06`, `CP-H31-PWA-09`, `CP-H31-PWA-12`, `BUG-H31-PWA-01`, `BUG-H31-PWA-04` | **Aprobado en Re-Test** |
| INT-PWA-04 | Estándar Flat UI, ergonomía táctil (`>= 48px`), tokens CSS institucionales, cobertura de pruebas y manual operativo H39 | `sgrai-pwa` | `CP-H31-PWA-11`, `BUG-H31-PWA-06`, `BUG-H31-PWA-07` | **Aprobado en Re-Test** |
