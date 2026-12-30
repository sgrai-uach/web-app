'use client';

import { useEffect, useRef, useState } from 'react';
import {
  conectarSocket,
  unirseASalaPatrulla,
  unirseASalaCuadrilla,
} from '@/lib/socket/socketClient';
import { useAuth } from '@/context/AuthContext';
import {
  normalizarIncidenteActualizado,
  type IncidenteActualizadoNormalizado,
} from '@/lib/utils/incidenteSocket';

export interface MisionAsignadaSocketPayload {
  misionId: string;
  codigo: string;
  tipoMision: string;
  tipoUnidad?: 'PATRULLA' | 'CUADRILLA';
  patrullaId?: string | null;
  cuadrillaId?: string | null;
  incidenteId?: string | null;
  asignadoEn: string;
}

export interface UseMisionesSocketOptions {
  onNuevaMision?: (mision: MisionAsignadaSocketPayload) => void;
  onMisionActualizada?: (payload?: unknown) => void;
  onIncidenteActualizado?: (payload: IncidenteActualizadoNormalizado) => void;
  habilitado?: boolean;
  intervaloPollingMs?: number;
  vibrarAlAsignar?: boolean;
}

export function useMisionesSocket({
  onNuevaMision,
  onMisionActualizada,
  onIncidenteActualizado,
  habilitado = true,
  intervaloPollingMs = 30000,
  vibrarAlAsignar = true,
}: UseMisionesSocketOptions = {}) {
  const { usuario, token, esPatrulla, esCuadrilla } = useAuth();
  const [conectado, setConectado] = useState<boolean>(false);
  const [ultimaMisionAsignada, setUltimaMisionAsignada] =
    useState<MisionAsignadaSocketPayload | null>(null);

  const callbacksRef = useRef({
    onNuevaMision,
    onMisionActualizada,
    onIncidenteActualizado,
  });
  useEffect(() => {
    callbacksRef.current = {
      onNuevaMision,
      onMisionActualizada,
      onIncidenteActualizado,
    };
  }, [onNuevaMision, onMisionActualizada, onIncidenteActualizado]);

  const unidadId = usuario?.unidadId;
  const unidadTipo = esPatrulla ? 'patrulla' : esCuadrilla ? 'cuadrilla' : null;
  const roomName = unidadId && unidadTipo ? `${unidadTipo}:${unidadId}` : null;

  useEffect(() => {
    if (!habilitado || typeof window === 'undefined') return;

    const socket = conectarSocket(token || undefined);

    function unirseASala() {
      if (unidadTipo === 'cuadrilla' && unidadId) {
        unirseASalaCuadrilla(unidadId);
      } else if (unidadTipo === 'patrulla' && unidadId) {
        unirseASalaPatrulla(unidadId);
      }
      if (roomName) {
        socket.emit('join', roomName);
      }
    }

    function handleConnect() {
      setConectado(true);
      unirseASala();
    }

    function handleDisconnect() {
      setConectado(false);
    }

    function handleMisionAsignada(payload: MisionAsignadaSocketPayload) {
      if (unidadTipo === 'patrulla') {
        if (
          (payload.patrullaId && payload.patrullaId !== unidadId) ||
          payload.tipoUnidad === 'CUADRILLA' ||
          (!payload.patrullaId && Boolean(payload.cuadrillaId))
        ) {
          return;
        }
      }
      if (unidadTipo === 'cuadrilla') {
        if (
          (payload.cuadrillaId && payload.cuadrillaId !== unidadId) ||
          payload.tipoUnidad === 'PATRULLA' ||
          (!payload.cuadrillaId && Boolean(payload.patrullaId))
        ) {
          return;
        }
      }

      setUltimaMisionAsignada(payload);

      // Vibración háptica institucional (H35)
      if (vibrarAlAsignar && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([200, 100, 200]);
        } catch {
          // Silencioso en navegadores sin soporte de vibración
        }
      }

      callbacksRef.current.onNuevaMision?.(payload);
      callbacksRef.current.onMisionActualizada?.(payload);

      window.dispatchEvent(
        new CustomEvent('sgrai:mision_asignada', { detail: payload })
      );
    }

    function handleMisionActualizada(payload?: unknown) {
      callbacksRef.current.onMisionActualizada?.(payload);
      window.dispatchEvent(
        new CustomEvent('sgrai:mision_actualizada', { detail: payload })
      );
    }

    function handleIncidenteActualizado(payload?: unknown) {
      const incidente = normalizarIncidenteActualizado(payload);
      if (!incidente) return;
      callbacksRef.current.onIncidenteActualizado?.(incidente);
      callbacksRef.current.onMisionActualizada?.(incidente);
      window.dispatchEvent(
        new CustomEvent('sgrai:incidente-actualizado', { detail: incidente })
      );
      if (incidente.nuevoEstado === 'RESUELTO') {
        window.dispatchEvent(
          new CustomEvent('sgrai:incidente-resuelto', { detail: incidente })
        );
      }
      window.dispatchEvent(
        new CustomEvent('sgrai:mision-sincronizada', { detail: incidente })
      );
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('mision:asignada', handleMisionAsignada);
    socket.on('mision:actualizada', handleMisionActualizada);
    socket.on('mision:rechazada', handleMisionActualizada);
    socket.on('incidente:actualizado', handleIncidenteActualizado);

    if (socket.connected) {
      setConectado(true);
      unirseASala();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('mision:asignada', handleMisionAsignada);
      socket.off('mision:actualizada', handleMisionActualizada);
      socket.off('mision:rechazada', handleMisionActualizada);
      socket.off('incidente:actualizado', handleIncidenteActualizado);
    };
  }, [habilitado, roomName, token, unidadId, unidadTipo, vibrarAlAsignar]);

  // Capa 2: Refresco al reanudar primer plano / foco
  useEffect(() => {
    if (!habilitado || typeof window === 'undefined') return;

    let ultimoRefresco = Date.now();

    function verificarFoco() {
      if (document.visibilityState === 'visible') {
        const ahora = Date.now();
        if (ahora - ultimoRefresco > 15000) {
          ultimoRefresco = ahora;
          callbacksRef.current.onMisionActualizada?.({ motivo: 'visibility_change' });
        }
      }
    }

    document.addEventListener('visibilitychange', verificarFoco);
    window.addEventListener('focus', verificarFoco);

    return () => {
      document.removeEventListener('visibilitychange', verificarFoco);
      window.removeEventListener('focus', verificarFoco);
    };
  }, [habilitado]);

  // Capa 3: Polling de respaldo
  useEffect(() => {
    if (!habilitado || intervaloPollingMs <= 0 || typeof window === 'undefined') return;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        callbacksRef.current.onMisionActualizada?.({ motivo: 'polling' });
      }
    }, intervaloPollingMs);

    return () => clearInterval(timer);
  }, [habilitado, intervaloPollingMs]);

  return {
    conectado,
    ultimaMisionAsignada,
    descartarUltimaMision: () => setUltimaMisionAsignada(null),
  };
}

