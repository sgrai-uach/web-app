import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  procesarMisionAsignada,
  procesarPrevencionActualizada,
  emitirAckLectura,
  consultarMisionesPendientes,
  confirmarLecturaMisionAbierta,
  esUuidNotificacionValido,
  limpiarCacheNotificacionesMemoria,
  mapearAlertaAMisionLocal,
} from '../notificacionesService';
import * as socketClient from '@/lib/socket/socketClient';
import apiClient from '@/lib/api/client';
import * as offlineQueue from '@/services/offlineQueue';
import type { MisionAsignadaAlerta } from '@/types/notificaciones';

vi.mock('@/lib/socket/socketClient', () => ({
  emitirAckNotificacionSocket: vi.fn(),
}));

vi.mock('@/lib/api/client', () => ({
  default: {
    PATCH: vi.fn(),
    GET: vi.fn(),
  },
}));

vi.mock('@/services/offlineQueue', async () => {
  const actual = await vi.importActual<typeof import('@/services/offlineQueue')>(
    '@/services/offlineQueue'
  );
  return {
    ...actual,
    guardarNotificacionLocal: vi.fn().mockResolvedValue(undefined),
    obtenerNotificacionLocal: vi.fn().mockResolvedValue(undefined),
    obtenerNotificacionLocalPorMisionId: vi.fn().mockResolvedValue(undefined),
    obtenerMisionLocalPorId: vi.fn().mockResolvedValue(undefined),
    guardarMisionLocal: vi.fn().mockResolvedValue(undefined),
    encolarAccionOutbox: vi.fn().mockResolvedValue({ id: 'outbox-1' }),
  };
});

const NOTIF_UUID = '80000000-0000-4000-8000-000000001234';
const MISION_UUID = '60000000-0000-4000-8000-000000005678';

describe('notificacionesService (HU-35)', () => {
  const alerta: MisionAsignadaAlerta = {
    notificacionId: NOTIF_UUID,
    misionId: MISION_UUID,
    codigo: 'MIS-2026-0099',
    tipoMision: 'VERIFICACION',
    patrullaId: 'pat-001',
    incidenteId: 'inc-001',
    incidenteCodigo: 'INC-2026-0044',
    incidenteFolio: 'FOL-0044',
    tipoAfectacion: 'Desborde de río',
    direccion: 'Sector Isla Teja',
    prioridad: 'CRITICA',
    asignadoEn: '2026-11-10T15:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    limpiarCacheNotificacionesMemoria();
  });

  // CP-H35-PWA-04: Emisión Automática de ACK RECIBIDA
  it('CP-H35-PWA-04: emite inmediatamente el acuse técnico RECIBIDA sin esperar interacción', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({
      ok: true,
      message: 'Confirmado',
    });

    const resultado = await procesarMisionAsignada(alerta);

    expect(resultado.esDuplicado).toBe(false);
    expect(resultado.mision.id).toBe(MISION_UUID);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalled();
    expect(offlineQueue.guardarNotificacionLocal).toHaveBeenCalledWith({
      notificacionId: NOTIF_UUID,
      misionId: MISION_UUID,
      estado: 'RECIBIDA',
      procesadoEn: expect.any(String),
    });
    expect(socketClient.emitirAckNotificacionSocket).toHaveBeenCalledWith(
      NOTIF_UUID,
      'RECIBIDA'
    );
  });

  // CP-H35-PWA-06: Deduplicación Local
  it('CP-H35-PWA-06: detecta notificaciones ya procesadas e impide duplicados', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({ ok: true });

    // Primer procesamiento
    const primerProceso = await procesarMisionAsignada(alerta);
    expect(primerProceso.esDuplicado).toBe(false);

    // Segundo procesamiento idéntico (simula doble emisión de socket)
    const segundoProceso = await procesarMisionAsignada(alerta);
    expect(segundoProceso.esDuplicado).toBe(true);

    // Solo se debe haber guardado y emitido ACK una sola vez
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(1);
    expect(socketClient.emitirAckNotificacionSocket).toHaveBeenCalledTimes(1);
  });

  // CP-H35-PWA-05: ACK LEIDA e Interacción
  it('CP-H35-PWA-05: emite el ACK LEIDA al interactuar y actualiza la persistencia', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({ ok: true });

    await emitirAckLectura(NOTIF_UUID, MISION_UUID);

    expect(offlineQueue.guardarNotificacionLocal).toHaveBeenCalledWith({
      notificacionId: NOTIF_UUID,
      misionId: MISION_UUID,
      estado: 'LEIDA',
      procesadoEn: expect.any(String),
    });
    expect(socketClient.emitirAckNotificacionSocket).toHaveBeenCalledWith(
      NOTIF_UUID,
      'LEIDA'
    );
  });

  it('si falla el WebSocket, envía el ACK vía REST HTTP', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({
      ok: false,
      error: 'Socket offline',
    });
    vi.mocked(apiClient.PATCH).mockResolvedValue({
      response: { ok: true } as Response,
      data: {
        message: 'Actualizado',
        data: {
          id: NOTIF_UUID,
          misionId: MISION_UUID,
          patrullaId: 'pat-001',
          estado: 'RECIBIDA',
          intentosEnvio: 1,
          creadaAt: '2026-11-10T15:00:00Z',
          enviadaAt: '2026-11-10T15:00:00Z',
          recibidaAt: '2026-11-10T15:00:01Z',
          leidaAt: null,
        },
      },
      error: undefined,
    } as unknown as Awaited<ReturnType<typeof apiClient.PATCH>>);

    const resultado = await procesarMisionAsignada(alerta);

    expect(resultado.esDuplicado).toBe(false);
    expect(apiClient.PATCH).toHaveBeenCalledWith(
      '/api/terreno/notificaciones/{id}/estado',
      {
        params: { path: { id: NOTIF_UUID } },
        body: { estado: 'RECIBIDA' },
      }
    );
  });

  it('si fallan WebSocket y REST (modo avión/offline), encola el ACK en outbox', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({
      ok: false,
      error: 'Socket offline',
    });
    vi.mocked(apiClient.PATCH).mockRejectedValue(new Error('Network failure'));

    await procesarMisionAsignada(alerta);

    expect(offlineQueue.encolarAccionOutbox).toHaveBeenCalledWith({
      tipo: 'ACK_NOTIFICACION',
      url: `/api/terreno/notificaciones/${NOTIF_UUID}/estado`,
      metodo: 'PATCH',
      payload: { estado: 'RECIBIDA' },
    });
  });

  it('rechaza IDs sintéticos no-UUID sin emitir WebSocket, REST ni outbox', async () => {
    expect(esUuidNotificacionValido('notif-mis-1-123456')).toBe(false);
    expect(esUuidNotificacionValido(NOTIF_UUID)).toBe(true);

    await emitirAckLectura('notif-mis-1-123456', MISION_UUID);

    expect(socketClient.emitirAckNotificacionSocket).not.toHaveBeenCalled();
    expect(apiClient.PATCH).not.toHaveBeenCalled();
    expect(offlineQueue.encolarAccionOutbox).not.toHaveBeenCalled();
  });

  it('consultarMisionesPendientes invoca el endpoint GET /api/terreno/misiones/pendientes para patrulla o cuadrilla', async () => {
    const mockMisionesPendientes = [
      {
        notificacionId: NOTIF_UUID,
        misionId: MISION_UUID,
        codigoMision: 'MIS-2026-0001',
        titulo: 'Árbol caído',
        descripcion: null,
        tipoMision: 'VERIFICACION',
        prioridad: 'ALTA',
        estadoMision: 'DESPACHADA',
        estadoNotificacion: 'PENDIENTE_ENVIO' as const,
        patrullaId: 'pat-1',
        cuadrillaId: null,
        tipoUnidad: 'PATRULLA' as const,
        incidenteId: 'inc-1',
        incidenteCodigo: 'INC-1',
        incidenteFolio: 'FOL-1',
        tipoAfectacion: 'Caída de árbol',
        direccion: 'Calle Prat',
        latitud: null,
        longitud: null,
        creadaAt: '2026-11-10T12:00:00Z',
        enviadaAt: null,
      },
    ];

    vi.mocked(apiClient.GET).mockResolvedValue({
      data: {
        message: 'OK',
        data: mockMisionesPendientes,
        total: 1,
      },
      error: undefined,
      response: { ok: true } as Response,
    });

    const pendientes = await consultarMisionesPendientes({ cuadrillaId: 'cuad-1' });
    expect(pendientes).toHaveLength(1);
    expect(apiClient.GET).toHaveBeenCalledWith('/api/terreno/misiones/pendientes', {
      params: { query: { cuadrillaId: 'cuad-1' } },
    });
  });

  it('confirmarLecturaMisionAbierta resuelve notificacionId remoto y emite ACK LEIDA automático', async () => {
    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({ ok: true });
    vi.mocked(apiClient.GET).mockResolvedValue({
      data: {
        message: 'OK',
        total: 1,
        data: [
          {
            notificacionId: NOTIF_UUID,
            misionId: MISION_UUID,
            codigoMision: 'MIS-2026-0040',
            titulo: 'Despeje',
            descripcion: null,
            tipoMision: 'ATENCION_CUADRILLA',
            prioridad: 'ALTA',
            estadoMision: 'DESPACHADA',
            estadoNotificacion: 'ENVIADA',
            patrullaId: null,
            cuadrillaId: 'cuad-1',
            tipoUnidad: 'CUADRILLA',
            incidenteId: 'inc-1',
            incidenteCodigo: 'INC-1',
            incidenteFolio: 'FOL-1',
            tipoAfectacion: 'Anegamiento',
            direccion: 'Picarte 100',
            latitud: null,
            longitud: null,
            creadaAt: '2026-11-10T12:00:00Z',
            enviadaAt: '2026-11-10T12:00:01Z',
          },
        ],
      },
      error: undefined,
      response: { ok: true } as Response,
    });

    const confirmada = await confirmarLecturaMisionAbierta({
      misionId: MISION_UUID,
      unidadId: 'cuad-1',
      esCuadrilla: true,
    });

    expect(confirmada).toBe(true);
    expect(socketClient.emitirAckNotificacionSocket).toHaveBeenCalledWith(NOTIF_UUID, 'LEIDA');
  });

  it('mapearAlertaAMisionLocal soporta alertas ATENCION_CUADRILLA con cuadrillaId (H40)', () => {
    const mision = mapearAlertaAMisionLocal({
      notificacionId: NOTIF_UUID,
      misionId: 'mis-cuad-1',
      codigo: 'MIS-2026-0040',
      tipoMision: 'ATENCION_CUADRILLA',
      tipoUnidad: 'CUADRILLA',
      patrullaId: null,
      cuadrillaId: 'cuad-1',
      incidenteId: 'inc-1',
      incidenteCodigo: 'INC-2026-0040',
      incidenteFolio: 'FOL-40',
      tipoAfectacion: null,
      direccion: 'Av. Picarte 1100',
      prioridad: 'ALTA',
      asignadoEn: '2026-11-22T14:00:00Z',
    });

    expect(mision.tipologia).toBe('Atención de Cuadrilla');
    expect(mision.datosAdicionales?.cuadrillaId).toBe('cuad-1');
    expect(mision.datosAdicionales?.patrullaId).toBeNull();
  });

  it('procesarPrevencionActualizada persiste misión PREVENCION en IndexedDB sin emitir ACK remoto (HU-33)', async () => {
    limpiarCacheNotificacionesMemoria();

    const resultado = await procesarPrevencionActualizada({
      id: 'ev-200',
      codigo: 'EVP-2026-02',
      nombre: 'Despliegue preventivo Sector Norte',
      evento: {
        id: 'ev-200',
        codigo: 'EVP-2026-02',
        nombre: 'Despliegue preventivo Sector Norte',
        estado: 'EN_CURSO',
        prioridad: 'ALTA',
        sector: 'Las Ánimas',
        latitud: -39.81,
        longitud: -73.22,
      },
      mision: {
        id: 'mis-prev-200',
        codigo: 'MIS-PREV-200',
        titulo: 'Control de canales',
        estado: 'DESPACHADA',
        tipoMision: 'PREVENCION',
      },
      patrulla: {
        id: 'pat-1',
        nombre: 'Patrulla Móvil 01',
        estado: 'EN_PREVENCION',
      },
      recursos: [
        {
          recursoId: 'rec-sacos',
          nombre: 'Sacos de arena',
          esIndividual: false,
          cantidadAsignada: 25,
          cantidadEnUso: 25,
          estadoRecurso: 'DISPONIBLE',
        },
      ],
      asignadoEn: '2026-11-19T14:00:00Z',
    });

    expect(resultado).not.toBeNull();
    expect(resultado?.esDuplicado).toBe(false);
    expect(resultado?.alerta.notificacionId).toBe('prev-mis-prev-200');
    expect(resultado?.mision.tipoMision).toBe('PREVENCION');
    expect(resultado?.mision.incidenteId).toBe('');
    expect(socketClient.emitirAckNotificacionSocket).not.toHaveBeenCalled();
    expect(apiClient.PATCH).not.toHaveBeenCalled();
  });

  it('procesarPrevencionActualizada respeta payload.mision.estado, actualiza recursos en re-emisiones y protege sincronizacionPendiente (BUG-H33-PWA-02)', async () => {
    limpiarCacheNotificacionesMemoria();

    const payloadEnCurso = {
      id: 'ev-201',
      codigo: 'EVP-2026-201',
      nombre: 'Operativo Preventivo',
      mision: {
        id: 'mis-prev-201',
        codigo: 'MIS-PREV-201',
        titulo: 'Control preventivo',
        estado: 'EN_CURSO',
        tipoMision: 'PREVENCION',
      },
      patrulla: { id: 'pat-1', nombre: 'Patrulla 1', estado: 'EN_PREVENCION' },
      recursos: [
        {
          recursoId: 'rec-1',
          nombre: 'Sacos',
          esIndividual: false,
          cantidadAsignada: 10,
        },
      ],
    };

    const primero = await procesarPrevencionActualizada(payloadEnCurso);
    expect(primero?.esDuplicado).toBe(false);
    expect(primero?.mision.estado).toBe('EN_CURSO');

    // Re-emisión con nuevo recurso cuando ya existe en memoria (esDuplicado === true)
    const payloadReemision = {
      ...payloadEnCurso,
      recursos: [
        ...payloadEnCurso.recursos,
        {
          recursoId: 'rec-2',
          nombre: 'Motobomba',
          esIndividual: true,
          cantidadAsignada: 1,
          estadoRecurso: 'ASIGNADO',
        },
      ],
    };
    const segundo = await procesarPrevencionActualizada(payloadReemision);
    expect(segundo?.esDuplicado).toBe(true);
    expect(segundo?.mision.datosAdicionales?.recursosPrevencion).toHaveLength(2);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(2);

    // Si existe mutación offline pendiente en IndexedDB, preserva estado local y sincronizacionPendiente
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValueOnce({
      ...(primero!.mision),
      estado: 'EN_CURSO',
      sincronizacionPendiente: true,
    });
    const tercero = await procesarPrevencionActualizada({
      ...payloadReemision,
      mision: { ...payloadEnCurso.mision, estado: 'DESPACHADA' },
    });
    expect(tercero?.mision.estado).toBe('EN_CURSO');
    expect(tercero?.mision.sincronizacionPendiente).toBe(true);
  });

  it('procesarPrevencionActualizada preserva fechaInicio, fechaDespacho y metadatos previos ante payload parcial (BUG-H33-PWA-08)', async () => {
    limpiarCacheNotificacionesMemoria();

    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValueOnce({
      id: 'mis-prev-300',
      incidenteId: '',
      codigoIncidente: 'PREV-2026-0300',
      tipoMision: 'PREVENCION',
      tipologia: 'Limpieza preventiva de colectores',
      direccion: 'Pasaje Los Robles 45, Angachilla',
      prioridad: 'CRITICA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-12-01T09:30:00Z',
      fechaInicio: '2026-12-01T10:00:00Z',
      sincronizacionPendiente: false,
      actualizadoEn: '2026-12-01T10:00:00Z',
    });

    const resultado = await procesarPrevencionActualizada({
      mision: {
        id: 'mis-prev-300',
        codigo: 'MIS-2026-0300',
        titulo: '',
        estado: 'EN_CURSO',
        tipoMision: 'PREVENCION',
      },
      patrulla: { id: 'pat-1', nombre: 'Patrulla 1', estado: 'EN_PREVENCION' },
      recursos: [
        {
          recursoId: 'rec-2',
          nombre: 'Motobomba',
          esIndividual: true,
          cantidadAsignada: 1,
          estadoRecurso: 'ASIGNADO',
        },
      ],
    });

    expect(resultado?.mision.fechaInicio).toBe('2026-12-01T10:00:00Z');
    expect(resultado?.mision.fechaDespacho).toBe('2026-12-01T09:30:00Z');
    expect(resultado?.mision.codigoIncidente).toBe('PREV-2026-0300');
    expect(resultado?.mision.direccion).toBe('Pasaje Los Robles 45, Angachilla');
    expect(resultado?.mision.prioridad).toBe('CRITICA');
    expect(resultado?.mision.tipologia).toBe('Limpieza preventiva de colectores');
    expect(resultado?.mision.datosAdicionales?.recursosPrevencion).toHaveLength(1);
  });

  it('BUG-H40-PWA-02: descarta ACK HTTP 400/403 sin encolar ACK_NOTIFICACION en outbox y omite IDs no UUID', async () => {
    const { default: apiClient } = await import('@/lib/api/client');
    const { encolarAccionOutbox } = await import('@/services/offlineQueue');

    vi.mocked(socketClient.emitirAckNotificacionSocket).mockResolvedValue({
      ok: false,
      error: 'Socket desconectado',
    });

    // ID sintético no UUID: no debe emitir socket, HTTP ni outbox
    await procesarMisionAsignada({
      ...alerta,
      notificacionId: 'notif-sintetico-123',
      misionId: 'mision-sintetica-123',
    });
    expect(socketClient.emitirAckNotificacionSocket).not.toHaveBeenCalled();
    expect(encolarAccionOutbox).not.toHaveBeenCalled();

    // UUID real pero backend retorna 403 Forbidden: no debe encolar en outbox
    const uuidReal = '11111111-1111-4111-8111-111111111111';
    vi.mocked(apiClient.PATCH).mockResolvedValueOnce({
      data: undefined,
      error: { message: 'Se requiere permiso misiones:terreno:verificar' },
      response: new Response(null, { status: 403 }),
    } as never);

    await procesarMisionAsignada({
      ...alerta,
      notificacionId: uuidReal,
      misionId: 'mision-403-1',
    });
    expect(apiClient.PATCH).toHaveBeenCalledTimes(1);
    expect(encolarAccionOutbox).not.toHaveBeenCalled();

    // UUID real pero backend retorna 400 Bad Request en LEIDA: tampoco encola en outbox
    vi.mocked(apiClient.PATCH).mockResolvedValueOnce({
      data: undefined,
      error: { message: 'Bad Request' },
      response: new Response(null, { status: 400 }),
    } as never);

    await emitirAckLectura(uuidReal, 'mis-1');
    expect(encolarAccionOutbox).not.toHaveBeenCalled();
  });
});
