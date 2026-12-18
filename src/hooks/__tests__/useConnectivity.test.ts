import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useConnectivity } from '../useConnectivity';
import * as offlineQueue from '@/services/offlineQueue';
import { obtenerDetalleMision } from '@/services/misionesService';
import { setAuthCookie, removeAuthCookie } from '@/lib/utils/cookieUtils';

vi.mock('@/services/offlineQueue');
vi.mock('@/services/misionesService', () => ({
  obtenerDetalleMision: vi.fn(),
}));

describe('useConnectivity hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);
  });

  it('inicia con estado conectado si navigator.onLine es true', () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });

    const { result } = renderHook(() => useConnectivity());

    expect(result.current.online).toBe(true);
    expect(result.current.status).toBe('connected');
  });

  it('cambia a offline al disparar evento offline', () => {
    const { result } = renderHook(() => useConnectivity());

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current.online).toBe(false);
    expect(result.current.status).toBe('offline');
  });

  it('dispara sincronización y vuelve a conectado al recuperar online', async () => {
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockResolvedValue({
      total: 1,
      exitosas: 1,
      fallidas: 0,
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    expect(result.current.online).toBe(true);
  });

  it('no descarta ACTUALIZAR_TIPOLOGIA del outbox ante 409 Conflict (BUG-INT-PWA-08)', async () => {
    const misionId = '60000000-0000-4000-8000-000000000001';
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: '50000000-0000-4000-8000-000000000001',
      codigoIncidente: 'INC-2026-0001',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-10T00:00:00Z',
      actualizadoEn: '2026-11-10T00:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: { tipologiaEvaluada: true },
    });

    let ejecutorResultado = true;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'act-tip-1',
        tipo: 'ACTUALIZAR_TIPOLOGIA',
        url: '/api/incidentes/50000000-0000-4000-8000-000000000001/tipologia',
        metodo: 'PATCH',
        payload: {
          misionId,
          tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
          justificacion: 'Motivo',
        },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ejecutorResultado ? 1 : 0, fallidas: ejecutorResultado ? 0 : 1 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            message: 'La misión se encuentra DESPACHADA y pendiente de aceptación por la patrulla.',
          }),
          { status: 409 }
        )
      );

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(fetchSpy).toHaveBeenCalled();
    expect(ejecutorResultado).toBe(false);
    expect(offlineQueue.guardarMisionLocal).not.toHaveBeenCalled();
    expect(offlineQueue.eliminarAccionOutbox).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('HU-86: descarta ACTUALIZAR_TIPOLOGIA y emite sgrai:sync-error cuando el 409 indica incidente RESUELTO', async () => {
    const misionId = '60000000-0000-4000-8000-000000000186';
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: '50000000-0000-4000-8000-000000000186',
      codigoIncidente: 'INC-2026-0186',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-12-01T00:00:00Z',
      actualizadoEn: '2026-12-01T00:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: { tipologiaEvaluada: true },
    });
    vi.mocked(offlineQueue.obtenerMisionesLocales).mockResolvedValue([]);

    let ejecutorResultado = true;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'act-tip-resuelto',
        tipo: 'ACTUALIZAR_TIPOLOGIA',
        url: '/api/incidentes/50000000-0000-4000-8000-000000000186/tipologia',
        metodo: 'PATCH',
        payload: {
          misionId,
          tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
          justificacion: 'Motivo',
        },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ejecutorResultado ? 1 : 0, fallidas: ejecutorResultado ? 0 : 1 };
    });

    const syncErrorSpy = vi.fn();
    window.addEventListener('sgrai:sync-error', syncErrorSpy as EventListener);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'El incidente ya se encuentra en estado RESUELTO y no acepta cambios.',
        }),
        { status: 409 }
      )
    );

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(ejecutorResultado).toBe(true);
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('act-tip-resuelto');
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalled();
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    expect(syncErrorSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('sgrai:sync-error', syncErrorSpy as EventListener);
    fetchSpy.mockRestore();
  });

  it('revierte estado local y refresca misión desde servidor si ACTUALIZAR_TIPOLOGIA falla con error irrecuperable 400/403/404/422 (BUG-H37-PWA-03)', async () => {
    const misionId = '60000000-0000-4000-8000-000000000077';
    const incidenteId = '50000000-0000-4000-8000-000000000077';

    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId,
      codigoIncidente: 'INC-2026-0077',
      tipologia: 'Inundación',
      direccion: 'Av. Picarte 500',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-10-30T04:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        trabajo: 'Verificar incidente',
        tipologiaEvaluada: true,
        tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
        justificacionTipologia: 'Motivo rechazado',
        fechaEvaluacionTipologia: '2026-10-30T04:10:00Z',
        esReclasificacion: true,
      },
      actualizadoEn: '2026-10-30T04:10:00Z',
    });

    let ejecutorResultado = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'act-tip-err-1',
        tipo: 'ACTUALIZAR_TIPOLOGIA',
        url: `/api/incidentes/${incidenteId}/tipologia`,
        metodo: 'PATCH',
        payload: {
          misionId,
          tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
          justificacion: 'Motivo rechazado',
        },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ejecutorResultado ? 1 : 0, fallidas: ejecutorResultado ? 0 : 1 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Unprocessable Entity' }), { status: 422 }));

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(ejecutorResultado).toBe(true);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: misionId,
        sincronizacionPendiente: false,
        datosAdicionales: {
          trabajo: 'Verificar incidente',
        },
      })
    );
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('act-tip-err-1');
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    fetchSpy.mockRestore();
  });

  it('reconcilia ENVIAR_REPORTE exitoso (201) y revierte cierre optimista ante rechazo 403/409 (BUG-H39-PWA-03)', async () => {
    const misionId = '60000000-0000-4000-8000-000000000039';
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: 'inc-39',
      codigoIncidente: 'INC-2026-0039',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'COMPLETADA',
      fechaDespacho: '2026-11-10T01:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        trabajo: 'Verificar',
        reporteVerificacionEnviado: true,
        dictamenVerificacion: 'REQUIERE_CUADRILLA',
        reporteVerificacion: { id: 'rep-local', sincronizado: false },
      },
      actualizadoEn: '2026-11-10T01:10:00Z',
    });

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      await ejecutor({
        id: 'act-rep-403',
        tipo: 'ENVIAR_REPORTE',
        url: `/api/misiones/${misionId}/reporte`,
        metodo: 'POST',
        payload: { dictamen: 'REQUIERE_CUADRILLA', resumen_tecnico: 'Test rollback.' },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 }));

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: misionId,
        estado: 'EN_CURSO',
        sincronizacionPendiente: false,
      })
    );
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('act-rep-403');
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    fetchSpy.mockRestore();
  });

  it('dispara sincronización automática al montar con conexión si hay pendientes y reporta status syncing mientras existan pendientes (BUG-H36-PWA-04)', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.mocked(offlineQueue.contarAccionesPendientes)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockResolvedValue({
      total: 1,
      exitosas: 0,
      fallidas: 1,
    });

    const { result } = renderHook(() => useConnectivity());

    await waitFor(() => {
      expect(offlineQueue.sincronizarColaOutbox).toHaveBeenCalled();
      expect(result.current.pendientes).toBe(1);
      expect(result.current.status).toBe('syncing');
    });
  });

  it('envía FormData multipart al sincronizar una acción SUBIR_EVIDENCIA y trata 415 como error terminal', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 415,
      clone: () => ({ json: async () => ({}) }),
    });
    vi.stubGlobal('fetch', fetchMock);

    let procesada = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada = await ejecutor({
        id: 'out-ev-1',
        tipo: 'SUBIR_EVIDENCIA',
        url: '/api/evidencia/adjuntos',
        metodo: 'POST',
        timestamp: '2026-11-17T19:00:00.000Z',
        intentos: 0,
        payload: {
          adjuntoLocalId: 'local-1',
          misionId: 'mision-1',
          incidente_id: '22222222-2222-4222-8222-222222222222',
          nombreArchivo: 'video.mp4',
          tipoMime: 'video/mp4',
          tamanoBytes: 128,
          dataUrl: `data:video/mp4;base64,${btoa('video')}`,
        },
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('incidente_id')).toBe(
      '22222222-2222-4222-8222-222222222222'
    );
    expect(procesada).toBe(true);
    expect(offlineQueue.marcarErrorAdjuntoLocalEnMision).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it('reconcilia AJUSTAR_PRIORIDAD en outbox tras 200 OK limpiando sincronizacionPendiente y marcando reportes sincronizados', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: '60000000-0000-4000-8000-000000000001',
      incidenteId: '50000000-0000-4000-8000-000000000001',
      codigoIncidente: 'INC-2026-001',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'MEDIA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-10T00:00:00Z',
      actualizadoEn: '2026-11-10T00:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        reportesPrioridad: [{ versionReporte: 1, sincronizado: false }],
      },
    });

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      const ok = await ejecutor({
        id: 'act-prio-1',
        tipo: 'AJUSTAR_PRIORIDAD',
        url: '/api/incidentes/50000000-0000-4000-8000-000000000001/prioridad',
        metodo: 'PATCH',
        payload: {
          misionId: '60000000-0000-4000-8000-000000000001',
          prioridad: 'CRITICA',
        },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ok ? 1 : 0, fallidas: ok ? 0 : 1 };
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ data: { incidente: { prioridad: 'CRITICA' } } }),
        { status: 200 }
      )
    );

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(1);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        prioridad: 'CRITICA',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          reportesPrioridad: [expect.objectContaining({ sincronizado: true })],
        }),
      })
    );
    fetchSpy.mockRestore();
  });

  it('descarta AJUSTAR_PRIORIDAD del outbox cuando recibe HTTP 409 Conflict y limpia sincronizacionPendiente', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: '60000000-0000-4000-8000-000000000001',
      incidenteId: '50000000-0000-4000-8000-000000000001',
      codigoIncidente: 'INC-2026-001',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'MEDIA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-10T00:00:00Z',
      actualizadoEn: '2026-11-10T00:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        reportesPrioridad: [{ versionReporte: 1, sincronizado: false }],
      },
    });

    let ejecutorResultado = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'act-prio-409',
        tipo: 'AJUSTAR_PRIORIDAD',
        url: '/api/incidentes/50000000-0000-4000-8000-000000000001/prioridad',
        metodo: 'PATCH',
        payload: {
          misionId: '60000000-0000-4000-8000-000000000001',
          prioridad: 'CRITICA',
        },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return {
        total: 1,
        exitosas: ejecutorResultado ? 1 : 0,
        fallidas: ejecutorResultado ? 0 : 1,
      };
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Conflicto de estado' }), {
        status: 409,
      })
    );

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(ejecutorResultado).toBe(true);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(1);
    const misionGuardada = vi.mocked(offlineQueue.guardarMisionLocal).mock.calls[0]?.[0];
    expect(misionGuardada).toEqual(
      expect.objectContaining({
        prioridad: 'MEDIA',
        sincronizacionPendiente: false,
      })
    );
    expect(misionGuardada?.datosAdicionales?.reportesPrioridad).toBeUndefined();
    expect(obtenerDetalleMision).toHaveBeenCalledWith(
      '60000000-0000-4000-8000-000000000001'
    );
    fetchSpy.mockRestore();
  });

  it('HU-86: AJUSTAR_PRIORIDAD ante 409 revierte caché local/IndexedDB, limpia localStorage, reconcilia y emite sgrai:sync-error', async () => {
    const misionId = '60000000-0000-4000-8000-000000000286';
    localStorage.setItem(
      'sgrai_evaluaciones_mision_v1',
      JSON.stringify({
        [misionId]: {
          prioridadEvaluada: true,
          prioridadSugerida: 'ALTA',
          justificacionPrioridad: 'Justificación optimista',
          versionReportePrioridad: 2,
          ultimoReportePrioridad: { versionReporte: 2, sincronizado: false },
          reportesPrioridad: [{ versionReporte: 2, sincronizado: false }],
        },
      })
    );

    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: '50000000-0000-4000-8000-000000000286',
      codigoIncidente: 'INC-2026-0286',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'CRITICA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-12-01T00:00:00Z',
      actualizadoEn: '2026-12-01T00:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        prioridadEvaluada: true,
        prioridadSugerida: 'ALTA',
        justificacionPrioridad: 'Justificación optimista',
        versionReportePrioridad: 2,
        ultimoReportePrioridad: { versionReporte: 2, sincronizado: false },
        reportesPrioridad: [
          { versionReporte: 1, prioridadAsignada: 'MEDIA', sincronizado: true },
          { versionReporte: 2, prioridadAsignada: 'CRITICA', sincronizado: false },
        ],
      },
    });
    vi.mocked(offlineQueue.obtenerMisionesLocales).mockResolvedValue([]);
    vi.mocked(obtenerDetalleMision).mockResolvedValue({
      id: misionId,
      prioridad: 'MEDIA',
      estado: 'EN_CURSO',
    } as never);

    let ejecutorResultado = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'act-prio-resuelto',
        tipo: 'AJUSTAR_PRIORIDAD',
        url: '/api/incidentes/50000000-0000-4000-8000-000000000286/prioridad',
        metodo: 'PATCH',
        payload: { misionId, prioridad: 'CRITICA' },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ejecutorResultado ? 1 : 0, fallidas: ejecutorResultado ? 0 : 1 };
    });

    const syncErrorSpy = vi.fn();
    window.addEventListener('sgrai:sync-error', syncErrorSpy as EventListener);
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'El incidente ya se encuentra en estado RESUELTO y no acepta cambios.',
        }),
        { status: 409 }
      )
    );

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(ejecutorResultado).toBe(true);
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        prioridad: 'MEDIA',
        sincronizacionPendiente: false,
      })
    );
    const guardada = vi.mocked(offlineQueue.guardarMisionLocal).mock.calls[0]?.[0];
    expect(guardada?.datosAdicionales?.prioridadEvaluada).toBeUndefined();
    expect(guardada?.datosAdicionales?.versionReportePrioridad).toBeUndefined();
    expect(guardada?.datosAdicionales?.reportesPrioridad).toEqual([
      expect.objectContaining({ versionReporte: 1, prioridadAsignada: 'MEDIA', sincronizado: true }),
    ]);

    const cacheActualizada = JSON.parse(
      localStorage.getItem('sgrai_evaluaciones_mision_v1') || '{}'
    );
    expect(cacheActualizada[misionId]?.prioridadEvaluada).toBeUndefined();
    expect(cacheActualizada[misionId]?.reportesPrioridad).toBeUndefined();
    expect(syncErrorSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('sgrai:sync-error', syncErrorSpy as EventListener);
    localStorage.removeItem('sgrai_evaluaciones_mision_v1');
    fetchSpy.mockRestore();
  });

  it('no inyecta bypass x-user-id ante token no-JWT en outbox (BUG-INT-PWA-07)', async () => {
    setAuthCookie('dev-patrulla-token');
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      const ok = await ejecutor({
        id: 'act-auth-1',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/mis-auth-1/aceptar',
        metodo: 'POST',
        payload: {},
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ok ? 1 : 0, fallidas: ok ? 0 : 1 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    const [, initArg] = fetchSpy.mock.calls[0];
    const headers = (initArg?.headers || {}) as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer dev-patrulla-token');
    expect(headers['x-user-id']).toBeUndefined();

    removeAuthCookie();
    fetchSpy.mockRestore();
  });

  it('revierte rechazo optimista y refresca desde servidor si RECHAZAR_MISION recibe 409 Conflict (BUG-INT-PWA-08)', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: 'mis-rech-409',
      incidenteId: 'inc-rech-409',
      codigoIncidente: 'INC-2026-0409',
      tipologia: 'Caída de árbol',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-01T20:30:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        trabajo: 'Verificar caída',
        justificacionRechazo: 'Falla mecánica',
      },
      actualizadoEn: '2026-11-01T20:30:00Z',
    });

    let ejecutorResultado = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      ejecutorResultado = await ejecutor({
        id: 'outbox-rech-409',
        tipo: 'RECHAZAR_MISION',
        url: '/api/misiones/mis-rech-409/rechazar',
        metodo: 'POST',
        payload: { justificacion_rechazo: 'Falla mecánica' },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ejecutorResultado ? 1 : 0, fallidas: ejecutorResultado ? 0 : 1 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Conflicto de estado' }), { status: 409 }));

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(ejecutorResultado).toBe(true);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'mis-rech-409',
        estado: 'EN_CURSO',
        sincronizacionPendiente: false,
        datosAdicionales: { trabajo: 'Verificar caída' },
      })
    );
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('outbox-rech-409');
    expect(obtenerDetalleMision).toHaveBeenCalledWith('mis-rech-409');
    fetchSpy.mockRestore();
  });

  it('reconcilia ENVIAR_REPORTE exitoso (201) marcando reporte sincronizado, limpiando outbox y emitiendo sgrai:mision-sincronizada (BUG-INT-PWA-13)', async () => {
    const misionId = '60000000-0000-4000-8000-000000000040';
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: 'inc-40',
      codigoIncidente: 'INC-2026-0040',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'COMPLETADA',
      fechaDespacho: '2026-11-10T01:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        trabajo: 'Verificar',
        reporteVerificacionEnviado: true,
        dictamenVerificacion: 'REQUIERE_CUADRILLA',
        reporteVerificacion: { id: 'rep-local', sincronizado: false },
      },
      actualizadoEn: '2026-11-10T01:10:00Z',
    });

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      const ok = await ejecutor({
        id: 'act-rep-201',
        tipo: 'ENVIAR_REPORTE',
        url: `/api/misiones/${misionId}/reporte`,
        metodo: 'POST',
        payload: { dictamen: 'REQUIERE_CUADRILLA', resumen_tecnico: 'Cierre verificado.' },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      return { total: 1, exitosas: ok ? 1 : 0, fallidas: ok ? 0 : 1 };
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ message: 'Creado' }), { status: 201 }));
    const syncEventSpy = vi.fn();
    window.addEventListener('sgrai:mision-sincronizada', syncEventSpy);

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledTimes(1);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: misionId,
        estado: 'COMPLETADA',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          reporteVerificacion: expect.objectContaining({ sincronizado: true }),
        }),
      })
    );
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('act-rep-201');
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    expect(syncEventSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('sgrai:mision-sincronizada', syncEventSpy);
    fetchSpy.mockRestore();
  });

  it('sincroniza acción RECHAZAR_MISION y limpia sincronizacionPendiente en IndexedDB', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: 'mis-rech-1',
      incidenteId: 'inc-1',
      codigoIncidente: 'INC-2026-0001',
      tipologia: 'Caída de árbol',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'RECHAZADA',
      fechaDespacho: '2026-11-01T20:30:00Z',
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-01T20:30:00Z',
    });

    let fetchSpy: { mockRestore: () => void } | undefined;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
      fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        status: 200,
        clone: () => ({
          json: async () => ({
            data: { mision: { id: 'mis-rech-1', actualizadoEn: '2026-11-01T21:00:00Z' } },
          }),
        }),
      } as unknown as Response);

      await callback({
        id: 'outbox-rech-1',
        tipo: 'RECHAZAR_MISION',
        url: '/api/misiones/mis-rech-1/rechazar',
        metodo: 'POST',
        payload: { justificacion_rechazo: 'Falla mecánica' },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });

      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'mis-rech-1',
        estado: 'RECHAZADA',
        sincronizacionPendiente: false,
      })
    );
    fetchSpy?.mockRestore();
  });

  it('sincroniza acción ACEPTAR_MISION de cuadrilla preservando estadoCuadrilla y estadoIncidente (H40)', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: 'mis-cuad-40',
      incidenteId: 'inc-40',
      codigoIncidente: 'INC-2026-0040',
      tipologia: 'Caída de árbol',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00Z',
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-22T13:30:00Z',
    });

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        clone: () => ({
          json: async () => ({
            data: {
              mision: {
                id: 'mis-cuad-40',
                fechaInicio: '2026-11-22T14:00:00Z',
              },
              cuadrilla: { id: 'cuad-1', nombre: 'Cuadrilla 1', estado: 'EN_MISION' },
              incidente: { id: 'inc-40', codigo: 'INC-2026-0040', estado: 'EN_ATENCION' },
              hito: { descripcion: 'Asignación Aceptada por Cuadrilla' },
            },
          }),
        }),
      } as unknown as Response);

      await callback({
        id: 'outbox-acep-40',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/mis-cuad-40/aceptar',
        metodo: 'POST',
        payload: {},
        timestamp: new Date().toISOString(),
        intentos: 0,
      });

      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'mis-cuad-40',
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-22T14:00:00Z',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          estadoCuadrilla: 'EN_MISION',
          estadoIncidente: 'EN_ATENCION',
          hitoAceptacion: 'Asignación Aceptada por Cuadrilla',
        }),
      })
    );
  });

  it('sincroniza acción REPORTAR_LLEGADA actualizando fechaLlegada y limpiando sincronizacionPendiente (H42)', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: 'mis-cuad-42',
      incidenteId: 'inc-42',
      codigoIncidente: 'INC-2026-0042',
      tipologia: 'Anegamiento',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00Z',
      fechaInicio: '2026-11-22T14:00:00Z',
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-22T14:00:00Z',
    });

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        clone: () => ({
          json: async () => ({
            data: {
              registradoEn: '2026-11-22T14:20:00Z',
            },
          }),
        }),
      } as unknown as Response);

      await callback({
        id: 'outbox-lleg-42',
        tipo: 'REPORTAR_LLEGADA',
        url: '/api/misiones/mis-cuad-42/llegada',
        metodo: 'POST',
        payload: { latitud: -39.81, longitud: -73.24 },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });

      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'mis-cuad-42',
        estado: 'EN_CURSO',
        fechaLlegada: '2026-11-22T14:20:00Z',
        sincronizacionPendiente: false,
      })
    );
  });

  it('maneja idempotencia 409 en REPORTAR_LLEGADA sin emitir sgrai:sync-error y limpia sufijo pendiente (BUG-H42-PWA-09)', async () => {
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: 'mis-cuad-42-idemp',
      incidenteId: 'inc-42',
      codigoIncidente: 'INC-2026-0042',
      tipologia: 'Anegamiento',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00Z',
      fechaInicio: '2026-11-22T14:00:00Z',
      fechaLlegada: '2026-11-22T14:15:00Z',
      datosAdicionales: {
        hitoLlegada: 'Llegada a terreno reportada (Pendiente de sincronizar)',
      },
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-22T14:15:00Z',
    });

    const syncErrorSpy = vi.fn();
    window.addEventListener('sgrai:sync-error', syncErrorSpy);

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        clone: () => ({
          json: async () => ({
            message: 'La llegada a terreno ya fue reportada previamente.',
          }),
        }),
      } as unknown as Response);

      const procesada = await callback({
        id: 'outbox-lleg-idemp',
        tipo: 'REPORTAR_LLEGADA',
        url: '/api/misiones/mis-cuad-42-idemp/llegada',
        metodo: 'POST',
        payload: { latitud: -39.81, longitud: -73.24 },
        timestamp: new Date().toISOString(),
        intentos: 0,
      });
      expect(procesada).toBe(true);

      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    try {
      const { result } = renderHook(() => useConnectivity());
      await act(async () => {
        await result.current.sincronizar();
      });

      expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'mis-cuad-42-idemp',
          estado: 'EN_CURSO',
          fechaLlegada: '2026-11-22T14:15:00Z',
          sincronizacionPendiente: false,
          datosAdicionales: expect.objectContaining({
            hitoLlegada: 'Llegada a terreno reportada',
          }),
        })
      );
      expect(syncErrorSpy).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('sgrai:sync-error', syncErrorSpy);
    }
  });

  it('revierte fechaLlegada y hitoLlegada, elimina outbox antes de refrescar y emite sgrai:sync-error ante 403/409/400/422 en REPORTAR_LLEGADA (BUG-H42-PWA-09)', async () => {
    for (const caso of [
      { status: 403, message: 'No cuenta con el permiso misiones:terreno:ejecutar.' },
      { status: 409, message: 'No es posible reportar llegada a terreno para una misión COMPLETADA.' },
      { status: 400, message: 'Coordenadas inválidas.' },
      { status: 422, message: 'La misión requiere estado EN_CURSO.' },
    ]) {
      vi.clearAllMocks();
      vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
        id: 'mis-cuad-42-err',
        incidenteId: 'inc-42',
        codigoIncidente: 'INC-2026-0042',
        tipologia: 'Anegamiento',
        direccion: 'Valdivia',
        prioridad: 'ALTA',
        estado: 'EN_CURSO',
        fechaDespacho: '2026-11-22T13:30:00Z',
        fechaInicio: '2026-11-22T14:00:00Z',
        fechaLlegada: '2026-11-22T14:15:00Z',
        datosAdicionales: {
          hitoLlegada: 'Llegada a terreno reportada (Pendiente de sincronizar)',
          estadoCuadrilla: 'EN_MISION',
        },
        sincronizacionPendiente: true,
        actualizadoEn: '2026-11-22T14:15:00Z',
      });

      const eventosSyncError: Array<Record<string, unknown>> = [];
      const syncErrorSpy = (ev: Event) => {
        eventosSyncError.push((ev as CustomEvent).detail as Record<string, unknown>);
      };
      window.addEventListener('sgrai:sync-error', syncErrorSpy);

      vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
        global.fetch = vi.fn().mockResolvedValue({
          ok: false,
          status: caso.status,
          clone: () => ({
            json: async () => ({ message: caso.message }),
          }),
        } as unknown as Response);

        const procesada = await callback({
          id: `outbox-lleg-err-${caso.status}`,
          tipo: 'REPORTAR_LLEGADA',
          url: '/api/misiones/mis-cuad-42-err/llegada',
          metodo: 'POST',
          payload: { latitud: -39.81, longitud: -73.24 },
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
        expect(procesada).toBe(true);

        return { total: 1, exitosas: 0, fallidas: 1 };
      });

      try {
        const { result } = renderHook(() => useConnectivity());
        await act(async () => {
          await result.current.sincronizar();
        });

        expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
          expect.objectContaining({
            id: 'mis-cuad-42-err',
            fechaLlegada: null,
            sincronizacionPendiente: false,
            datosAdicionales: {
              estadoCuadrilla: 'EN_MISION',
            },
          })
        );
        expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith(
          `outbox-lleg-err-${caso.status}`
        );
        expect(obtenerDetalleMision).toHaveBeenCalledWith('mis-cuad-42-err');
        const ordenEliminar = vi.mocked(offlineQueue.eliminarAccionOutbox).mock
          .invocationCallOrder[0];
        const ordenDetalle = vi.mocked(obtenerDetalleMision).mock
          .invocationCallOrder[0];
        expect(ordenEliminar).toBeLessThan(ordenDetalle);

        expect(eventosSyncError).toEqual([
          {
            tipo: 'REPORTAR_LLEGADA',
            misionId: 'mis-cuad-42-err',
            status: caso.status,
            mensaje: caso.message,
          },
        ]);
      } finally {
        window.removeEventListener('sgrai:sync-error', syncErrorSpy);
      }
    }
  });

  it('revierte estado local a DESPACHADA, limpia justificacionRechazo, elimina acción del outbox y refresca ante errores 409/403/400 en RECHAZAR_MISION (BUG-H41-PWA-03 / PWA-04)', async () => {
    for (const statusError of [409, 403, 400]) {
      vi.clearAllMocks();
      vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
        id: 'mis-rech-err',
        incidenteId: 'inc-1',
        codigoIncidente: 'INC-2026-0001',
        tipologia: 'Caída de árbol',
        direccion: 'Valdivia',
        prioridad: 'ALTA',
        estado: 'RECHAZADA',
        fechaDespacho: '2026-11-01T20:30:00Z',
        sincronizacionPendiente: true,
        datosAdicionales: {
          justificacionRechazo: 'Falla mecánica optimista',
          trabajo: 'Despeje',
        },
        actualizadoEn: '2026-11-01T20:30:00Z',
      });

      vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
        global.fetch = vi.fn().mockResolvedValue({
          ok: false,
          status: statusError,
          clone: () => ({ json: async () => ({ message: 'Conflicto o rechazo inválido' }) }),
        } as unknown as Response);

        const procesada = await callback({
          id: `outbox-rech-err-${statusError}`,
          tipo: 'RECHAZAR_MISION',
          url: '/api/misiones/mis-rech-err/rechazar',
          metodo: 'POST',
          payload: { justificacion_rechazo: 'Falla mecánica optimista' },
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
        expect(procesada).toBe(true);

        return { total: 1, exitosas: 1, fallidas: 0 };
      });

      if (statusError === 409) {
        vi.mocked(obtenerDetalleMision).mockRejectedValueOnce(new Error('Fallo de red al refrescar'));
      } else {
        vi.mocked(obtenerDetalleMision).mockResolvedValueOnce(null);
      }

      const { result } = renderHook(() => useConnectivity());

      await act(async () => {
        await result.current.sincronizar();
      });

      expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'mis-rech-err',
          estado: 'DESPACHADA',
          sincronizacionPendiente: false,
          datosAdicionales: { trabajo: 'Despeje' },
        })
      );
      expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith(
        `outbox-rech-err-${statusError}`
      );
      expect(obtenerDetalleMision).toHaveBeenCalledWith('mis-rech-err');
    }
  });

  it('BUG-H43-PWA-04/06: propaga message del servidor al fallar SUBIR_EVIDENCIA, detiene polling tras 401 y resuelve UUID reales en ENVIAR_REPORTE', async () => {
    vi.clearAllMocks();
    const realUuid = '77777777-7777-4777-8777-777777777777';
    const captured: { reportePayload: Record<string, unknown> | null } = {
      reportePayload: null,
    };

    vi.mocked(offlineQueue.reemplazarAdjuntoLocalEnMision).mockResolvedValue(undefined);
    vi.mocked(offlineQueue.guardarMisionLocal).mockResolvedValue(undefined);
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue(undefined);
    vi.mocked(offlineQueue.eliminarAccionOutbox).mockResolvedValue(undefined);
    vi.mocked(obtenerDetalleMision).mockResolvedValue(null);

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (callback) => {
      global.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const u = String(url);
        if (u.endsWith('/api/evidencia/adjuntos')) {
          return {
            ok: true,
            status: 201,
            clone: () => ({
              json: async () => ({
                id: realUuid,
                nombreArchivo: 'evidencia.jpg',
                url: '/uploads/evidencia/evidencia.jpg',
                tipoMime: 'image/jpeg',
                tamanoBytes: 1024,
                creadoEn: '2026-11-20T10:00:00.000Z',
              }),
            }),
          } as unknown as Response;
        }
        captured.reportePayload = JSON.parse(String(init?.body || '{}')) as Record<
          string,
          unknown
        >;
        return {
          ok: true,
          status: 201,
          clone: () => ({ json: async () => ({ data: {} }) }),
        } as unknown as Response;
      }) as unknown as typeof fetch;

      const ok1 = await callback({
        id: 'out-ev-1',
        tipo: 'SUBIR_EVIDENCIA',
        url: '/api/evidencia/adjuntos',
        metodo: 'POST',
        payload: {
          adjuntoLocalId: 'local-1',
          misionId: 'mis-sync-1',
          incidente_id: 'inc-sync-1',
          nombreArchivo: 'evidencia.jpg',
          tipoMime: 'image/jpeg',
          tamanoBytes: 1024,
          dataUrl: `data:image/jpeg;base64,${btoa('abc')}`,
        },
        timestamp: '2026-11-20T09:59:00.000Z',
        intentos: 0,
      });
      const ok2 = await callback({
        id: 'out-rep-1',
        tipo: 'ENVIAR_REPORTE',
        url: '/api/misiones/mis-sync-1/reporte',
        metodo: 'POST',
        payload: {
          dictamen: 'REQUIERE_CUADRILLA',
          resumen_tecnico: 'Resumen válido en terreno',
          adjuntoIds: ['local-unresolved'],
          adjuntos: [{ id: 'local-unresolved', url: 'data:image/jpeg;base64,xxx' }],
          __adjuntosLocalesPendientes: ['local-1'],
        },
        timestamp: '2026-11-20T09:59:01.000Z',
        intentos: 0,
      });

      expect(ok1).toBe(true);
      expect(ok2).toBe(true);
      return { total: 2, exitosas: 2, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(captured.reportePayload).not.toBeNull();
    expect(captured.reportePayload?.adjuntoIds).toEqual([realUuid]);
    expect(captured.reportePayload?.__adjuntosLocalesPendientes).toBeUndefined();
    expect(captured.reportePayload?.adjuntos).toEqual([
      expect.objectContaining({
        id: realUuid,
        url: '/uploads/evidencia/evidencia.jpg',
      }),
    ]);

    // Caso 2: 409 en SUBIR_EVIDENCIA propaga mensaje específico y 401 detiene sincronizaciones posteriores
    vi.clearAllMocks();
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        clone: () => ({ json: async () => ({ message: 'Incidente ya resuelto en servidor' }) }),
      } as unknown as Response);

      const procesada = await cb({
        id: 'out-ev-409',
        tipo: 'SUBIR_EVIDENCIA',
        url: '/api/evidencia/adjuntos',
        metodo: 'POST',
        payload: {
          adjuntoLocalId: 'local-409',
          misionId: 'mis-409',
          nombreArchivo: 'falla.jpg',
          tipoMime: 'image/jpeg',
          tamanoBytes: 100,
          dataUrl: `data:image/jpeg;base64,${btoa('abc')}`,
        },
        timestamp: '2026-11-20T10:01:00.000Z',
        intentos: 0,
      });
      expect(procesada).toBe(true);
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    await act(async () => {
      await result.current.sincronizar();
    });
    expect(offlineQueue.marcarErrorAdjuntoLocalEnMision).toHaveBeenCalledWith(
      'mis-409',
      'local-409',
      'Incidente ya resuelto en servidor'
    );

    vi.clearAllMocks();
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
      } as unknown as Response);
      await cb({
        id: 'out-401',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/mis-401/aceptar',
        metodo: 'POST',
        payload: {},
        timestamp: '2026-11-20T10:02:00.000Z',
        intentos: 0,
      });
      return { total: 1, exitosas: 0, fallidas: 1 };
    });

    await act(async () => {
      await result.current.sincronizar();
    });
    vi.clearAllMocks();
    await act(async () => {
      await result.current.sincronizar();
    });
    expect(offlineQueue.sincronizarColaOutbox).not.toHaveBeenCalled();
  });

  it('BUG-H68-PWA-01: CERRAR_FAENA ante 409 ("EN_CURSO" o "Stock insuficiente") ejecuta rollback completo, limpia outbox, reconcilia y emite sgrai:sync-error', async () => {
    const misionId = '60000000-0000-4000-8000-000000000068';
    for (const msg409 of [
      'La misión no se encuentra en estado EN_CURSO.',
      'Stock insuficiente para el recurso Sacos de arena.',
    ]) {
      vi.clearAllMocks();
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      let procesada = false;

      vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
        global.fetch = vi.fn().mockResolvedValue({
          ok: false,
          status: 409,
          clone: () => ({ json: async () => ({ message: msg409 }) }),
        } as unknown as Response);

        procesada = await cb({
          id: 'out-cerrar-409',
          tipo: 'CERRAR_FAENA',
          url: `/api/misiones/${misionId}/cerrar`,
          metodo: 'POST',
          payload: {
            resumen_faenas: 'Limpieza integral de sumidero en calle principal.',
            horas_hombre: 4,
            estado_terreno: 'CONTROLADO',
          },
          timestamp: new Date().toISOString(),
          intentos: 0,
        });
        return { total: 1, exitosas: procesada ? 1 : 0, fallidas: procesada ? 0 : 1 };
      });

      const syncErrorSpy = vi.fn();
      window.addEventListener('sgrai:sync-error', syncErrorSpy);

      const { result } = renderHook(() => useConnectivity());
      await act(async () => {
        await result.current.sincronizar();
      });

      expect(procesada).toBe(true);
      expect(offlineQueue.revertirCierreCuadrillaOptimista).toHaveBeenCalledWith(misionId);
      expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('out-cerrar-409');
      expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
      expect(syncErrorSpy).toHaveBeenCalledTimes(1);
      expect((syncErrorSpy.mock.calls[0][0] as CustomEvent).detail).toMatchObject({
        tipo: 'CERRAR_FAENA',
        misionId,
        status: 409,
        mensaje: msg409,
      });

      window.removeEventListener('sgrai:sync-error', syncErrorSpy);
    }
  });

  it('BUG-H68-PWA-02: encadena SUBIR_EVIDENCIA (201) -> CERRAR_FAENA (201), reconcilia reportesTerreno y recursos_inventario, y pospone CERRAR_FAENA ante fallo 503', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    const misionId = '60000000-0000-4000-8000-000000000168';
    const realAdjUuid = '99999999-8888-4777-8666-555555555168';
    const recursoId = 'b0000000-0000-4000-8000-000000000010';

    // Caso A: SUBIR_EVIDENCIA (503) -> CERRAR_FAENA pospuesta sin despachar fetch /cerrar
    const fetchMockA = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
    } as unknown as Response);
    global.fetch = fetchMockA;

    let resEv503 = true;
    let resCerrarPospuesto = true;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      resEv503 = await cb({
        id: 'out-ev-503',
        tipo: 'SUBIR_EVIDENCIA',
        url: '/api/evidencia/adjuntos',
        metodo: 'POST',
        payload: {
          adjuntoLocalId: 'local-ev-503',
          misionId,
          nombreArchivo: 'foto.jpg',
          tipoMime: 'image/jpeg',
          tamanoBytes: 100,
          dataUrl: `data:image/jpeg;base64,${btoa('abc')}`,
        },
        timestamp: '2026-11-29T01:00:00.000Z',
        intentos: 0,
      });
      resCerrarPospuesto = await cb({
        id: 'out-cerrar-wait',
        tipo: 'CERRAR_FAENA',
        url: `/api/misiones/${misionId}/cerrar`,
        metodo: 'POST',
        payload: {
          resumen_faenas: 'Limpieza integral de sumidero en calle principal.',
          horas_hombre: 3,
          estado_terreno: 'CONTROLADO',
          _adjuntosPendientesLocalIds: ['local-ev-503'],
        },
        timestamp: '2026-11-29T01:00:01.000Z',
        intentos: 0,
      });
      return { total: 2, exitosas: 0, fallidas: 2 };
    });

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(resEv503).toBe(false);
    expect(resCerrarPospuesto).toBe(false);
    expect(fetchMockA).toHaveBeenCalledTimes(1);
    expect(String(fetchMockA.mock.calls[0][0])).toContain('/api/evidencia/adjuntos');

    // Caso B: SUBIR_EVIDENCIA (201) -> CERRAR_FAENA (201) actualiza reportesTerreno, recursos_inventario y emite sgrai:mision-sincronizada
    vi.clearAllMocks();
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: misionId,
      incidenteId: 'inc-168',
      codigoIncidente: 'INC-2026-0168',
      tipologia: 'Anegamiento',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'COMPLETADA',
      fechaDespacho: '2026-11-29T00:00:00Z',
      actualizadoEn: '2026-11-29T01:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        reporteCuadrilla: { id: 'rep-cuadrilla-temp', sincronizado: false },
        reportesTerreno: [{ id: 'rep-cuadrilla-temp', tipoReporte: 'REPORTE_CUADRILLA' }],
      },
    });
    vi.mocked(offlineQueue.obtenerCatalogoLocal).mockResolvedValue([
      {
        id: recursoId,
        nombre: 'Sacos de arena',
        cantidadInventario: 50,
        cantidadEnUso: 10,
        cantidadDisponible: 40,
        estado: 'DISPONIBLE',
      },
    ]);

    let bodyCerrarEnviado: Record<string, unknown> | null = null;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      global.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (String(url).includes('/api/evidencia/adjuntos')) {
          return {
            ok: true,
            status: 201,
            clone: () => ({
              json: async () => ({
                data: {
                  id: realAdjUuid,
                  nombreArchivo: 'foto-cierre.jpg',
                  url: '/uploads/evidencia/foto-cierre.jpg',
                  tipoMime: 'image/jpeg',
                  tamanoBytes: 2048,
                  creadoEn: '2026-11-29T01:05:00.000Z',
                },
              }),
            }),
          } as unknown as Response;
        }
        bodyCerrarEnviado = JSON.parse(String(init?.body || '{}'));
        return {
          ok: true,
          status: 201,
          clone: () => ({
            json: async () => ({
              data: {
                mision: { id: misionId, fechaCierre: '2026-11-29T01:05:10.000Z' },
                reporteTerreno: {
                  id: 'rep-servidor-168',
                  tipoReporte: 'REPORTE_CUADRILLA',
                  estadoTerreno: 'CONTROLADO',
                  horasHombre: 3,
                },
                recursosActualizados: [
                  {
                    id: recursoId,
                    cantidadInventarioActual: 35,
                    cantidadEnUsoActual: 0,
                    estado: 'BAJO_STOCK',
                  },
                ],
              },
            }),
          }),
        } as unknown as Response;
      }) as unknown as typeof fetch;

      const ok1 = await cb({
        id: 'out-ev-201',
        tipo: 'SUBIR_EVIDENCIA',
        url: '/api/evidencia/adjuntos',
        metodo: 'POST',
        payload: {
          adjuntoLocalId: 'local-ev-201',
          misionId,
          nombreArchivo: 'foto-cierre.jpg',
          tipoMime: 'image/jpeg',
          tamanoBytes: 2048,
          dataUrl: `data:image/jpeg;base64,${btoa('abc')}`,
        },
        timestamp: '2026-11-29T01:05:00.000Z',
        intentos: 0,
      });
      const ok2 = await cb({
        id: 'out-cerrar-201',
        tipo: 'CERRAR_FAENA',
        url: `/api/misiones/${misionId}/cerrar`,
        metodo: 'POST',
        payload: {
          resumen_faenas: 'Limpieza integral de sumidero en calle principal.',
          horas_hombre: 3,
          estado_terreno: 'CONTROLADO',
          _adjuntosPendientesLocalIds: ['local-ev-201'],
        },
        timestamp: '2026-11-29T01:05:05.000Z',
        intentos: 0,
      });
      expect(ok1).toBe(true);
      expect(ok2).toBe(true);
      return { total: 2, exitosas: 2, fallidas: 0 };
    });

    const syncOkSpy = vi.fn();
    window.addEventListener('sgrai:mision-sincronizada', syncOkSpy);

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(bodyCerrarEnviado).not.toBeNull();
    expect((bodyCerrarEnviado as unknown as Record<string, unknown>).adjunto_ids).toEqual([
      realAdjUuid,
    ]);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: misionId,
        estado: 'COMPLETADA',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          reporteTerrenoId: 'rep-servidor-168',
          reportesTerreno: [
            expect.objectContaining({
              id: 'rep-servidor-168',
              tipoReporte: 'REPORTE_CUADRILLA',
            }),
          ],
        }),
      })
    );
    expect(offlineQueue.guardarCatalogoLocal).toHaveBeenCalledWith('recursos_inventario', [
      expect.objectContaining({
        id: recursoId,
        cantidadInventario: 35,
        cantidadEnUso: 0,
        cantidadDisponible: 35,
        estado: 'BAJO_STOCK',
      }),
    ]);
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('out-cerrar-201');
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    expect(syncOkSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('sgrai:mision-sincronizada', syncOkSpy);
  });

  it('H40: al sincronizar ACEPTAR_MISION exitoso actualiza estado EN_CURSO, fechaInicio y hitoAceptacion', async () => {
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: '70000000-0000-4000-8000-000000000001',
      incidenteId: '30000000-0000-4000-8000-000000000001',
      codigoIncidente: 'INC-2026-0001',
      tipologia: 'Árbol caído',
      direccion: 'Av. Ramón Picarte 1100',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00.000Z',
      fechaInicio: '2026-11-22T13:45:00.000Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        tipoMision: 'ATENCION_CUADRILLA',
        estadoCuadrilla: 'EN_MISION',
        estadoIncidente: 'EN_ATENCION',
      },
      actualizadoEn: '2026-11-22T13:45:00.000Z',
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      clone: () => ({
        json: async () => ({
          data: {
            mision: { fechaInicio: '2026-11-22T14:00:00.000Z' },
            cuadrilla: { estado: 'EN_MISION' },
            patrulla: null,
            incidente: { estado: 'EN_ATENCION' },
            hito: { descripcion: 'Asignación Aceptada por Cuadrilla' },
          },
        }),
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    let procesada = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada = await ejecutor({
        id: 'out-acc-1',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/70000000-0000-4000-8000-000000000001/aceptar',
        metodo: 'POST',
        timestamp: '2026-11-22T13:45:00.000Z',
        intentos: 0,
        payload: { latitud: -39.819588, longitud: -73.245209 },
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(procesada).toBe(true);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '70000000-0000-4000-8000-000000000001',
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-22T14:00:00.000Z',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          estadoCuadrilla: 'EN_MISION',
          estadoIncidente: 'EN_ATENCION',
          hitoAceptacion: 'Asignación Aceptada por Cuadrilla',
        }),
      })
    );

    vi.unstubAllGlobals();
  });

  it('BUG-H40-PWA-03: ante 409 idempotente EN_CURSO en ACEPTAR_MISION reconcilia fechaInicio real vía obtenerDetalleMision y limpia (Pendiente de sincronizar)', async () => {
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: '70000000-0000-4000-8000-000000000002',
      incidenteId: '30000000-0000-4000-8000-000000000002',
      codigoIncidente: 'INC-2026-0002',
      tipologia: 'Árbol caído',
      direccion: 'Av. Alemania 200',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00.000Z',
      fechaInicio: '2026-11-22T13:45:00.000Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        tipoMision: 'ATENCION_CUADRILLA',
        estadoCuadrilla: 'EN_MISION',
        estadoIncidente: 'EN_ATENCION',
        hitoAceptacion:
          'Asignación Aceptada por Cuadrilla (Pendiente de sincronizar)',
      },
      actualizadoEn: '2026-11-22T13:45:00.000Z',
    });

    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      id: '70000000-0000-4000-8000-000000000002',
      incidenteId: '30000000-0000-4000-8000-000000000002',
      codigoIncidente: 'INC-2026-0002',
      tipologia: 'Árbol caído',
      direccion: 'Av. Alemania 200',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00.000Z',
      fechaInicio: '2026-11-22T13:50:00.000Z',
      sincronizacionPendiente: false,
      datosAdicionales: {
        tipoMision: 'ATENCION_CUADRILLA',
        estadoCuadrilla: 'EN_MISION',
        estadoIncidente: 'EN_ATENCION',
      },
      actualizadoEn: '2026-11-22T13:50:00.000Z',
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      clone: () => ({
        json: async () => ({
          message: 'La misión ya se encuentra en estado EN_CURSO.',
        }),
      }),
      json: async () => ({
        message: 'La misión ya se encuentra en estado EN_CURSO.',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    let procesada = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada = await ejecutor({
        id: 'out-acc-409',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/70000000-0000-4000-8000-000000000002/aceptar',
        metodo: 'POST',
        timestamp: '2026-11-22T13:45:00.000Z',
        intentos: 0,
        payload: {},
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(procesada).toBe(true);
    expect(obtenerDetalleMision).toHaveBeenCalledWith(
      '70000000-0000-4000-8000-000000000002'
    );
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '70000000-0000-4000-8000-000000000002',
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-22T13:50:00.000Z',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          hitoAceptacion: 'Asignación Aceptada por Cuadrilla',
        }),
      })
    );

    vi.unstubAllGlobals();
  });

  it('sincroniza REPORTAR_CIERRE_RECUPERACION en 200 OK actualizando reportePatrulla local', async () => {
    const misionId = 'mis-rec-200';
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValueOnce({
      id: misionId,
      incidenteId: '',
      codigoIncidente: 'MIS-REC-200',
      tipoMision: 'RECUPERACION',
      tipologia: 'Recuperación operativa',
      direccion: 'Collico',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-12-01T10:00:00.000Z',
      actualizadoEn: '2026-12-01T10:00:00.000Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        recuperacion: {
          id: 'rec-200',
          codigo: 'REC-200',
          estado: 'EN_EJECUCION',
          sector: 'Collico',
          recursos: [],
          reportePatrulla: {
            resumen: 'Resumen offline pendiente',
            consumos: [],
            reportadoEn: '2026-12-01T10:10:00.000Z',
            reportadoPor: null,
          },
        },
      },
    });

    const reporteServidor = {
      resumen: 'Resumen offline pendiente',
      consumos: [],
      reportadoEn: '2026-12-01T10:12:00.000Z',
      reportadoPor: { id: 'u-1', nombre: 'Mario Patrullero' },
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: 'Reporte de cierre enviado al Centro de Mando.',
            data: {
              misionId,
              recuperacionId: 'rec-200',
              reportePatrulla: reporteServidor,
              hito: {
                id: 'hito-rec-200',
                hito: 'REPORTE_CIERRE_RECUPERACION',
                descripcion: 'Patrulla reportó cierre de operativo en terreno.',
                registradoPorId: 'u-1',
                latitud: null,
                longitud: null,
                creadoEn: '2026-12-01T10:12:00.000Z',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      const ok = await cb({
        id: 'out-rec-200',
        tipo: 'REPORTAR_CIERRE_RECUPERACION',
        url: `/api/misiones/${misionId}/reportar-cierre-recuperacion`,
        metodo: 'POST',
        payload: { resumenCierre: 'Resumen offline pendiente', consumos: [] },
        timestamp: '2026-12-01T10:10:00.000Z',
        intentos: 0,
      });
      expect(ok).toBe(true);
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: misionId,
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          recuperacion: expect.objectContaining({
            reportePatrulla: reporteServidor,
          }),
        }),
      })
    );
  });

  it('revierte reporte optimista y emite sgrai:sync-error cuando REPORTAR_CIERRE_RECUPERACION recibe 409', async () => {
    const misionId = 'mis-rec-409';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: 'El operativo ya fue cerrado por Centro de Mando.' }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementationOnce(async (cb) => {
      const ok = await cb({
        id: 'out-rec-409',
        tipo: 'REPORTAR_CIERRE_RECUPERACION',
        url: `/api/misiones/${misionId}/reportar-cierre-recuperacion`,
        metodo: 'POST',
        payload: { resumenCierre: 'Resumen offline rechazado', consumos: [] },
        timestamp: '2026-12-01T10:10:00.000Z',
        intentos: 0,
      });
      expect(ok).toBe(true);
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const syncErrorSpy = vi.fn();
    const outboxSyncedSpy = vi.fn();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    window.addEventListener('sgrai:sync-error', syncErrorSpy);
    window.addEventListener('sgrai:outbox-synced', outboxSyncedSpy);

    const { result } = renderHook(() => useConnectivity());
    await act(async () => {
      await result.current.sincronizar();
    });

    expect(offlineQueue.revertirReporteRecuperacionOptimista).toHaveBeenCalledWith(
      misionId
    );
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('out-rec-409');
    expect(obtenerDetalleMision).toHaveBeenCalledWith(misionId);
    expect(syncErrorSpy).toHaveBeenCalledTimes(1);
    expect(outboxSyncedSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();

    warnSpy.mockRestore();
    window.removeEventListener('sgrai:sync-error', syncErrorSpy);
    window.removeEventListener('sgrai:outbox-synced', outboxSyncedSpy);
  });

  it('BUG-H44-PWA-02: drena SOLICITAR_APOYO (201) y ante 403/409 revierte campos H44, elimina del outbox y emite sgrai:sync-error', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);

    const misionConUnPendiente = {
      id: 'mis-apoyo-44',
      incidenteId: 'inc-apoyo-44',
      codigoIncidente: 'INC-2026-0044',
      tipologia: 'Deslizamiento',
      direccion: 'Av. Alemania 900',
      prioridad: 'ALTA' as const,
      estado: 'EN_CURSO' as const,
      fechaDespacho: '2026-11-23T18:00:00.000Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        requiereApoyoAdicional: true,
        requiereCuadrillaAdicional: true,
        ultimoDetalleApoyoRequerido: 'Otra solicitud inválida',
        solicitudesApoyoLocales: [
          {
            localId: 'apoyo-local-2',
            misionId: 'mis-apoyo-44',
            requiereApoyoAdicional: true,
            requiereCuadrillaAdicional: true,
            detalleApoyoRequerido: 'Otra solicitud inválida',
            resumenTecnico: '',
            observaciones: '',
            creadoEn: '2026-11-23T18:11:00.000Z',
            sincronizado: false,
          },
        ],
      },
      actualizadoEn: '2026-11-23T18:11:00.000Z',
    };

    vi.mocked(offlineQueue.obtenerMisionLocalPorId)
      .mockResolvedValueOnce({
        ...misionConUnPendiente,
        datosAdicionales: {
          requiereApoyoAdicional: true,
          requiereCuadrillaAdicional: false,
          ultimoDetalleApoyoRequerido: 'Motoniveladora urgente',
          solicitudesApoyoLocales: [
            {
              localId: 'apoyo-local-1',
              misionId: 'mis-apoyo-44',
              requiereApoyoAdicional: true,
              requiereCuadrillaAdicional: false,
              detalleApoyoRequerido: 'Motoniveladora urgente',
              resumenTecnico: '',
              observaciones: '',
              creadoEn: '2026-11-23T18:10:00.000Z',
              sincronizado: false,
            },
          ],
        },
      })
      .mockResolvedValueOnce(misionConUnPendiente)
      .mockResolvedValueOnce(misionConUnPendiente);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        clone: () => ({
          json: async () => ({
            data: { reporteId: 'rep-remoto-44' },
          }),
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        clone: () => ({
          json: async () => ({ message: 'La misión no está EN_CURSO' }),
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        clone: () => ({
          json: async () => ({ message: 'Sin permiso para solicitar apoyo en esta misión' }),
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const syncErrorEvents: Array<Record<string, unknown>> = [];
    const syncErrorListener = (ev: Event) => {
      syncErrorEvents.push((ev as CustomEvent).detail as Record<string, unknown>);
    };
    window.addEventListener('sgrai:sync-error', syncErrorListener);

    let procesada201 = false;
    let procesada409 = false;
    let procesada403 = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada201 = await ejecutor({
        id: 'out-apoyo-1',
        tipo: 'SOLICITAR_APOYO',
        url: '/api/misiones/mis-apoyo-44/apoyo',
        metodo: 'POST',
        timestamp: '2026-11-23T18:10:00.000Z',
        intentos: 0,
        payload: {
          requiereApoyoAdicional: true,
          detalleApoyoRequerido: 'Motoniveladora urgente',
          _localId: 'apoyo-local-1',
        },
      });
      procesada409 = await ejecutor({
        id: 'out-apoyo-2',
        tipo: 'SOLICITAR_APOYO',
        url: '/api/misiones/mis-apoyo-44/apoyo',
        metodo: 'POST',
        timestamp: '2026-11-23T18:11:00.000Z',
        intentos: 0,
        payload: {
          requiereApoyoAdicional: true,
          requiereCuadrillaAdicional: true,
          detalleApoyoRequerido: 'Otra solicitud inválida',
          _localId: 'apoyo-local-2',
        },
      });
      procesada403 = await ejecutor({
        id: 'out-apoyo-3',
        tipo: 'SOLICITAR_APOYO',
        url: '/api/misiones/mis-apoyo-44/apoyo',
        metodo: 'POST',
        timestamp: '2026-11-23T18:12:00.000Z',
        intentos: 0,
        payload: {
          requiereApoyoAdicional: true,
          detalleApoyoRequerido: 'Solicitud rechazada por RBAC',
          _localId: 'apoyo-local-2',
        },
      });
      return { total: 3, exitosas: 3, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(procesada201).toBe(true);
    expect(procesada409).toBe(true);
    expect(procesada403).toBe(true);
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('out-apoyo-2');
    expect(offlineQueue.eliminarAccionOutbox).toHaveBeenCalledWith('out-apoyo-3');
    expect(offlineQueue.guardarMisionLocal).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: 'mis-apoyo-44',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          requiereApoyoAdicional: false,
          requiereCuadrillaAdicional: false,
          ultimoDetalleApoyoRequerido: null,
          solicitudesApoyoLocales: [],
        }),
      })
    );
    expect(syncErrorEvents).toEqual([
      {
        tipo: 'SOLICITAR_APOYO',
        misionId: 'mis-apoyo-44',
        status: 409,
        mensaje: 'La misión no está EN_CURSO',
      },
      {
        tipo: 'SOLICITAR_APOYO',
        misionId: 'mis-apoyo-44',
        status: 403,
        mensaje: 'Sin permiso para solicitar apoyo en esta misión',
      },
    ]);
    expect(obtenerDetalleMision).toHaveBeenCalledWith('mis-apoyo-44');

    window.removeEventListener('sgrai:sync-error', syncErrorListener);
    vi.unstubAllGlobals();
  });

  it('BUG-H44-PWA-04: actualiza tabla notificaciones en IndexedDB al drenar ACK_NOTIFICACION (200, 404 y 409)', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);
    vi.mocked(offlineQueue.obtenerNotificacionLocal)
      .mockResolvedValueOnce({
        notificacionId: 'notif-200',
        misionId: 'mis-notif-1',
        estado: 'RECIBIDA',
        procesadoEn: '2026-11-23T18:00:00.000Z',
      })
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({
        notificacionId: 'notif-409',
        misionId: 'mis-notif-3',
        estado: 'LEIDA',
        procesadoEn: '2026-11-23T18:01:00.000Z',
      });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: false, status: 409 });
    vi.stubGlobal('fetch', fetchMock);

    let p200 = false;
    let p404 = false;
    let p409 = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      p200 = await ejecutor({
        id: 'out-ack-200',
        tipo: 'ACK_NOTIFICACION',
        url: '/api/terreno/notificaciones/notif-200/estado',
        metodo: 'PATCH',
        timestamp: '2026-11-23T18:05:00.000Z',
        intentos: 0,
        payload: { estado: 'LEIDA', misionId: 'mis-notif-1' },
      });
      p404 = await ejecutor({
        id: 'out-ack-404',
        tipo: 'ACK_NOTIFICACION',
        url: '/api/terreno/notificaciones/notif-404/estado',
        metodo: 'PATCH',
        timestamp: '2026-11-23T18:06:00.000Z',
        intentos: 0,
        payload: { estado: 'RECIBIDA', misionId: 'mis-notif-2' },
      });
      p409 = await ejecutor({
        id: 'out-ack-409',
        tipo: 'ACK_NOTIFICACION',
        url: '/api/terreno/notificaciones/notif-409/estado',
        metodo: 'PATCH',
        timestamp: '2026-11-23T18:07:00.000Z',
        intentos: 0,
        payload: { estado: 'LEIDA', misionId: 'mis-notif-3' },
      });
      return { total: 3, exitosas: 3, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(p200).toBe(true);
    expect(p404).toBe(true);
    expect(p409).toBe(true);
    expect(offlineQueue.guardarNotificacionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: 'notif-200',
        misionId: 'mis-notif-1',
        estado: 'LEIDA',
      })
    );
    expect(offlineQueue.guardarNotificacionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: 'notif-404',
        misionId: 'mis-notif-2',
        estado: 'RECIBIDA',
      })
    );
    expect(offlineQueue.guardarNotificacionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: 'notif-409',
        misionId: 'mis-notif-3',
        estado: 'LEIDA',
      })
    );

    vi.unstubAllGlobals();
  });

  it('drena acción ACEPTAR_MISION de cuadrilla actualizando fechaInicio, estadoCuadrilla y estadoIncidente desde la respuesta', async () => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    vi.mocked(offlineQueue.contarAccionesPendientes).mockResolvedValue(0);
    vi.mocked(offlineQueue.obtenerMisionLocalPorId).mockResolvedValue({
      id: '70000000-0000-4000-8000-000000000001',
      incidenteId: '30000000-0000-4000-8000-000000000001',
      codigoIncidente: 'INC-2026-0001',
      tipologia: 'Árbol caído',
      direccion: 'Av. Ramón Picarte 1100',
      prioridad: 'ALTA',
      estado: 'EN_CURSO',
      fechaDespacho: '2026-11-22T13:30:00.000Z',
      fechaInicio: '2026-11-22T13:45:00.000Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        tipoMision: 'ATENCION_CUADRILLA',
        estadoCuadrilla: 'EN_MISION',
        estadoIncidente: 'EN_ATENCION',
      },
      actualizadoEn: '2026-11-22T13:45:00.000Z',
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      clone: () => ({
        json: async () => ({
          data: {
            mision: { fechaInicio: '2026-11-22T14:00:00.000Z' },
            cuadrilla: { estado: 'EN_MISION' },
            patrulla: null,
            incidente: { estado: 'EN_ATENCION' },
            hito: { descripcion: 'Asignación Aceptada por Cuadrilla' },
          },
        }),
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    let procesada = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada = await ejecutor({
        id: 'out-acc-1',
        tipo: 'ACEPTAR_MISION',
        url: '/api/misiones/70000000-0000-4000-8000-000000000001/aceptar',
        metodo: 'POST',
        timestamp: '2026-11-22T13:45:00.000Z',
        intentos: 0,
        payload: { latitud: -39.819588, longitud: -73.245209 },
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(procesada).toBe(true);
    expect(offlineQueue.guardarMisionLocal).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '70000000-0000-4000-8000-000000000001',
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-22T14:00:00.000Z',
        sincronizacionPendiente: false,
        datosAdicionales: expect.objectContaining({
          estadoCuadrilla: 'EN_MISION',
          estadoIncidente: 'EN_ATENCION',
          hitoAceptacion: 'Asignación Aceptada por Cuadrilla',
        }),
      })
    );

    vi.unstubAllGlobals();
  });

  it('sincroniza desde outbox offline preservando familias[].integrantes en AJUSTAR_PRIORIDAD (BUG-H46-PWA-04)', async () => {
    const integrantesPayload = [
      { id: 'int-1', sexo: 'H', edad: 34 },
      { id: 'int-2', sexo: 'M', edad: 8 },
    ];
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'OK', data: { prioridad: 'ALTA' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    let procesada = false;
    vi.mocked(offlineQueue.sincronizarColaOutbox).mockImplementation(async (ejecutor) => {
      procesada = await ejecutor({
        id: 'acc-prio-h46',
        tipo: 'AJUSTAR_PRIORIDAD',
        url: '/api/incidentes/inc-h46/prioridad',
        metodo: 'PATCH',
        timestamp: '2026-12-15T10:00:00.000Z',
        intentos: 0,
        payload: {
          incidenteId: 'inc-h46',
          prioridadAsignada: 'ALTA',
          familias: [
            {
              id: 'fam-1',
              nucleoFamiliarTotal: 2,
              cantidadNinos: 1,
              cantidadAdultosMayores: 0,
              personasDiscapacitadas: 0,
              personasElectrodependientes: 0,
              mascotasAfectadas: 0,
              nivelCompromisoVivienda: 'MODERADO',
              integrantes: integrantesPayload,
            },
          ],
        },
      });
      return { total: 1, exitosas: 1, fallidas: 0 };
    });

    const { result } = renderHook(() => useConnectivity());

    await act(async () => {
      await result.current.sincronizar();
    });

    expect(procesada).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const bodyEnviado = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(bodyEnviado.familias?.[0]?.integrantes).toEqual(integrantesPayload);

    vi.unstubAllGlobals();
  });

});
