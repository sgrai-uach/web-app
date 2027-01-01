import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AccionOutbox,
  AdjuntoLocal,
  MisionLocal,
  CatalogoLocal,
} from '@/types/offline';

const DB_NAME = 'sgrai_terreno_offline_db';
const DB_VERSION = 2;
const OFFLINE_TTL_MS = 24 * 60 * 60 * 1000;
const memoriaCacheEvaluaciones = new Map<string, Record<string, unknown>>();

export interface NotificacionLocal {
  notificacionId: string;
  misionId: string;
  estado: 'RECIBIDA' | 'LEIDA';
  procesadoEn: string;
}

const CLAVES_EVALUACION_CACHEABLES = [
  'tipologiaConstatada',
  'tipologiaEvaluada',
  'tipoIncidenteId',
  'justificacionTipologia',
  'fechaEvaluacionTipologia',
  'esReclasificacion',
  'evaluadorTipologia',
  'hitoReclasificacion',
  'prioridadEvaluada',
  'prioridadSugerida',
  'justificacionPrioridad',
  'versionReportePrioridad',
  'ultimoReportePrioridad',
  'reportesPrioridad',
  'reportesTerreno',
  'personasAfectadasPrevias',
  'reporteVerificacion',
  'reporteVerificacionEnviado',
  'reporteVerificacionEnviadoEn',
  'dictamenVerificacion',
  'tipoMision',
  'eventoPrevencionId',
  'eventoPrevencion',
  'estadoEventoPrevencion',
  'puntoCritico',
  'recursosPrevencion',
  'recursosEventoPrevencion',
  'estadoPatrulla',
  'reporteCuadrilla',
  'reporteCuadrillaEnviado',
  'reporteCuadrillaEnviadoEn',
  'cuadrillaRecursos',
  'fechaCierre',
  'solicitudesApoyoLocales',
  'requiereApoyoAdicional',
  'requiereCuadrillaAdicional',
  'ultimoDetalleApoyoRequerido',
] as const;

function leerMapaCacheEvaluaciones(): Record<string, Record<string, unknown>> {
  return Object.fromEntries(memoriaCacheEvaluaciones.entries());
}

function escribirMapaCacheEvaluaciones(
  mapa: Record<string, Record<string, unknown>>
): void {
  memoriaCacheEvaluaciones.clear();
  for (const [k, v] of Object.entries(mapa)) {
    memoriaCacheEvaluaciones.set(k, v);
  }
}

function tieneDatosEvaluacion(datos?: Record<string, unknown>): boolean {
  if (!datos) return false;
  return Boolean(
    datos.tipologiaEvaluada ||
      datos.prioridadEvaluada ||
      datos.reporteVerificacionEnviado ||
      datos.reporteVerificacion ||
      datos.reporteCuadrillaEnviado ||
      datos.reporteCuadrilla ||
      datos.ultimoReportePrioridad ||
      datos.eventoPrevencionId ||
      datos.eventoPrevencion ||
      datos.puntoCritico ||
      (Array.isArray(datos.recursosPrevencion) && datos.recursosPrevencion.length > 0) ||
      (Array.isArray(datos.reportesPrioridad) && datos.reportesPrioridad.length > 0) ||
      (Array.isArray(datos.reportesTerreno) && datos.reportesTerreno.length > 0)
  );
}

/**
 * Persiste en almacenamiento ligero (`localStorage`) los metadatos de evaluación de una misión
 * (categorización HU-37, prioridad HU-38 y cierre HU-39) para sobrevivir cambios de usuario.
 */
export function guardarEvaluacionMisionCache(
  misionId: string,
  datosAdicionales?: Record<string, unknown>
): void {
  if (!misionId || !tieneDatosEvaluacion(datosAdicionales)) return;
  const mapa = leerMapaCacheEvaluaciones();
  const previo = mapa[misionId] || {};
  const extracto: Record<string, unknown> = { ...previo };

  for (const clave of CLAVES_EVALUACION_CACHEABLES) {
    const valor = datosAdicionales?.[clave];
    if (valor !== undefined) {
      if (
        (clave === 'reportesPrioridad' || clave === 'reportesTerreno') &&
        Array.isArray(valor) &&
        valor.length === 0 &&
        Array.isArray(previo[clave]) &&
        (previo[clave] as unknown[]).length > 0
      ) {
        continue;
      }
      extracto[clave] = valor;
    }
  }

  mapa[misionId] = extracto;
  escribirMapaCacheEvaluaciones(mapa);
}

/**
 * Recupera los metadatos de evaluación cacheados para una misión específica.
 */
export function obtenerEvaluacionMisionCache(
  misionId: string
): Record<string, unknown> | undefined {
  if (!misionId) return undefined;
  const mapa = leerMapaCacheEvaluaciones();
  const entrada = mapa[misionId];
  return entrada && typeof entrada === 'object' ? { ...entrada } : undefined;
}

/**
 * Fusiona los metadatos de evaluación previos (IndexedDB y/o caché ligero) sobre una `MisionLocal`
 * sin sobrescribir información autoritativa más reciente ya presente en la misión entrante.
 */
export function fusionarDatosAdicionalesMision(
  mision: MisionLocal,
  previos?: Record<string, unknown>
): MisionLocal {
  const desdeCache = obtenerEvaluacionMisionCache(mision.id);
  const combinadosPrevios: Record<string, unknown> = {
    ...(desdeCache || {}),
    ...(previos || {}),
  };

  if (Object.keys(combinadosPrevios).length === 0) {
    return mision;
  }

  const actuales = (mision.datosAdicionales || {}) as Record<string, unknown>;
  const fusionados: Record<string, unknown> = {
    ...combinadosPrevios,
    ...actuales,
  };

  for (const claveLista of [
    'reportesPrioridad',
    'reportesTerreno',
    'recursosPrevencion',
    'recursosEventoPrevencion',
    'solicitudesApoyoLocales',
  ] as const) {
    const listaActual = actuales[claveLista];
    const listaPrevia = combinadosPrevios[claveLista];
    if (
      (!Array.isArray(listaActual) || listaActual.length === 0) &&
      Array.isArray(listaPrevia) &&
      listaPrevia.length > 0
    ) {
      fusionados[claveLista] = listaPrevia;
    }
  }

  for (const claveObj of [
    'eventoPrevencionId',
    'eventoPrevencion',
    'estadoEventoPrevencion',
    'puntoCritico',
    'tipoMision',
    'requiereApoyoAdicional',
    'requiereCuadrillaAdicional',
    'ultimoDetalleApoyoRequerido',
  ] as const) {
    if (actuales[claveObj] === undefined && combinadosPrevios[claveObj] !== undefined) {
      fusionados[claveObj] = combinadosPrevios[claveObj];
    }
  }

  if (combinadosPrevios.tipologiaEvaluada === true && actuales.tipologiaEvaluada === undefined) {
    fusionados.tipologiaEvaluada = true;
  }
  if (combinadosPrevios.prioridadEvaluada === true && actuales.prioridadEvaluada === undefined) {
    fusionados.prioridadEvaluada = true;
  }
  if (
    combinadosPrevios.reporteVerificacionEnviado === true &&
    actuales.reporteVerificacionEnviado === undefined
  ) {
    fusionados.reporteVerificacionEnviado = true;
  }
  if (
    combinadosPrevios.reporteCuadrillaEnviado === true &&
    actuales.reporteCuadrillaEnviado === undefined
  ) {
    fusionados.reporteCuadrillaEnviado = true;
  }
  if (
    (!Array.isArray(actuales.cuadrillaRecursos) ||
      (actuales.cuadrillaRecursos as unknown[]).length === 0) &&
    Array.isArray(combinadosPrevios.cuadrillaRecursos) &&
    (combinadosPrevios.cuadrillaRecursos as unknown[]).length > 0
  ) {
    fusionados.cuadrillaRecursos = combinadosPrevios.cuadrillaRecursos;
  }

  const tipologiaConstatada =
    typeof combinadosPrevios.tipologiaConstatada === 'string'
      ? combinadosPrevios.tipologiaConstatada
      : undefined;

  const tipologiaFinal =
    actuales.tipologiaEvaluada === true
      ? mision.tipologia
      : combinadosPrevios.tipologiaEvaluada === true && tipologiaConstatada
        ? tipologiaConstatada
        : mision.tipologia;

  return {
    ...mision,
    ...(mision.tipoMision === undefined && typeof combinadosPrevios.tipoMision === 'string'
      ? { tipoMision: combinadosPrevios.tipoMision }
      : {}),
    tipologia: tipologiaFinal,
    datosAdicionales: fusionados,
  };
}

interface SgraiDB extends DBSchema {
  misiones: {
    key: string;
    value: MisionLocal;
  };
  catalogos: {
    key: string;
    value: CatalogoLocal;
  };
  outbox: {
    key: string;
    value: AccionOutbox;
    indexes: { 'por-timestamp': string };
  };
  notificaciones: {
    key: string;
    value: NotificacionLocal;
  };
}

let dbPromise: Promise<IDBPDatabase<SgraiDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SgraiDB>> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no está disponible en este entorno.'));
  }

  if (!dbPromise) {
    dbPromise = openDB<SgraiDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('misiones')) {
          db.createObjectStore('misiones', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('catalogos')) {
          db.createObjectStore('catalogos', { keyPath: 'clave' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const outboxStore = db.createObjectStore('outbox', { keyPath: 'id' });
          outboxStore.createIndex('por-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('notificaciones')) {
          db.createObjectStore('notificaciones', { keyPath: 'notificacionId' });
        }
      },
    });
  }

  return dbPromise;
}

// ==========================================
// MISIONES
// ==========================================

export async function guardarMisionesLocales(misiones: MisionLocal[]): Promise<void> {
  const db = await getDB();
  const [existentes, outbox] = await Promise.all([
    db.getAll('misiones'),
    db.getAll('outbox'),
  ]);

  const existentesPorId = new Map<string, MisionLocal>(
    existentes.map((m) => [m.id, m])
  );

  const misionesConOutbox = new Set<string>();
  const incidentesConOutbox = new Set<string>();
  for (const accion of outbox) {
    const payloadMisionId = accion.payload?.misionId;
    if (typeof payloadMisionId === 'string' && payloadMisionId) {
      misionesConOutbox.add(payloadMisionId);
    }
    const matchMision = accion.url.match(/\/api\/misiones\/([^/]+)/);
    if (matchMision?.[1]) {
      misionesConOutbox.add(matchMision[1]);
    }
    const matchIncidente = accion.url.match(/\/api\/incidentes\/([^/]+)/);
    if (matchIncidente?.[1]) {
      incidentesConOutbox.add(matchIncidente[1]);
    }
  }

  const idsEntrantes = new Set(misiones.map((m) => m.id));
  const tx = db.transaction('misiones', 'readwrite');
  for (const existente of existentes) {
    if (idsEntrantes.has(existente.id)) continue;
    const tienePendienteExistente =
      Boolean(existente.sincronizacionPendiente) ||
      misionesConOutbox.has(existente.id) ||
      (Boolean(existente.incidenteId) && incidentesConOutbox.has(existente.incidenteId));
    if (!tienePendienteExistente) {
      await tx.store.delete(existente.id);
    }
  }

  for (const mision of misiones) {
    const local = existentesPorId.get(mision.id);
    const tienePendiente =
      Boolean(local?.sincronizacionPendiente) ||
      misionesConOutbox.has(mision.id) ||
      (Boolean(mision.incidenteId) && incidentesConOutbox.has(mision.incidenteId));

    const baseFusionada = fusionarDatosAdicionalesMision(
      mision,
      local?.datosAdicionales
    );

    const misionGuardar = (
      local && tienePendiente
        ? {
            ...baseFusionada,
            tipologia: local.tipologia || baseFusionada.tipologia,
            prioridad: local.prioridad || baseFusionada.prioridad,
            estado: local.estado || baseFusionada.estado,
            fechaInicio: local.fechaInicio ?? baseFusionada.fechaInicio,
            sincronizacionPendiente: true,
            actualizadoEn: local.actualizadoEn || baseFusionada.actualizadoEn,
          }
        : baseFusionada
    ) as MisionLocal & { cacheadoOfflineEn?: string };
    misionGuardar.cacheadoOfflineEn = new Date().toISOString();

    if (tieneDatosEvaluacion(misionGuardar.datosAdicionales)) {
      guardarEvaluacionMisionCache(misionGuardar.id, {
        ...misionGuardar.datosAdicionales,
        ...(misionGuardar.datosAdicionales?.tipologiaEvaluada && misionGuardar.tipologia
          ? { tipologiaConstatada: misionGuardar.tipologia }
          : {}),
      });
    }

    await tx.store.put(misionGuardar);
  }
  await tx.done;
}

export async function limpiarMisionesLocales(): Promise<void> {
  const db = await getDB();
  await db.clear('misiones');
}

export async function limpiarAlmacenamientoOffline(): Promise<void> {
  memoriaCacheEvaluaciones.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem('sgrai_evaluaciones_mision_v1');
    } catch {
      // Ignorar
    }
  }
  const db = await getDB();
  await db.clear('misiones');
  await db.clear('outbox');
  await db.clear('catalogos');
  await db.clear('notificaciones');
}

export async function guardarMisionLocal(mision: MisionLocal): Promise<void> {
  const db = await getDB();
  if (tieneDatosEvaluacion(mision.datosAdicionales)) {
    guardarEvaluacionMisionCache(mision.id, {
      ...mision.datosAdicionales,
      ...(mision.datosAdicionales?.tipologiaEvaluada && mision.tipologia
        ? { tipologiaConstatada: mision.tipologia }
        : {}),
    });
  }
  await db.put('misiones', {
    ...mision,
    cacheadoOfflineEn: new Date().toISOString(),
  } as MisionLocal);
}

export async function obtenerMisionesLocales(): Promise<MisionLocal[]> {
  const db = await getDB();
  const todas = await db.getAll('misiones');
  const ahora = Date.now();
  const vigentes: MisionLocal[] = [];
  for (const m of todas) {
    const cacheadoEn = (m as MisionLocal & { cacheadoOfflineEn?: string }).cacheadoOfflineEn;
    const ts = cacheadoEn ? Date.parse(cacheadoEn) : NaN;
    if (!m.sincronizacionPendiente && Number.isFinite(ts) && ahora - ts > OFFLINE_TTL_MS) {
      await db.delete('misiones', m.id);
      continue;
    }
    vigentes.push(m);
  }
  return vigentes;
}

export async function obtenerMisionLocalPorId(id: string): Promise<MisionLocal | undefined> {
  const db = await getDB();
  return db.get('misiones', id);
}

// ==========================================
// CATÁLOGOS
// ==========================================

export async function guardarCatalogoLocal(clave: string, datos: unknown[]): Promise<void> {
  const db = await getDB();
  await db.put('catalogos', {
    clave,
    datos,
    actualizadoEn: new Date().toISOString(),
  });
}

export async function obtenerCatalogoLocal<T = unknown>(clave: string): Promise<T[] | null> {
  const db = await getDB();
  const item = await db.get('catalogos', clave);
  if (!item) return null;
  const ts = item.actualizadoEn ? Date.parse(item.actualizadoEn) : NaN;
  if (Number.isFinite(ts) && Date.now() - ts > OFFLINE_TTL_MS) {
    await db.delete('catalogos', clave);
    return null;
  }
  return item.datos as T[];
}

const OFFLINE_OWNER_KEY = '__sgrai_offline_owner_user_id__';

/**
 * Aisla los datos offline por usuario autenticado y purga registros expirados (>24h)
 * en misiones, catálogos, outbox y notificaciones (PCG-07 / MEDIA-02).
 */
export async function asegurarPropietarioOffline(usuarioId: string): Promise<void> {
  if (!usuarioId) return;
  const db = await getDB();
  const ownerItem = await db.get('catalogos', OFFLINE_OWNER_KEY);
  const ownerActual =
    ownerItem && Array.isArray(ownerItem.datos) && typeof ownerItem.datos[0] === 'string'
      ? ownerItem.datos[0]
      : null;

  if (ownerActual && ownerActual !== usuarioId) {
    await Promise.all([
      db.clear('misiones'),
      db.clear('outbox'),
      db.clear('catalogos'),
      db.clear('notificaciones'),
    ]);
  }

  await db.put('catalogos', {
    clave: OFFLINE_OWNER_KEY,
    datos: [usuarioId],
    actualizadoEn: new Date().toISOString(),
  });

  const ahora = Date.now();
  const [misiones, outbox, catalogos, notificaciones] = await Promise.all([
    db.getAll('misiones'),
    db.getAll('outbox'),
    db.getAll('catalogos'),
    db.getAll('notificaciones'),
  ]);

  for (const m of misiones) {
    const cacheadoEn = (m as MisionLocal & { cacheadoOfflineEn?: string }).cacheadoOfflineEn;
    const ts = cacheadoEn ? Date.parse(cacheadoEn) : NaN;
    if (!m.sincronizacionPendiente && Number.isFinite(ts) && ahora - ts > OFFLINE_TTL_MS) {
      await db.delete('misiones', m.id);
    }
  }
  for (const item of outbox) {
    const ts = item.timestamp ? Date.parse(item.timestamp) : NaN;
    if (Number.isFinite(ts) && ahora - ts > OFFLINE_TTL_MS * 3) {
      await db.delete('outbox', item.id);
    }
  }
  for (const cat of catalogos) {
    if (cat.clave === OFFLINE_OWNER_KEY) continue;
    const ts = cat.actualizadoEn ? Date.parse(cat.actualizadoEn) : NaN;
    if (Number.isFinite(ts) && ahora - ts > OFFLINE_TTL_MS) {
      await db.delete('catalogos', cat.clave);
    }
  }
  const notifTx = db.transaction('notificaciones', 'readwrite');
  let cursor = await notifTx.store.openCursor();
  while (cursor) {
    const notif = cursor.value as unknown as { recibidoEn?: string; creadoEn?: string };
    const fecha = notif.recibidoEn ?? notif.creadoEn;
    const ts = fecha ? Date.parse(fecha) : NaN;
    if (Number.isFinite(ts) && ahora - ts > OFFLINE_TTL_MS) {
      await cursor.delete();
    }
    cursor = await cursor.continue();
  }
  await notifTx.done;
}

// ==========================================
// COLA OUTBOX (MUTACIONES OFFLINE)
// ==========================================

let ultimoTimestampOutboxMs = 0;

function generarTimestampMonotonico(existentes: AccionOutbox[]): string {
  let siguienteMs = Math.max(Date.now(), ultimoTimestampOutboxMs + 1);
  for (const item of existentes) {
    const itemMs = Date.parse(item.timestamp);
    if (Number.isFinite(itemMs) && itemMs >= siguienteMs) {
      siguienteMs = itemMs + 1;
    }
  }
  ultimoTimestampOutboxMs = siguienteMs;
  return new Date(siguienteMs).toISOString();
}

export async function encolarAccionOutbox(
  accion: Omit<AccionOutbox, 'id' | 'timestamp' | 'intentos'>
): Promise<AccionOutbox> {
  const db = await getDB();
  const existentes = await obtenerAccionesOutbox();

  // Cada evidencia multimedia o solicitud de apoyo adicional representa una operación independiente (H43/H44)
  if (accion.tipo !== 'SUBIR_EVIDENCIA' && accion.tipo !== 'SOLICITAR_APOYO') {
    const duplicada = existentes.find(
      (item) => item.tipo === accion.tipo && item.url === accion.url
    );

    if (duplicada) {
      const actualizada: AccionOutbox = {
        ...duplicada,
        payload: accion.payload,
        // Sin reasignar timestamp: se preserva el orden causal original (BUG-INT-PWA-14)
      };
      await db.put('outbox', actualizada);
      return actualizada;
    }
  } else if (
    accion.tipo === 'SOLICITAR_APOYO' &&
    typeof accion.payload?._localId === 'string'
  ) {
    const localIdNuevo = accion.payload._localId;
    const duplicadaPorLocalId = existentes.find(
      (item) =>
        item.tipo === 'SOLICITAR_APOYO' &&
        item.payload?._localId === localIdNuevo
    );
    if (duplicadaPorLocalId) {
      const actualizada: AccionOutbox = {
        ...duplicadaPorLocalId,
        payload: accion.payload,
      };
      await db.put('outbox', actualizada);
      return actualizada;
    }
  }

  const nuevaAccion: AccionOutbox = {
    ...accion,
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `outbox-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: generarTimestampMonotonico(existentes),
    intentos: 0,
  };

  await db.put('outbox', nuevaAccion);
  return nuevaAccion;
}

export async function obtenerAccionesOutbox(): Promise<AccionOutbox[]> {
  const db = await getDB();
  return db.getAllFromIndex('outbox', 'por-timestamp');
}

export async function eliminarAccionOutbox(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('outbox', id);
}

export async function incrementarIntentoOutbox(id: string, errorMensaje?: string): Promise<void> {
  const db = await getDB();
  const accion = await db.get('outbox', id);
  if (accion) {
    accion.intentos += 1;
    accion.errorUltimoIntento = errorMensaje;
    await db.put('outbox', accion);
  }
}

export async function contarAccionesPendientes(): Promise<number> {
  try {
    const db = await getDB();
    return db.count('outbox');
  } catch {
    return 0;
  }
}

function obtenerClaveCausalAccion(accion: AccionOutbox): string | null {
  if (accion.tipo === 'SUBIR_EVIDENCIA') {
    const misionIdEvidencia = accion.payload?.misionId;
    if (typeof misionIdEvidencia === 'string' && misionIdEvidencia.trim()) {
      return `mision:${misionIdEvidencia.trim()}`;
    }
  }
  const payloadMisionId = accion.payload?.misionId;
  if (typeof payloadMisionId === 'string' && payloadMisionId) {
    return `mision:${payloadMisionId}`;
  }
  const matchMision = accion.url.match(/\/api\/misiones\/([^/]+)/);
  if (matchMision?.[1]) {
    return `mision:${matchMision[1]}`;
  }
  const matchIncidente = accion.url.match(/\/api\/incidentes\/([^/]+)/);
  if (matchIncidente?.[1]) {
    return `incidente:${matchIncidente[1]}`;
  }
  return null;
}

/**
 * Procesa y sincroniza la cola de acciones pendientes con el servidor,
 * respetando el orden causal por misión para evitar ejecutar acciones dependientes
 * cuando una mutación previa falla.
 */
export async function sincronizarColaOutbox(
  ejecutorHttp: (accion: AccionOutbox) => Promise<boolean>
): Promise<{ total: number; exitosas: number; fallidas: number }> {
  const acciones = await obtenerAccionesOutbox();
  let exitosas = 0;
  let fallidas = 0;
  const clavesBloqueadas = new Set<string>();

  for (const accion of acciones) {
    const claveCausal = obtenerClaveCausalAccion(accion);
    if (claveCausal && clavesBloqueadas.has(claveCausal)) {
      fallidas += 1;
      continue;
    }

    try {
      const ok = await ejecutorHttp(accion);
      if (ok) {
        await eliminarAccionOutbox(accion.id);
        exitosas += 1;
      } else {
        if (claveCausal) clavesBloqueadas.add(claveCausal);
        await incrementarIntentoOutbox(accion.id, 'Respuesta HTTP no exitosa');
        fallidas += 1;
      }
    } catch (err) {
      if (claveCausal) clavesBloqueadas.add(claveCausal);
      const errorMsg = err instanceof Error ? err.message : 'Error desconocido al enviar mutación';
      await incrementarIntentoOutbox(accion.id, errorMsg);
      fallidas += 1;
    }
  }

  return { total: acciones.length, exitosas, fallidas };
}

// ==========================================
// NOTIFICACIONES Y ACKS
// ==========================================

export async function guardarNotificacionLocal(notificacion: NotificacionLocal): Promise<void> {
  const db = await getDB();
  await db.put('notificaciones', notificacion);
}

export async function obtenerNotificacionLocal(
  notificacionId: string
): Promise<NotificacionLocal | undefined> {
  const db = await getDB();
  return db.get('notificaciones', notificacionId);
}

export async function obtenerNotificacionesLocales(): Promise<NotificacionLocal[]> {
  const db = await getDB();
  return db.getAll('notificaciones');
}

export async function obtenerNotificacionLocalPorMisionId(
  misionId: string
): Promise<NotificacionLocal | undefined> {
  const todas = await obtenerNotificacionesLocales();
  const coincidencias = todas.filter((n) => n.misionId === misionId);
  if (coincidencias.length === 0) return undefined;
  return coincidencias.sort((a, b) =>
    (b.procesadoEn || '').localeCompare(a.procesadoEn || '')
  )[0];
}

// ==========================================
// ADJUNTOS LOCALES EN MISIÓN (H43)
// ==========================================

export function extraerAdjuntosDeMision(mision: MisionLocal): AdjuntoLocal[] {
  const raw = mision.datosAdicionales?.adjuntos;
  if (!Array.isArray(raw)) return [];
  return raw as AdjuntoLocal[];
}

export async function agregarAdjuntoLocalAMision(
  misionId: string,
  adjunto: AdjuntoLocal
): Promise<void> {
  try {
    const local = await obtenerMisionLocalPorId(misionId);
    if (!local) return;
    const actuales = extraerAdjuntosDeMision(local);
    const filtrados = actuales.filter((item) => item.id !== adjunto.id);
    await guardarMisionLocal({
      ...local,
      datosAdicionales: {
        ...local.datosAdicionales,
        adjuntos: [adjunto, ...filtrados],
      },
      actualizadoEn: new Date().toISOString(),
    });
  } catch {
    // Ignorar fallos secundarios de caché local
  }
}

export async function reemplazarAdjuntoLocalEnMision(
  misionId: string,
  adjuntoLocalId: string,
  adjuntoServidor: AdjuntoLocal
): Promise<void> {
  try {
    const local = await obtenerMisionLocalPorId(misionId);
    if (!local) return;
    const actuales = extraerAdjuntosDeMision(local);
    const sinTemporal = actuales.filter(
      (item) => item.id !== adjuntoLocalId && item.id !== adjuntoServidor.id
    );
    await guardarMisionLocal({
      ...local,
      datosAdicionales: {
        ...local.datosAdicionales,
        adjuntos: [{ ...adjuntoServidor, sincronizacionPendiente: false }, ...sinTemporal],
      },
      actualizadoEn: new Date().toISOString(),
    });
  } catch {
    // Ignorar fallos secundarios de caché local
  }
}

export async function marcarErrorAdjuntoLocalEnMision(
  misionId: string,
  adjuntoLocalId: string,
  errorMensaje: string
): Promise<void> {
  try {
    const local = await obtenerMisionLocalPorId(misionId);
    if (!local) return;
    const actuales = extraerAdjuntosDeMision(local);
    const actualizados = actuales.map((item) =>
      item.id === adjuntoLocalId
        ? { ...item, sincronizacionPendiente: false, errorSincronizacion: errorMensaje }
        : item
    );
    await guardarMisionLocal({
      ...local,
      datosAdicionales: {
        ...local.datosAdicionales,
        adjuntos: actualizados,
      },
      actualizadoEn: new Date().toISOString(),
    });
  } catch {
    // Ignorar fallos secundarios de caché local
  }
}

/**
 * Revierte el cierre optimista de cuadrilla (BUG-H68-PWA-01) tanto en IndexedDB
 * como en caché ligero `localStorage` (`sgrai_evaluaciones_mision_v1`) cuando el
 * servidor rechaza de forma terminal una acción `CERRAR_FAENA` encolada offline.
 */
export async function revertirCierreCuadrillaOptimista(misionId: string): Promise<void> {
  if (!misionId) return;

  try {
    const mapa = leerMapaCacheEvaluaciones();
    const entrada = mapa[misionId];
    if (entrada && typeof entrada === 'object') {
      const limpia: Record<string, unknown> = { ...entrada };
      delete limpia.reporteCuadrilla;
      delete limpia.reporteCuadrillaEnviado;
      delete limpia.reporteCuadrillaEnviadoEn;
      delete limpia.fechaCierre;
      if (Array.isArray(limpia.reportesTerreno)) {
        limpia.reportesTerreno = (
          limpia.reportesTerreno as Array<Record<string, unknown>>
        ).filter(
          (r) =>
            r?.tipoReporte !== 'REPORTE_CUADRILLA' &&
            !(typeof r?.id === 'string' && r.id.startsWith('rep-cuadrilla-'))
        );
      }
      if (Object.keys(limpia).length === 0) {
        delete mapa[misionId];
      } else {
        mapa[misionId] = limpia;
      }
      escribirMapaCacheEvaluaciones(mapa);
    }
  } catch {
    // Ignorar fallos de localStorage en rollback
  }

  try {
    const db = await getDB();
    const local = await db.get('misiones', misionId);
    if (!local) return;

    const datosRestaurados: Record<string, unknown> = {
      ...(local.datosAdicionales || {}),
    };
    delete datosRestaurados.reporteCuadrilla;
    delete datosRestaurados.reporteCuadrillaEnviado;
    delete datosRestaurados.reporteCuadrillaEnviadoEn;
    delete datosRestaurados.fechaCierre;
    delete datosRestaurados.estadoCuadrilla;
    delete datosRestaurados.reporteTerrenoId;
    if (Array.isArray(datosRestaurados.reportesTerreno)) {
      datosRestaurados.reportesTerreno = (
        datosRestaurados.reportesTerreno as Array<Record<string, unknown>>
      ).filter(
        (r) =>
          r?.tipoReporte !== 'REPORTE_CUADRILLA' &&
          !(typeof r?.id === 'string' && r.id.startsWith('rep-cuadrilla-'))
      );
    }

    const estadoUpper = (local.estado || '').toUpperCase();
    const estadoRestaurado =
      estadoUpper === 'COMPLETADA' || estadoUpper === 'FINALIZADA'
        ? 'EN_CURSO'
        : local.estado;

    await db.put('misiones', {
      ...local,
      estado: estadoRestaurado,
      sincronizacionPendiente: false,
      datosAdicionales: datosRestaurados,
      actualizadoEn: new Date().toISOString(),
    });
  } catch {
    // Ignorar fallos secundarios de IndexedDB en rollback
  }
}

/**
 * Revierte el reporte de cierre optimista de recuperación en IndexedDB cuando la cola
 * outbox recibe un rechazo definitivo (4xx / 409) al sincronizar con el servidor.
 */
export async function revertirReporteRecuperacionOptimista(
  misionId: string
): Promise<void> {
  if (!misionId) return;

  try {
    const db = await getDB();
    const local = await db.get('misiones', misionId);
    if (!local) return;

    const datosRestaurados: Record<string, unknown> = {
      ...(local.datosAdicionales || {}),
    };
    const recActual = datosRestaurados.recuperacion;
    if (recActual && typeof recActual === 'object') {
      const recLimpia: Record<string, unknown> = {
        ...(recActual as Record<string, unknown>),
      };
      delete recLimpia.reportePatrulla;
      datosRestaurados.recuperacion = recLimpia;
    }

    await db.put('misiones', {
      ...local,
      sincronizacionPendiente: false,
      datosAdicionales: datosRestaurados,
      actualizadoEn: new Date().toISOString(),
    });
  } catch {
    // Ignorar fallos secundarios de IndexedDB en rollback
  }
}

