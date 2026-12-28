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
import * as misionesService from '@/services/misionesService';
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

vi.mock('@/services/misionesService', () => ({
  sincronizarMisiones: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/services/notificacionesService', () => ({
  procesarMisionAsignada: vi.fn(),
  procesarPrevencionActualizada: vi.fn(),
  emitirAckLectura: vi.fn(),
  consultarMisionesPendientes: vi.fn(),
}));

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
    rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
    cuadranteId: 'del-1',
    cuadranteNombre: 'Las Ánimas',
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
        notificacionId: 'notif-100',
        misionId: 'mis-100',
        codigo: 'MIS-2026-0042',
        tipoMision: 'VERIFICACION',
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
        notificacionId: '11111111-1111-4111-8111-111111111100',
        misionId: 'mis-100',
        codigo: 'MIS-2026-0042',
        tipoMision: 'VERIFICACION',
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
      '11111111-1111-4111-8111-111111111100',
      'mis-100'
    );
    expect(mockPush).toHaveBeenCalledWith('/patrulla/misiones/mis-100');
    expect(screen.queryByTestId('codigo-mision-banner')).not.toBeInTheDocument();
  });

  // CP-H35-PWA-07: Reconciliación Offline / Modo Avión
  it('CP-H35-PWA-07: reconectar la red consulta misiones pendientes y despliega alertas no vistas', async () => {
    vi.mocked(notificacionesService.consultarMisionesPendientes).mockResolvedValue([
      {
        notificacionId: 'notif-offline-99',
        misionId: 'mis-offline-99',
        codigoMision: 'MIS-2026-0077',
        titulo: 'Árbol caído sobre cableado',
        descripcion: 'Verificar daño',
        tipoMision: 'VERIFICACION',
        prioridad: 'CRITICA',
        estadoMision: 'DESPACHADA',
        estadoNotificacion: 'PENDIENTE_ENVIO',
        patrullaId: 'patrulla-uuid-999',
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
      expect(notificacionesService.consultarMisionesPendientes).toHaveBeenCalledWith(
        'patrulla-uuid-999'
      );
    });
    expect(notificacionesService.procesarMisionAsignada).toHaveBeenCalledWith(
      expect.objectContaining({
        notificacionId: 'notif-offline-99',
        misionId: 'mis-offline-99',
        codigo: 'MIS-2026-0077',
      }),
      { permitirAck: false }
    );
  });

  it('H40: suscribe a la sala cuadrilla:{unidadId}, despliega alerta ATENCION_CUADRILLA y navega a /cuadrilla/misiones/{id}', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolCodigo: 'DELEGADO_CUADRILLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        rolNombre: 'Delegado de Cuadrilla',
        unidadId: 'cuadrilla-uuid-40',
        unidadNombre: 'Cuadrilla Vías 1',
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

    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    expect(socketClient.unirseASalaCuadrilla).toHaveBeenCalledWith('cuadrilla-uuid-40');

    await act(async () => {
      socketHandler({
        notificacionId: 'notif-cuad-40',
        misionId: 'mis-cuad-40',
        codigo: 'MIS-2026-0040',
        tipoMision: 'ATENCION_CUADRILLA',
        patrullaId: null,
        cuadrillaId: 'cuadrilla-uuid-40',
        incidenteId: 'inc-40',
        incidenteCodigo: 'INC-2026-0040',
        incidenteFolio: 'FOL-40',
        tipoAfectacion: 'Despeje de árbol caído',
        direccion: 'Av. Alemania 600',
        prioridad: 'ALTA',
        asignadoEn: '2026-11-22T14:00:00Z',
      });
    });

    const btnVer = screen.getByTestId('btn-ver-mision-banner');
    await act(async () => {
      fireEvent.click(btnVer);
    });

    expect(mockPush).toHaveBeenCalledWith('/cuadrilla/misiones/mis-cuad-40');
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

  it('H40 / BUG-H40-PWA-01 / BUG-H40-PWA-02: suscribe a sala cuadrilla:{id}, no emite ACKs de patrulla, ignora eventos de otra unidad o VERIFICACION y reconcilia por sincronizarMisiones', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolId: 'rol-cuadrilla',
        rolNombre: 'Delegado de Cuadrilla',
        rolCodigo: 'DELEGADO_CUADRILLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        permisos: ['misiones:terreno:ejecutar'],
        unidadId: 'cuadrilla-uuid-555',
        unidadNombre: 'Cuadrilla Vías y Canales 1',
        unidadActiva: true,
      },
      token: 'jwt-mock-cuadrilla',
      cargando: false,
      autenticado: true,
      esPatrulla: false,
      esCuadrilla: true,
      unidadActiva: true,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'ACTIVA',
      tienePermiso: vi.fn((perm: string) => perm === 'misiones:terreno:ejecutar'),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    vi.mocked(misionesService.sincronizarMisiones).mockResolvedValueOnce([
      {
        id: '70000000-0000-4000-8000-000000000088',
        incidenteId: '30000000-0000-4000-8000-000000000088',
        codigoIncidente: 'INC-2026-0088',
        tipoMision: 'ATENCION_CUADRILLA',
        tipologia: 'Despeje vial',
        direccion: 'Av. España 500',
        prioridad: 'ALTA',
        estado: 'DESPACHADA',
        fechaDespacho: '2026-11-22T12:00:00Z',
        fechaInicio: null,
        sincronizacionPendiente: false,
        actualizadoEn: '2026-11-22T12:00:00Z',
      },
    ]);

    const { unmount } = render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    expect(socketClient.conectarSocket).toHaveBeenCalledWith('jwt-mock-cuadrilla');
    expect(socketClient.unirseASalaCuadrilla).toHaveBeenCalledWith('cuadrilla-uuid-555');
    expect(socketClient.unirseASalaPatrulla).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(misionesService.sincronizarMisiones).toHaveBeenCalledWith({
        tipoMision: 'ATENCION_CUADRILLA',
        cuadrillaId: 'cuadrilla-uuid-555',
      });
    });

    // Evento de otra cuadrilla: debe ignorarse
    await act(async () => {
      socketHandler({
        misionId: 'mis-otra-cuad',
        codigo: 'MIS-OTRA',
        tipoMision: 'ATENCION_CUADRILLA',
        cuadrillaId: 'cuadrilla-ajena-999',
        asignadoEn: '2026-11-22T13:55:00Z',
      });
      // Evento VERIFICACION de patrulla: debe ignorarse
      socketHandler({
        misionId: 'mis-verif-pat',
        codigo: 'MIS-VERIF',
        tipoMision: 'VERIFICACION',
        patrullaId: 'pat-1',
        asignadoEn: '2026-11-22T13:55:00Z',
      });
    });

    expect(notificacionesService.procesarMisionAsignada).not.toHaveBeenCalledWith(
      expect.objectContaining({ misionId: 'mis-otra-cuad' }),
      expect.anything()
    );
    expect(notificacionesService.procesarMisionAsignada).not.toHaveBeenCalledWith(
      expect.objectContaining({ misionId: 'mis-verif-pat' }),
      expect.anything()
    );

    // Evento válido de su cuadrilla
    await act(async () => {
      socketHandler({
        misionId: '70000000-0000-4000-8000-000000000001',
        codigo: 'MIS-2026-0005',
        tipoMision: 'ATENCION_CUADRILLA',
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

    expect(notificacionesService.procesarMisionAsignada).toHaveBeenCalledWith(
      expect.objectContaining({
        misionId: '70000000-0000-4000-8000-000000000001',
      }),
      { permitirAck: false }
    );
    expect(screen.getByTestId('codigo-mision-banner')).toHaveTextContent('MIS-2026-0005');

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-ver-mision-banner'));
    });

    expect(notificacionesService.emitirAckLectura).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledWith(
      '/cuadrilla/misiones/70000000-0000-4000-8000-000000000001'
    );

    unmount();
    expect(socketClient.salirDeSalaCuadrilla).toHaveBeenCalledWith('cuadrilla-uuid-555');
  });

  it('BUG-H40-PWA-01 (HU-82): no se suscribe al socket ni reconcilia cuando unidadActiva es false', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      usuario: {
        ...usuarioPatrulla,
        rolCodigo: 'DELEGADO_CUADRILLA',
        rolEsGlobal: false,
        puedeAccederTerreno: true,
        soloTerreno: true,
        unidadId: 'cuadrilla-inactiva-1',
        unidadActiva: false,
      },
      token: 'jwt-inactiva',
      cargando: false,
      autenticado: true,
      esPatrulla: false,
      esCuadrilla: true,
      unidadActiva: false,
      tieneUnidadAsignada: true,
      estadoAsignacion: 'DESACTIVADA',
      tienePermiso: vi.fn().mockReturnValue(true),
      tieneAlgunPermiso: vi.fn().mockReturnValue(true),
      login: vi.fn(),
      logout: vi.fn(),
      recargarSesion: vi.fn(),
    });

    render(
      <NotificacionesTerrenoProvider>
        <TestConsumer />
      </NotificacionesTerrenoProvider>
    );

    expect(socketClient.conectarSocket).not.toHaveBeenCalled();
    expect(socketClient.unirseASalaCuadrilla).not.toHaveBeenCalled();
  });
});
