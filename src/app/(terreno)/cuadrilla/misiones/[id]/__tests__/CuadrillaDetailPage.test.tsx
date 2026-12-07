import React, { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import CuadrillaMisionDetailPage from '../page';
import { useAuth } from '@/context/AuthContext';
import { useConnectivity } from '@/hooks/useConnectivity';
import {
  obtenerDetalleMision,
  aceptarMision,
  rechazarMision,
  MisionServiceError,
} from '@/services/misionesService';
import {
  obtenerRecursosDisponiblesCuadrilla,
  obtenerReporteCierreCuadrillaMision,
} from '@/services/cierreCuadrillaService';
import { ToastProvider } from '@/components/ui/Toast';
import type { MisionLocal } from '@/types/offline';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/hooks/useConnectivity', () => ({
  useConnectivity: vi.fn(),
}));

vi.mock('@/services/misionesService', async () => {
  const actual = await vi.importActual<typeof import('@/services/misionesService')>(
    '@/services/misionesService'
  );
  return {
    MisionServiceError: actual.MisionServiceError,
    obtenerDetalleMision: vi.fn(),
    aceptarMision: vi.fn(),
    rechazarMision: vi.fn(),
  };
});

vi.mock('@/services/cierreCuadrillaService', () => ({
  cerrarMisionCuadrilla: vi.fn(),
  obtenerRecursosDisponiblesCuadrilla: vi.fn().mockResolvedValue([]),
  obtenerReporteCierreCuadrillaMision: vi.fn().mockReturnValue(null),
}));

vi.mock('@/components/maps/MapaModal', () => ({
  MapaModal: () => null,
}));

const actualizarPendientesMock = vi.fn().mockResolvedValue(0);

const misionCuadrillaEnCursoMock: MisionLocal = {
  id: '70000000-0000-4000-8000-000000000002',
  incidenteId: 'b0000000-0000-4000-8000-000000000002',
  codigoIncidente: 'INC-2026-0002',
  tipologia: 'Despeje de vía pública',
  direccion: 'Calle Esmeralda 450, Valdivia',
  coordenadas: { lat: -39.8142, lng: -73.2459 },
  prioridad: 'CRITICA',
  estado: 'EN_CURSO',
  fechaDespacho: '2026-11-02T10:00:00.000Z',
  datosAdicionales: {
    trabajo: 'Corte de troncos y despeje con motosierra',
  },
  actualizadoEn: '2026-11-02T10:00:00.000Z',
};

function configurarAuthCuadrillaMock(opciones?: {
  unidadActiva?: boolean;
  tieneUnidadAsignada?: boolean;
  estadoAsignacion?: 'ACTIVA' | 'DESACTIVADA' | 'SIN_ASIGNACION';
  esCuadrilla?: boolean;
}) {
  const tieneUnidadAsignada = opciones?.tieneUnidadAsignada ?? true;
  const unidadActiva = tieneUnidadAsignada ? (opciones?.unidadActiva ?? true) : false;
  const esCuadrilla = opciones?.esCuadrilla ?? true;
  const estadoAsignacion =
    opciones?.estadoAsignacion ??
    (!tieneUnidadAsignada ? 'SIN_ASIGNACION' : unidadActiva ? 'ACTIVA' : 'DESACTIVADA');

  vi.mocked(useAuth).mockReturnValue({
    usuario: {
      id: '00000000-0000-4000-8000-000000000005',
      rut: '13.456.789-0',
      nombre: 'Delegado Cuadrilla Líder',
      email: 'cuadrilla@valdivia.cl',
      rolId: 'rol-cuadrilla',
      rolNombre: esCuadrilla ? 'Delegado de Cuadrilla' : 'Patrulla Verificadora',
      rolCodigo: esCuadrilla ? 'DELEGADO_CUADRILLA' : 'PATRULLA_VERIFICADORA',
      delegacionId: 'del-2',
      delegacionNombre: 'Valdivia Sur',
      permisos: ['misiones:terreno:operar'],
      unidadNombre: tieneUnidadAsignada ? 'Cuadrilla Pesada Alfa' : null,
      unidadId: tieneUnidadAsignada ? 'c1000000-0000-4000-8000-000000000060' : null,
      unidadActiva,
    },
    token: 'jwt-cuadrilla-token',
    cargando: false,
    autenticado: true,
    esPatrulla: !esCuadrilla,
    esCuadrilla,
    unidadActiva,
    tieneUnidadAsignada,
    estadoAsignacion,
    tienePermiso: vi.fn().mockReturnValue(true),
    tieneAlgunPermiso: vi.fn().mockReturnValue(true),
    login: vi.fn(),
    logout: vi.fn(),
    recargarSesion: vi.fn(),
  });
}

function configurarConectividadMock() {
  vi.mocked(useConnectivity).mockReturnValue({
    status: 'synced',
    pendientes: 0,
    sincronizar: vi.fn(),
    actualizarPendientes: actualizarPendientesMock,
  } as never);
}

describe('CuadrillaDetailPage — Telemetría GPS en faena activa (HU-70)', () => {
  let mockGetCurrentPosition: ReturnType<typeof vi.fn>;
  let originalGeolocation: Geolocation | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    configurarConectividadMock();

    mockGetCurrentPosition = vi.fn((success) => {
      success({
        coords: {
          latitude: -39.8142,
          longitude: -73.2459,
          heading: 90,
          accuracy: 6.0,
          speed: 0,
        },
        timestamp: Date.now(),
      });
    });

    originalGeolocation = navigator.geolocation;
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: mockGetCurrentPosition,
        watchPosition: vi.fn(),
        clearWatch: vi.fn(),
      },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalGeolocation === undefined) {
      delete (navigator as unknown as { geolocation?: Geolocation }).geolocation;
    } else {
      Object.defineProperty(navigator, 'geolocation', {
        value: originalGeolocation,
        writable: true,
        configurable: true,
      });
    }
  });

  it('despliega el badge "GPS activo" cuando la cuadrilla tiene misión EN_CURSO y unidad activa', async () => {
    configurarAuthCuadrillaMock({ unidadActiva: true });
    vi.mocked(obtenerDetalleMision).mockResolvedValue(misionCuadrillaEnCursoMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <CuadrillaMisionDetailPage
            params={Promise.resolve({ id: misionCuadrillaEnCursoMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0002')).toBeInTheDocument();
    });

    expect(screen.getByText('GPS activo')).toBeInTheDocument();
    expect(mockGetCurrentPosition).toHaveBeenCalled();
  });

  it('no muestra "GPS activo" si la misión está FINALIZADA', async () => {
    configurarAuthCuadrillaMock({ unidadActiva: true });
    vi.mocked(obtenerDetalleMision).mockResolvedValue({
      ...misionCuadrillaEnCursoMock,
      estado: 'FINALIZADA',
    });

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <CuadrillaMisionDetailPage
            params={Promise.resolve({ id: misionCuadrillaEnCursoMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0002')).toBeInTheDocument();
    });

    expect(screen.queryByText('GPS activo')).not.toBeInTheDocument();
  });

  it('no activa telemetría de cuadrilla si el operador no posee rol DELEGADO_CUADRILLA (prevención de rol cruzado)', async () => {
    configurarAuthCuadrillaMock({ unidadActiva: true, esCuadrilla: false });
    vi.mocked(obtenerDetalleMision).mockResolvedValue(misionCuadrillaEnCursoMock);

    await act(async () => {
      render(
        <Suspense fallback={<div>Cargando...</div>}>
          <CuadrillaMisionDetailPage
            params={Promise.resolve({ id: misionCuadrillaEnCursoMock.id })}
          />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0002')).toBeInTheDocument();
    });

    expect(screen.queryByText('GPS activo')).not.toBeInTheDocument();
    expect(mockGetCurrentPosition).not.toHaveBeenCalled();
  });
});

const misionDespachada: MisionLocal = {
  id: '70000000-0000-4000-8000-000000000001',
  incidenteId: '30000000-0000-4000-8000-000000000001',
  codigoIncidente: 'INC-2026-0001',
  tipologia: 'Árbol caído en calzada',
  direccion: 'Av. Ramón Picarte 1100, Valdivia',
  coordenadas: { lat: -39.81422, lng: -73.24589 },
  prioridad: 'ALTA',
  estado: 'DESPACHADA',
  fechaDespacho: '2026-11-16T22:00:00.000Z',
  actualizadoEn: '2026-11-16T22:00:00.000Z',
};

describe('CuadrillaMisionDetailPage — Rechazo Motivado (H41)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(obtenerRecursosDisponiblesCuadrilla).mockResolvedValue([]);
    vi.mocked(obtenerReporteCierreCuadrillaMision).mockReturnValue(null);
    actualizarPendientesMock.mockResolvedValue(0);
    configurarConectividadMock();

    vi.mocked(useAuth).mockReturnValue({
      usuario: {
        id: 'd0000000-0000-4000-8000-000000000001',
        nombre: 'Juan Delegado',
        unidadId: '50000000-0000-4000-8000-000000000001',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
      },
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: (p: string) => p === 'misiones:terreno:ejecutar',
    } as never);

    vi.mocked(obtenerDetalleMision).mockResolvedValue(misionDespachada);
  });

  it('muestra el botón Rechazar Misión cuando la misión está DESPACHADA y el delegado tiene permiso', async () => {
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    const btnRechazar = screen.getByRole('button', { name: /Rechazar Misión/i });
    expect(btnRechazar).toBeInTheDocument();
  });

  it('oculta el botón Rechazar Misión si la misión no está en estado DESPACHADA o falta el permiso RBAC', async () => {
    vi.mocked(useAuth).mockReturnValue({
      usuario: { id: '1', nombre: 'Juan' },
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: () => false,
    } as never);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('button', { name: /Rechazar Misión/i })
    ).not.toBeInTheDocument();
  });

  it('despliega el modal, bloquea envío con < 5 caracteres y ejecuta rechazo válido con retorno seguro', async () => {
    vi.mocked(rechazarMision).mockResolvedValueOnce({
      exito: true,
      mensaje: 'Misión rechazada exitosamente.',
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <ToastProvider>
            <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
          </ToastProvider>
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Rechazar Misión/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Rechazar Misión/i }));

    expect(
      screen.getByText('Rechazar Asignación de Cuadrilla')
    ).toBeInTheDocument();

    const btnConfirmar = screen.getByRole('button', { name: /Confirmar Rechazo/i });
    expect(btnConfirmar).toBeDisabled();

    const textarea = screen.getByLabelText(/Motivo del Rechazo/i);
    fireEvent.change(textarea, { target: { value: 'abc' } });
    expect(btnConfirmar).toBeDisabled();

    fireEvent.change(textarea, {
      target: { value: 'Camión tolva presenta falla hidráulica en salida.' },
    });
    expect(btnConfirmar).not.toBeDisabled();

    fireEvent.click(btnConfirmar);

    await waitFor(() => {
      expect(rechazarMision).toHaveBeenCalledWith(misionDespachada.id, {
        justificacion_rechazo: 'Camión tolva presenta falla hidráulica en salida.',
        latitud: undefined,
        longitud: undefined,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Misión rechazada')).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('Misión rechazada exitosamente.');
      expect(actualizarPendientesMock).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith(
        '/cuadrilla/misiones?rechazo=ok&msg=Misi%C3%B3n+rechazada+exitosamente.'
      );
    });
  });

  it('muestra el módulo Evidencia Multimedia (H43) cuando la misión está EN_CURSO y el usuario tiene permiso reportes:crear', async () => {
    vi.mocked(useAuth).mockReturnValue({
      usuario: {
        id: 'd0000000-0000-4000-8000-000000000001',
        nombre: 'Juan Delegado',
        unidadId: '50000000-0000-4000-8000-000000000001',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
      },
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: (p: string) =>
        p === 'misiones:terreno:ejecutar' || p === 'reportes:crear',
    } as never);

    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      ...misionDespachada,
      estado: 'EN_CURSO',
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Evidencia Multimedia')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Tomar Foto/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Grabar Video/i })).toBeInTheDocument();
  });

  it('oculta los controles de carga de evidencia si la misión está DESPACHADA o falta permiso reportes:crear', async () => {
    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    expect(screen.queryByText('Evidencia Multimedia')).not.toBeInTheDocument();
  });

  it('oculta acciones si el estado no es DESPACHADA, si unidadActiva es false, esCuadrilla es false o SIN_ASIGNACION, y muestra justificación en RECHAZADA (BUG-H41-PWA-04)', async () => {
    // 1. Estado EN_CURSO
    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      ...misionDespachada,
      estado: 'EN_CURSO',
    });

    let unmount1!: () => void;
    await act(async () => {
      ({ unmount: unmount1 } = render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      ));
    });
    await waitFor(() => expect(screen.getByText('INC-2026-0001')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Rechazar Misión/i })).not.toBeInTheDocument();
    unmount1();

    // 2. Estado RECHAZADA con justificación
    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      ...misionDespachada,
      estado: 'RECHAZADA',
      datosAdicionales: { justificacionRechazo: 'Falla mecánica reportada previamente' },
    });

    let unmount2!: () => void;
    await act(async () => {
      ({ unmount: unmount2 } = render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      ));
    });
    await waitFor(() =>
      expect(screen.getByText('Falla mecánica reportada previamente')).toBeInTheDocument()
    );
    expect(screen.getByText(/Solo lectura/i)).toBeInTheDocument();
    unmount2();

    // 3. SIN_ASIGNACION y esCuadrilla false
    vi.mocked(useAuth).mockReturnValue({
      usuario: { id: 'u-1', nombre: 'Juan' },
      unidadActiva: false,
      tieneUnidadAsignada: false,
      estadoAsignacion: 'SIN_ASIGNACION',
      esCuadrilla: false,
      esPatrulla: false,
      tienePermiso: () => true,
    } as never);
    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce(misionDespachada);

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });
    await waitFor(() => expect(screen.getByText('INC-2026-0001')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Rechazar Misión/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Solo lectura/i)).toBeInTheDocument();
  });

  it('propaga errores HTTP 409/403 dentro del modal sin redirigir y captura coordenadas GPS cuando están disponibles (BUG-H41-PWA-04)', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition: vi.fn((ok) =>
          ok({ coords: { latitude: -39.8142, longitude: -73.2458 } })
        ),
      },
      configurable: true,
    });

    vi.mocked(rechazarMision).mockRejectedValueOnce(
      new Error('No está autorizado para rechazar esta misión.')
    );

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Rechazar Misión/i })).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: /Rechazar Misión/i }));
    fireEvent.change(screen.getByLabelText(/Motivo del Rechazo/i), {
      target: { value: 'Camión tolva con falla eléctrica' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Rechazo/i }));

    await waitFor(() => {
      expect(rechazarMision).toHaveBeenCalledWith(misionDespachada.id, {
        justificacion_rechazo: 'Camión tolva con falla eléctrica',
        latitud: -39.8142,
        longitud: -73.2458,
      });
      expect(screen.getByRole('alert')).toHaveTextContent(
        'No está autorizado para rechazar esta misión.'
      );
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('BUG-H43-PWA-03: deshabilita carga de evidencia cuando la misión no tiene incidenteId ni reporteTerrenoId válidos', async () => {
    vi.mocked(useAuth).mockReturnValue({
      usuario: { id: 'u-1', nombre: 'Juan' },
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: () => true,
    } as never);

    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      ...misionDespachada,
      incidenteId: '   ',
      estado: 'EN_CURSO',
      datosAdicionales: { reporteTerrenoId: '' },
    });

    await act(async () => {
      render(
        <Suspense fallback={null}>
          <CuadrillaMisionDetailPage params={Promise.resolve({ id: misionDespachada.id })} />
        </Suspense>
      );
    });

    await waitFor(() => expect(screen.getByText('INC-2026-0001')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Tomar Foto/i })).not.toBeInTheDocument();
  });
});

describe('CuadrillaMisionDetailPage — Aceptación de Asignación (H40)', () => {
  const actualizarPendientesMock = vi.fn().mockResolvedValue(0);

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useConnectivity).mockReturnValue({
      status: 'connected',
      pendientes: 0,
      sincronizar: vi.fn(),
      actualizarPendientes: actualizarPendientesMock,
    } as never);

    vi.mocked(useAuth).mockReturnValue({
      usuario: {
        id: 'd0000000-0000-4000-8000-000000000001',
        nombre: 'Juan Delegado',
        unidadId: '50000000-0000-4000-8000-000000000001',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
      },
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: (p: string) =>
        p === 'misiones:terreno:ejecutar' || p === 'reportes:crear',
    } as never);

    vi.mocked(obtenerDetalleMision).mockResolvedValue(misionDespachada);
  });

  it('muestra el botón principal "Aceptar Asignación" junto a "Rechazar Misión" cuando está DESPACHADA y tiene permiso misiones:terreno:ejecutar', async () => {
    render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /Aceptar Asignación/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Rechazar Misión/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('formularios-reporte-tecnico')
    ).not.toBeInTheDocument();
  });

  it('oculta "Aceptar Asignación" cuando falta permiso misiones:terreno:ejecutar o la cuadrilla está inactiva', async () => {
    vi.mocked(useAuth).mockReturnValue({
      usuario: {
        id: 'd0000000-0000-4000-8000-000000000001',
        nombre: 'Juan Delegado',
        unidadId: '50000000-0000-4000-8000-000000000001',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
      },
      unidadActiva: false,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'DESACTIVADA',
      esCuadrilla: true,
      esPatrulla: false,
      tienePermiso: (p: string) => p === 'misiones:terreno:ejecutar',
    } as never);

    render(
      <CuadrillaMisionDetailPage
        params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('INC-2026-0001')).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('button', { name: /Aceptar Asignación/i })
    ).not.toBeInTheDocument();
  });

  it('al presionar "Aceptar Asignación" online transiciona a Faena en Curso, emite toast de éxito y habilita reportes y evidencia', async () => {
    const misionEnCurso = {
      ...misionDespachada,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-22T14:00:00.000Z',
      sincronizacionPendiente: false,
      datosAdicionales: {
        estadoCuadrilla: 'EN_MISION',
        estadoIncidente: 'EN_ATENCION',
        hitoAceptacion: 'Asignación Aceptada por Cuadrilla',
      },
      actualizadoEn: '2026-11-22T14:00:00.000Z',
    };

    vi.mocked(aceptarMision).mockResolvedValueOnce({
      mision: misionEnCurso,
      enColaOffline: false,
      mensaje:
        'Asignación de misión aceptada exitosamente. La cuadrilla inicia el desplazamiento y asume la atención del incidente.',
    });

    render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    const btnAceptar = await screen.findByRole('button', {
      name: /Aceptar Asignación/i,
    });
    fireEvent.click(btnAceptar);

    await waitFor(() => {
      expect(aceptarMision).toHaveBeenCalledWith(misionDespachada.id, {
        misionActual: misionDespachada,
        tipoUnidad: 'cuadrilla',
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Asignación aceptada')).toBeInTheDocument();
      expect(screen.getByText('Faena en Curso')).toBeInTheDocument();
    });

    expect(screen.getByText('Inicio de trayecto')).toBeInTheDocument();
    expect(screen.getAllByText('En curso').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('En misión')).toBeInTheDocument();
    expect(screen.getByText('En atención')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Aceptar Asignación/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Rechazar Misión/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('formularios-reporte-tecnico')
    ).toBeInTheDocument();
    expect(screen.getByText('Evidencia Multimedia')).toBeInTheDocument();
    expect(actualizarPendientesMock).toHaveBeenCalled();
  });

  it('soporta aceptación offline mostrando toast de advertencia y limpia el estado pendiente al sincronizar outbox', async () => {
    vi.mocked(useConnectivity).mockReturnValue({
      status: 'offline',
      pendientes: 1,
      sincronizar: vi.fn(),
      actualizarPendientes: actualizarPendientesMock,
    } as never);

    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce(misionDespachada);

    const misionOptimista = {
      ...misionDespachada,
      estado: 'EN_CURSO',
      fechaInicio: '2026-11-22T14:02:00.000Z',
      sincronizacionPendiente: true,
      actualizadoEn: '2026-11-22T14:02:00.000Z',
    };

    vi.mocked(aceptarMision).mockResolvedValueOnce({
      mision: misionOptimista,
      enColaOffline: true,
      mensaje:
        'Sin conexión: Asignación aceptada localmente y guardada en cola para sincronizar al recuperar señal.',
    });

    render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    const btnAceptar = await screen.findByRole('button', {
      name: /Aceptar Asignación/i,
    });
    fireEvent.click(btnAceptar);

    await waitFor(() => {
      expect(screen.getByText('Guardado sin conexión')).toBeInTheDocument();
      expect(screen.getByText('Faena en Curso')).toBeInTheDocument();
    });

    expect(screen.getByText(/Pendiente de sincronizar/i)).toBeInTheDocument();

    vi.mocked(obtenerDetalleMision).mockResolvedValueOnce({
      ...misionOptimista,
      sincronizacionPendiente: false,
    });

    window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'));

    await waitFor(() => {
      expect(
        screen.queryByText(/Pendiente de sincronizar/i)
      ).not.toBeInTheDocument();
    });
  });

  it('emite toast informativo ante respuesta idempotente 409 EN_CURSO', async () => {
    vi.mocked(aceptarMision).mockResolvedValueOnce({
      mision: {
        ...misionDespachada,
        estado: 'EN_CURSO',
        fechaInicio: '2026-11-22T14:00:00.000Z',
        sincronizacionPendiente: false,
      },
      enColaOffline: false,
      yaAceptadaPreviamente: true,
      mensaje: 'La asignación ya se encuentra en curso (Faena en Curso).',
    });

    render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    const btnAceptar = await screen.findByRole('button', {
      name: /Aceptar Asignación/i,
    });
    fireEvent.click(btnAceptar);

    await waitFor(() => {
      expect(screen.getByText('Misión ya en curso')).toBeInTheDocument();
      expect(screen.getByText('Faena en Curso')).toBeInTheDocument();
    });
  });

  it('muestra alerta de error y toast sin transicionar cuando el backend rechaza la aceptación (403/409)', async () => {
    vi.mocked(aceptarMision).mockRejectedValueOnce(
      new MisionServiceError(
        403,
        'No cuenta con permisos para aceptar esta misión.'
      )
    );

    const { container } = render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: misionDespachada.id } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    const btnAceptar = await screen.findByRole('button', {
      name: /Aceptar Asignación/i,
    });
    fireEvent.click(btnAceptar);

    await waitFor(() => {
      expect(
        screen.getByText('No se pudo aceptar la asignación')
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /Aceptar Asignación/i })
    ).toBeInTheDocument();
    expect(screen.queryByText('Faena en Curso')).not.toBeInTheDocument();

    const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
    expect(emojiRegex.test(container.textContent || '')).toBe(false);
  });

  it('BUG-H40-PWA-03: recarga detalle real en UI cuando aceptarMision lanza MisionServiceError 409 terminal', async () => {
    vi.mocked(obtenerDetalleMision)
      .mockResolvedValueOnce({
        id: '70000000-0000-4000-8000-000000000001',
        incidenteId: '30000000-0000-4000-8000-000000000001',
        codigoIncidente: 'INC-2026-0001',
        tipologia: 'Árbol caído',
        direccion: 'Av. Ramón Picarte 1100',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-22T13:30:00Z',
        fechaInicio: null,
        sincronizacionPendiente: false,
        datosAdicionales: {
          titulo: 'Atención táctica',
          tipoMision: 'ATENCION_CUADRILLA',
        },
        actualizadoEn: '2026-11-22T13:30:00Z',
      })
      .mockResolvedValueOnce({
        id: '70000000-0000-4000-8000-000000000001',
        incidenteId: '30000000-0000-4000-8000-000000000001',
        codigoIncidente: 'INC-2026-0001',
        tipologia: 'Árbol caído',
        direccion: 'Av. Ramón Picarte 1100',
        prioridad: 'ALTA',
        estado: 'CANCELADA',
        fechaDespacho: '2026-11-22T13:30:00Z',
        fechaInicio: null,
        sincronizacionPendiente: false,
        datosAdicionales: {
          titulo: 'Atención táctica',
          tipoMision: 'ATENCION_CUADRILLA',
        },
        actualizadoEn: '2026-11-22T14:05:00Z',
      });

    vi.mocked(aceptarMision).mockRejectedValueOnce(
      new MisionServiceError(
        409,
        'La misión fue cancelada previamente.'
      )
    );

    render(
      <ToastProvider>
        <CuadrillaMisionDetailPage
          params={{ id: '70000000-0000-4000-8000-000000000001' } as unknown as Promise<{ id: string }>}
        />
      </ToastProvider>
    );

    const btnAceptar = await screen.findByRole('button', {
      name: /Aceptar Asignación/i,
    });
    fireEvent.click(btnAceptar);

    await waitFor(() => {
      expect(obtenerDetalleMision).toHaveBeenCalledTimes(2);
    });

    expect(
      screen.queryByRole('button', { name: /Aceptar Asignación/i })
    ).not.toBeInTheDocument();
  });
});
