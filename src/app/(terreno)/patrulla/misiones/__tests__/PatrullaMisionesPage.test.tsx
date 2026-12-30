import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import PatrullaMisionesPage from '../page';
import * as AuthContextModule from '@/context/AuthContext';
import * as offlineQueue from '@/services/offlineQueue';
import * as misionesService from '@/services/misionesService';
import * as socketHook from '@/hooks/useMisionesSocket';

vi.mock('@/context/AuthContext');
vi.mock('@/services/offlineQueue');
vi.mock('@/services/misionesService');
vi.mock('@/hooks/useMisionesSocket');

describe('PatrullaMisionesPage — Modo Histórico y Filtro por Patrulla (H85 / BUG-H36-PWA-02 / BUG-H36-PWA-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(offlineQueue.obtenerMisionesLocales).mockResolvedValue([]);
    vi.mocked(offlineQueue.guardarMisionesLocales).mockResolvedValue();
    vi.mocked(misionesService.sincronizarMisiones).mockResolvedValue([]);
    vi.mocked(socketHook.useMisionesSocket).mockReturnValue({
      conectado: false,
      ultimaMisionAsignada: null,
      descartarUltimaMision: vi.fn(),
    });
  });

  it('muestra el banner de advertencia, el título de historial y el estado vacío real cuando no hay misiones históricas', async () => {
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
        unidadId: 'pat-02',
        unidadNombre: 'Patrulla Móvil 02',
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

    render(<PatrullaMisionesPage />);

    expect(screen.getByText(/Patrulla Desactivada — Patrulla Móvil 02/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /^historial$/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(misionesService.sincronizarMisiones).toHaveBeenCalledWith({
        patrullaId: 'pat-02',
      });
      expect(
        screen.getByText(/No se encontraron misiones históricas para esta patrulla\./i)
      ).toBeInTheDocument();
    });
  });

  it('muestra estado disponible real cuando la patrulla activa no tiene misiones asignadas (sin inyectar datos ficticios)', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-2',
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
        unidadId: 'pat-01',
        unidadNombre: 'Patrulla Costa-1',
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
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    render(<PatrullaMisionesPage />);

    await waitFor(() => {
      expect(misionesService.sincronizarMisiones).toHaveBeenCalledWith({
        patrullaId: 'pat-01',
      });
      expect(
        screen.getByText(/La patrulla se encuentra disponible para despacho\./i)
      ).toBeInTheDocument();
    });
  });

  it('muestra misiones de recuperación y refresca al recibir sgrai:mision-sincronizada (H75)', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-3',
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
        unidadId: 'pat-01',
        unidadNombre: 'Patrulla Costa-1',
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
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    vi.mocked(misionesService.sincronizarMisiones)
      .mockResolvedValueOnce([
        {
          id: 'mis-rec-1',
          incidenteId: '',
          codigoIncidente: 'MIS-REC-001',
          tipoMision: 'RECUPERACION',
          tipologia: 'Entrega de ayudas sector Las Ánimas',
          direccion: 'Av. España 450',
          prioridad: 'ALTA',
          estado: 'EN_CURSO',
          fechaDespacho: '2026-11-20T12:00:00Z',
          actualizadoEn: '2026-11-20T12:00:00Z',
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'mis-rec-1',
          incidenteId: '',
          codigoIncidente: 'MIS-REC-001',
          tipoMision: 'RECUPERACION',
          tipologia: 'Entrega de ayudas sector Las Ánimas',
          direccion: 'Av. España 450',
          prioridad: 'ALTA',
          estado: 'COMPLETADA',
          fechaDespacho: '2026-11-20T12:00:00Z',
          fechaCierre: '2026-11-20T15:00:00Z',
          actualizadoEn: '2026-11-20T15:00:00Z',
        },
      ]);

    render(<PatrullaMisionesPage />);

    await waitFor(() => {
      expect(screen.getByText('MIS-REC-001')).toBeInTheDocument();
      expect(screen.getByText('Recuperación operativa')).toBeInTheDocument();
      expect(screen.getAllByText('En curso').length).toBeGreaterThanOrEqual(2);
    });

    await act(async () => {
      window.dispatchEvent(new CustomEvent('sgrai:mision-sincronizada'));
    });

    await waitFor(() => {
      expect(screen.getByText('Finalizada')).toBeInTheDocument();
    });
  });

  it('no muestra el banner superior SinUnidadBanner cuando el funcionario no tiene patrulla asignada (SIN_ASIGNACION)', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-2',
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
        unidadNombre: null,
        unidadActiva: false,
      },
      token: 'mock-token',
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
      recargarSesion: vi.fn(),
    });

    render(<PatrullaMisionesPage />);

    expect(screen.queryByText(/Sin Patrulla Asignada/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /^misiones$/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(/El funcionario no posee una patrulla asignada\. Solicite su asignación en el Centro de Mando\./i)
      ).toBeInTheDocument();
    });
  });

  it('sincroniza misiones sin renderizar el banner obsoleto NuevaMisionBanner (H35)', async () => {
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
        unidadId: 'pat-1',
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
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    vi.mocked(misionesService.sincronizarMisiones).mockResolvedValue([
      {
        id: 'mis-101',
        incidenteId: 'inc-101',
        codigoIncidente: 'INC-2026-00101',
        tipologia: 'Anegamiento',
        direccion: 'Av. Ramón Picarte 500',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-09T10:00:00Z',
        actualizadoEn: '2026-11-09T10:00:00Z',
      },
    ]);

    vi.mocked(socketHook.useMisionesSocket).mockReturnValue({
      conectado: true,
      ultimaMisionAsignada: null,
      descartarUltimaMision: vi.fn(),
    });

    render(<PatrullaMisionesPage />);

    await waitFor(() => {
      expect(screen.getByText('INC-2026-00101')).toBeInTheDocument();
    });
    expect(screen.queryByText('Nueva Misión Despachada')).not.toBeInTheDocument();
  });

  it('muestra misiones PREVENCION con insignia de prevención territorial y conteo de recursos asignados (HU-33)', async () => {
    vi.mocked(AuthContextModule.useAuth).mockReturnValue({
      usuario: {
        id: 'u-pat-3',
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
        unidadId: 'pat-01',
        unidadNombre: 'Patrulla Costa-1',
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
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    vi.mocked(misionesService.sincronizarMisiones).mockResolvedValueOnce([
      {
        id: 'mis-prev-pat-1',
        incidenteId: '',
        codigoIncidente: 'MIS-PREV-900',
        tipoMision: 'PREVENCION',
        tipologia: 'Limpieza preventiva canal Angachilla',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        direccion: 'Pasaje Los Robles s/n',
        fechaDespacho: '2026-11-19T15:00:00Z',
        actualizadoEn: '2026-11-19T15:00:00Z',
        sincronizacionPendiente: false,
        datosAdicionales: {
          recursosPrevencion: [
            {
              recursoId: 'rec-1',
              nombre: 'Sacos de arena',
              esIndividual: false,
              cantidadAsignada: 20,
              misionId: 'mis-prev-pat-1',
            },
          ],
        },
      },
    ]);

    render(<PatrullaMisionesPage />);

    await waitFor(() => {
      expect(screen.getByText('MIS-PREV-900')).toBeInTheDocument();
    });
    expect(screen.getByText('Prevención territorial')).toBeInTheDocument();
    expect(screen.getByText('1 recurso logístico asignado')).toBeInTheDocument();
  });
});
