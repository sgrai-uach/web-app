# Auditoría Técnica y Matriz de Casos de Prueba — HU-[46]: Desglose de Integrantes Sexo/Edad en Terreno para Informe ALFA SENAPRED (`sgrai-pwa`)

**Estándar:** IEEE 829 (Test Plan and Test Results Report)  
**Proyecto:** Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI) — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia  
**Repositorio Auditado:** `sgrai-pwa` (`web-app`)  
**Rama Evaluada:** `feature/h46-exportar-reporte-senapred`  
**Historia de Usuario:** HU-[46] — Reporte consolidado de gestión en formato estandarizado Informe Alfa 37G de SENAPRED (Contraparte operativa de captura en terreno)  
**Desarrollador Asignado:** `zetastormy`  
**Rol Responsable de Auditoría:** QA Lead  
**Fecha y Hora de Auditoría Inicial:** `15/12/2026 19:09 -03:00`  
**Fecha y Hora de Re-Test:** `(Pendiente)`  
**Entorno de Ejecución:** Linux, Node.js v26.15.0, Vitest v3.2.7, React Testing Library v16.3.3, JSDOM v30.0.1, Fake IndexedDB v6.2.6, Next.js 16.3.4 (Webpack), React 19.2.8, TypeScript v5, ESLint v9  
**Dictamen de Auditoría:** **OBSERVADO — CAMBIOS REQUERIDOS (`4` defectos abiertos: `1` Alta y `3` Media; `10` casos base `APROBADO`)**

---

## Alcance Arquitectónico en `sgrai-pwa`

De acuerdo con la separación estricta de roles definida para SGRAI (`AGENTS.md §1`), la aplicación de terreno `sgrai-pwa` opera exclusivamente para los perfiles **Patrulla Verificadora** (`PATRULLA_VERIFICADORA`) y **Delegado de Cuadrilla** (`DELEGADO_CUADRILLA`). Las funcionalidades administrativas del rol **Supervisor** correspondientes a HU-[46] —la interfaz `/gestion/reportes`, la selección de período, delegación o Evento ATP, la consulta del borrador y exportación del Informe Alfa 37G (`GET /api/reportes/senapred/alfa37g` y `/borrador`), el permiso RBAC `reportes:senapred:exportar` (migración `029_supervisor_permiso_senapred.ts`) y la auditoría de exportaciones— residen en `sgrai-web` y `sgrai-api`, quedando excluidas del cliente PWA.

En `sgrai-pwa`, la rama `feature/h46-exportar-reporte-senapred` implementa la contraparte operativa de captura en terreno que alimenta el cuadro de afectación a personas del Informe ALFA oficial (desagregación por sexo `H`/`M` y grupo etario Adultas `>= 18` / NNA `< 18` por familia):

1. Captura individualizada de integrantes del hogar (`sexo: 'H' | 'M'`, `edad: 0..120`) con despliegue inmediato y resumen en tiempo real (`Adultas` y `NNA (<18)`) dentro de `FamiliasTerrenoSection` (reutilizado en evaluación de prioridad HU-38 y cierre de verificación HU-39).
2. Sincronización bidireccional entre el arreglo `integrantes` y los contadores `nucleoFamiliarTotal`, `cantidadNinos` y `cantidadAdultosMayores` en `src/lib/validations/prioridad.ts`.
3. Preservación e hidratación de `integrantes` (incluyendo `clasificacionSenapred` opcional) en `src/services/prioridadService.ts`, `src/services/reporteVerificacionService.ts` y `src/types/offline.ts`.
4. Sincronización del contrato OpenAPI en `src/types/api-generated.d.ts` (`IntegranteFamilia`, `SexoPersona`, `ClasificacionAfectacionPersonaSenapred`, `FamiliaAfectadaInput`) y verificación de aislamiento de rutas/roles en `src/proxy.ts`.

---

## 1. Resumen Ejecutivo

En la auditoría técnica inicial ejecutada el `15/12/2026 19:09 -03:00` sobre la rama `feature/h46-exportar-reporte-senapred`, la compilación de producción (`npm run build`), el análisis estático (`npm run lint`, `tsc --noEmit`), la suite automatizada existente (`84` archivos / `581` pruebas) y el aislamiento de roles en `src/proxy.ts` finalizaron sin errores de ejecución. Sin embargo, la inspección de código y las pruebas de comportamiento en tiempo de ejecución evidenciaron **4 defectos reales** (`1` de severidad **Alta** y `3` de severidad **Media**) que impiden aprobar la integración hacia `develop`:

1. **`BUG-H46-PWA-01` (Alta):** Al activar el switch **Requiere Asistencia Social (Levantamiento Ficha FIBE)** en `EvaluacionReporteCierreCard.tsx`, el tamaño del núcleo familiar se inicializa o corrige a `>= 1` sin materializar `integrantes`, dejando ocultas las filas de sexo y edad y provocando pérdida de desglose SENAPRED al enviar (o salto erróneo de `N` a `N+1` al pulsar **Agregar integrante**). El mismo vacío ocurre en la reconstrucción sintética de `fam-1` dentro de `prioridadService.ts` y `EvaluacionPrioridadCard.tsx`. Adicionalmente, eliminar el último integrante en `FamiliasTerrenoSection.tsx` bajo `contactoObligatorio: true` deja un integrante fantasma (`nucleoFamiliarTotal: 1` con `integrantes: []`) y eliminar integrantes omite el piso mínimo por vulnerabilidad (`personasDiscapacitadas` / `personasElectrodependientes`).
2. **`BUG-H46-PWA-02` (Media):** `FamiliasTerrenoSection.tsx` permite incrementar `nucleoFamiliarTotal` hasta `999` mientras `MAX_INTEGRANTES_SINCRONIZADOS` y `familiaAfectadaSchema.integrantes` imponen un tope de `500`, provocando truncamiento silencioso en `sgrai-api` (`consolidarFamiliasCanonicas` sobrescribe el total con `integrantes.length = 500`). Asimismo, `familiaAfectadaSchema` y `validarCoherenciaFamiliaTerreno` no validan coherencia entre `integrantes` y los contadores `nucleoFamiliarTotal`, `cantidadNinos` y `cantidadAdultosMayores`.
3. **`BUG-H46-PWA-03` (Media):** El campo numérico `Edad` en `FamiliasTerrenoSection.tsx` convierte inmediatamente `''` en `0` al vaciar el input, entorpeciendo la edición táctil y reclasificando temporalmente adultos como NNA (`< 18`); `src/types/offline.ts` define manualmente tipos ya presentes en `src/types/api-generated.d.ts` (contraviniendo `AGENTS.md §3`); y `reporteVerificacionService.ts` hidrata `familias` de `reportesTerreno` mediante cast directo sin normalizar campos `null` o `snake_case`.
4. **`BUG-H46-PWA-04` (Media):** Cobertura automatizada incompleta (ausencia de pruebas para `integrantes` en `prioridad.test.ts`, `prioridadService.test.ts`, `reporteVerificacionService.test.ts`, `EvaluacionReporteCierreCard.test.tsx`, `EvaluacionPrioridadCard.test.tsx` y `useConnectivity.test.ts`) y documentación desactualizada en `docs/manuals/H38-patrulla-asignar-prioridad.md`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md`, `docs/api/contratos-terreno.md` y `docs/qa/matrices/matriz-pruebas-terreno.md`.

| Indicador / Verificación | Auditoría Inicial (`15/12/2026 19:09`) | Re-Test | Observación Técnica |
|---|---|---|---|
| Total de ítems en matriz | `14` ítems (`4` `ABIERTO`, `10` `APROBADO`) | `(Pendiente)` | `4` defectos requieren corrección previa a merge |
| Defectos abiertos por severidad | `0` Crítica, `1` Alta, `3` Media | `(Pendiente)` | `BUG-H46-PWA-01` .. `BUG-H46-PWA-04` abiertos |
| Suite completa (`npm test -- --run`) | `84` archivos / `581` tests (`14.88s`, `exit 0`) | `(Pendiente)` | Suite vigente en verde; faltan casos nuevos H46 |
| Subconjunto dirigido H46 / H38 / H39 (`npx vitest run`) | `9` archivos / `158` tests (`2.46s`, `exit 0`) | `(Pendiente)` | Incluye `FamiliasTerrenoSection.test.tsx` (`7/7`) |
| Filtro puntual (`npm test -- -t "sexo y edad"`) | `1` archivo / `1` test aprobado (`580` omitidos) | `(Pendiente)` | `10.76s`, `exit 0` |
| Verificación de tipos (`npx tsc --noEmit`) | **APROBADO** (`0` errores, `exit 0`) | `(Pendiente)` | Sin errores de compilación TypeScript |
| Análisis estático ESLint (`npm run lint`) | **APROBADO** (`0` errores, `0` advertencias) | `(Pendiente)` | Ejecución limpia en `exit 0` |
| Build de producción (`npm run build`) | **APROBADO** (`exit 0`, `8/8` estáticas, `9` rutas) | `(Pendiente)` | Next.js `16.3.4` Webpack (`11.9s` compile, `15.7s` TS) |
| Integración Gitflow (`git merge-tree --write-tree HEAD origin/develop`) | **APROBADO** (`0` conflictos, `0` detrás / `1` adelante) | `(Pendiente)` | Sincronización limpia sobre `origin/develop` |
| Estándar UI/UX, fuentes e higiene (`AGENTS.md`) | **APROBADO** (`0` emojis, `0` `next/font/google`, `0` `any`) | `(Pendiente)` | Controles táctiles `48px`, `border-radius: 0`, `lucide-react` |
| Verificación HTTP en vivo (`next start -p 3003` y `api:3001`) | **APROBADO** (`307`/`404`/`200`/`403` esperados) | `(Pendiente)` | Aislamiento estricto contra rutas/permisos de `SUPERVISOR` |

---

## 2. Registro Técnico de Defectos

### `BUG-H46-PWA-01` — Despliegue omitido de `integrantes` al activar FIBE / hidratar fallback y pérdida de coherencia / fila fantasma al eliminar integrantes
- **Severidad:** **Alta** (Pérdida de datos demográficos SENAPRED / Inconsistencia de estado UI)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/EvaluacionReporteCierreCard.tsx` (`L818–872`)
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L142–187`, `L447–455`)
  - `src/services/prioridadService.ts` (`L225–237`)
  - `src/components/misiones/EvaluacionPrioridadCard.tsx` (`L138–150`, `L209–221`, `L483–495`)
- **Descripción técnica del fallo:**
  1. En `EvaluacionReporteCierreCard.tsx:824-858`, al activar el interruptor **Requiere Asistencia Social (Levantamiento Ficha FIBE)** sin familias previas o con familias de `nucleoFamiliarTotal < 1`, se asigna `nucleoFamiliarTotal: Math.max(1, prev.personas_afectadas)` (o `1` en multifamilia) sin invocar `sincronizarIntegrantesPorTotal`. El componente renderiza `Tamaño núcleo familiar` con `4` (o `1`) pero mantiene `sexosVisiblesTrasFibe: 0` al permanecer `fam.integrantes` como `undefined`. Si el patrullero confirma el envío sin editar contadores, `sgrai-api` contabiliza a las personas sin desglose sexo/edad; si presiona **Agregar integrante**, `FamiliasTerrenoSection.tsx:165` calcula `Math.max(4, 0) + 1` y eleva el núcleo a `5`.
  2. La misma omisión ocurre en `prioridadService.ts:225-237` y en los bloques de hidratación de `EvaluacionPrioridadCard.tsx:138-150, 209-221, 483-495` cuando se construye `fam-1` desde un reporte previo sin arreglo `familias`.
  3. En `FamiliasTerrenoSection.tsx:142-162, 181-187, 447-455`, al eliminar el único integrante cuando `contactoObligatorio === true` (FIBE activo), el botón **Quitar integrante** permanece habilitado y `aplicarIntegrantes(fam, [])` fija `nucleoFamiliarTotal: 1` con `integrantes: []`, eliminando la fila editable de sexo y edad. Asimismo, `eliminarIntegrante` reduce `nucleoFamiliarTotal` ignorando `minimoNucleo` (`personasDiscapacitadas`, `personasElectrodependientes`): con `nucleoFamiliarTotal: 1` y `personasDiscapacitadas: 1`, el botón `-` aparece deshabilitado (`disabled = true`), pero **Quitar integrante** queda activo y produce un estado incoherente (`nucleoFamiliarTotal: 0`, `personasDiscapacitadas: 1`).

---

### `BUG-H46-PWA-02` — Desincronización de tope `999` vs `500` entre UI y esquema Zod/API, y falta de validación cruzada entre `integrantes` y contadores
- **Severidad:** **Media** (Inconsistencia de contrato cliente-servidor / Integridad de datos)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L64`)
  - `src/lib/validations/prioridad.ts` (`L178`, `L211–317`, `L319–430`)
- **Descripción técnica del fallo:**
  1. `FamiliasTerrenoSection.tsx:64` permite incrementar `nucleoFamiliarTotal` hasta `999`, mientras `MAX_INTEGRANTES_SINCRONIZADOS` (`prioridad.ts:178`) y `familiaAfectadaSchema.integrantes` (`prioridad.ts:349`) tienen límite `500`. Ejecutar `sincronizarIntegrantesPorTotal(fam, 505)` produce `{ nucleoFamiliarTotal: 505, integrantes: [500 items] }`, validado como exitoso por `familiaAfectadaSchema.safeParse` (`zodOk: true`). Sin embargo, `sgrai-api` (`consolidarFamiliasCanonicas` en `familia-afectada.schema.ts:484-486`) sustituye `nucleoFamiliarTotal` por `integrantes.length` (`500`), perdiendo `5` personas sin aviso. De igual modo, `sincronizarIntegrantesPorEtario(..., 'cantidadNinos', 501)` retorna `cantidadNinos: 501` teniendo solo `500` elementos en `integrantes`.
  2. `familiaAfectadaSchema` (`prioridad.ts:319-360`) y `validarCoherenciaFamiliaTerreno` (`prioridad.ts:379-430`) no verifican coherencia cuando `integrantes` posee elementos: aprueban `{ nucleoFamiliarTotal: 4, cantidadNinos: 0, integrantes: [{ id: 'i1', sexo: 'M', edad: 10 }] }` (`parsedDesyncOk: true`), generando divergencia entre los contadores mostrados al operador y el desglose consumido por el Informe ALFA.

---

### `BUG-H46-PWA-03` — Input numérico `Edad` no vaciable en edición táctil, tipos OpenAPI manuales en `offline.ts` y ausencia de sanitización al hidratar familias en `reporteVerificacionService.ts`
- **Severidad:** **Media** (Usabilidad móvil en terreno / Cumplimiento contractual `AGENTS.md §3`)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/components/misiones/FamiliasTerrenoSection.tsx` (`L429–445`)
  - `src/types/offline.ts` (`L153–172`)
  - `src/services/reporteVerificacionService.ts` (`L121–163`)
  - `src/services/prioridadService.ts` (`L454`)
- **Descripción técnica del fallo:**
  1. En `FamiliasTerrenoSection.tsx:438-442`, el evento `onChange` del campo `Edad` asigna `0` de inmediato cuando `e.target.value === ''`. Al borrar el valor actual (`30`) en pantalla táctil para digitar otro (`45`), el componente reinyecta `0` en el input controlado e inmediatamente reclasifica al integrante como NNA (`< 18`), incrementando `cantidadNinos` y el chip `NNA (<18)` antes de completar la escritura.
  2. `src/types/offline.ts:153-172` declara manualmente `SexoPersona`, `ClasificacionAfectacionPersonaSenapred` e `IntegranteFamiliaItem` (con `edad: number`) contraviniendo `AGENTS.md §3`, en vez de derivarlos desde `components['schemas']['SexoPersona']`, `components['schemas']['ClasificacionAfectacionPersonaSenapred']` y `components['schemas']['IntegranteFamilia']` (`edad: number | null`) de `src/types/api-generated.d.ts`. Adicionalmente, `prioridadService.ts:454` conserva la aserción `as unknown as CalcularPrioridadPayload`.
  3. `src/services/reporteVerificacionService.ts:121-133` extrae `detallesEval.familias` desde `reportesTerreno` mediante un cast directo `as FamiliaAfectadaItem[]` sin normalizar valores `null` (`contactoNombre: null`, `integrantes[].edad: null`) ni alias `snake_case`, a diferencia de la sanitización implementada en `prioridadService.ts:180-224`.

---

### `BUG-H46-PWA-04` — Cobertura de pruebas automatizadas insuficiente para `integrantes` fuera de `FamiliasTerrenoSection` y desactualización documental en `docs/`
- **Severidad:** **Media** (Aseguramiento de calidad / Documentación institucional `AGENTS.md §4–5`)
- **Estado:** **ABIERTO**
- **Archivos afectados:**
  - `src/lib/validations/__tests__/prioridad.test.ts`
  - `src/services/__tests__/prioridadService.test.ts`
  - `src/services/__tests__/reporteVerificacionService.test.ts`
  - `src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx`
  - `src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx`
  - `src/hooks/__tests__/useConnectivity.test.ts`
  - `docs/manuals/H38-patrulla-asignar-prioridad.md`, `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md`
  - `docs/api/contratos-terreno.md`, `docs/qa/matrices/matriz-pruebas-terreno.md`
- **Descripción técnica del fallo:**
  1. La rama incorpora pruebas únicamente en `FamiliasTerrenoSection.test.tsx` (`2` casos nuevos), dejando sin cobertura unitaria/integración a las nuevas funciones `resumirIntegrantesFamilia`, `sincronizarIntegrantesPorTotal`, `sincronizarIntegrantesPorEtario`, `integranteFamiliaSchema` y `esFamiliaVaciaPlaceholder` (con `integrantes`) en `prioridad.test.ts`; la hidratación y acotamiento de `integrantes` y `clasificacionSenapred` en `prioridadService.test.ts`; el envío de `integrantes` en `EvaluacionPrioridadCard.test.tsx`, `EvaluacionReporteCierreCard.test.tsx` y `reporteVerificacionService.test.ts`; y la preservación del arreglo en cola offline `outbox` (`AJUSTAR_PRIORIDAD` y `ENVIAR_REPORTE`) en `useConnectivity.test.ts`.
  2. No se actualizaron los manuales operativos `docs/manuals/H38-patrulla-asignar-prioridad.md` y `docs/manuals/H39-patrulla-enviar-reporte-cerrar.md` para documentar la sección **Integrantes del hogar (Sexo y Edad — SENAPRED)** ni los chips H/M y NNA/Adultas; `docs/api/contratos-terreno.md` (§§2.4 y 2.5) omite el campo `familias[].integrantes`; y `docs/qa/matrices/matriz-pruebas-terreno.md:38-40` conserva métricas desactualizadas (`83` suites / `570` pruebas frente a `84` suites / `581` pruebas reales).

---

## 3. Matriz Consolidada de Casos de Prueba (13 Columnas)

| ID Caso | Título del Caso de Prueba | Tipo de Prueba | Nivel | Prioridad | Precondición | Datos de Prueba (Payload / Headers / Query) | Resultado Esperado | Resultado Obtenido | Estado | Fecha / Hora Ejecución | Fecha / Hora Re-Test | Solución / Commit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `BUG-H46-PWA-01` | Despliegue inmediato de `integrantes` al activar FIBE o hidratar fallback y protección de fila mínima / vulnerabilidades al eliminar integrantes | Funcional / Integridad UI-Estado | Componentes / Servicios | Alta | `EvaluacionReporteCierreCard` con `personasAfectadasPrevias: 4`, `FamiliasTerrenoSection` con `contactoObligatorio: true` o `personasDiscapacitadas: 1`, y reporte previo en `prioridadService` sin `familias` | Toggle switch FIBE ON; clic en `Quitar integrante #1` con `contactoObligatorio: true` y con `personasDiscapacitadas: 1`; `obtenerReportesPrioridadMision` con `nucleoFamiliarTotal: 4` | Al activar FIBE o hidratar `nucleo > 0`, materializar y mostrar filas de sexo/edad; impedir dejar `integrantes: []` con `nucleo: 1` bajo FIBE y respetar `minimoNucleo` al quitar | FIBE ON deja `nucleoTrasFibe: "4"` con `sexosVisiblesTrasFibe: 0`; eliminar bajo FIBE deja `nucleo: 1, integrantesLength: 0`; eliminar con `discapacidad: 1` baja `nucleo` a `0`; fallback queda sin `integrantes` | ABIERTO | 15/12/2026 19:09 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H46-PWA-02` | Consistencia de tope `500` entre `FamiliasTerrenoSection`, `prioridad.ts` y `sgrai-api`, y validación cruzada `integrantes` vs contadores | Contrato / Validación | Unitaria / Componentes | Media | `FamiliasTerrenoSection`, `sincronizarIntegrantesPorTotal`, `sincronizarIntegrantesPorEtario` y `familiaAfectadaSchema` | `sincronizarIntegrantesPorTotal(fam, 505)`, `sincronizarIntegrantesPorEtario(..., 'cantidadNinos', 501)` y `familiaAfectadaSchema.safeParse` con `nucleoFamiliarTotal: 4, cantidadNinos: 0, integrantes: [{ sexo: 'M', edad: 10 }]` | Tope homologado a `500` en UI y esquema; rechazo Zod/UI si `integrantes` desincroniza contra `nucleoFamiliarTotal`, `cantidadNinos` o `cantidadAdultosMayores` | `sync505` genera `nucleo: 505` con `500` integrantes (`zodOk: true`); `syncEtario501` deja `cantidadNinos: 501` vs `500` NNA; `parsedDesyncOk: true` aprueba desfase | ABIERTO | 15/12/2026 19:09 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H46-PWA-03` | Edición vaciable del campo `Edad`, derivación OpenAPI en `src/types/offline.ts` y normalización de `familias`/`integrantes` en `reporteVerificacionService.ts` | UX Terreno / Contrato OpenAPI | Componentes / Servicios / Estática | Media | `FamiliasTerrenoSection` con integrante de edad `30`; `offline.ts` frente a `api-generated.d.ts`; `reporteVerificacionService` con `reportesTerreno` crudo | `fireEvent.change` de `Edad` a `""`; inspección de `offline.ts:153-172` y `prioridadService.ts:454`; `obtenerReporteVerificacionMision` con `contactoNombre: null` y `edad: null` | Permitir vaciar temporalmente `Edad` sin forzar `0` ni NNA; derivar tipos desde `api-generated.d.ts`; normalizar `familias` e `integrantes` al hidratar cierre H39 | Vaciar `Edad` fuerza `edad: 0` y `cantidadNinos: 1`; `offline.ts` define tipos manuales (`edad: number` vs `number \| null`); `reporteVerificacionService` retorna `contactoNombre: null` y `edad: null` sin filtrar | ABIERTO | 15/12/2026 19:09 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `BUG-H46-PWA-04` | Cobertura automatizada para `integrantes` en esquemas/servicios/tarjetas/outbox y actualización documental H38/H39/contratos/matriz | Calidad / Cobertura / Documental | Unitaria / Integración / Docs | Media | Rama `feature/h46-exportar-reporte-senapred` revisada frente a `AGENTS.md §4-5` | Inspección de suites en `src/lib/validations/__tests__/`, `src/services/__tests__/`, `src/hooks/__tests__/`, `docs/manuals/`, `docs/api/` y `docs/qa/matrices/` | Pruebas unitarias e integración cubriendo `prioridad.ts`, `prioridadService.ts`, `reporteVerificacionService.ts`, `useConnectivity.ts` y documentación/métricas actualizadas | Solo `FamiliasTerrenoSection.test.tsx` agrega `2` pruebas; `0` pruebas H46 en validaciones/servicios/outbox; manuales H38/H39 y `contratos-terreno.md` sin `integrantes`; matriz muestra `83`/`570` vs `84`/`581` reales | ABIERTO | 15/12/2026 19:09 | (Pendiente) | Pendiente (Rechazado en Code Review) |
| `CP-H46-PWA-01` | Inicialización automática de `1` integrante por defecto con `contactoObligatorio: true` y despliegue inmediato al aumentar `Tamaño núcleo familiar` | Funcional / UI | Componentes | Crítica | `FamiliasTerrenoSection` montado con `nucleoFamiliarTotal: 0` y en modo `contactoObligatorio: true` al añadir familia | Clic en `Aumentar Tamaño núcleo familiar Familia #1` y clic en `Añadir otra familia afectada` con `contactoObligatorio: true` | Al pasar de `0` a `1` integrante despliega de inmediato el grupo `Sexo integrante #1` (`Hombre (H)` por defecto) y campo `Edad`; con `contactoObligatorio: true` crea familia con `1` integrante | Verificado en `FamiliasTerrenoSection.test.tsx` (`7/7` en `304ms`) e inspección de `FamiliasTerrenoSection.tsx:104, 129-132`: despliega fila `#1` de inmediato con `sexo: 'H'` | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-02` | Selección táctil `Hombre (H)` / `Mujer (M)`, cambio de edad y recálculo automático de chips SENAPRED (`Adultas` y `NNA <18`) y contadores | Funcional / UI | Componentes | Crítica | `FamiliasTerrenoSection` con integrante inicial `sexo: 'H'`, `edad: 30` y familia mixta (`H` 40 años, `M` 10 años) | Clic en `Mujer (M)`, `Agregar integrante` y cambio de edad a `70` en integrante `#1` | Actualiza `aria-pressed`, chips `Adultas: X H / Y M` y `NNA (<18): X H / Y M`, `nucleoFamiliarTotal`, `cantidadNinos` y `cantidadAdultosMayores` automáticamente | Verificado en `FamiliasTerrenoSection.test.tsx` (`7/7`) y `npm test -- -t "sexo y edad"` (`1 passed`): agrega `#3` subiendo núcleo a `3` y edad `70` eleva `cantidadAdultosMayores` a `1` | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-03` | Sincronización bidireccional desde contadores etarios (`Cantidad de niños`, `Adultos mayores`) y recorte de adultos al disminuir núcleo familiar | Funcional / Regla UX | Unitaria / Componentes | Alta | `FamiliasTerrenoSection` con `1` integrante `M` (`edad: 30`), incremento etario a `1` niño, aumento a `2` integrantes y decremento a `1` | Secuencia `Aumentar Cantidad de niños` -> `Aumentar Tamaño núcleo familiar` -> `Disminuir Tamaño núcleo familiar` | Ajusta edad de adulto (`30` -> `10`) preservando `sexo: 'M'`, y al disminuir total prioriza eliminar adultos `18..64` manteniendo al niño registrado | Verificado en `FamiliasTerrenoSection.test.tsx`: `cantidadNinos: 1` con `sexo: 'M'` y `edad < 18` tras recortar de `2` a `1` | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-04` | Detección de familia placeholder vacía (`esFamiliaVaciaPlaceholder`) considerando `(fam.integrantes?.length ?? 0) === 0` | Funcional / Regresión H31-H39 | Unitaria | Alta | `esFamiliaVaciaPlaceholder` evaluada sobre familia inicial vacía vs familia con `integrantes` | `VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0]` sin y con `integrantes` en `prioridad.test.ts` y `EvaluacionReporteCierreCard.test.tsx` | Retorna `true` solo si todos los contadores, textos e `integrantes` están vacíos; preserva `personas_afectadas` manual cuando no hay datos familiares | Verificado en `prioridad.test.ts` (`13/13`), `EvaluacionReporteCierreCard.test.tsx` (`10/10`) y `reporteVerificacionService.test.ts` (`6/6`) | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-05` | Hidratación y acotamiento seguro de `integrantes` (`sexo`, `edad` `0..120`, `clasificacionSenapred`) en `obtenerReportesPrioridadMision` | Funcional / Servicio | Unitaria / Servicios | Alta | Reporte remoto en `mision.datosAdicionales.reportesTerreno` con `detallesEvaluacion.familias[].integrantes` | Llamada a `obtenerReportesPrioridadMision` con `integrantes` válidos e inválidos (edad decimal o fuera de rango) | Filtra ítems sin `sexo` válido o `edad` numérica, trunca y acota `edad` entre `0` y `120` y preserva `id` y `clasificacionSenapred` | Verificado en `src/services/prioridadService.ts:204-223` y regresión en `prioridadService.test.ts` (`8/8` aprobadas) | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-06` | Sincronización del contrato OpenAPI generado en `src/types/api-generated.d.ts` con esquemas H46 de `sgrai-api` | Contrato OpenAPI | Estática | Alta | `src/types/api-generated.d.ts` comparado frente a `sgrai-api` en rama H46 | `git diff develop...HEAD -- src/types/api-generated.d.ts` buscando `IntegranteFamilia`, `SexoPersona`, `ClasificacionAfectacionPersonaSenapred` y `/api/reportes/senapred/alfa37g` | Contrato generado contiene `IntegranteFamilia` en `FamiliaAfectadaInput`, `reportesTerreno`, `RegistrarFichaFibeInput` y definiciones de `/api/reportes/senapred/alfa37g*` | Confirmado en `src/types/api-generated.d.ts:5846-5861, 14970-15183` y validado con `npx tsc --noEmit` (`exit 0`) | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-07` | Aislamiento estricto de rol `SUPERVISOR` (`AGENTS.md §1`), protección JWT en `src/proxy.ts`, RBAC `reportes:senapred:exportar` en API y assets PWA | Seguridad / RBAC / Arquitectura | Sistema / HTTP | Crítica | Servidor `next start -p 3003` activo y `sgrai-api` en `localhost:3001` | `GET /terreno/patrulla/misiones` y `/terreno/gestion/reportes` sin cookie, con JWT `SUPERVISOR` y con JWT `PATRULLA_VERIFICADORA`; `GET /api/reportes/senapred/alfa37g` con token patrulla | `307` sin cookie; `307 ?motivo=rol_no_terreno` para `SUPERVISOR`; `200 OK` en ruta patrulla y `404` en `/terreno/gestion/reportes`; `403` en API SENAPRED para patrulla; `sw.js` y `manifest.webmanifest` `200 OK` | Verificado en vivo en `localhost:3003` (`307`, `404`, `200 OK`, `Service-Worker-Allowed: /terreno`) y en `localhost:3001` (`403` `No cuenta con el permiso requerido: reportes:senapred:exportar`) | APROBADO | 15/12/2026 19:09 | (Pendiente) | fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno |
| `CP-H46-PWA-08` | Cumplimiento de diseño Flat UI (`0px`), ergonomía táctil `>= 48px`, `lucide-react` exclusivo, Noto Sans local y cero `any` en código H46 | UI / Estática / Estándar | Estática | Alta | Archivos modificados en `feature/h46-exportar-reporte-senapred` | Inspección CSS de `FamiliasTerrenoSection.module.css`, regex emojis, `grep next/font/google` y `rg "\bany\b"` | Controles `.btnAgregarIntegrante`, `.sexoBtn`, `.edadInput` y `.btnQuitarIntegrante` con `min-height: 48px` y `border-radius: 0`; `0` emojis; `0` `next/font/google`; `0` `any` | Verificado: `EMOJI_CHECK_DONE hits=0`, `OK: sin Google Fonts`, `OK: sin any en H46` y reglas CSS conformes en `FamiliasTerrenoSection.module.css:328-450` | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-09` | Estado de integración Gitflow respecto a `origin/develop` sin colisiones de fusión | Integración Gitflow | Estática / SCM | Media | Rama `feature/h46-exportar-reporte-senapred` en `HEAD` comparada con `origin/develop` | `git merge-tree --write-tree HEAD origin/develop` y `git rev-list --left-right --count origin/develop...HEAD` | Árbol de fusión limpio (`exit 0`) sin conflictos pendientes con `origin/develop` | Exit `0` con `0` conflictos y divergencia `0\t1` (`0` commits detrás, `1` commit adelante de `origin/develop`) | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |
| `CP-H46-PWA-10` | Regresión integral de suite Vitest (`84/84`), `tsc --noEmit`, ESLint (`0` warnings) y compilación productiva `next build` | Regresión / Compilación | Sistema | Crítica | Workspace limpio con dependencias instaladas en rama `feature/h46-exportar-reporte-senapred` | `npm test -- --run`, `npx tsc --noEmit`, `npm run lint` y `npm run build` | `100%` de suites existentes en verde, `0` errores TS, `0` errores/warnings ESLint y build productivo completo (`exit 0`) | `84/84` archivos (`581/581` tests en `14.88s`), `tsc` `exit 0`, `lint` `0` errores/`0` warnings, `next build` exitoso (`8/8` estáticas, `9` rutas) | APROBADO | 15/12/2026 19:09 | (Pendiente) | feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46) |

---

## 4. Bloque TSV Consolidado

```tsv
ID Caso	Título del Caso de Prueba	Tipo de Prueba	Nivel	Prioridad	Precondición	Datos de Prueba (Payload / Headers / Query)	Resultado Esperado	Resultado Obtenido	Estado	Fecha / Hora Ejecución	Fecha / Hora Re-Test	Solución / Commit
BUG-H46-PWA-01	Despliegue inmediato de integrantes al activar FIBE o hidratar fallback y protección de fila mínima / vulnerabilidades al eliminar integrantes	Funcional / Integridad UI-Estado	Componentes / Servicios	Alta	EvaluacionReporteCierreCard con personasAfectadasPrevias: 4, FamiliasTerrenoSection con contactoObligatorio: true o personasDiscapacitadas: 1, y reporte previo en prioridadService sin familias	Toggle switch FIBE ON; clic en Quitar integrante #1 con contactoObligatorio: true y con personasDiscapacitadas: 1; obtenerReportesPrioridadMision con nucleoFamiliarTotal: 4	Al activar FIBE o hidratar nucleo > 0, materializar y mostrar filas de sexo/edad; impedir dejar integrantes: [] con nucleo: 1 bajo FIBE y respetar minimoNucleo al quitar	FIBE ON deja nucleoTrasFibe: 4 con sexosVisiblesTrasFibe: 0; eliminar bajo FIBE deja nucleo: 1, integrantesLength: 0; eliminar con discapacidad: 1 baja nucleo a 0; fallback queda sin integrantes	ABIERTO	15/12/2026 19:09	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H46-PWA-02	Consistencia de tope 500 entre FamiliasTerrenoSection, prioridad.ts y sgrai-api, y validación cruzada integrantes vs contadores	Contrato / Validación	Unitaria / Componentes	Media	FamiliasTerrenoSection, sincronizarIntegrantesPorTotal, sincronizarIntegrantesPorEtario y familiaAfectadaSchema	sincronizarIntegrantesPorTotal(fam, 505), sincronizarIntegrantesPorEtario(..., cantidadNinos, 501) y familiaAfectadaSchema.safeParse con nucleoFamiliarTotal: 4, cantidadNinos: 0, integrantes: [{ sexo: M, edad: 10 }]	Tope homologado a 500 en UI y esquema; rechazo Zod/UI si integrantes desincroniza contra nucleoFamiliarTotal, cantidadNinos o cantidadAdultosMayores	sync505 genera nucleo: 505 con 500 integrantes (zodOk: true); syncEtario501 deja cantidadNinos: 501 vs 500 NNA; parsedDesyncOk: true aprueba desfase	ABIERTO	15/12/2026 19:09	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H46-PWA-03	Edición vaciable del campo Edad, derivación OpenAPI en src/types/offline.ts y normalización de familias/integrantes en reporteVerificacionService.ts	UX Terreno / Contrato OpenAPI	Componentes / Servicios / Estática	Media	FamiliasTerrenoSection con integrante de edad 30; offline.ts frente a api-generated.d.ts; reporteVerificacionService con reportesTerreno crudo	fireEvent.change de Edad a ""; inspección de offline.ts:153-172 y prioridadService.ts:454; obtenerReporteVerificacionMision con contactoNombre: null y edad: null	Permitir vaciar temporalmente Edad sin forzar 0 ni NNA; derivar tipos desde api-generated.d.ts; normalizar familias e integrantes al hidratar cierre H39	Vaciar Edad fuerza edad: 0 y cantidadNinos: 1; offline.ts define tipos manuales (edad: number vs number | null); reporteVerificacionService retorna contactoNombre: null y edad: null sin filtrar	ABIERTO	15/12/2026 19:09	(Pendiente)	Pendiente (Rechazado en Code Review)
BUG-H46-PWA-04	Cobertura automatizada para integrantes en esquemas/servicios/tarjetas/outbox y actualización documental H38/H39/contratos/matriz	Calidad / Cobertura / Documental	Unitaria / Integración / Docs	Media	Rama feature/h46-exportar-reporte-senapred revisada frente a AGENTS.md §4-5	Inspección de suites en src/lib/validations/__tests__/, src/services/__tests__/, src/hooks/__tests__/, docs/manuals/, docs/api/ y docs/qa/matrices/	Pruebas unitarias e integración cubriendo prioridad.ts, prioridadService.ts, reporteVerificacionService.ts, useConnectivity.ts y documentación/métricas actualizadas	Solo FamiliasTerrenoSection.test.tsx agrega 2 pruebas; 0 pruebas H46 en validaciones/servicios/outbox; manuales H38/H39 y contratos-terreno.md sin integrantes; matriz muestra 83/570 vs 84/581 reales	ABIERTO	15/12/2026 19:09	(Pendiente)	Pendiente (Rechazado en Code Review)
CP-H46-PWA-01	Inicialización automática de 1 integrante por defecto con contactoObligatorio: true y despliegue inmediato al aumentar Tamaño núcleo familiar	Funcional / UI	Componentes	Crítica	FamiliasTerrenoSection montado con nucleoFamiliarTotal: 0 y en modo contactoObligatorio: true al añadir familia	Clic en Aumentar Tamaño núcleo familiar Familia #1 y clic en Añadir otra familia afectada con contactoObligatorio: true	Al pasar de 0 a 1 integrante despliega de inmediato el grupo Sexo integrante #1 (Hombre (H) por defecto) y campo Edad; con contactoObligatorio: true crea familia con 1 integrante	Verificado en FamiliasTerrenoSection.test.tsx (7/7 en 304ms) e inspección de FamiliasTerrenoSection.tsx:104, 129-132: despliega fila #1 de inmediato con sexo: H	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-02	Selección táctil Hombre (H) / Mujer (M), cambio de edad y recálculo automático de chips SENAPRED (Adultas y NNA <18) y contadores	Funcional / UI	Componentes	Crítica	FamiliasTerrenoSection con integrante inicial sexo: H, edad: 30 y familia mixta (H 40 años, M 10 años)	Clic en Mujer (M), Agregar integrante y cambio de edad a 70 en integrante #1	Actualiza aria-pressed, chips Adultas: X H / Y M y NNA (<18): X H / Y M, nucleoFamiliarTotal, cantidadNinos y cantidadAdultosMayores automáticamente	Verificado en FamiliasTerrenoSection.test.tsx (7/7) y npm test -- -t "sexo y edad" (1 passed): agrega #3 subiendo núcleo a 3 y edad 70 eleva cantidadAdultosMayores a 1	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-03	Sincronización bidireccional desde contadores etarios (Cantidad de niños, Adultos mayores) y recorte de adultos al disminuir núcleo familiar	Funcional / Regla UX	Unitaria / Componentes	Alta	FamiliasTerrenoSection con 1 integrante M (edad: 30), incremento etario a 1 niño, aumento a 2 integrantes y decremento a 1	Secuencia Aumentar Cantidad de niños -> Aumentar Tamaño núcleo familiar -> Disminuir Tamaño núcleo familiar	Ajusta edad de adulto (30 -> 10) preservando sexo: M, y al disminuir total prioriza eliminar adultos 18..64 manteniendo al niño registrado	Verificado en FamiliasTerrenoSection.test.tsx: cantidadNinos: 1 con sexo: M y edad < 18 tras recortar de 2 a 1	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-04	Detección de familia placeholder vacía (esFamiliaVaciaPlaceholder) considerando (fam.integrantes?.length ?? 0) === 0	Funcional / Regresión H31-H39	Unitaria	Alta	esFamiliaVaciaPlaceholder evaluada sobre familia inicial vacía vs familia con integrantes	VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0] sin y con integrantes en prioridad.test.ts y EvaluacionReporteCierreCard.test.tsx	Retorna true solo si todos los contadores, textos e integrantes están vacíos; preserva personas_afectadas manual cuando no hay datos familiares	Verificado en prioridad.test.ts (13/13), EvaluacionReporteCierreCard.test.tsx (10/10) y reporteVerificacionService.test.ts (6/6)	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-05	Hidratación y acotamiento seguro de integrantes (sexo, edad 0..120, clasificacionSenapred) en obtenerReportesPrioridadMision	Funcional / Servicio	Unitaria / Servicios	Alta	Reporte remoto en mision.datosAdicionales.reportesTerreno con detallesEvaluacion.familias[].integrantes	Llamada a obtenerReportesPrioridadMision con integrantes válidos e inválidos (edad decimal o fuera de rango)	Filtra ítems sin sexo válido o edad numérica, trunca y acota edad entre 0 y 120 y preserva id y clasificacionSenapred	Verificado en src/services/prioridadService.ts:204-223 y regresión en prioridadService.test.ts (8/8 aprobadas)	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-06	Sincronización del contrato OpenAPI generado en src/types/api-generated.d.ts con esquemas H46 de sgrai-api	Contrato OpenAPI	Estática	Alta	src/types/api-generated.d.ts comparado frente a sgrai-api en rama H46	git diff develop...HEAD -- src/types/api-generated.d.ts buscando IntegranteFamilia, SexoPersona, ClasificacionAfectacionPersonaSenapred y /api/reportes/senapred/alfa37g	Contrato generado contiene IntegranteFamilia en FamiliaAfectadaInput, reportesTerreno, RegistrarFichaFibeInput y definiciones de /api/reportes/senapred/alfa37g*	Confirmado en src/types/api-generated.d.ts:5846-5861, 14970-15183 y validado con npx tsc --noEmit (exit 0)	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-07	Aislamiento estricto de rol SUPERVISOR (AGENTS.md §1), protección JWT en src/proxy.ts, RBAC reportes:senapred:exportar en API y assets PWA	Seguridad / RBAC / Arquitectura	Sistema / HTTP	Crítica	Servidor next start -p 3003 activo y sgrai-api en localhost:3001	GET /terreno/patrulla/misiones y /terreno/gestion/reportes sin cookie, con JWT SUPERVISOR y con JWT PATRULLA_VERIFICADORA; GET /api/reportes/senapred/alfa37g con token patrulla	307 sin cookie; 307 ?motivo=rol_no_terreno para SUPERVISOR; 200 OK en ruta patrulla y 404 en /terreno/gestion/reportes; 403 en API SENAPRED para patrulla; sw.js y manifest.webmanifest 200 OK	Verificado en vivo en localhost:3003 (307, 404, 200 OK, Service-Worker-Allowed: /terreno) y en localhost:3001 (403 No cuenta con el permiso requerido: reportes:senapred:exportar)	APROBADO	15/12/2026 19:09	(Pendiente)	fix(auth): validar rol y expiracion JWT en proxy y evitar bucle de recarga en terreno
CP-H46-PWA-08	Cumplimiento de diseño Flat UI (0px), ergonomía táctil >= 48px, lucide-react exclusivo, Noto Sans local y cero any en código H46	UI / Estática / Estándar	Estática	Alta	Archivos modificados en feature/h46-exportar-reporte-senapred	Inspección CSS de FamiliasTerrenoSection.module.css, regex emojis, grep next/font/google y rg "\bany\b"	Controles .btnAgregarIntegrante, .sexoBtn, .edadInput y .btnQuitarIntegrante con min-height: 48px y border-radius: 0; 0 emojis; 0 next/font/google; 0 any	Verificado: EMOJI_CHECK_DONE hits=0, OK: sin Google Fonts, OK: sin any en H46 y reglas CSS conformes en FamiliasTerrenoSection.module.css:328-450	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-09	Estado de integración Gitflow respecto a origin/develop sin colisiones de fusión	Integración Gitflow	Estática / SCM	Media	Rama feature/h46-exportar-reporte-senapred en HEAD comparada con origin/develop	git merge-tree --write-tree HEAD origin/develop y git rev-list --left-right --count origin/develop...HEAD	Árbol de fusión limpio (exit 0) sin conflictos pendientes con origin/develop	Exit 0 con 0 conflictos y divergencia 0/1 (0 commits detrás, 1 commit adelante de origin/develop)	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
CP-H46-PWA-10	Regresión integral de suite Vitest (84/84), tsc --noEmit, ESLint (0 warnings) y compilación productiva next build	Regresión / Compilación	Sistema	Crítica	Workspace limpio con dependencias instaladas en rama feature/h46-exportar-reporte-senapred	npm test -- --run, npx tsc --noEmit, npm run lint y npm run build	100% de suites existentes en verde, 0 errores TS, 0 errores/warnings ESLint y build productivo completo (exit 0)	84/84 archivos (581/581 tests en 14.88s), tsc exit 0, lint 0 errores/0 warnings, next build exitoso (8/8 estáticas, 9 rutas)	APROBADO	15/12/2026 19:09	(Pendiente)	feat(terreno): capturar sexo y edad por integrante en nucleo familiar con despliegue inmediato (H46)
```

---

## 5. Guía de Ejecución Paso a Paso y Evidencia Replicable

### 5.1 Suite Automatizada Completa, Subconjunto H46 y Filtro `-t` (Vitest)

Ejecutar la suite completa del repositorio:

```bash
npm test -- --run
```

Salida observada (`15/12/2026 19:03`):

```text
 Test Files  84 passed (84)
      Tests  581 passed (581)
   Start at  19:03:19
   Duration  14.88s (transform 5.96s, setup 16.89s, collect 35.47s, tests 39.68s, environment 82.30s, prepare 9.49s)
```

Ejecutar los `9` archivos vinculados con captura de familias, prioridad, cierre de verificación y sincronización offline:

```bash
npx vitest run \
  src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx \
  src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx \
  src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx \
  src/lib/validations/__tests__/prioridad.test.ts \
  src/lib/validations/__tests__/reporteVerificacion.test.ts \
  src/services/__tests__/prioridadService.test.ts \
  src/services/__tests__/reporteVerificacionService.test.ts \
  src/services/__tests__/misionesService.test.ts \
  src/hooks/__tests__/useConnectivity.test.ts
```

Salida observada (`15/12/2026 19:07`):

```text
 ✓ src/lib/validations/__tests__/reporteVerificacion.test.ts (7 tests) 12ms
 ✓ src/lib/validations/__tests__/prioridad.test.ts (13 tests) 13ms
 ✓ src/services/__tests__/prioridadService.test.ts (8 tests) 19ms
 ✓ src/services/__tests__/reporteVerificacionService.test.ts (6 tests) 37ms
 ✓ src/services/__tests__/misionesService.test.ts (65 tests) 77ms
 ✓ src/hooks/__tests__/useConnectivity.test.ts (29 tests) 165ms
 ✓ src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx (7 tests) 385ms
 ✓ src/components/misiones/__tests__/EvaluacionReporteCierreCard.test.tsx (10 tests) 675ms
 ✓ src/components/misiones/__tests__/EvaluacionPrioridadCard.test.tsx (13 tests) 816ms

 Test Files  9 passed (9)
      Tests  158 passed (158)
   Start at  19:07:46
   Duration  2.46s (transform 1.71s, setup 1.14s, collect 3.95s, tests 2.20s, environment 5.46s, prepare 653ms)
```

Ejecutar la suite unitaria específica `FamiliasTerrenoSection.test.tsx` y el filtro puntual `-t "sexo y edad"`:

```bash
npx vitest run src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx
npm test -- -t "sexo y edad"
```

Salidas observadas (`15/12/2026 19:09`):

```text
 ✓ src/components/misiones/__tests__/FamiliasTerrenoSection.test.tsx (7 tests) 304ms
 Test Files  1 passed (1)
      Tests  7 passed (7)
```

```text
 Test Files  1 passed | 83 skipped (84)
      Tests  1 passed | 580 skipped (581)
   Duration  10.76s
```

### 5.2 Reproducción Determinista de Defectos de Esquema, Servicio y DOM (`BUG-H46-PWA-01`, `BUG-H46-PWA-02`, `BUG-H46-PWA-03`)

Reproducción en Node (`esbuild`) de desalineación `505` vs `500`, desincronización de `integrantes` frente a contadores, fallback sin `integrantes` en `prioridadService.ts` y ausencia de normalización en `reporteVerificacionService.ts`:

```bash
node -e '
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const aliasPlugin = {
  name: "at-alias",
  setup(build) {
    build.onResolve({ filter: /^@\// }, (args) => {
      const base = path.join(process.cwd(), "src", args.path.slice(2));
      for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
          return { path: base + ext };
        }
      }
      return { path: base };
    });
  },
};

async function loadTs(entry) {
  const res = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    plugins: [aliasPlugin],
    external: ["idb", "lucide-react", "next/*"],
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", code);
  fn(mod.exports, require, mod, entry, path.dirname(entry));
  return mod.exports;
}

(async () => {
  const prio = await loadTs("src/lib/validations/prioridad.ts");
  const prioSvc = await loadTs("src/services/prioridadService.ts");
  const repSvc = await loadTs("src/services/reporteVerificacionService.ts");

  const famBase = {
    id: "fam-1",
    nucleoFamiliarTotal: 0,
    cantidadNinos: 0,
    cantidadAdultosMayores: 0,
    personasDiscapacitadas: 0,
    personasElectrodependientes: 0,
    mascotasAfectadas: 0,
    nivelCompromisoVivienda: "SIN_DANO",
  };
  const sync505 = prio.sincronizarIntegrantesPorTotal(famBase, 505);
  const parsed505 = prio.familiaAfectadaSchema.safeParse({ ...famBase, ...sync505 });
  const syncEtario501 = prio.sincronizarIntegrantesPorEtario({ ...famBase, ...sync505 }, "cantidadNinos", 501);
  const parsedDesync = prio.familiaAfectadaSchema.safeParse({
    ...famBase,
    nucleoFamiliarTotal: 4,
    cantidadNinos: 0,
    integrantes: [{ id: "i1", sexo: "M", edad: 10 }],
  });

  const reportesFallback = prioSvc.obtenerReportesPrioridadMision({
    id: "m1",
    incidenteId: "i1",
    codigoIncidente: "INC-1",
    tipologia: "Inundación",
    direccion: "Valdivia",
    prioridad: "ALTA",
    estado: "EN_CURSO",
    fechaDespacho: "2026-12-15T10:00:00Z",
    actualizadoEn: "2026-12-15T10:00:00Z",
    datosAdicionales: {
      reportesTerreno: [{
        id: "rep-1",
        tipoReporte: "EVALUACION_PRIORIDAD",
        versionReporte: 1,
        nucleoFamiliarTotal: 4,
        cantidadNinos: 1,
      }],
    },
  });

  const repCierreCrudo = repSvc.obtenerReporteVerificacionMision({
    id: "m1",
    incidenteId: "i1",
    codigoIncidente: "INC-1",
    tipologia: "Inundación",
    direccion: "Valdivia",
    prioridad: "ALTA",
    estado: "COMPLETADA",
    fechaDespacho: "2026-12-15T10:00:00Z",
    actualizadoEn: "2026-12-15T10:00:00Z",
    datosAdicionales: {
      reportesTerreno: [{
        id: "rep-cierre-1",
        tipoReporte: "VERIFICACION_CIERRE",
        dictamen: "REQUIERE_CUADRILLA",
        resumenTecnico: "Resumen tecnico de prueba",
        personasAfectadas: 1,
        requiereAsistenciaSocial: true,
        detallesEvaluacion: {
          familias: [{
            id: "fam-1",
            nucleoFamiliarTotal: 1,
            contactoNombre: null,
            integrantes: [{ id: "int-1", sexo: "M", edad: null }],
          }],
        },
      }],
    },
  });

  console.log(JSON.stringify({
    sync505: { nucleo: sync505.nucleoFamiliarTotal, integrantesLen: sync505.integrantes.length, zodOk: parsed505.success },
    syncEtario501: { cantidadNinos: syncEtario501.cantidadNinos, integrantesNnaLen: syncEtario501.integrantes.filter(i => i.edad < 18).length },
    parsedDesyncOk: parsedDesync.success,
    fallbackSinIntegrantes: {
      nucleo: reportesFallback[0]?.evaluacion?.familias?.[0]?.nucleoFamiliarTotal,
      integrantes: reportesFallback[0]?.evaluacion?.familias?.[0]?.integrantes,
    },
    repCierreCrudoFamilia0: repCierreCrudo?.familias?.[0],
  }, null, 2));
})();
'
```

Salida JSON real observada:

```json
{
  "sync505": {
    "nucleo": 505,
    "integrantesLen": 500,
    "zodOk": true
  },
  "syncEtario501": {
    "cantidadNinos": 501,
    "integrantesNnaLen": 500
  },
  "parsedDesyncOk": true,
  "fallbackSinIntegrantes": {
    "nucleo": 4
  },
  "repCierreCrudoFamilia0": {
    "id": "fam-1",
    "nucleoFamiliarTotal": 1,
    "contactoNombre": null,
    "integrantes": [
      {
        "id": "int-1",
        "sexo": "M",
        "edad": null
      }
    ]
  }
}
```

Reproducción DOM con JSDOM y `@testing-library/react` de `EvaluacionReporteCierreCard` (activación FIBE sin filas) y `FamiliasTerrenoSection` (eliminación de último integrante bajo `contactoObligatorio: true`, eliminación bajo `personasDiscapacitadas: 1` y vaciado del input `Edad`):

```bash
node -e '
const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:3002/terreno/patrulla/misiones/1" });
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, "navigator", { value: dom.window.navigator, configurable: true });
global.HTMLElement = dom.window.HTMLElement;
global.HTMLInputElement = dom.window.HTMLInputElement;
global.Element = dom.window.Element;
global.Node = dom.window.Node;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.KeyboardEvent = dom.window.KeyboardEvent;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);

const React = require("react");
const { render, screen, fireEvent, cleanup } = require("@testing-library/react");

const aliasPlugin = {
  name: "at-alias-and-css",
  setup(build) {
    build.onResolve({ filter: /\.module\.css$/ }, (args) => ({ path: args.path, namespace: "css-stub" }));
    build.onLoad({ filter: /.*/, namespace: "css-stub" }, () => ({
      contents: "export default new Proxy({}, { get: (_, prop) => String(prop) });",
      loader: "js",
    }));
    build.onResolve({ filter: /^@\// }, (args) => {
      const base = path.join(process.cwd(), "src", args.path.slice(2));
      for (const ext of ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        if (fs.existsSync(base + ext) && fs.statSync(base + ext).isFile()) {
          return { path: base + ext };
        }
      }
      return { path: base };
    });
  },
};

async function loadTsx(entry) {
  const res = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "cjs",
    write: false,
    plugins: [aliasPlugin],
    external: ["react", "react-dom", "lucide-react", "idb", "next/*", "zod"],
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", code);
  fn(mod.exports, require, mod, entry, path.dirname(entry));
  return mod.exports;
}

(async () => {
  const { EvaluacionReporteCierreCard } = await loadTsx("src/components/misiones/EvaluacionReporteCierreCard.tsx");
  const { FamiliasTerrenoSection } = await loadTsx("src/components/misiones/FamiliasTerrenoSection.tsx");

  const misionMock = {
    id: "60000000-0000-4000-8000-000000000001",
    incidenteId: "50000000-0000-4000-8000-000000000001",
    codigoIncidente: "INC-2026-001",
    tipologia: "Inundación",
    direccion: "Valdivia",
    prioridad: "ALTA",
    estado: "EN_CURSO",
    fechaDespacho: "2026-12-15T10:00:00Z",
    actualizadoEn: "2026-12-15T10:00:00Z",
    datosAdicionales: { prioridadEvaluada: true, personasAfectadasPrevias: 4 },
  };
  render(React.createElement(EvaluacionReporteCierreCard, { misionActual: misionMock }));
  fireEvent.click(screen.getByRole("switch", { name: /Requiere Asistencia Social/i }));
  const nucleoTrasFibe = screen.getByTestId("valor-nucleoFamiliarTotal").textContent;
  const sexosVisiblesTrasFibe = screen.queryAllByRole("group", { name: /Sexo integrante/i }).length;
  cleanup();

  let ultimoCambio = null;
  render(React.createElement(FamiliasTerrenoSection, {
    familias: [{
      id: "fam-1",
      nucleoFamiliarTotal: 1,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 1,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: "SIN_DANO",
      integrantes: [{ id: "int-1", sexo: "M", edad: 35 }],
    }],
    contactoObligatorio: true,
    onChange: (fams) => { ultimoCambio = fams; },
  }));
  fireEvent.click(screen.getByRole("button", { name: /Quitar integrante #1 Familia #1/i }));
  const trasEliminarOblig = ultimoCambio?.[0];
  cleanup();

  ultimoCambio = null;
  render(React.createElement(FamiliasTerrenoSection, {
    familias: [{
      id: "fam-2",
      nucleoFamiliarTotal: 1,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 1,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: "SIN_DANO",
      integrantes: [{ id: "int-1", sexo: "H", edad: 40 }],
    }],
    contactoObligatorio: false,
    onChange: (fams) => { ultimoCambio = fams; },
  }));
  const btnMenosNucleoDisabled = screen.getByRole("button", { name: /Disminuir Tamaño núcleo familiar Familia #1/i }).disabled;
  fireEvent.click(screen.getByRole("button", { name: /Quitar integrante #1 Familia #1/i }));
  const trasEliminarDiscap = ultimoCambio?.[0];
  cleanup();

  ultimoCambio = null;
  render(React.createElement(FamiliasTerrenoSection, {
    familias: [{
      id: "fam-3",
      nucleoFamiliarTotal: 1,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 0,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: "SIN_DANO",
      integrantes: [{ id: "int-1", sexo: "H", edad: 30 }],
    }],
    onChange: (fams) => { ultimoCambio = fams; },
  }));
  fireEvent.change(screen.getByLabelText(/Edad integrante #1 Familia #1/i), { target: { value: "" } });
  const trasVaciarEdad = ultimoCambio?.[0];
  cleanup();

  console.log(JSON.stringify({
    fibeActivado: { nucleoTrasFibe, sexosVisiblesTrasFibe },
    eliminarConFibeObligatorio: {
      nucleoFamiliarTotal: trasEliminarOblig?.nucleoFamiliarTotal,
      integrantesLength: trasEliminarOblig?.integrantes?.length,
    },
    eliminarConDiscapacidad: {
      btnMenosNucleoDisabled,
      nucleoFamiliarTotal: trasEliminarDiscap?.nucleoFamiliarTotal,
      personasDiscapacitadas: trasEliminarDiscap?.personasDiscapacitadas,
    },
    vaciarEdadInput: {
      edadResultante: trasVaciarEdad?.integrantes?.[0]?.edad,
      cantidadNinos: trasVaciarEdad?.cantidadNinos,
    },
  }, null, 2));
})();
'
```

Salida JSON real observada:

```json
{
  "fibeActivado": {
    "nucleoTrasFibe": "4",
    "sexosVisiblesTrasFibe": 0
  },
  "eliminarConFibeObligatorio": {
    "nucleoFamiliarTotal": 1,
    "integrantesLength": 0
  },
  "eliminarConDiscapacidad": {
    "btnMenosNucleoDisabled": true,
    "nucleoFamiliarTotal": 0,
    "personasDiscapacitadas": 1
  },
  "vaciarEdadInput": {
    "edadResultante": 0,
    "cantidadNinos": 1
  }
}
```

### 5.3 Verificación Estática, Compilación y Estado de Integración Gitflow

```bash
npx tsc --noEmit
npm run lint
npm run build
grep -rn "next/font/google" src || echo "OK: sin Google Fonts"
rg -n "\bany\b" src/components/misiones/FamiliasTerrenoSection.tsx src/lib/validations/prioridad.ts src/services/prioridadService.ts src/types/offline.ts || echo "OK: sin any en H46"
rg -n "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" src/components/misiones/FamiliasTerrenoSection* src/lib/validations/prioridad.ts src/services/prioridadService.ts src/types/offline.ts || echo "EMOJI_CHECK_DONE hits=0"
git merge-tree --write-tree HEAD origin/develop && git rev-list --left-right --count origin/develop...HEAD
```

Salidas observadas (`15/12/2026 19:03 - 19:06`):

- `npx tsc --noEmit`: `exit code 0`
- `npm run lint`: `exit code 0` (`0` errores, `0` advertencias)
- `npm run build`: `exit code 0` (`Compiled successfully in 11.9s`, `Finished TypeScript in 15.7s`, `Generating static pages using 11 workers (8/8) in 1188ms`, rutas `/`, `/_not-found`, `/cuadrilla/misiones`, `/cuadrilla/misiones/[id]`, `/login`, `/manifest.webmanifest`, `/patrulla/misiones`, `/patrulla/misiones/[id]`, `/perfil`)
- `OK: sin Google Fonts`
- `OK: sin any en H46`
- `EMOJI_CHECK_DONE hits=0`
- `git merge-tree --write-tree HEAD origin/develop` -> `bb8d1f3ec7be1feb06e6f0bfac5d206f96441319` (`0` conflictos) y `git rev-list --left-right --count origin/develop...HEAD` -> `0	1`

### 5.4 Verificación HTTP en Vivo sobre `sgrai-pwa` (`http://127.0.0.1:3003`) y Contrato RBAC en `sgrai-api` (`http://localhost:3001`)

Iniciar el servidor compilado de `sgrai-pwa` en el puerto `3003`:

```bash
npx next start -p 3003
```

1. **Acceso sin cookie a `/terreno/patrulla/misiones` (esperado `307 Temporary Redirect`):**

```bash
curl -i -sS http://127.0.0.1:3003/terreno/patrulla/misiones
```

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones
Date: Tue, 15 Dec 2026 22:09:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked
```

2. **Acceso con cookie JWT de rol `SUPERVISOR` a `/terreno/patrulla/misiones` y `/terreno/gestion/reportes` (esperado rechazo `307` por `proxy.ts`):**

```bash
SUP_TOKEN=$(node -e '
const hdr = Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");
const pld = Buffer.from(JSON.stringify({sub:"00000000-0000-4000-8000-000000000010",rolCodigo:"SUPERVISOR",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url");
console.log(hdr + "." + pld + ".sig");
')
curl -i -sS -H "Cookie: sgrai_auth_token=$SUP_TOKEN" http://127.0.0.1:3003/terreno/patrulla/misiones
curl -i -sS -H "Cookie: sgrai_auth_token=$SUP_TOKEN" http://127.0.0.1:3003/terreno/gestion/reportes
```

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?motivo=rol_no_terreno&returnUrl=%2Fterreno%2Fpatrulla%2Fmisiones
Date: Tue, 15 Dec 2026 22:09:00 GMT
```

```http
HTTP/1.1 307 Temporary Redirect
location: /terreno/login?motivo=rol_no_terreno&returnUrl=%2Fterreno%2Fgestion%2Freportes
Date: Tue, 15 Dec 2026 22:09:00 GMT
```

3. **Acceso con cookie JWT de rol `PATRULLA_VERIFICADORA` a `/terreno/patrulla/misiones` (`200 OK`) y verificación de inexistencia de `/terreno/gestion/reportes` (`404 Not Found`):**

```bash
PAT_TOKEN=$(node -e '
const hdr = Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");
const pld = Buffer.from(JSON.stringify({sub:"d1000000-0000-4000-8000-000000000001",rolCodigo:"PATRULLA_VERIFICADORA",exp:Math.floor(Date.now()/1000)+3600})).toString("base64url");
console.log(hdr + "." + pld + ".sig");
')
curl -i -sS -H "Cookie: sgrai_auth_token=$PAT_TOKEN" http://127.0.0.1:3003/terreno/patrulla/misiones
curl -i -sS -H "Cookie: sgrai_auth_token=$PAT_TOKEN" http://127.0.0.1:3003/terreno/gestion/reportes
```

```http
HTTP/1.1 200 OK
x-nextjs-cache: HIT
x-nextjs-prerender: 1
Cache-Control: s-maxage=31536000
Content-Type: text/html; charset=utf-8
Date: Tue, 15 Dec 2026 22:09:00 GMT
```

```http
HTTP/1.1 404 Not Found
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Type: text/html; charset=utf-8
Date: Tue, 15 Dec 2026 22:09:00 GMT
```

4. **Verificación de Service Worker y Web App Manifest:**

```bash
curl -i -sS http://127.0.0.1:3003/terreno/sw.js
curl -i -sS http://127.0.0.1:3003/terreno/manifest.webmanifest
```

```http
HTTP/1.1 200 OK
Content-Type: application/javascript; charset=utf-8
Service-Worker-Allowed: /terreno
Cache-Control: no-cache, no-store, must-revalidate
X-Content-Type-Options: nosniff
```

```json
{"name":"SGRAI — App Terreno","short_name":"SGRAI Terreno","description":"Aplicación de terreno (PWA) para Patrulla Verificadora y Delegado de Cuadrilla, Municipalidad de Valdivia.","id":"/terreno","start_url":"/terreno","scope":"/","display":"standalone","orientation":"portrait-primary","background_color":"#ECEFF3","theme_color":"#14505A","lang":"es-CL"}
```

5. **Verificación de aislamiento RBAC contra `sgrai-api` (`http://localhost:3001`) ejecutada durante la sesión:**

```bash
# Autenticación de Patrulla Verificadora y Supervisor (H59)
TOKEN_PAT=$(curl -sS -X POST http://localhost:3001/api/seguridad/login \
  -H "Content-Type: application/json" \
  -d '{"identificador":"pedro.patrulla@valdivia.cl","password":"Valdivia2026!"}' | jq -r '.data.token')

# Patrulla consultando misiones asignadas (esperado 200 OK)
curl -i -sS -H "Authorization: Bearer $TOKEN_PAT" http://localhost:3001/api/misiones

# Patrulla intentando consumir el endpoint SENAPRED exclusivo de Supervisor (esperado 403 Forbidden)
curl -i -sS -H "Authorization: Bearer $TOKEN_PAT" \
  "http://localhost:3001/api/reportes/senapred/alfa37g?eventoAtpId=46000000-0000-4000-8000-000000000001"
```

Respuestas HTTP/JSON reales obtenidas en `localhost:3001`:

```json
{
  "loginPatrullaStatus": 200,
  "loginSupStatus": 200,
  "misionesStatus": 200,
  "misionesTotal": 20,
  "rbacPatrullaSenapred": {
    "status": 403,
    "body": {
      "message": "No cuenta con el permiso requerido: reportes:senapred:exportar"
    }
  },
  "borradorSupervisorStatus": 200
}
```

---

## 6. Matriz de Trazabilidad de Criterios de Aceptación

| Criterio de Aceptación (HU-[46]) | Repositorio Responsable | Cobertura / Hallazgos Verificados en `sgrai-pwa` | Estado | Referencia |
|---|---|---|---|---|
| **CA-1:** Formulario `'Informe Alfa (SENAPRED)'` en `/gestion/reportes` del Supervisor | `sgrai-web` (`SUPERVISOR`) | Excluido de `sgrai-pwa` conforme a `AGENTS.md §1`; verificados bloqueo `307` a `SUPERVISOR` y `404` en `/terreno/gestion/reportes`. | Aprobado (Aislamiento PWA) | `CP-H46-PWA-07` |
| **CA-2:** Filtros de Período (desde/hasta), Delegación municipal y Evento ATP asociado | `sgrai-web` / `sgrai-api` | Fuera de alcance del cliente de terreno; contratos OpenAPI sincronizados en `src/types/api-generated.d.ts`. | Aprobado (Contrato sincronizado) | `CP-H46-PWA-06`, `CP-H46-PWA-07` |
| **CA-3:** Llamada a `GET /api/reportes/senapred/alfa37g` y descarga formal Alfa 37G (PDF / CSV) | `sgrai-web` / `sgrai-api` | No invocado desde `sgrai-pwa`; verificación de frontera RBAC confirma `403` si un operador de patrulla intenta acceder al endpoint. | Aprobado (Aislamiento PWA) | `CP-H46-PWA-06`, `CP-H46-PWA-07` |
| **CA-4:** Consolidación de eventos, catastro de personas/familias, daño habitacional y recursos | `sgrai-api` + `sgrai-pwa` (captura en terreno de desglose sexo/edad `H`/`M` y `NNA`/`Adultas` en `familias[].integrantes`) | Despliegue y recálculo básico operativo en `FamiliasTerrenoSection` (`CP-H46-PWA-01..05`), pero **observado** por omisión al activar FIBE / hidratar fallback, fila fantasma y coerción de vulnerabilidad (`BUG-H46-PWA-01`), desalineación `999`/`500` (`BUG-H46-PWA-02`), edición táctil de edad / normalización (`BUG-H46-PWA-03`) y falta de pruebas/docs (`BUG-H46-PWA-04`). | **Observado (Cambios Requeridos)** | `CP-H46-PWA-01..05`, `BUG-H46-PWA-01..04` |
| **CA-5:** Registro de auditoría de exportación (usuario, fecha/hora, filtros) | `sgrai-api` | Persistencia centralizada en backend; `sgrai-pwa` preserva autoría del reporte en terreno (`evaluador`). | Fuera de alcance local | `CP-H46-PWA-05`, `CP-H46-PWA-07` |
| **CA-6:** Requerimiento de permiso RBAC `reportes:senapred:exportar` (`SUPERVISOR`) | `sgrai-api` | Verificado rechazo HTTP `403` con mensaje `No cuenta con el permiso requerido: reportes:senapred:exportar` para `PATRULLA_VERIFICADORA` y aislamiento de rol en `src/proxy.ts`. | Aprobado (Aislamiento / RBAC) | `CP-H46-PWA-07` |
| **Estándares `AGENTS.md`:** Ergonomía `48px`, Flat UI `0px`, Noto Sans local, `0` emojis, OpenAPI estricto, pruebas y manuales | `sgrai-pwa` | `84/84` suites (`581/581`), `tsc`/`lint`/`build` limpios, `0` emojis y `0` `next/font/google`; observados tipos manuales en `offline.ts` (`BUG-H46-PWA-03`) y brecha de pruebas/manuales (`BUG-H46-PWA-04`). | **Observado (Cambios Requeridos)** | `CP-H46-PWA-08..10`, `BUG-H46-PWA-03`, `BUG-H46-PWA-04` |

