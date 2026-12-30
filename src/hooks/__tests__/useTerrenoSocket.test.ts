import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { io } from 'socket.io-client';
import { useTerrenoSocket } from '../useTerrenoSocket';
import * as AuthContextModule from '@/context/AuthContext';

type EventHandler = (...args: unknown[]) => void;

interface MockSocketInstance {
  on: ReturnType<typeof vi.fn>;
  off: ReturnType<typeof vi.fn>;
  emit: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  trigger: (event: string, payload?: unknown) => void;
}

const handlers: Record<string, EventHandler[]> = {};

const createMockSocket = (): MockSocketInstance => {
  Object.keys(handlers).forEach((key) => {
    delete handlers[key];
  });

  return {
    on: vi.fn((event: string, cb: EventHandler) => {
      if (!handlers[event]) {
        handlers[event] = [];
      }
      handlers[event].push(cb);
    }),
    off: vi.fn((event: string, cb: EventHandler) => {
      if (handlers[event]) {
        handlers[event] = handlers[event].filter((item) => item !== cb);
      }
    }),
    emit: vi.fn(),
    disconnect: vi.fn(),
    trigger: (event: string, payload?: unknown) => {
      (handlers[event] ?? []).forEach((cb) => cb(payload));
    },
  };
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(),
}));

vi.mock('@/context/AuthContext');

describe('useTerrenoSocket hook (H85)', () => {
  let mockSocket: MockSocketInstance;
  let recargarSesionMock: ReturnType<typeof vi.fn<() => Promise<void>>>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket = createMockSocket();
    recargarSesionMock = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    vi.mocked(io).mockReturnValue(mockSocket as unknown as ReturnType<typeof io>);
  });

  it('no abre conexión Socket.io cuando falta token o unidadId', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-sin-unidad',
        rut: '11.111.111-1',
        nombre: 'Operador Sin Unidad',
        email: 'operador@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: null,
        cuadranteNombre: null,
        permisos: [],
        unidadId: null,
        unidadNombre: null,
        unidadActiva: false,
      },
      token: 'jwt-valido',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: false,
      tieneUnidadAsignada: false,
      estadoAsignacion: 'SIN_ASIGNACION',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    renderHook(() => useTerrenoSocket());

    expect(io).not.toHaveBeenCalled();
  });

  it('HU-86: procesa incidente:actualizado envuelto y emite eventos de incidente resuelto', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-h86',
        rut: '12.345.678-9',
        nombre: 'Inspector Terreno',
        email: 'inspector@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Centro',
        permisos: [],
        unidadId: 'pat-h86',
        unidadNombre: 'Alfa-H86',
        unidadActiva: true,
      },
      token: 'jwt-patrulla',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const onIncidente = vi.fn();
    const onResuelto = vi.fn();
    window.addEventListener('sgrai:incidente-actualizado', onIncidente as EventListener);
    window.addEventListener('sgrai:incidente-resuelto', onResuelto as EventListener);

    renderHook(() => useTerrenoSocket());
    act(() => {
      mockSocket.trigger('incidente:actualizado', {
        evento: 'incidente:actualizado',
        datos: {
          id: 'inc-86',
          codigo: 'INC-2026-0086',
          nuevoEstado: 'RESUELTO',
          fechaCierre: '2026-12-01T17:25:00.000Z',
        },
        emitidoEn: '2026-12-01T17:25:00.050Z',
      });
    });

    expect(onIncidente).toHaveBeenCalledTimes(1);
    expect(onResuelto).toHaveBeenCalledTimes(1);
    const evento = onResuelto.mock.calls[0][0] as CustomEvent<{ nuevoEstado?: string }>;
    expect(evento.detail.nuevoEstado).toBe('RESUELTO');

    window.removeEventListener('sgrai:incidente-actualizado', onIncidente as EventListener);
    window.removeEventListener('sgrai:incidente-resuelto', onResuelto as EventListener);
  });

  it('HU-86: acepta incidente:actualizado en formato plano y no emite si el payload es inválido', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-h86',
        rut: '12.345.678-9',
        nombre: 'Inspector Terreno',
        email: 'inspector@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Centro',
        permisos: [],
        unidadId: 'pat-h86',
        unidadNombre: 'Alfa-H86',
        unidadActiva: true,
      },
      token: 'jwt-patrulla',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const onIncidente = vi.fn();
    window.addEventListener('sgrai:incidente-actualizado', onIncidente as EventListener);

    renderHook(() => useTerrenoSocket());
    act(() => {
      mockSocket.trigger('incidente:actualizado', {
        id: 'inc-86',
        codigo: 'INC-2026-0086',
        nuevoEstado: 'resuelto',
      });
      mockSocket.trigger('incidente:actualizado', null);
    });

    expect(onIncidente).toHaveBeenCalledTimes(1);
    const evento = onIncidente.mock.calls[0][0] as CustomEvent<{ nuevoEstado?: string }>;
    expect(evento.detail.nuevoEstado).toBe('RESUELTO');

    window.removeEventListener('sgrai:incidente-actualizado', onIncidente as EventListener);
  });

  it('suscribe a la sala de patrulla y recarga sesión ante patrulla:desactivada coincidente', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-1',
        rut: '12.345.678-9',
        nombre: 'Inspector Terreno',
        email: 'inspector@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Centro',
        permisos: [],
        unidadId: 'pat-123',
        unidadNombre: 'Alfa-1',
        unidadActiva: true,
      },
      token: 'jwt-patrulla',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const { unmount } = renderHook(() => useTerrenoSocket());

    expect(io).toHaveBeenCalledTimes(1);

    act(() => {
      mockSocket.trigger('connect');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith('join', 'patrulla:pat-123');
    expect(mockSocket.emit).toHaveBeenCalledWith('unirse', 'patrulla:pat-123');

    act(() => {
      mockSocket.trigger('patrulla:desactivada', { patrullaId: 'pat-otra' });
    });
    expect(recargarSesionMock).not.toHaveBeenCalled();

    act(() => {
      mockSocket.trigger('patrulla:desactivada', { patrullaId: 'pat-123' });
    });
    expect(recargarSesionMock).toHaveBeenCalledTimes(1);

    unmount();
    expect(mockSocket.off).toHaveBeenCalledWith('patrulla:desactivada', expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith('cuadrilla:desactivada', expect.any(Function));
    expect(mockSocket.emit).toHaveBeenCalledWith('leave', 'patrulla:pat-123');
    expect(mockSocket.emit).toHaveBeenCalledWith('salir', 'patrulla:pat-123');
    expect(mockSocket.disconnect).toHaveBeenCalledTimes(1);
  });

  it('suscribe a la sala de cuadrilla y procesa cuadrilla:desactivada con cuadrillaId o id', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-cuad-1',
        rut: '15.111.222-3',
        nombre: 'Delegado Cuadrilla',
        email: 'delegado@valdivia.cl',
        rolId: 'r-2',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-2',
        cuadranteNombre: 'Las Ánimas',
        permisos: [],
        unidadId: 'cuad-99',
        unidadNombre: 'Cuadrilla Sur',
        unidadActiva: true,
      },
      token: 'jwt-cuadrilla',
      cargando: false,
      autenticado: true,
      esPatrulla: false,
      esCuadrilla: true,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    renderHook(() => useTerrenoSocket());

    act(() => {
      mockSocket.trigger('connect');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith('join', 'cuadrilla:cuad-99');
    expect(mockSocket.emit).toHaveBeenCalledWith('unirse', 'cuadrilla:cuad-99');

    act(() => {
      mockSocket.trigger('cuadrilla:desactivada', { cuadrillaId: 'cuad-99' });
    });
    expect(recargarSesionMock).toHaveBeenCalledTimes(1);

    act(() => {
      mockSocket.trigger('cuadrilla:desactivada', { id: 'cuad-99' });
    });
    expect(recargarSesionMock).toHaveBeenCalledTimes(2);
  });

  it('suscribe a eventos de actualización de misión/incidente y dispara sgrai:mision-sincronizada', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-2',
        rut: '12.345.678-9',
        nombre: 'Personal 2',
        email: 'p2@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Centro',
        permisos: [],
        unidadId: 'pat-123',
        unidadNombre: 'Patrulla 1',
        unidadActiva: true,
      },
      token: 'jwt-patrulla',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const listener = vi.fn();
    window.addEventListener('sgrai:mision-sincronizada', listener);

    const { unmount } = renderHook(() => useTerrenoSocket());

    act(() => {
      mockSocket.trigger('mision:actualizada', { misionId: 'm-1' });
    });
    act(() => {
      mockSocket.trigger('incidente:actualizado', { id: 'inc-1' });
    });

    expect(listener).toHaveBeenCalledTimes(2);

    unmount();
    window.removeEventListener('sgrai:mision-sincronizada', listener);
    expect(mockSocket.off).toHaveBeenCalledWith('mision:actualizada', expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith('incidente:actualizado', expect.any(Function));
  });

  it('filtra mision:rechazada por cuadrillaId y despacha sgrai:mision-rechazada solo para la unidad activa (BUG-H41-PWA-04)', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-cuad-1',
        rut: '15.111.222-3',
        nombre: 'Delegado Cuadrilla',
        email: 'delegado@valdivia.cl',
        rolId: 'r-2',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-2',
        cuadranteNombre: 'Las Ánimas',
        permisos: ['misiones:terreno:ejecutar'],
        unidadId: 'cuad-99',
        unidadNombre: 'Cuadrilla Sur',
        unidadActiva: true,
      },
      token: 'jwt-cuadrilla',
      cargando: false,
      autenticado: true,
      esPatrulla: false,
      esCuadrilla: true,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const listenerSpy = vi.fn();
    window.addEventListener('sgrai:mision-rechazada', listenerSpy);

    renderHook(() => useTerrenoSocket());

    act(() => {
      mockSocket.trigger('mision:rechazada', { misionId: 'm-otra', cuadrillaId: 'cuad-otra' });
    });
    expect(listenerSpy).not.toHaveBeenCalled();

    act(() => {
      mockSocket.trigger('mision:rechazada', { misionId: 'm-mia', cuadrillaId: 'cuad-99' });
    });
    expect(listenerSpy).toHaveBeenCalledTimes(1);

    act(() => {
      mockSocket.trigger('mision:rechazada', { misionId: 'm-sin-unidad' });
    });
    expect(listenerSpy).toHaveBeenCalledTimes(2);

    window.removeEventListener('sgrai:mision-rechazada', listenerSpy);
  });

  it('despacha sgrai:mision-sincronizada al recibir recuperacion:actualizada y limpia listener al desmontar', () => {
    const listenerSpy = vi.fn();
    window.addEventListener('sgrai:mision-sincronizada', listenerSpy);

    const { unmount } = renderHook(() => useTerrenoSocket());

    act(() => {
      mockSocket.trigger('recuperacion:actualizada', {
        recuperacionId: 'rec-1',
        estado: 'COMPLETADA',
      });
    });

    expect(listenerSpy).toHaveBeenCalledTimes(1);

    unmount();
    expect(mockSocket.off).toHaveBeenCalledWith(
      'recuperacion:actualizada',
      expect.any(Function)
    );
    window.removeEventListener('sgrai:mision-sincronizada', listenerSpy);
  });

  it('suscribe a recurso:actualizado sin duplicar disparos de prevencion:actualizada y limpia listeners al desmontar (BUG-H33-PWA-03 y BUG-H33-PWA-06)', () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-3',
        rut: '12.345.678-9',
        nombre: 'Personal 3',
        email: 'p3@valdivia.cl',
        rolId: 'r-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Centro',
        permisos: [],
        unidadId: 'pat-123',
        unidadNombre: 'Patrulla 1',
        unidadActiva: true,
      },
      token: 'jwt-patrulla',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: recargarSesionMock,
    });

    const syncListener = vi.fn();
    const prevListener = vi.fn();
    window.addEventListener('sgrai:mision-sincronizada', syncListener);
    window.addEventListener('sgrai:prevencion-actualizada', prevListener);

    const { unmount } = renderHook(() => useTerrenoSocket());

    act(() => {
      mockSocket.trigger('prevencion:actualizada', {
        id: 'ev-1',
        patrulla: { id: 'pat-123', nombre: 'Patrulla 1', estado: 'EN_PREVENCION' },
      });
    });

    expect(prevListener).not.toHaveBeenCalled();
    expect(syncListener).not.toHaveBeenCalled();

    act(() => {
      mockSocket.trigger('recurso:actualizado', {
        id: 'rec-1',
        recursoId: 'rec-1',
        estado: 'BAJO_STOCK',
      });
    });

    expect(syncListener).toHaveBeenCalledTimes(1);

    unmount();
    window.removeEventListener('sgrai:mision-sincronizada', syncListener);
    window.removeEventListener('sgrai:prevencion-actualizada', prevListener);
    expect(mockSocket.off).toHaveBeenCalledWith(
      'recurso:actualizado',
      expect.any(Function)
    );
  });
});

