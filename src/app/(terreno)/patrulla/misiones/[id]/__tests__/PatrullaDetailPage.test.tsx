import React, { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import PatrullaMisionDetailPage from '../page';
import * as AuthContextModule from '@/context/AuthContext';
import * as misionesService from '@/services/misionesService';
import * as useConnectivityModule from '@/hooks/useConnectivity';
import type { MisionLocal } from '@/types/offline';

vi.mock('@/context/AuthContext');
vi.mock('@/services/misionesService');
vi.mock('@/hooks/useConnectivity');
vi.mock('@/components/maps/MapaModal', () => ({
  MapaModal: () => <div data-testid="mapa-modal-mock" />,
}));

const renderPage = async (params: { id: string }) => {
  await act(async () => {
    render(
      <Suspense fallback={<div>Cargando...</div>}>
        <PatrullaMisionDetailPage params={Promise.resolve(params)} />
      </Suspense>
    );
  });
};

const misionDespachadaMock: MisionLocal = {
  id: '60000000-0000-4000-8000-000000000001',
  incidenteId: 'a0000000-0000-4000-8000-000000000001',
  codigoIncidente: 'INC-2026-0001',
  tipologia: 'Caída de árbol',
  direccion: 'Av. Ramón Picarte 1200, Valdivia',
  coordenadas: { lat: -39.819588, lng: -73.245209 },
  prioridad: 'ALTA',
  estado: 'DESPACHADA',
  fechaDespacho: '2026-11-01T20:30:00.000Z',
  datosAdicionales: {
    trabajo: 'Evaluar caída de árbol sobre calzada',
  },
  actualizadoEn: '2026-11-01T20:30:00.000Z',
};

function configurarAuthMock(opciones?: {
  unidadActiva?: boolean;
  permisoVerificar?: boolean;
  tieneUnidadAsignada?: boolean;
  estadoAsignacion?: 'ACTIVA' | 'DESACTIVADA' | 'SIN_ASIGNACION';
}) {
  const tieneUnidadAsignada = opciones?.tieneUnidadAsignada ?? true;
  const unidadActiva = tieneUnidadAsignada ? (opciones?.unidadActiva ?? true) : false;
  const permisoVerificar = opciones?.permisoVerificar ?? true;
  const estadoAsignacion =
    opciones?.estadoAsignacion ??
    (!tieneUnidadAsignada ? 'SIN_ASIGNACION' : unidadActiva ? 'ACTIVA' : 'DESACTIVADA');

  vi.mocked(AuthContextModule.useAuth).mockReturnValue({
    usuario: {
      id: '00000000-0000-4000-8000-000000000004',
      rut: '12.345.678-5',
      nombre: 'Patrullero Líder',
      email: 'patrulla@valdivia.cl',
      rolId: 'rol-patrulla',
      rolNombre: 'Patrulla Verificadora',
      rolCodigo: 'PATRULLA_VERIFICADORA',
      rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
      cuadranteId: 'del-1',
      cuadranteNombre: 'Valdivia Norte',
      permisos: permisoVerificar ? ['misiones:terreno:verificar'] : [],
      unidadNombre: tieneUnidadAsignada ? 'Patrulla Rápida Costa-1' : null,
      unidadId: tieneUnidadAsignada ? 'f1000000-0000-4000-8000-000000000050' : null,
      unidadActiva,
    },
    token: 'jwt-mock-token',
    cargando: false,
    autenticado: true,
    esPatrulla: true,
    esCuadrilla: false,
    unidadActiva,
    tieneUnidadAsignada,
    estadoAsignacion,
    actualizarUnidadAsignada: vi.fn(),
    tienePermiso: vi
      .fn()
      .mockImplementation((permiso: string) =>
        permisoVerificar && permiso === 'misiones:terreno:verificar'
      ),
    tieneAlgunPermiso: vi.fn().mockReturnValue(permisoVerificar),
    login: vi.fn(),
    logout: vi.fn(),
    recargarSesion: vi.fn(),
  });
}

describe('PatrullaMisionDetailPage — Confirmar y aceptar misión asignada (HU-36)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useConnectivityModule.useConnectivity).mockReturnValue({
      online: true,
      sincronizando: false,
      pendientes: 0,
      status: 'connected',
      sincronizar: vi.fn(),
      actualizarPendientes: vi.fn().mockResolvedValue(undefined),
    });
  });

  it('presenta el botón prominente "Aceptar Misión" cuando el estado es DESPACHADA y tiene el permiso misiones:terreno:verificar', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachadaMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    const botonAceptar = screen.getByRole('button', { name: /aceptar misi[oó]n/i });
    expect(botonAceptar).toBeInTheDocument();
    expect(
      screen.queryByTestId('formularios-reporte-tecnico')
    ).not.toBeInTheDocument();
  });

  it('oculta el botón "Aceptar Misión" si el usuario no cuenta con el permiso misiones:terreno:verificar', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: false });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachadaMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('button', { name: /aceptar misi[oó]n/i })
    ).not.toBeInTheDocument();
  });

  it('al presionar "Aceptar Misión", invoca aceptarMisionPatrulla y cambia la vista a "En Trayecto / Evaluación" habilitando los formularios técnicos', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachadaMock);

    const misionEnCurso: MisionLocal = {
      ...misionDespachadaMock,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-01T21:00:00.000Z',
      sincronizacionPendiente: false,
      datosAdicionales: {
        ...misionDespachadaMock.datosAdicionales,
        estadoPatrulla: 'EN_VERIFICACION',
        estadoIncidente: 'VERIFICANDO',
      },
      actualizadoEn: '2026-11-01T21:00:00.000Z',
    };

    vi.mocked(misionesService.aceptarMisionPatrulla).mockResolvedValue({
      mision: misionEnCurso,
      enColaOffline: false,
      mensaje:
        'Misión aceptada exitosamente. La patrulla se encuentra en trayecto para iniciar la evaluación.',
    });

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    const botonAceptar = await screen.findByRole('button', {
      name: /aceptar misi[oó]n/i,
    });

    await act(async () => {
      fireEvent.click(botonAceptar);
    });

    expect(misionesService.aceptarMisionPatrulla).toHaveBeenCalledWith(
      misionDespachadaMock.id,
      expect.objectContaining({ misionActual: misionDespachadaMock })
    );

    // El botón Aceptar Misión desaparece y se habilita la vista En Trayecto / Evaluación
    expect(
      screen.queryByRole('button', { name: /aceptar misi[oó]n/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /en trayecto \/ evaluaci[oó]n/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('formularios-reporte-tecnico')).toBeInTheDocument();
    expect(screen.getByText('En verificación')).toBeInTheDocument();
    expect(screen.getByText('Verificando')).toBeInTheDocument();
  });

  it('soporta aceptación optimista en modo offline y actualiza el estado al sincronizar la cola diferida', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });
    vi.mocked(useConnectivityModule.useConnectivity).mockReturnValue({
      online: false,
      sincronizando: false,
      pendientes: 1,
      status: 'offline',
      sincronizar: vi.fn(),
      actualizarPendientes: vi.fn().mockResolvedValue(undefined),
    });

    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValueOnce(
      misionDespachadaMock
    );

    const misionOptimistaOffline: MisionLocal = {
      ...misionDespachadaMock,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-01T21:02:00.000Z',
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-01T21:02:00.000Z',
    };

    vi.mocked(misionesService.aceptarMisionPatrulla).mockResolvedValueOnce({
      mision: misionOptimistaOffline,
      enColaOffline: true,
      mensaje:
        'Sin conexión: Misión aceptada localmente y guardada en cola para sincronizar al recuperar señal.',
    });

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    const botonAceptar = await screen.findByRole('button', {
      name: /aceptar misi[oó]n/i,
    });

    await act(async () => {
      fireEvent.click(botonAceptar);
    });

    expect(
      screen.getByRole('heading', { name: /en trayecto \/ evaluaci[oó]n/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/pendiente de sincronizar/i)).toBeInTheDocument();
    expect(screen.getByTestId('formularios-reporte-tecnico')).toBeInTheDocument();

    // Simular recuperación de red y sincronización diferida de la cola outbox
    const misionSincronizada: MisionLocal = {
      ...misionOptimistaOffline,
      sincronizacionPendiente: false,
    };
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValueOnce(
      misionSincronizada
    );

    await act(async () => {
      window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'));
    });

    await waitFor(() => {
      expect(
        screen.queryByText(/pendiente de sincronizar/i)
      ).not.toBeInTheDocument();
    });
  });

  it('muestra estado de misión no encontrada cuando obtenerDetalleMision retorna null (sin fabricar datos ficticios)', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(null);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: 'uuid-inexistente-9999' })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/misi[oó]n no encontrada/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/av\. alemania 600/i)).not.toBeInTheDocument();
  });

  it('muestra banner de unidad inactiva y bloquea controles operativos cuando la patrulla está DESACTIVADA', async () => {
    configurarAuthMock({ unidadActiva: false, estadoAsignacion: 'DESACTIVADA' });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachadaMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Patrulla Desactivada/i)).toBeInTheDocument();
    });

    // Debe mostrar la advertencia de modo solo lectura
    expect(
      screen.getByText(/Esta unidad ha sido retirada del servicio activo/i)
    ).toBeInTheDocument();

    // No debe mostrar botón de aceptar misión
    expect(
      screen.queryByRole('button', { name: /aceptar misi[oó]n/i })
    ).not.toBeInTheDocument();
  });

  it('muestra banner sin patrulla asignada cuando estadoAsignacion es SIN_ASIGNACION', async () => {
    configurarAuthMock({ tieneUnidadAsignada: false, estadoAsignacion: 'SIN_ASIGNACION' });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachadaMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionDespachadaMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText(/Sin Patrulla Asignada/i)).toBeInTheDocument();
    });

    // No debe mostrar botón de aceptar misión
    expect(
      screen.queryByRole('button', { name: /aceptar misi[oó]n/i })
    ).not.toBeInTheDocument();
  });

  it('acepta una misión de RECUPERACION mostrando texto de recuperación y vista En Trayecto / Recuperación', async () => {
    configurarAuthMock();
    const misionRecupDespachada = {
      ...misionDespachadaMock,
      id: 'mis-rec-detail-1',
      incidenteId: '',
      tipoMision: 'RECUPERACION',
      codigoIncidente: 'MIS-REC-001',
      tipologia: 'Recuperación / Entrega de ayudas',
    };

    const misionRecupEnCurso = {
      ...misionRecupDespachada,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-21T00:10:00.000Z',
      datosAdicionales: {
        estadoPatrulla: 'EN_RECUPERACION',
      },
    };

    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionRecupDespachada);
    vi.mocked(misionesService.aceptarMisionPatrulla).mockResolvedValueOnce({
      mision: misionRecupEnCurso,
      enColaOffline: false,
      mensaje: 'Misión de recuperación aceptada exitosamente.',
    });

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionRecupDespachada.id })}
          />
        </Suspense>
      );
    });

    expect(
      await screen.findByText(/ha tomado conocimiento del operativo de recuperación/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /aceptar misi[oó]n/i }));

    expect(
      await screen.findByText('En Trayecto / Recuperación')
    ).toBeInTheDocument();
    expect(screen.getAllByText('En recuperación').length).toBeGreaterThanOrEqual(1);
  });

  it('activa telemetría GPS ("GPS activo") en misión EN_CURSO y muestra aviso no bloqueante ante permiso denegado (HU-70)', async () => {
    const originalGeolocation = navigator.geolocation;
    const mockGetCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>((success) => {
      success({
        coords: {
          latitude: -39.8142,
          longitude: -73.2459,
          heading: 120,
          accuracy: 8,
          speed: 5,
          altitude: null,
          altitudeAccuracy: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: mockGetCurrentPosition,
        watchPosition: vi.fn(),
        clearWatch: vi.fn(),
      },
      writable: true,
      configurable: true,
    });

    try {
      configurarAuthMock({ unidadActiva: true, permisoVerificar: true });
      vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue({
        ...misionDespachadaMock,
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-01T21:00:00.000Z',
      });

      const { unmount } = await act(async () =>
        render(
          <Suspense fallback={<div>Cargando...</div>}>
            <PatrullaMisionDetailPage
              params={Promise.resolve({ id: misionDespachadaMock.id })}
            />
          </Suspense>
        )
      );

      await waitFor(() => {
        expect(screen.getByText('GPS activo')).toBeInTheDocument();
      });
      unmount();

      // Caso permiso denegado: banner no bloqueante y formularios siguen habilitados
      mockGetCurrentPosition.mockImplementationOnce((_, error) => {
        error?.({
          code: 1,
          message: 'User denied Geolocation',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        });
      });

      await act(async () => {
        render(
          <Suspense fallback={<div>Cargando...</div>}>
            <PatrullaMisionDetailPage
              params={Promise.resolve({ id: misionDespachadaMock.id })}
            />
          </Suspense>
        );
      });

      await waitFor(() => {
        expect(screen.getByText('Ubicación GPS no autorizada')).toBeInTheDocument();
      });
      expect(screen.getByTestId('formularios-reporte-tecnico')).toBeInTheDocument();
    } finally {
      if (originalGeolocation === undefined) {
        delete (navigator as unknown as { geolocation?: Geolocation }).geolocation;
      } else {
        Object.defineProperty(navigator, 'geolocation', {
          value: originalGeolocation,
          writable: true,
          configurable: true,
        });
      }
    }
  });
});




describe('PatrullaMisionDetailPage (H69 — Rechazo Motivado de Misión)', () => {
  const misionDespachada: MisionLocal = {
    id: 'mis-desp-1',
    incidenteId: 'inc-100',
    codigoIncidente: 'INC-2026-00100',
    tipologia: 'Caída de árbol en tendido',
    direccion: 'Av. Ramón Picarte 1520, Valdivia',
    prioridad: 'ALTA',
    estado: 'DESPACHADA',
    fechaDespacho: '2026-11-03T18:00:00Z',
    actualizadoEn: '2026-11-03T18:00:00Z',
    datosAdicionales: {
      trabajo: 'Verificar afectación de cables de media tensión.',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useConnectivityModule.useConnectivity).mockReturnValue({
      online: true,
      sincronizando: false,
      pendientes: 0,
      status: 'connected',
      sincronizar: vi.fn(),
      actualizarPendientes: vi.fn().mockResolvedValue(undefined),
    });
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionDespachada);
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-1',
        rut: '12.345.678-5',
        nombre: 'Mario Patrullero',
        email: 'mpatrullero@valdivia.cl',
        rolId: 'r-pat-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Valdivia Sur',
        permisos: ['misiones:terreno:verificar'],
        unidadNombre: 'Patrulla Móvil 01',
        unidadActiva: true,
      },
      token: 'mock-token',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockImplementation((p: string) => p === 'misiones:terreno:verificar'),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });
  });

  it('muestra el botón "Rechazar Misión" y el recuadro unificado de acciones de despacho cuando la misión está DESPACHADA', async () => {
    await renderPage({ id: 'mis-desp-1' });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-00100')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: /acciones de despacho/i })).toBeInTheDocument();
    expect(
      screen.getByText(/confirme la salida a terreno para evaluar o fundamente el rechazo/i)
    ).toBeInTheDocument();

    const botonRechazar = screen.getByRole('button', { name: /rechazar misión/i });
    expect(botonRechazar).toBeInTheDocument();
  });

  it('abre el modal de rechazo y permite rechazar motivadamente la misión con >= 5 caracteres', async () => {
    vi.mocked(misionesService.rechazarMision).mockResolvedValueOnce({
      exito: true,
      mensaje: 'Misión rechazada exitosamente.',
      mision: {
        id: 'mis-desp-1',
        codigo: 'INC-2026-00100',
        estado: 'RECHAZADA',
        justificacionRechazo: 'Desperfecto mecánico en radiador',
      },
    });

    await renderPage({ id: 'mis-desp-1' });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-00100')).toBeInTheDocument();
    });

    // Abrir modal
    const botonRechazar = screen.getByRole('button', { name: /rechazar misión/i });
    fireEvent.click(botonRechazar);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /rechazar misión de verificación/i })).toBeInTheDocument();

    // Ingresar motivo válido
    const textarea = screen.getByLabelText(/motivo del rechazo/i);
    fireEvent.change(textarea, { target: { value: 'Desperfecto mecánico en radiador' } });

    // Confirmar
    const botonConfirmar = screen.getByRole('button', { name: /confirmar rechazo/i });
    fireEvent.click(botonConfirmar);

    await waitFor(() => {
      expect(misionesService.rechazarMision).toHaveBeenCalledWith(
        'mis-desp-1',
        expect.objectContaining({
          justificacion_rechazo: 'Desperfecto mecánico en radiador',
        })
      );
    });

    // Verificar que se muestre el banner persistente de misión rechazada sin duplicar en aviso inline
    await waitFor(() => {
      expect(screen.getByText(/Misión Rechazada por Patrulla Verificadora/i)).toBeInTheDocument();
      expect(screen.getByText(/Desperfecto mecánico en radiador/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Misión rechazada exitosamente/i)).not.toBeInTheDocument();
  });

  it('no muestra el botón "Rechazar Misión" si la unidad está inactiva y muestra aviso de solo lectura', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-1',
        rut: '12.345.678-5',
        nombre: 'Mario Patrullero',
        email: 'mpatrullero@valdivia.cl',
        rolId: 'r-pat-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Valdivia Sur',
        permisos: [],
        unidadNombre: 'Patrulla Móvil 01',
        unidadActiva: false,
      },
      token: 'mock-token',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: false,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'DESACTIVADA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    await renderPage({ id: 'mis-desp-1' });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-00100')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /rechazar misión/i })).toBeNull();
    expect(screen.getAllByText(/solo lectura/i).length).toBeGreaterThanOrEqual(1);
  });

  it('muestra el banner descriptivo si la misión ya fue rechazada previamente', async () => {
    const misionRechazada: MisionLocal = {
      ...misionDespachada,
      estado: 'RECHAZADA',
      datosAdicionales: {
        justificacionRechazo: 'Vehículo en mantención programada',
      },
    };
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(misionRechazada);

    await renderPage({ id: 'mis-desp-1' });

    await waitFor(() => {
      expect(screen.getByText(/Misión Rechazada por Patrulla Verificadora/i)).toBeInTheDocument();
      expect(screen.getByText(/Vehículo en mantención programada/i)).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /rechazar misión/i })).toBeNull();
  });

  it('no muestra el botón "Rechazar Misión" si el usuario no tiene permiso misiones:terreno:verificar (RBAC)', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-1',
        rut: '12.345.678-5',
        nombre: 'Mario Patrullero',
        email: 'mpatrullero@valdivia.cl',
        rolId: 'r-pat-1',
        rolNombre: 'Patrulla Verificadora',
        rolCodigo: 'PATRULLA_VERIFICADORA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        cuadranteId: 'del-1',
        cuadranteNombre: 'Valdivia Sur',
        permisos: [],
        unidadNombre: 'Patrulla Móvil 01',
        unidadActiva: true,
      },
      token: 'mock-token',
      cargando: false,
      autenticado: true,
      esPatrulla: true,
      esCuadrilla: false,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn().mockReturnValue(false),
      tieneAlgunPermiso: vi.fn().mockReturnValue(false),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    await renderPage({ id: 'mis-desp-1' });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-00100')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: /rechazar misión/i })).toBeNull();
  });

  it('muestra la tarjeta de misión no encontrada cuando la misión no existe en local ni remoto', async () => {
    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(null);

    await renderPage({ id: 'mis-inexistente' });

    await waitFor(() => {
      expect(screen.getByText('Misión no encontrada')).toBeInTheDocument();
      expect(
        screen.getByText(/La misión solicitada no existe o no se encuentra asignada/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: /volver a la bandeja/i })).toBeInTheDocument();
  });

  it('muestra tarjeta preventiva y recursos en misión PREVENCION, acepta con estado EN_PREVENCION y excluye formularios H37/H38/H39 (HU-33 / §3.4)', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });

    const misionPrevencionMock: MisionLocal = {
      id: '60000000-0000-4000-8000-000000000033',
      incidenteId: '',
      codigoIncidente: 'MIS-PREV-033',
      tipoMision: 'PREVENCION',
      tipologia: 'Control preventivo sector Barrios Bajos',
      direccion: 'Pérez Rosales 880, Valdivia',
      coordenadas: { lat: -39.819, lng: -73.245 },
      prioridad: 'ALTA',
      estado: 'DESPACHADA',
      fechaDespacho: '2026-11-19T14:00:00.000Z',
      actualizadoEn: '2026-11-19T14:00:00.000Z',
      sincronizacionPendiente: false,
      datosAdicionales: {
        eventoPrevencion: {
          id: 'ev-33',
          codigo: 'EVP-2026-33',
          nombre: 'Operativo Preventivo Invierno',
          estado: 'EN_CURSO',
          prioridad: 'ALTA',
        },
        puntoCritico: {
          id: 'pc-33',
          codigo: 'PC-33',
          nombre: 'Colector Barrios Bajos',
          tipoRiesgo: 'Anegamiento',
        },
        recursosPrevencion: [
          {
            recursoId: 'rec-mb-1',
            nombre: 'Motobomba Honda',
            esIndividual: true,
            cantidadAsignada: 1,
            estadoRecurso: 'ASIGNADO',
            misionId: '60000000-0000-4000-8000-000000000033',
          },
        ],
      },
    };

    const misionPrevencionEnCurso: MisionLocal = {
      ...misionPrevencionMock,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-19T14:05:00.000Z',
      datosAdicionales: {
        ...misionPrevencionMock.datosAdicionales,
        estadoPatrulla: 'EN_PREVENCION',
        estadoIncidente: null,
      },
    };

    vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValue(
      misionPrevencionMock
    );
    vi.mocked(misionesService.aceptarMisionPatrulla).mockResolvedValue({
      mision: misionPrevencionEnCurso,
      enColaOffline: false,
      mensaje: 'Misión preventiva aceptada.',
    });

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <PatrullaMisionDetailPage
            params={Promise.resolve({ id: misionPrevencionMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId('prevencion-mision-card')).toBeInTheDocument();
    });

    expect(screen.getByText('MIS-PREV-033')).toBeInTheDocument();
    expect(screen.getAllByText('Prevención territorial').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Motobomba Honda')).toBeInTheDocument();
    expect(screen.getByText(/Confirmación de despliegue preventivo/i)).toBeInTheDocument();
    expect(
      screen.queryByTestId('formularios-reporte-tecnico')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /aceptar misi[oó]n/i }));

    await waitFor(() => {
      expect(screen.getByText('Operación Preventiva en Curso')).toBeInTheDocument();
    });

    expect(screen.getByText('En prevención')).toBeInTheDocument();
    expect(screen.getByTestId('nota-operacion-preventiva')).toBeInTheDocument();
    expect(
      screen.queryByTestId('formularios-reporte-tecnico')
    ).not.toBeInTheDocument();
  });

  it('muestra modo Solo lectura en misiones CANCELADA y RECHAZADA (BUG-H33-PWA-06)', async () => {
    configurarAuthMock({ unidadActiva: true, permisoVerificar: true });

    for (const estadoTerminal of ['CANCELADA', 'RECHAZADA'] as const) {
      vi.mocked(misionesService.obtenerDetalleMision).mockResolvedValueOnce({
        ...misionDespachadaMock,
        estado: estadoTerminal,
      });

      let unmountFn: () => void = () => {};
      await act(async () => {
        const { unmount } = render(
          <Suspense fallback={<div>Cargando...</div>}>
            <PatrullaMisionDetailPage
              params={Promise.resolve({ id: misionDespachadaMock.id })}
            />
          </Suspense>
        );
        unmountFn = unmount;
      });

      await waitFor(() => {
        expect(screen.getByText('Solo lectura')).toBeInTheDocument();
      });
      unmountFn();
    }
  });
});

