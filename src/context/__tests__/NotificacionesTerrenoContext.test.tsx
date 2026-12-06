import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  NotificacionesTerrenoProvider,
  useNotificacionesTerreno,
} from '../NotificacionesTerrenoContext';
import * as AuthContextModule from '@/context/AuthContext';
import * as socketClient from '@/lib/socket/socketClient';
import * as notificacionesService from '@/services/notificacionesService';
import * as alertaSonora from '@/lib/utils/alertaSonora';
import type {
  MisionAsignadaPayload,
  PrevencionActualizadaPayload,
} from '@/types/notificaciones';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock('@/lib/socket/socketClient', () => ({
  conectarSocket: vi.fn(),
  desconectarSocket: vi.fn(),
  unirseASalaPatrulla: vi.fn(),
  salirDeSalaPatrulla: vi.fn(),
  unirseASalaCuadrilla: vi.fn(),
  salirDeSalaCuadrilla: vi.fn(),
  onMisionAsignada: vi.fn(),
  onPrevencionActualizada: vi.fn(),
  onSocketConnect: vi.fn(),
  emitirAckNotificacionSocket: vi.fn(),
}));

vi.mock('@/services/notificacionesService', async () => {
  const actual = await vi.importActual<typeof import('@/services/notificacionesService')>(
    '@/services/notificacionesService'
  );
  return {
    ...actual,
    procesarMisionAsignada: vi.fn(),
    procesarPrevencionActualizada: vi.fn(),
    emitirAckLectura: vi.fn(),
    consultarMisionesPendientes: vi.fn(),
  };
});

vi.mock('@/lib/utils/alertaSonora', () => ({
  activarAlertaSensorialMision: vi.fn(),
}));

function TestConsumer() {
  const { alertaActiva, reconciliarMisiones } = useNotificacionesTerreno();
  return (
    <div>
      <span data-testid="estado-alerta">
        {alertaActiva ? alertaActiva.codigo : 'sin-alerta'}
      </span>
      <button
        type="button"
        data-testid="btn-reconciliar"
        onClick={() => void reconciliarMisiones()}
      >
        Reconciliar
      </button>
    </div>
  );
}

describe('NotificacionesTerrenoContext (HU-35)', () => {
  let socketHandler: (payload: MisionAsignadaPayload) => void = () => {};
  let prevencionHandler: (payload: PrevencionActualizadaPayload) => void = () => {};
  let connectHandler: () => void = () => {};

  const usuarioPatrulla = {
    id: 'user-001',
    rut: '12.345.678-5',
    nombre: 'Patrullero Uno',
    email: 'patrulla@valdivia.cl',
    rolId: 'rol-1',
    rolNombre: 'Patrulla Verificadora',
    rolCodigo: 'PATRULLA_VERIFICADORA',
    delegacionId: 'del-1',
    delegacionNombre: 'Las Ánimas',
    permisos: ['misiones:terreno:verificar'],
    unidadId: 'patrulla-uuid-999',
    unidadNombre: 'Patrulla Costa-1',
    unidadActiva: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(socketClient.onMisionAsignada).mockImplementation((fn) => {
      socketHandler = fn;
      return () => {};
    });

    vi.mocked(socketClient.onPrevencionActualizada).mockImplementation((fn) => {
      prevencionHandler = fn;
      return () => {};
    });

    vi.mocked(socketClient.onSocketConnect).mockImplementation((fn) => {
      connectHandler = fn;
      return () => {};
    });

    vi.mocked(notificacionesService.consultarMisionesPendientes).mockResolvedValue([]);
    vi.mocked(notificacionesService.procesarMisionAsignada).mockResolvedValue({
      esDuplicado: false,
      mision: {
        id: 'mision-1',
        incidenteId: 'inc-1',
        codigoIncidente: 'INC-1',
        tipologia: 'Inundación',
        direccion: 'Calle Prat',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-10T12:00:00Z',
        actualizadoEn: '2026-11-10T12:00:00Z',
      },
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: usuarioPatrulla,
      token: 'jwt-mock-patrulla',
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
  });

  // CP-H35-PWA-01: Suscripción a Sala
  it('CP-H35-PWA-01: suscribe el socket a la sala patrulla:{patrullaId} al iniciar sesión', async () => {
    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    expect(socketClient.conectarSocket).toHaveBeenCalledWith('jwt-mock-patrulla');
    expect(socketClient.unirseASalaPatrulla).toHaveBeenCalledWith('patrulla-uuid-999');
  });

  // CP-H35-PWA-02: Recepción y Despliegue Visual
  it('CP-H35-PWA-02: al recibir mision:asignada despliega el banner y dispara alerta auditiva/háptica', async () => {
    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    await act(async () => {
      socketHandler({
        notificacionId: '80000000-0000-4000-8000-000000000100',
        misionId: 'mis-100',
        codigo: 'MIS-2026-0042',
        tipoMision: 'VERIFICACION',
        tipoUnidad: 'PATRULLA',
        patrullaId: 'patrulla-uuid-999',
        cuadrillaId: null,
        incidenteId: 'inc-100',
        incidenteCodigo: 'INC-2026-0089',
        incidenteFolio: 'FOL-1042',
        tipoAfectacion: 'Inundación por colapso de sumidero',
        direccion: 'Calle Bueras 450, Valdivia',
        prioridad: 'ALTA',
        asignadoEn: '2026-11-10T15:20:00Z',
      });
    });

    expect(notificacionesService.procesarMisionAsignada).toHaveBeenCalled();
    expect(alertaSonora.activarAlertaSensorialMision).toHaveBeenCalled();
    expect(screen.getByTestId('codigo-mision-banner')).toHaveTextContent('MIS-2026-0042');
  });

  // CP-H35-PWA-05: ACK LEIDA e Interacción
  it('CP-H35-PWA-05: al tocar "Ver Misión" emite ACK LEIDA, cierra el banner y navega al detalle', async () => {
    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    await act(async () => {
      socketHandler({
        notificacionId: '80000000-0000-4000-8000-000000000100',
        misionId: 'mis-100',
        codigo: 'MIS-2026-0042',
        tipoMision: 'VERIFICACION',
        tipoUnidad: 'PATRULLA',
        patrullaId: 'patrulla-uuid-999',
        cuadrillaId: null,
        incidenteId: 'inc-100',
        incidenteCodigo: 'INC-2026-0089',
        incidenteFolio: 'FOL-1042',
        tipoAfectacion: 'Inundación',
        direccion: 'Calle Bueras 450',
        prioridad: 'ALTA',
        asignadoEn: '2026-11-10T15:20:00Z',
      });
    });

    const btnVer = screen.getByTestId('btn-ver-mision-banner');
    await act(async () => {
      fireEvent.click(btnVer);
    });

    expect(notificacionesService.emitirAckLectura).toHaveBeenCalledWith(
      '80000000-0000-4000-8000-000000000100',
      'mis-100'
    );
    expect(mockPush).toHaveBeenCalledWith('/patrulla/misiones/mis-100');
    expect(screen.queryByTestId('codigo-mision-banner')).not.toBeInTheDocument();
  });

  // CP-H35-PWA-07: Reconciliación Offline / Modo Avión
  it('CP-H35-PWA-07: reconectar la red consulta misiones pendientes y despliega alertas no vistas', async () => {
    vi.mocked(notificacionesService.consultarMisionesPendientes).mockResolvedValue([
      {
        notificacionId: '80000000-0000-4000-8000-000000000099',
        misionId: 'mis-offline-99',
        codigoMision: 'MIS-2026-0077',
        titulo: 'Árbol caído sobre cableado',
        descripcion: 'Verificar daño',
        tipoMision: 'VERIFICACION',
        prioridad: 'CRITICA',
        estadoMision: 'DESPACHADA',
        estadoNotificacion: 'PENDIENTE_ENVIO',
        patrullaId: 'patrulla-uuid-999',
        cuadrillaId: null,
        tipoUnidad: 'PATRULLA',
        incidenteId: 'inc-99',
        incidenteCodigo: 'INC-99',
        incidenteFolio: 'FOL-99',
        tipoAfectacion: 'Árbol caído',
        direccion: 'Av. Alemania 300',
        latitud: null,
        longitud: null,
        creadaAt: '2026-11-10T16:00:00Z',
        enviadaAt: null,
      },
    ]);

    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    // Simula evento 'online' o reconexión de socket
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      connectHandler();
    });

    await waitFor(() => {
      expect(notificacionesService.consultarMisionesPendientes).toHaveBeenCalledWith({
        patrullaId: 'patrulla-uuid-999',
      });
    });
    expect(notificacionesService.procesarMisionAsignada).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: '80000000-0000-4000-8000-000000000099',
        misionId: 'mis-offline-99',
        codigo: 'MIS-2026-0077',
      })
    );
  });

  it('H40: suscribe a sala cuadrilla:{id}, reconcilia por cuadrillaId, despliega MisionAsignadaBanner y navega a /cuadrilla/misiones/{id} al pulsar Ver Misión', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolId: 'rol-cuadrilla',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        permisos: ['misiones:terreno:ejecutar'],
        unidadId: 'cuadrilla-uuid-555',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
      },
      token: 'jwt-mock-cuadrilla',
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
      recargarSesion: vi.fn(),
    });

    const { unmount } = render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    expect(socketClient.conectarSocket).toHaveBeenCalledWith('jwt-mock-cuadrilla');
    expect(socketClient.unirseASalaCuadrilla).toHaveBeenCalledWith('cuadrilla-uuid-555');
    expect(socketClient.unirseASalaPatrulla).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(notificacionesService.consultarMisionesPendientes).toHaveBeenCalledWith({
        cuadrillaId: 'cuadrilla-uuid-555',
      });
    });

    // Debe ignorar eventos dirigidos a otra unidad o patrullas
    await act(async () => {
      socketHandler({
        notificacionId: '80000000-0000-4000-8000-000000000999',
        misionId: '70000000-0000-4000-8000-000000000999',
        codigo: 'MIS-2026-0999',
        tipoMision: 'VERIFICACION',
        tipoUnidad: 'PATRULLA',
        patrullaId: 'patrulla-ajena',
        cuadrillaId: null,
        asignadoEn: '2026-11-22T13:54:00Z',
      });
    });
    expect(notificacionesService.procesarMisionAsignada).not.toHaveBeenCalled();

    await act(async () => {
      socketHandler({
        notificacionId: '80000000-0000-4000-8000-000000000040',
        misionId: '70000000-0000-4000-8000-000000000001',
        codigo: 'MIS-2026-0005',
        tipoMision: 'ATENCION_CUADRILLA',
        tipoUnidad: 'CUADRILLA',
        patrullaId: null,
        cuadrillaId: 'cuadrilla-uuid-555',
        incidenteId: '30000000-0000-4000-8000-000000000001',
        incidenteCodigo: 'INC-2026-0001',
        incidenteFolio: 'FOL-0001',
        tipoAfectacion: 'Despeje de árbol caído sobre calzada',
        direccion: 'Av. Ramón Picarte 1100, Valdivia',
        prioridad: 'ALTA',
        asignadoEn: '2026-11-22T13:55:00Z',
      });
    });

    expect(screen.getByTestId('codigo-mision-banner')).toHaveTextContent('MIS-2026-0005');
    expect(screen.getByTestId('afectacion-banner')).toHaveTextContent(
      'Despeje de árbol caído sobre calzada'
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-ver-mision-banner'));
    });

    expect(notificacionesService.emitirAckLectura).toHaveBeenCalledWith(
      '80000000-0000-4000-8000-000000000040',
      '70000000-0000-4000-8000-000000000001'
    );
    expect(mockPush).toHaveBeenCalledWith(
      '/cuadrilla/misiones/70000000-0000-4000-8000-000000000001'
    );

    unmount();
    expect(socketClient.salirDeSalaCuadrilla).toHaveBeenCalledWith('cuadrilla-uuid-555');
  });

  it('reconcilia al volver a visibilityState=visible y atiende sgrai:mision-sincronizada para DELEGADO_CUADRILLA', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolId: 'rol-cuadrilla',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        permisos: ['misiones:terreno:ejecutar'],
        unidadId: 'cuadrilla-uuid-777',
        unidadNombre: 'Cuadrilla Eléctrica 2',
      },
      token: 'jwt-cuad-vis',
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
      recargarSesion: vi.fn(),
    });

    vi.mocked(notificacionesService.consultarMisionesPendientes).mockResolvedValue([]);
    vi.mocked(notificacionesService.procesarMisionAsignada).mockResolvedValue({
      esDuplicado: false,
      mision: {
        id: '70000000-0000-4000-8000-000000000777',
        incidenteId: 'inc-777',
        codigoIncidente: 'INC-777',
        tipologia: 'Corte eléctrico mayor',
        direccion: 'Valdivia',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-24T12:15:00Z',
        actualizadoEn: '2026-11-24T12:15:00Z',
      },
    });

    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    await waitFor(() => {
      expect(notificacionesService.consultarMisionesPendientes).toHaveBeenCalledTimes(1);
    });

    vi.mocked(notificacionesService.consultarMisionesPendientes).mockClear();

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => {
      expect(notificacionesService.consultarMisionesPendientes).toHaveBeenCalledWith({
        cuadrillaId: 'cuadrilla-uuid-777',
      });
    });

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('sgrai:mision-sincronizada', {
          detail: {
            notificacionId: '80000000-0000-4000-8000-000000000777',
            misionId: '70000000-0000-4000-8000-000000000777',
            codigo: 'MIS-2026-0777',
            tipoMision: 'ATENCION_CUADRILLA',
            tipoUnidad: 'CUADRILLA',
            cuadrillaId: 'cuadrilla-uuid-777',
            patrullaId: null,
            tipoAfectacion: 'Corte eléctrico mayor',
            asignadoEn: '2026-11-24T12:15:00Z',
          },
        })
      );
    });

    expect(screen.getByTestId('codigo-mision-banner')).toHaveTextContent('MIS-2026-0777');
    expect(notificacionesService.procesarMisionAsignada).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: '80000000-0000-4000-8000-000000000777',
        misionId: '70000000-0000-4000-8000-000000000777',
        cuadrillaId: 'cuadrilla-uuid-777',
      })
    );
  });

  it('despacha sgrai:mision_asignada en window al recibir o reconciliar una reasignación y limpia la alerta ante sgrai:mision-rechazada', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolId: 'rol-cuadrilla',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        permisos: ['misiones:terreno:ejecutar'],
        unidadId: 'cuadrilla-uuid-888',
        unidadNombre: 'Cuadrilla Despeje Sur',
      },
      token: 'jwt-cuad-bus',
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
      recargarSesion: vi.fn(),
    });

    const eventosRecibidos: string[] = [];
    const listenerAsignada = (e: Event) => {
      const detail = (e as CustomEvent<{ misionId?: string }>)?.detail;
      if (detail?.misionId) {
        eventosRecibidos.push(detail.misionId);
      }
    };
    window.addEventListener('sgrai:mision_asignada', listenerAsignada);

    try {
      vi.mocked(notificacionesService.consultarMisionesPendientes).mockResolvedValue([]);
      vi.mocked(notificacionesService.procesarMisionAsignada).mockResolvedValue({
        esDuplicado: false,
        mision: {
          id: '70000000-0000-4000-8000-000000000888',
          incidenteId: 'inc-888',
          codigoIncidente: 'INC-888',
          tipologia: 'Árbol caído',
          direccion: 'Sur 100',
          prioridad: 'ALTA',
          estado: 'DESPACHADA',
          fechaDespacho: '2026-11-24T13:00:00Z',
          actualizadoEn: '2026-11-24T13:00:00Z',
        },
      });

      render(
        <NotificacionesTerrenoProvider>
          <TestConsumer />
        </NotificacionesTerrenoProvider>
      );

      await act(async () => {
        socketHandler({
          notificacionId: '80000000-0000-4000-8000-000000000888',
          misionId: '70000000-0000-4000-8000-000000000888',
          codigo: 'MIS-2026-0888',
          tipoMision: 'ATENCION_CUADRILLA',
          tipoUnidad: 'CUADRILLA',
          cuadrillaId: 'cuadrilla-uuid-888',
          patrullaId: null,
          tipoAfectacion: 'Árbol caído',
          asignadoEn: '2026-11-24T13:00:00Z',
        });
      });

      expect(screen.getByTestId('codigo-mision-banner')).toHaveTextContent('MIS-2026-0888');
      expect(eventosRecibidos).toContain('70000000-0000-4000-8000-000000000888');

      await act(async () => {
        window.dispatchEvent(
          new CustomEvent('sgrai:mision-rechazada', {
            detail: { misionId: '70000000-0000-4000-8000-000000000888' },
          })
        );
      });

      expect(screen.getByTestId('estado-alerta')).toHaveTextContent('sin-alerta');
    } finally {
      window.removeEventListener('sgrai:mision_asignada', listenerAsignada);
    }
  });

  it('procesa prevencion:actualizada para la patrulla asignada, activa alerta sin ACK remoto y navega al detalle (HU-33)', async () => {
    vi.mocked(notificacionesService.procesarPrevencionActualizada).mockResolvedValue({
      esDuplicado: false,
      alerta: {
        notificacionId: 'prev-mis-prev-1',
        misionId: 'mis-prev-1',
        codigo: 'MIS-PREV-01',
        tipoMision: 'PREVENCION',
        prioridad: 'ALTA',
        patrullaId: 'patrulla-uuid-999',
        incidenteId: '',
        tipoAfectacion: 'Limpieza canal Las Ánimas',
        direccion: 'Sector Las Ánimas',
        asignadoEn: '2026-11-19T12:00:00Z',
        eventoPrevencionId: 'ev-1',
        eventoPrevencionCodigo: 'EVP-01',
        eventoPrevencionNombre: 'Limpieza canal Las Ánimas',
        esEventoSinteticoPrevencion: true,
        recursosAsignados: [
          {
            recursoId: 'rec-1',
            nombre: 'Motobomba',
            esIndividual: true,
            cantidadAsignada: 1,
          },
        ],
      },
      mision: {
        id: 'mis-prev-1',
        incidenteId: '',
        codigoIncidente: 'MIS-PREV-01',
        tipoMision: 'PREVENCION',
        tipologia: 'Limpieza canal Las Ánimas',
        direccion: 'Sector Las Ánimas',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-19T12:00:00Z',
        actualizadoEn: '2026-11-19T12:00:00Z',
      },
    });

    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    await act(async () => {
      prevencionHandler({
        id: 'ev-1',
        codigo: 'EVP-01',
        nombre: 'Limpieza canal Las Ánimas',
        mision: {
          id: 'mis-prev-1',
          codigo: 'MIS-PREV-01',
          titulo: 'Despliegue preventivo',
          estado: 'DESPACHADA',
          tipoMision: 'PREVENCION',
        },
        patrulla: {
          id: 'patrulla-uuid-999',
          nombre: 'Patrulla Costa-1',
          estado: 'EN_PREVENCION',
        },
        recursos: [
          {
            recursoId: 'rec-1',
            nombre: 'Motobomba',
            esIndividual: true,
            cantidadAsignada: 1,
            cantidadEnUso: 1,
            estadoRecurso: 'ASIGNADO',
          },
        ],
        asignadoEn: '2026-11-19T12:00:00Z',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('estado-alerta')).toHaveTextContent('MIS-PREV-01');
    });
    expect(alertaSonora.activarAlertaSensorialMision).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('btn-ver-mision-banner'));
    expect(notificacionesService.emitirAckLectura).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith('/patrulla/misiones/mis-prev-1');
  });

  it('aplica filtro fail-closed en prevencion:actualizada si falta patrulla.id o no coincide con unidadId (BUG-H33-PWA-03)', async () => {
    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    await act(async () => {
      prevencionHandler({
        id: 'ev-ajeno',
        codigo: 'EVP-AJENO',
        nombre: 'Evento sin patrulla',
        mision: {
          id: 'mis-ajena',
          codigo: 'MIS-AJENA',
          titulo: 'Ajena',
          estado: 'DESPACHADA',
          tipoMision: 'PREVENCION',
        },
        patrulla: undefined,
        recursos: [],
      });
    });

    expect(notificacionesService.procesarPrevencionActualizada).not.toHaveBeenCalled();
    expect(alertaSonora.activarAlertaSensorialMision).not.toHaveBeenCalled();
  });
});
