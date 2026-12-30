'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  conectarSocket,
  unirseASalaPatrulla,
  salirDeSalaPatrulla,
  unirseASalaCuadrilla,
  salirDeSalaCuadrilla,
  onMisionAsignada,
  onPrevencionActualizada,
  onSocketConnect,
} from '@/lib/socket/socketClient';
import {
  procesarMisionAsignada,
  procesarPrevencionActualizada,
  emitirAckLectura,
  consultarMisionesPendientes,
} from '@/services/notificacionesService';
import { sincronizarMisiones } from '@/services/misionesService';
import { activarAlertaSensorialMision } from '@/lib/utils/alertaSonora';
import { MisionAsignadaBanner } from '@/components/misiones/MisionAsignadaBanner';
import type {
  MisionAsignadaAlerta,
  MisionAsignadaPayload,
  PrevencionActualizadaPayload,
} from '@/types/notificaciones';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function esUuidReal(id?: string | null): boolean {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

export interface NotificacionesTerrenoContextValue {
  alertaActiva: MisionAsignadaAlerta | null;
  descartarAlerta: () => void;
  marcarAlertaLeidaPorMision: (misionId: string) => void;
  verMision: (alerta: MisionAsignadaAlerta) => Promise<void>;
  reconciliarMisiones: () => Promise<void>;
  historialAlertas: MisionAsignadaAlerta[];
}

const NotificacionesTerrenoContext =
  createContext<NotificacionesTerrenoContextValue | null>(null);

export function useNotificacionesTerreno(): NotificacionesTerrenoContextValue {
  const ctx = useContext(NotificacionesTerrenoContext);
  if (!ctx) {
    throw new Error(
      'useNotificacionesTerreno debe utilizarse dentro de un NotificacionesTerrenoProvider'
    );
  }
  return ctx;
}

export function useNotificacionesTerrenoOptional(): NotificacionesTerrenoContextValue | null {
  return useContext(NotificacionesTerrenoContext);
}

export function NotificacionesTerrenoProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { usuario, token, esPatrulla, esCuadrilla, tienePermiso } = useAuth();
  const [alertaActiva, setAlertaActiva] = useState<MisionAsignadaAlerta | null>(null);
  const [historialAlertas, setHistorialAlertas] = useState<MisionAsignadaAlerta[]>([]);

  const reconciliandoRef = useRef(false);
  const puedeEmitirAckPatrulla =
    esPatrulla &&
    (typeof tienePermiso === 'function'
      ? tienePermiso('misiones:terreno:verificar')
      : true);

  /**
   * Reconcilia las órdenes de misión pendientes cuando se recupera conectividad
   * o tras eventos de reconexión WebSocket (HU-35 §3.5 / H40).
   */
  const reconciliarMisiones = useCallback(async () => {
    if ((!esPatrulla && !esCuadrilla) || reconciliandoRef.current) return;
    reconciliandoRef.current = true;

    try {
      if (esCuadrilla) {
        if (!usuario?.unidadId) return;
        const misiones = await sincronizarMisiones({
          tipoMision: 'ATENCION_CUADRILLA',
          cuadrillaId: usuario.unidadId,
        });
        for (const item of misiones) {
          if (item.estado !== 'DESPACHADA') continue;
          const alerta: MisionAsignadaAlerta = {
            notificacionId:
              (item.datosAdicionales?.notificacionId as string | undefined) ||
              `notif-${item.id}`,
            misionId: item.id,
            codigo: item.codigoIncidente || item.id,
            tipoMision: 'ATENCION_CUADRILLA',
            patrullaId: null,
            cuadrillaId: usuario.unidadId,
            incidenteId: item.incidenteId,
            incidenteCodigo: item.codigoIncidente,
            tipoAfectacion: item.tipologia,
            direccion: item.direccion,
            prioridad: item.prioridad,
            asignadoEn: item.fechaDespacho,
          };
          const { esDuplicado } = await procesarMisionAsignada(alerta, {
            permitirAck: false,
          });
          if (!esDuplicado) {
            activarAlertaSensorialMision();
            setAlertaActiva(alerta);
            setHistorialAlertas((prev) => [alerta, ...prev]);
          }
        }
        return;
      }

      const patrullaId = usuario?.unidadId || undefined;
      const pendientes = await consultarMisionesPendientes(patrullaId);

      for (const item of pendientes) {
        const tipoUnidadItem =
          item.tipoUnidad ??
          (item.cuadrillaId || item.tipoMision === 'ATENCION_CUADRILLA'
            ? 'CUADRILLA'
            : 'PATRULLA');

        const alerta: MisionAsignadaAlerta = {
          notificacionId: item.notificacionId,
          misionId: item.misionId,
          codigo: item.codigoMision,
          tipoMision: item.tipoMision,
          tipoUnidad: tipoUnidadItem,
          patrullaId: item.patrullaId ?? null,
          cuadrillaId: item.cuadrillaId ?? null,
          incidenteId: item.incidenteId,
          incidenteCodigo: item.incidenteCodigo,
          incidenteFolio: item.incidenteFolio,
          tipoAfectacion: item.tipoAfectacion || item.titulo,
          direccion: item.direccion,
          prioridad: item.prioridad,
          asignadoEn: item.enviadaAt || item.creadaAt,
        };

        const { esDuplicado } = await procesarMisionAsignada(alerta, {
          permitirAck: puedeEmitirAckPatrulla && esUuidReal(item.notificacionId),
        });
        if (!esDuplicado) {
          activarAlertaSensorialMision();
          setAlertaActiva(alerta);
          setHistorialAlertas((prev) => [alerta, ...prev]);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('sgrai:mision_asignada', { detail: alerta })
            );
          }
        }
      }
    } finally {
      reconciliandoRef.current = false;
    }
  }, [esPatrulla, esCuadrilla, puedeEmitirAckPatrulla, usuario?.unidadId]);

  /**
   * Manejador de evento WebSocket `mision:asignada` (HU-35 / H40).
   */
  const handleMisionAsignada = useCallback(
    async (payload: MisionAsignadaPayload) => {
      if (esCuadrilla) {
        if (payload.tipoMision && payload.tipoMision !== 'ATENCION_CUADRILLA') return;
        if (payload.cuadrillaId && payload.cuadrillaId !== usuario?.unidadId) return;
        if (!payload.cuadrillaId && payload.patrullaId) return;
      } else if (esPatrulla) {
        if (payload.tipoMision === 'ATENCION_CUADRILLA') return;
        if (payload.patrullaId && payload.patrullaId !== usuario?.unidadId) return;
        if (!payload.patrullaId && payload.cuadrillaId) return;
      } else {
        return;
      }

      const tieneNotifReal = esUuidReal(payload.notificacionId);
      const notificacionId = tieneNotifReal
        ? payload.notificacionId!
        : `notif-${payload.misionId}-${Date.now()}`;

      const esAsignacionCuadrilla =
        esCuadrilla ||
        payload.tipoUnidad === 'CUADRILLA' ||
        payload.tipoMision === 'ATENCION_CUADRILLA' ||
        Boolean(payload.cuadrillaId);

      const alerta: MisionAsignadaAlerta = {
        notificacionId,
        misionId: payload.misionId,
        codigo: payload.codigo,
        tipoMision: payload.tipoMision,
        tipoUnidad: payload.tipoUnidad ?? (esAsignacionCuadrilla ? 'CUADRILLA' : 'PATRULLA'),
        patrullaId:
          payload.patrullaId ??
          (!esAsignacionCuadrilla ? usuario?.unidadId || '' : null),
        cuadrillaId:
          payload.cuadrillaId ??
          (esAsignacionCuadrilla ? usuario?.unidadId || '' : null),
        incidenteId: payload.incidenteId,
        incidenteCodigo: payload.incidenteCodigo,
        incidenteFolio: payload.incidenteFolio,
        tipoAfectacion: payload.tipoAfectacion,
        direccion: payload.direccion,
        prioridad: payload.prioridad || 'ALTA',
        asignadoEn: payload.asignadoEn || new Date().toISOString(),
      };

      const { esDuplicado } = await procesarMisionAsignada(alerta, {
        permitirAck: puedeEmitirAckPatrulla && tieneNotifReal,
      });

      if (!esDuplicado) {
        activarAlertaSensorialMision();
        setAlertaActiva(alerta);
        setHistorialAlertas((prev) => [alerta, ...prev]);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('sgrai:mision_asignada', { detail: alerta })
          );
        }
      }
    },
    [esCuadrilla, esPatrulla, puedeEmitirAckPatrulla, usuario?.unidadId]
  );

  const unidadIdPatrulla = usuario?.unidadId;

  /**
   * Manejador de evento WebSocket `prevencion:actualizada` (HU-33).
   */
  const handlePrevencionActualizada = useCallback(
    async (payload: PrevencionActualizadaPayload) => {
      if (
        !unidadIdPatrulla ||
        !payload.patrulla?.id ||
        payload.patrulla.id !== unidadIdPatrulla
      ) {
        return;
      }

      if (typeof procesarPrevencionActualizada !== 'function') {
        return;
      }

      const resultado = await procesarPrevencionActualizada(
        payload,
        unidadIdPatrulla
      );
      if (!resultado) return;

      if (!resultado.esDuplicado) {
        activarAlertaSensorialMision();
        setAlertaActiva(resultado.alerta);
        setHistorialAlertas((prev) => [resultado.alerta, ...prev]);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('sgrai:mision-sincronizada', { detail: payload })
        );
      }
    },
    [unidadIdPatrulla]
  );

  /**
   * Descartar o cerrar el banner emergente.
   */
  const descartarAlerta = useCallback(() => {
    setAlertaActiva(null);
  }, []);

  const marcarAlertaLeidaPorMision = useCallback((misionId: string) => {
    setAlertaActiva((prev) => (prev?.misionId === misionId ? null : prev));
  }, []);

  /**
   * Acción del operador al pulsar "Ver Misión":
   * 1. Emite ACK LEIDA si posee UUID válido.
   * 2. Navega a la vista de detalle de la misión según el rol/tipo.
   * 3. Cierra el banner emergente (HU-35 §3.4 / H40).
   */
  const verMision = useCallback(
    async (alerta: MisionAsignadaAlerta) => {
      setAlertaActiva(null);
      if (
        puedeEmitirAckPatrulla &&
        esUuidReal(alerta.notificacionId) &&
        !alerta.esEventoSinteticoPrevencion &&
        !alerta.notificacionId.startsWith('prev-')
      ) {
        void emitirAckLectura(alerta.notificacionId, alerta.misionId);
      }
      const esDestinoCuadrilla =
        esCuadrilla ||
        alerta.tipoUnidad === 'CUADRILLA' ||
        alerta.tipoMision === 'ATENCION_CUADRILLA';
      const rutaDestino = esDestinoCuadrilla
        ? `/cuadrilla/misiones/${alerta.misionId}`
        : `/patrulla/misiones/${alerta.misionId}`;
      router.push(rutaDestino);
    },
    [esCuadrilla, puedeEmitirAckPatrulla, router]
  );

  // Efecto principal para suscripción y eventos de red / socket
  useEffect(() => {
    if ((!esPatrulla && !esCuadrilla) || !usuario?.unidadId || usuario.unidadActiva === false) {
      return;
    }

    const unidadId = usuario.unidadId;
    conectarSocket(token || undefined);
    if (esCuadrilla) {
      unirseASalaCuadrilla(unidadId);
    } else {
      unirseASalaPatrulla(unidadId);
    }

    // Escucha de misiones asignadas y despachos preventivos (HU-33)
    const unsuscribeMision = onMisionAsignada(handleMisionAsignada);
    const unsuscribePrevencion =
      typeof onPrevencionActualizada === 'function'
        ? onPrevencionActualizada(handlePrevencionActualizada)
        : () => {};

    // Reconciliar al conectar o reconectar el WebSocket
    const unsubscribeConnect = onSocketConnect(() => {
      void reconciliarMisiones();
    });

    // Reconciliar al volver a tener conexión de red (evento 'online' del navegador)
    const handleOnline = () => {
      void reconciliarMisiones();
    };
    window.addEventListener('online', handleOnline);

    // Reconciliar al volver a primer plano (PWA restaurada desde segundo plano)
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void reconciliarMisiones();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Puente seguro ante eventos de asignación emitidos por terrenoSocket (/terreno/socket)
    const handleMisionSincronizada = (e: Event) => {
      const detail = (e as CustomEvent<Partial<MisionAsignadaPayload>>)?.detail;
      if (
        detail &&
        typeof detail.misionId === 'string' &&
        (typeof detail.notificacionId === 'string' || typeof detail.asignadoEn === 'string')
      ) {
        void handleMisionAsignada({
          notificacionId: detail.notificacionId || '',
          misionId: detail.misionId,
          codigo: detail.codigo || 'MISION',
          tipoMision:
            detail.tipoMision || (esCuadrilla ? 'ATENCION_CUADRILLA' : 'VERIFICACION'),
          tipoUnidad: detail.tipoUnidad ?? (esCuadrilla ? 'CUADRILLA' : 'PATRULLA'),
          patrullaId: detail.patrullaId ?? (!esCuadrilla ? unidadId : null),
          cuadrillaId: detail.cuadrillaId ?? (esCuadrilla ? unidadId : null),
          incidenteId: detail.incidenteId ?? null,
          incidenteCodigo: detail.incidenteCodigo ?? null,
          incidenteFolio: detail.incidenteFolio ?? null,
          tipoAfectacion: detail.tipoAfectacion ?? null,
          direccion: detail.direccion ?? null,
          prioridad: detail.prioridad || 'ALTA',
          asignadoEn: detail.asignadoEn || new Date().toISOString(),
        });
      } else {
        void reconciliarMisiones();
      }
    };
    window.addEventListener('sgrai:mision-sincronizada', handleMisionSincronizada);

    const handleMisionRechazada = (e: Event) => {
      const detail = (e as CustomEvent<{ misionId?: string }>)?.detail;
      if (detail?.misionId) {
        marcarAlertaLeidaPorMision(detail.misionId);
      } else {
        setAlertaActiva(null);
      }
    };
    window.addEventListener('sgrai:mision-rechazada', handleMisionRechazada);

    // Sondeo de respaldo mientras la app está visible para garantizar visibilidad en Inicio (/terreno)
    const intervaloReconciliacion = setInterval(() => {
      const visible =
        typeof document === 'undefined' || document.visibilityState === 'visible';
      const online =
        typeof navigator === 'undefined' || navigator.onLine !== false;
      if (visible && online) {
        void reconciliarMisiones();
      }
    }, 20000);

    // Reconciliación inicial al montar
    void reconciliarMisiones();

    // Listener para simulación de eventos en entorno de desarrollo / pruebas
    const handleSimularMision = (e: Event) => {
      const customEvent = e as CustomEvent<Partial<MisionAsignadaPayload>>;
      const payload: MisionAsignadaPayload = {
        notificacionId: crypto.randomUUID(),
        misionId: '60000000-0000-4000-8000-000000000001',
        codigo: 'MIS-2026-0042',
        tipoMision: esCuadrilla ? 'ATENCION_CUADRILLA' : 'VERIFICACION',
        patrullaId: esCuadrilla ? null : usuario?.unidadId || 'patrulla-demo-01',
        cuadrillaId: esCuadrilla ? usuario?.unidadId || 'cuadrilla-demo-01' : null,
        incidenteId: 'a0000000-0000-4000-8000-000000000001',
        incidenteCodigo: 'INC-2026-0089',
        incidenteFolio: 'FOL-1042',
        tipoAfectacion: 'Inundación por desborde de estero',
        direccion: 'Av. Costanera Arturo Prat 1200, Valdivia',
        prioridad: 'ALTA',
        asignadoEn: new Date().toISOString(),
        ...(customEvent.detail || {}),
      };
      void handleMisionAsignada(payload);
    };

    if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
      window.addEventListener('sgrai:simular-mision', handleSimularMision);
      (
        window as unknown as {
          __SGRAI_SIMULAR_MISION_ASIGNADA__?: (
            datos?: Partial<MisionAsignadaPayload>
          ) => void;
        }
      ).__SGRAI_SIMULAR_MISION_ASIGNADA__ = (datos) => {
        window.dispatchEvent(
          new CustomEvent('sgrai:simular-mision', { detail: datos })
        );
      };
    }

    return () => {
      clearInterval(intervaloReconciliacion);
      unsuscribeMision();
      unsuscribePrevencion();
      unsubscribeConnect();
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('sgrai:mision-sincronizada', handleMisionSincronizada);
      window.removeEventListener('sgrai:mision-rechazada', handleMisionRechazada);
      if (typeof window !== 'undefined') {
        window.removeEventListener('sgrai:simular-mision', handleSimularMision);
      }
      if (esCuadrilla) {
        salirDeSalaCuadrilla(unidadId);
      } else {
        salirDeSalaPatrulla(unidadId);
      }
    };
  }, [
    esPatrulla,
    esCuadrilla,
    usuario?.unidadId,
    usuario?.unidadActiva,
    token,
    handleMisionAsignada,
    handlePrevencionActualizada,
    marcarAlertaLeidaPorMision,
    reconciliarMisiones,
  ]);

  return (
    <NotificacionesTerrenoContext.Provider
      value={{
        alertaActiva,
        descartarAlerta,
        marcarAlertaLeidaPorMision,
        verMision,
        reconciliarMisiones,
        historialAlertas,
      }}
    >
      {children}
      <MisionAsignadaBanner
        alerta={alertaActiva}
        onVerMision={verMision}
        onCerrar={descartarAlerta}
      />
    </NotificacionesTerrenoContext.Provider>
  );
}

