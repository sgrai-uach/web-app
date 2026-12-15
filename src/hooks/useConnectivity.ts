'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  contarAccionesPendientes,
  sincronizarColaOutbox,
  obtenerMisionLocalPorId,
  obtenerMisionesLocales,
  guardarMisionLocal,
  reemplazarAdjuntoLocalEnMision,
  marcarErrorAdjuntoLocalEnMision,
  eliminarAccionOutbox,
  revertirCierreCuadrillaOptimista,
  revertirReporteRecuperacionOptimista,
  guardarNotificacionLocal,
  obtenerNotificacionLocal,
} from '@/services/offlineQueue';
import {
  actualizarSaldosCatalogoRecursosLocal,
  type RecursoActualizadoSaldo,
} from '@/services/cierreCuadrillaService';
import {
  construirFormDataEvidencia,
  extraerMensajeErrorHttp,
  parsearAdjuntoDesdeRespuesta,
} from '@/services/evidenciaService';
import { dataUrlToBlob } from '@/lib/utils/mediaUtils';
import { obtenerDetalleMision } from '@/services/misionesService';
import type { ConnectionStatus } from '@/components/common/ConnectionStatusBadge';
import type { AdjuntoLocal, EvidenciaOutboxPayload } from '@/types/offline';
import { getAuthCookie } from '@/lib/utils/cookieUtils';
import {
  extractUserIdFromJwt,
  handleUnauthorizedSession,
} from '@/lib/api/client';

export function useConnectivity() {
  const [online, setOnline] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
      return navigator.onLine;
    }
    return true;
  });
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [pendientes, setPendientes] = useState<number>(0);
  const sincronizandoRef = useRef<boolean>(false);
  const sesionExpiradaRef = useRef<boolean>(false);

  const actualizarPendientes = useCallback(async (): Promise<number> => {
    try {
      const total = await contarAccionesPendientes();
      setPendientes(total);
      return total;
    } catch {
      return 0;
    }
  }, []);

  const sincronizar = useCallback(async () => {
    if (
      sesionExpiradaRef.current ||
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      sincronizandoRef.current
    ) {
      return;
    }

    sincronizandoRef.current = true;
    setSincronizando(true);
    try {
      const token = getAuthCookie();
      const apiUrl =
        typeof window !== 'undefined' && process.env.NODE_ENV !== 'test'
          ? ''
          : process.env.NEXT_PUBLIC_API_URL || '';
      const mapaAdjuntosResueltos = new Map<string, AdjuntoLocal>();
      const adjuntosFallidosTransitorios = new Set<string>();

      await sincronizarColaOutbox(async (accion) => {
        const authHeaders: Record<string, string> = {};
        if (token) {
          authHeaders['Authorization'] = `Bearer ${token}`;
          const userId = extractUserIdFromJwt(token);
          if (userId) {
            authHeaders['x-user-id'] = userId;
          }
        }

        let res: Response;
        if (accion.tipo === 'SUBIR_EVIDENCIA') {
          const evPayload = accion.payload as EvidenciaOutboxPayload;
          const blob = dataUrlToBlob(evPayload.dataUrl);
          const formData = construirFormDataEvidencia(
            blob,
            evPayload.nombreArchivo,
            evPayload.incidente_id,
            evPayload.reporte_terreno_id
          );
          try {
            res = await fetch(`${apiUrl}${accion.url}`, {
              method: accion.metodo,
              headers: authHeaders,
              body: formData,
            });
          } catch (err) {
            adjuntosFallidosTransitorios.add(evPayload.adjuntoLocalId);
            throw err;
          }
        } else if (accion.tipo === 'CERRAR_FAENA') {
          const rawPayload = { ...(accion.payload || {}) } as Record<string, unknown>;
          const pendientesLocalIds = Array.isArray(
            rawPayload._adjuntosPendientesLocalIds
          )
            ? (rawPayload._adjuntosPendientesLocalIds as string[])
            : [];
          delete rawPayload._adjuntosPendientesLocalIds;

          if (
            pendientesLocalIds.some((localId) =>
              adjuntosFallidosTransitorios.has(localId)
            )
          ) {
            return false;
          }

          const adjuntoIdsActuales = Array.isArray(rawPayload.adjunto_ids)
            ? [...(rawPayload.adjunto_ids as string[])]
            : [];
          const adjuntosActuales = Array.isArray(rawPayload.adjuntos)
            ? [...(rawPayload.adjuntos as Array<Record<string, unknown>>)]
            : [];

          for (const localId of pendientesLocalIds) {
            const resuelto = mapaAdjuntosResueltos.get(localId);
            if (resuelto?.id && !adjuntoIdsActuales.includes(resuelto.id)) {
              adjuntoIdsActuales.push(resuelto.id);
              const idxLocal = adjuntosActuales.findIndex((a) => a?.id === localId);
              const itemSincronizado = {
                id: resuelto.id,
                nombreArchivo: resuelto.nombreArchivo,
                url: resuelto.url,
                tipoMime: resuelto.tipoMime,
                tamanoBytes: resuelto.tamanoBytes,
              };
              if (idxLocal >= 0) {
                adjuntosActuales[idxLocal] = itemSincronizado;
              } else {
                adjuntosActuales.push(itemSincronizado);
              }
            }
          }

          const adjuntosFiltrados = adjuntosActuales.filter(
            (a) => typeof a?.id !== 'string' || !a.id.startsWith('local-')
          );

          const bodyCerrar: Record<string, unknown> = {
            ...rawPayload,
            ...(adjuntoIdsActuales.length > 0
              ? { adjunto_ids: adjuntoIdsActuales }
              : {}),
            ...(adjuntosFiltrados.length > 0 ? { adjuntos: adjuntosFiltrados } : {}),
          };
          if (adjuntoIdsActuales.length === 0) {
            delete bodyCerrar.adjunto_ids;
          }
          if (adjuntosFiltrados.length === 0) {
            delete bodyCerrar.adjuntos;
          }

          res = await fetch(`${apiUrl}${accion.url}`, {
            method: accion.metodo,
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify(bodyCerrar),
          });
        } else if (accion.tipo === 'SOLICITAR_APOYO') {
          const rawPayload = { ...(accion.payload || {}) } as Record<string, unknown>;
          delete rawPayload._localId;

          res = await fetch(`${apiUrl}${accion.url}`, {
            method: accion.metodo,
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify(rawPayload),
          });
        } else {
          let payloadAEnviar: Record<string, unknown> = accion.payload;
          if (accion.tipo === 'ENVIAR_REPORTE') {
            const clon: Record<string, unknown> = { ...accion.payload };
            const idsPendientes = Array.isArray(clon.__adjuntosLocalesPendientes)
              ? (clon.__adjuntosLocalesPendientes as unknown[]).filter(
                (id): id is string => typeof id === 'string' && id.length > 0
              )
              : [];
            delete clon.__adjuntosLocalesPendientes;

            const idsOrig = Array.isArray(clon.adjuntoIds)
              ? (clon.adjuntoIds as unknown[]).filter(
                (id): id is string => typeof id === 'string' && id.length > 0
              )
              : [];
            const adjsOrig = Array.isArray(clon.adjuntos)
              ? (clon.adjuntos as Array<Record<string, unknown>>)
              : [];

            const idsResueltos: string[] = [];
            const adjsResueltos: Array<Record<string, unknown>> = [];

            for (const id of idsOrig) {
              const resuelto = mapaAdjuntosResueltos.get(id);
              if (resuelto) {
                if (!idsResueltos.includes(resuelto.id)) {
                  idsResueltos.push(resuelto.id);
                }
                adjsResueltos.push({
                  id: resuelto.id,
                  nombreArchivo: resuelto.nombreArchivo,
                  url: resuelto.url,
                  tipoMime: resuelto.tipoMime,
                  tamanoBytes: resuelto.tamanoBytes,
                });
              } else if (!id.startsWith('local-') && !idsResueltos.includes(id)) {
                idsResueltos.push(id);
              }
            }

            for (const localId of idsPendientes) {
              const resuelto = mapaAdjuntosResueltos.get(localId);
              if (resuelto) {
                if (!idsResueltos.includes(resuelto.id)) {
                  idsResueltos.push(resuelto.id);
                }
                adjsResueltos.push({
                  id: resuelto.id,
                  nombreArchivo: resuelto.nombreArchivo,
                  url: resuelto.url,
                  tipoMime: resuelto.tipoMime,
                  tamanoBytes: resuelto.tamanoBytes,
                });
              }
            }

            for (const adj of adjsOrig) {
              const adjId = typeof adj.id === 'string' ? adj.id : undefined;
              const adjUrl = typeof adj.url === 'string' ? adj.url : '';
              if (adjId && mapaAdjuntosResueltos.has(adjId)) {
                const resuelto = mapaAdjuntosResueltos.get(adjId)!;
                if (!adjsResueltos.some((item) => item.id === resuelto.id)) {
                  adjsResueltos.push({
                    id: resuelto.id,
                    nombreArchivo: resuelto.nombreArchivo,
                    url: resuelto.url,
                    tipoMime: resuelto.tipoMime,
                    tamanoBytes: resuelto.tamanoBytes,
                  });
                }
              } else if (
                adjId &&
                !adjId.startsWith('local-') &&
                !adjUrl.startsWith('data:') &&
                !adjUrl.startsWith('blob:') &&
                !adjsResueltos.some((item) => item.id === adjId)
              ) {
                adjsResueltos.push(adj);
              }
            }

            clon.adjuntoIds = idsResueltos;
            clon.adjuntos = adjsResueltos;
            payloadAEnviar = clon;
          }

          res = await fetch(`${apiUrl}${accion.url}`, {
            method: accion.metodo,
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify(payloadAEnviar),
          });
        }

        if (res.status === 401) {
          sesionExpiradaRef.current = true;
          handleUnauthorizedSession();
          return false;
        }

        const esExito = res.ok;
        let esIdempotenteEnCurso = false;
        let esConflictoTerminal = false;

        if (res.status === 409) {
          if (accion.tipo === 'ACEPTAR_MISION' || accion.tipo === 'REPORTAR_LLEGADA') {
            try {
              const errJson = await res.clone().json();
              const msg = typeof errJson?.message === 'string' ? errJson.message : '';
              const esIdempotente =
                accion.tipo === 'ACEPTAR_MISION'
                  ? /EN_CURSO/i.test(msg)
                  : /llegada.*ya fue reportada|ya fue reportada previamente/i.test(msg);
              if (esIdempotente) {
                esIdempotenteEnCurso = true;
              } else {
                esConflictoTerminal = true;
              }
            } catch {
              esConflictoTerminal = true;
            }
          } else if (accion.tipo === 'ACTUALIZAR_TIPOLOGIA') {
            // Solo se mantiene en cola si el servidor indica que la misión aún
            // está pendiente de aceptación (DESPACHADA); conflictos por incidente
            // cerrado/resuelto o cualquier otro conflicto son terminales.
            try {
              const errJson = await res.clone().json();
              const msg = typeof errJson?.message === 'string' ? errJson.message : '';
              const esPendienteAceptacion =
                /DESPACHADA/i.test(msg) ||
                /pendiente\s+de\s+aceptaci[oó]n|debe\s+ser\s+aceptada|a[uú]n\s+no\s+.*aceptada/i.test(
                  msg
                );
              esConflictoTerminal = !esPendienteAceptacion;
            } catch {
              esConflictoTerminal = true;
            }
          } else {
            esConflictoTerminal = true;
          }
        }

        const esErrorIrrecuperable =
          res.status === 400 ||
          res.status === 403 ||
          res.status === 404 ||
          res.status === 413 ||
          res.status === 415 ||
          res.status === 422;

        const procesada =
          esExito || esIdempotenteEnCurso || esConflictoTerminal || esErrorIrrecuperable;

        if (accion.tipo === 'ACTUALIZAR_TIPOLOGIA') {
          const match = accion.url.match(/\/api\/incidentes\/([^/]+)\/tipologia/);
          const incidenteId = match?.[1];
          const misionId =
            typeof accion.payload?.misionId === 'string' && accion.payload.misionId
              ? accion.payload.misionId
              : undefined;

          if (esExito) {
            try {
              let local = misionId ? await obtenerMisionLocalPorId(misionId) : undefined;
              if (!local && incidenteId) {
                const todas = (await obtenerMisionesLocales()) || [];
                local = todas.find((m) => m.incidenteId === incidenteId);
              }
              if (local) {
                await guardarMisionLocal({
                  ...local,
                  sincronizacionPendiente: false,
                  actualizadoEn: new Date().toISOString(),
                });
              }
            } catch {
              // Ignorar fallos de persistencia secundaria
            }
          } else if (esConflictoTerminal || esErrorIrrecuperable) {
            try {
              let local = misionId ? await obtenerMisionLocalPorId(misionId) : undefined;
              if (!local && incidenteId) {
                const todas = (await obtenerMisionesLocales()) || [];
                local = todas.find((m) => m.incidenteId === incidenteId);
              }
              const targetMisionId = local?.id || misionId;
              if (local) {
                const datosRestaurados = { ...(local.datosAdicionales || {}) };
                delete datosRestaurados.tipologiaEvaluada;
                delete datosRestaurados.tipoIncidenteId;
                delete datosRestaurados.justificacionTipologia;
                delete datosRestaurados.fechaEvaluacionTipologia;
                delete datosRestaurados.esReclasificacion;

                await guardarMisionLocal({
                  ...local,
                  sincronizacionPendiente: false,
                  datosAdicionales: datosRestaurados,
                  actualizadoEn: new Date().toISOString(),
                });
              }
              if (typeof eliminarAccionOutbox === 'function') {
                await eliminarAccionOutbox(accion.id);
              }
              if (targetMisionId) {
                try {
                  await obtenerDetalleMision(targetMisionId);
                } catch {
                  // Ignorar fallo de reconciliación remota
                }
              }
              let mensajeError = '';
              try {
                const errJson = (await res.clone().json()) as {
                  message?: unknown;
                  error?: unknown;
                } | null;
                if (typeof errJson?.message === 'string') {
                  mensajeError = errJson.message;
                } else if (typeof errJson?.error === 'string') {
                  mensajeError = errJson.error;
                }
              } catch {
                // Sin cuerpo JSON legible
              }
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('sgrai:sync-error', {
                    detail: {
                      tipo: accion.tipo,
                      misionId: targetMisionId,
                      status: res.status,
                      mensaje: mensajeError,
                    },
                  })
                );
              }
            } catch {
              // Ignorar fallos al refrescar estado real
            }
          }
        }

        if (accion.tipo === 'AJUSTAR_PRIORIDAD') {
          const match = accion.url.match(/\/api\/incidentes\/([^/]+)\/prioridad/);
          const incidenteId = match?.[1];
          const misionId = accion.payload?.misionId as string | undefined;
          if (esExito || esConflictoTerminal || esErrorIrrecuperable) {
            try {
              let local = misionId ? await obtenerMisionLocalPorId(misionId) : undefined;
              if (!local && incidenteId) {
                const todas = await obtenerMisionesLocales();
                local = todas.find((m) => m.incidenteId === incidenteId);
              }
              const targetMisionId = local?.id || misionId;
              let detalleServidor: Awaited<ReturnType<typeof obtenerDetalleMision>> | undefined;
              if ((esConflictoTerminal || esErrorIrrecuperable) && targetMisionId) {
                try {
                  detalleServidor = await obtenerDetalleMision(targetMisionId);
                } catch {
                  // Si falla la consulta remota, se aplica rollback con la información local disponible
                }
              }

              if (local) {
                let prioridadServidor = local.prioridad;
                if (esExito) {
                  try {
                    const bodyJson = await res.clone().json();
                    if (bodyJson?.data?.incidente?.prioridad) {
                      prioridadServidor = bodyJson.data.incidente.prioridad;
                    }
                  } catch {
                    // Ignorar si no hay JSON
                  }
                } else if (detalleServidor && typeof detalleServidor.prioridad === 'string') {
                  prioridadServidor = detalleServidor.prioridad;
                } else {
                  const reportesLista = Array.isArray(local.datosAdicionales?.reportesPrioridad)
                    ? (local.datosAdicionales.reportesPrioridad as Array<Record<string, unknown>>)
                    : [];
                  const sincronizados = reportesLista.filter((rep) => rep.sincronizado === true);
                  const ultimoSincronizado = sincronizados[sincronizados.length - 1];
                  if (typeof ultimoSincronizado?.prioridadAsignada === 'string') {
                    prioridadServidor = ultimoSincronizado.prioridadAsignada;
                  } else if (
                    typeof local.datosAdicionales?.prioridadSugerida === 'string' &&
                    local.datosAdicionales.prioridadEvaluada === true &&
                    reportesLista.some((rep) => rep.sincronizado === false)
                  ) {
                    prioridadServidor = local.datosAdicionales.prioridadSugerida;
                  }
                }

                const reportesPrevios = Array.isArray(local.datosAdicionales?.reportesPrioridad)
                  ? esExito
                    ? (local.datosAdicionales.reportesPrioridad as Array<Record<string, unknown>>).map(
                        (rep) => ({
                          ...rep,
                          sincronizado: true,
                        })
                      )
                    : (local.datosAdicionales.reportesPrioridad as Array<Record<string, unknown>>).filter(
                        (rep) => rep.sincronizado === true
                      )
                  : local.datosAdicionales?.reportesPrioridad;

                if (esExito) {
                  await guardarMisionLocal({
                    ...local,
                    prioridad: prioridadServidor,
                    sincronizacionPendiente: false,
                    actualizadoEn: new Date().toISOString(),
                    datosAdicionales: {
                      ...local.datosAdicionales,
                      ...(reportesPrevios !== undefined
                        ? { reportesPrioridad: reportesPrevios }
                        : {}),
                    },
                  });
                } else {
                  const datosRestaurados: Record<string, unknown> = {
                    ...(local.datosAdicionales || {}),
                  };
                  delete datosRestaurados.prioridadEvaluada;
                  delete datosRestaurados.prioridadSugerida;
                  delete datosRestaurados.justificacionPrioridad;
                  delete datosRestaurados.versionReportePrioridad;
                  delete datosRestaurados.ultimoReportePrioridad;
                  if (reportesPrevios !== undefined) {
                    if (Array.isArray(reportesPrevios) && reportesPrevios.length > 0) {
                      datosRestaurados.reportesPrioridad = reportesPrevios;
                      datosRestaurados.ultimoReportePrioridad =
                        reportesPrevios[reportesPrevios.length - 1];
                    } else {
                      delete datosRestaurados.reportesPrioridad;
                    }
                  }
                  await guardarMisionLocal({
                    ...local,
                    prioridad: prioridadServidor,
                    sincronizacionPendiente: false,
                    actualizadoEn: new Date().toISOString(),
                    datosAdicionales: datosRestaurados,
                  });
                }
              }

              if (esConflictoTerminal || esErrorIrrecuperable) {
                if (targetMisionId && typeof window !== 'undefined' && window.localStorage) {
                  try {
                    const rawCache = window.localStorage.getItem(
                      'sgrai_evaluaciones_mision_v1'
                    );
                    if (rawCache) {
                      const parsedCache = JSON.parse(rawCache) as Record<
                        string,
                        Record<string, unknown>
                      >;
                      const entrada = parsedCache[targetMisionId];
                      if (entrada) {
                        delete entrada.prioridadEvaluada;
                        delete entrada.prioridadSugerida;
                        delete entrada.justificacionPrioridad;
                        delete entrada.versionReportePrioridad;
                        delete entrada.ultimoReportePrioridad;
                        if (Array.isArray(entrada.reportesPrioridad)) {
                          const restantes = (
                            entrada.reportesPrioridad as Array<Record<string, unknown>>
                          ).filter((rep) => rep.sincronizado === true);
                          if (restantes.length > 0) {
                            entrada.reportesPrioridad = restantes;
                            entrada.ultimoReportePrioridad =
                              restantes[restantes.length - 1];
                          } else {
                            delete entrada.reportesPrioridad;
                          }
                        }
                        window.localStorage.setItem(
                          'sgrai_evaluaciones_mision_v1',
                          JSON.stringify(parsedCache)
                        );
                      }
                    }
                  } catch {
                    // Ignorar errores de localStorage
                  }
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                let mensajeError = '';
                try {
                  const errJson = (await res.clone().json()) as {
                    message?: unknown;
                    error?: unknown;
                  } | null;
                  if (typeof errJson?.message === 'string') {
                    mensajeError = errJson.message;
                  } else if (typeof errJson?.error === 'string') {
                    mensajeError = errJson.error;
                  }
                } catch {
                  // Sin cuerpo JSON legible
                }
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: accion.tipo,
                        misionId: targetMisionId,
                        status: res.status,
                        mensaje: mensajeError,
                      },
                    })
                  );
                }
              }
            } catch {
              // Ignorar fallos de persistencia secundaria
            }
          }
        }

        if (accion.tipo === 'ACEPTAR_MISION') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/aceptar/);
          const misionId = match?.[1];
          if (misionId) {
            if (esExito || esIdempotenteEnCurso) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  let fechaInicioServidor =
                    local.fechaInicio || new Date().toISOString();
                  let estadoCuadrillaServidor: string | undefined;
                  let estadoPatrullaServidor: string | undefined;
                  let estadoIncidenteServidor: string | undefined;
                  let hitoAceptacionServidor: string | undefined;
                  if (esExito) {
                    try {
                      const bodyJson = await res.clone().json();
                      if (bodyJson?.data?.mision?.fechaInicio) {
                        fechaInicioServidor = bodyJson.data.mision.fechaInicio;
                      }
                      if (typeof bodyJson?.data?.cuadrilla?.estado === 'string') {
                        estadoCuadrillaServidor = bodyJson.data.cuadrilla.estado;
                      }
                      if (typeof bodyJson?.data?.patrulla?.estado === 'string') {
                        estadoPatrullaServidor = bodyJson.data.patrulla.estado;
                      }
                      if (typeof bodyJson?.data?.incidente?.estado === 'string') {
                        estadoIncidenteServidor = bodyJson.data.incidente.estado;
                      }
                      if (typeof bodyJson?.data?.hito?.descripcion === 'string') {
                        hitoAceptacionServidor = bodyJson.data.hito.descripcion;
                      }
                    } catch {
                      // Ignorar si la respuesta no contiene JSON
                    }
                  } else if (esIdempotenteEnCurso) {
                    try {
                      const detalleServidor = await obtenerDetalleMision(misionId);
                      if (detalleServidor) {
                        if (detalleServidor.fechaInicio) {
                          fechaInicioServidor = detalleServidor.fechaInicio;
                        }
                        if (typeof detalleServidor.datosAdicionales?.estadoCuadrilla === 'string') {
                          estadoCuadrillaServidor = detalleServidor.datosAdicionales.estadoCuadrilla;
                        }
                        if (typeof detalleServidor.datosAdicionales?.estadoPatrulla === 'string') {
                          estadoPatrullaServidor = detalleServidor.datosAdicionales.estadoPatrulla;
                        }
                        if (typeof detalleServidor.datosAdicionales?.estadoIncidente === 'string') {
                          estadoIncidenteServidor = detalleServidor.datosAdicionales.estadoIncidente;
                        }
                        if (typeof detalleServidor.datosAdicionales?.hitoAceptacion === 'string') {
                          hitoAceptacionServidor = detalleServidor.datosAdicionales.hitoAceptacion;
                        }
                      }
                    } catch {
                      // Ignorar fallo al consultar detalle
                    }
                    if (!hitoAceptacionServidor && typeof local.datosAdicionales?.hitoAceptacion === 'string') {
                      hitoAceptacionServidor = local.datosAdicionales.hitoAceptacion.replace(
                        /\s*\(Pendiente de sincronizar\)\s*$/i,
                        ''
                      );
                    }
                  }
                  const datosActualizados = {
                    ...(local.datosAdicionales || {}),
                    ...(typeof local.datosAdicionales?.hitoAceptacion === 'string'
                      ? {
                          hitoAceptacion: local.datosAdicionales.hitoAceptacion.replace(
                            /\s*\(Pendiente de sincronizar\)\s*$/i,
                            ''
                          ),
                        }
                      : {}),
                    ...(estadoCuadrillaServidor
                      ? { estadoCuadrilla: estadoCuadrillaServidor }
                      : {}),
                    ...(estadoPatrullaServidor
                      ? { estadoPatrulla: estadoPatrullaServidor }
                      : {}),
                    ...(estadoIncidenteServidor
                      ? { estadoIncidente: estadoIncidenteServidor }
                      : {}),
                    ...(hitoAceptacionServidor
                      ? {
                          hitoAceptacion: hitoAceptacionServidor.replace(
                            /\s*\(Pendiente de sincronizar\)\s*$/i,
                            ''
                          ),
                        }
                      : {}),
                  };
                  await guardarMisionLocal({
                    ...local,
                    estado: 'EN_CURSO',
                    fechaInicio: fechaInicioServidor,
                    sincronizacionPendiente: false,
                    ...(Object.keys(datosActualizados).length > 0
                      ? { datosAdicionales: datosActualizados }
                      : {}),
                    actualizadoEn: new Date().toISOString(),
                  });
                }
              } catch {
                // Ignorar fallos de lectura/escritura secundaria en IndexedDB
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  await guardarMisionLocal({
                    ...local,
                    sincronizacionPendiente: false,
                    actualizadoEn: new Date().toISOString(),
                  });
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
              } catch {
                // Ignorar fallos al refrescar estado real
              }
            }
          }
        }
        if (accion.tipo === 'SUBIR_EVIDENCIA') {
          const evPayload = accion.payload as EvidenciaOutboxPayload;
          if (esExito) {
            try {
              const bodyJson = await res.clone().json();
              const adjuntoDefinitivo = parsearAdjuntoDesdeRespuesta(bodyJson, {
                id: evPayload.adjuntoLocalId,
                nombreArchivo: evPayload.nombreArchivo,
                url: '',
                tipoMime: evPayload.tipoMime,
                tamanoBytes: evPayload.tamanoBytes,
                creadoEn: new Date().toISOString(),
                sincronizacionPendiente: false,
              });
              mapaAdjuntosResueltos.set(evPayload.adjuntoLocalId, adjuntoDefinitivo);
              await reemplazarAdjuntoLocalEnMision(
                evPayload.misionId,
                evPayload.adjuntoLocalId,
                adjuntoDefinitivo
              );
            } catch {
              // Ignorar fallos secundarios al actualizar caché de misión
            }
          } else if (esErrorIrrecuperable || esConflictoTerminal) {
            let serverMsg: string | undefined;
            try {
              const bodyErr = (await res.clone().json()) as {
                message?: unknown;
                error?: unknown;
              } | null;
              if (typeof bodyErr?.message === 'string' && bodyErr.message.trim()) {
                serverMsg = bodyErr.message.trim();
              } else if (typeof bodyErr?.error === 'string' && bodyErr.error.trim()) {
                serverMsg = bodyErr.error.trim();
              }
            } catch {
              // Sin cuerpo JSON legible
            }
            await marcarErrorAdjuntoLocalEnMision(
              evPayload.misionId,
              evPayload.adjuntoLocalId,
              extraerMensajeErrorHttp(res.status, serverMsg)
            );
          } else if (!procesada) {
            adjuntosFallidosTransitorios.add(evPayload.adjuntoLocalId);
          }
        }
        if (procesada && accion.tipo === 'ENVIAR_REPORTE') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/reporte/);
          const misionId = match?.[1];
          if (misionId) {
            if (esExito) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  const reportePrevio = local.datosAdicionales?.reporteVerificacion as
                    | Record<string, unknown>
                    | undefined;
                  await guardarMisionLocal({
                    ...local,
                    estado: 'COMPLETADA',
                    sincronizacionPendiente: false,
                    actualizadoEn: new Date().toISOString(),
                    datosAdicionales: {
                      ...local.datosAdicionales,
                      ...(reportePrevio
                        ? {
                          reporteVerificacion: {
                            ...reportePrevio,
                            sincronizado: true,
                          },
                        }
                        : {}),
                    },
                  });
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:mision-sincronizada', {
                      detail: { misionId },
                    })
                  );
                }
              } catch {
                // Ignorar fallos de persistencia secundaria
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  const datosRestaurados = { ...(local.datosAdicionales || {}) };
                  delete datosRestaurados.reporteVerificacionEnviado;
                  delete datosRestaurados.reporteVerificacionEnviadoEn;
                  delete datosRestaurados.dictamenVerificacion;
                  delete datosRestaurados.reporteVerificacion;
                  if (Array.isArray(datosRestaurados.reportesTerreno)) {
                    datosRestaurados.reportesTerreno = (
                      datosRestaurados.reportesTerreno as Array<Record<string, unknown>>
                    ).filter((r) => r.tipoReporte !== 'VERIFICACION_CIERRE');
                  }
                  await guardarMisionLocal({
                    ...local,
                    estado: 'EN_CURSO',
                    sincronizacionPendiente: false,
                    datosAdicionales: datosRestaurados,
                    actualizadoEn: new Date().toISOString(),
                  });
                }
                if (typeof window !== 'undefined' && window.localStorage) {
                  try {
                    const rawCache = window.localStorage.getItem('sgrai_evaluaciones_mision_v1');
                    if (rawCache) {
                      const parsedCache = JSON.parse(rawCache) as Record<
                        string,
                        Record<string, unknown>
                      >;
                      if (parsedCache[misionId]) {
                        delete parsedCache[misionId].reporteVerificacionEnviado;
                        delete parsedCache[misionId].reporteVerificacion;
                        delete parsedCache[misionId].dictamenVerificacion;
                        window.localStorage.setItem(
                          'sgrai_evaluaciones_mision_v1',
                          JSON.stringify(parsedCache)
                        );
                      }
                    }
                  } catch {
                    // Ignorar errores de localStorage
                  }
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: accion.tipo,
                        misionId,
                        status: res.status,
                      },
                    })
                  );
                }
              } catch {
                // Ignorar fallos al refrescar estado real
              }
            }
          }
        }
        if (procesada && accion.tipo === 'CERRAR_FAENA') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/cerrar/);
          const misionId = match?.[1];
          if (misionId) {
            if (esExito) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                let fechaCierreServidor =
                  (local?.datosAdicionales?.fechaCierre as string | undefined) ||
                  new Date().toISOString();
                let reporteTerrenoIdServidor =
                  local?.datosAdicionales?.reporteTerrenoId;
                let reporteTerrenoServidor: Record<string, unknown> | undefined;
                let recursosActualizados: RecursoActualizadoSaldo[] | undefined;

                try {
                  const bodyJson = await res.clone().json();
                  if (bodyJson?.data?.mision?.fechaCierre) {
                    fechaCierreServidor = bodyJson.data.mision.fechaCierre;
                  }
                  if (bodyJson?.data?.reporteTerreno?.id) {
                    reporteTerrenoIdServidor = bodyJson.data.reporteTerreno.id;
                    reporteTerrenoServidor = bodyJson.data.reporteTerreno as Record<
                      string,
                      unknown
                    >;
                  }
                  if (Array.isArray(bodyJson?.data?.recursosActualizados)) {
                    recursosActualizados = bodyJson.data
                      .recursosActualizados as RecursoActualizadoSaldo[];
                  }
                } catch {
                  // Ignorar si la respuesta no contiene JSON
                }

                if (local) {
                  const reporteCuadrillaPrevio = local.datosAdicionales
                    ?.reporteCuadrilla as Record<string, unknown> | undefined;
                  const reportesTerrenoPrevios = Array.isArray(
                    local.datosAdicionales?.reportesTerreno
                  )
                    ? (local.datosAdicionales.reportesTerreno as Array<
                      Record<string, unknown>
                    >)
                    : [];

                  let reportesTerrenoActualizados = reportesTerrenoPrevios;
                  if (reporteTerrenoServidor) {
                    const sinTemporales = reportesTerrenoPrevios.filter(
                      (r) =>
                        !(
                          typeof r?.id === 'string' &&
                          r.id.startsWith('rep-cuadrilla-')
                        ) && r?.id !== reporteTerrenoServidor.id
                    );
                    reportesTerrenoActualizados = [
                      reporteTerrenoServidor,
                      ...sinTemporales,
                    ];
                  }

                  await guardarMisionLocal({
                    ...local,
                    estado: 'COMPLETADA',
                    sincronizacionPendiente: false,
                    actualizadoEn: fechaCierreServidor,
                    datosAdicionales: {
                      ...local.datosAdicionales,
                      estadoCuadrilla: 'DISPONIBLE',
                      fechaCierre: fechaCierreServidor,
                      reporteCuadrillaEnviado: true,
                      reportesTerreno: reportesTerrenoActualizados,
                      ...(reporteTerrenoIdServidor
                        ? { reporteTerrenoId: reporteTerrenoIdServidor }
                        : {}),
                      ...(reporteCuadrillaPrevio
                        ? {
                          reporteCuadrilla: {
                            ...reporteCuadrillaPrevio,
                            ...(typeof reporteTerrenoIdServidor === 'string'
                              ? { id: reporteTerrenoIdServidor }
                              : {}),
                            sincronizado: true,
                          },
                        }
                        : {}),
                    },
                  });
                }

                await actualizarSaldosCatalogoRecursosLocal(recursosActualizados);

                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:mision-sincronizada', {
                      detail: { misionId },
                    })
                  );
                }
              } catch {
                // Ignorar fallos de persistencia secundaria
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                let msgServidor = '';
                try {
                  const errJson = (await res.clone().json()) as {
                    message?: unknown;
                    error?: unknown;
                  } | null;
                  if (typeof errJson?.message === 'string' && errJson.message.trim()) {
                    msgServidor = errJson.message.trim();
                  } else if (
                    typeof errJson?.error === 'string' &&
                    errJson.error.trim()
                  ) {
                    msgServidor = errJson.error.trim();
                  }
                } catch {
                  // Sin cuerpo JSON legible
                }

                if (typeof revertirCierreCuadrillaOptimista === 'function') {
                  await revertirCierreCuadrillaOptimista(misionId);
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: accion.tipo,
                        misionId,
                        status: res.status,
                        mensaje:
                          msgServidor ||
                          'El cierre de misión enviado sin conexión fue rechazado por el servidor. Corrige los datos y vuelve a enviarlo.',
                      },
                    })
                  );
                }
              } catch {
                // Ignorar fallos al reconciliar con el servidor
              }
            }
          }
        }
        if (accion.tipo === 'REPORTAR_CIERRE_RECUPERACION') {
          const match = accion.url.match(
            /\/api\/misiones\/([^/]+)\/reportar-cierre-recuperacion/
          );
          const misionId = match?.[1];
          if (misionId) {
            if (esExito) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  let reporteServidor: unknown = undefined;
                  try {
                    const bodyJson = await res.clone().json();
                    if (bodyJson?.data?.reportePatrulla) {
                      reporteServidor = bodyJson.data.reportePatrulla;
                    }
                  } catch {
                    // Sin cuerpo JSON legible
                  }

                  const datosPrevios = local.datosAdicionales || {};
                  const recPrevia =
                    datosPrevios.recuperacion &&
                      typeof datosPrevios.recuperacion === 'object'
                      ? (datosPrevios.recuperacion as Record<string, unknown>)
                      : undefined;

                  await guardarMisionLocal({
                    ...local,
                    sincronizacionPendiente: false,
                    ...(reporteServidor && recPrevia
                      ? {
                        datosAdicionales: {
                          ...datosPrevios,
                          recuperacion: {
                            ...recPrevia,
                            reportePatrulla: reporteServidor,
                          },
                        },
                      }
                      : {}),
                    actualizadoEn: new Date().toISOString(),
                  });
                }
              } catch {
                // Ignorar fallos de persistencia secundaria
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                let msgServidor = '';
                try {
                  const errJson = (await res.clone().json()) as {
                    message?: unknown;
                    error?: unknown;
                  } | null;
                  if (typeof errJson?.message === 'string' && errJson.message.trim()) {
                    msgServidor = errJson.message.trim();
                  } else if (
                    typeof errJson?.error === 'string' &&
                    errJson.error.trim()
                  ) {
                    msgServidor = errJson.error.trim();
                  }
                } catch {
                  // Sin cuerpo JSON legible
                }

                if (typeof revertirReporteRecuperacionOptimista === 'function') {
                  await revertirReporteRecuperacionOptimista(misionId);
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: accion.tipo,
                        misionId,
                        status: res.status,
                        mensaje:
                          msgServidor ||
                          'El reporte de cierre de recuperación enviado sin conexión fue rechazado por el servidor.',
                      },
                    })
                  );
                }
              } catch {
                // Ignorar fallos al reconciliar con el servidor
              }
            }
          }
        }

        if (procesada && accion.tipo === 'SOLICITAR_APOYO') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/apoyo/);
          const misionId = match?.[1];
          const localIdAccion =
            typeof accion.payload?._localId === 'string'
              ? accion.payload._localId
              : undefined;
          if (misionId) {
            if (esExito) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  let idServidor: string | undefined;
                  try {
                    const bodyJson = await res.clone().json();
                    const rep =
                      bodyJson?.data?.reporteTerreno ?? bodyJson?.data?.reporte;
                    const idExtraido = bodyJson?.data?.reporteId ?? rep?.id;
                    if (typeof idExtraido === 'string' && idExtraido.trim()) {
                      idServidor = idExtraido;
                    }
                  } catch {
                    // Ignorar si no hay JSON
                  }
                  const listaActual = Array.isArray(
                    local.datosAdicionales?.solicitudesApoyoLocales
                  )
                    ? (local.datosAdicionales.solicitudesApoyoLocales as Array<
                      Record<string, unknown>
                    >)
                    : [];
                  const listaActualizada = listaActual.map((item) => {
                    const coincide = localIdAccion
                      ? item.localId === localIdAccion
                      : item.sincronizado === false;
                    if (!coincide) return item;
                    return {
                      ...item,
                      ...(idServidor ? { id: idServidor } : {}),
                      sincronizado: true,
                    };
                  });
                  const quedanPendientes = listaActualizada.some(
                    (item) => item.sincronizado === false
                  );
                  await guardarMisionLocal({
                    ...local,
                    sincronizacionPendiente: quedanPendientes,
                    actualizadoEn: new Date().toISOString(),
                    datosAdicionales: {
                      ...(local.datosAdicionales || {}),
                      requiereApoyoAdicional: true,
                      solicitudesApoyoLocales: listaActualizada,
                    },
                  });
                }
              } catch {
                // Ignorar fallos de persistencia secundaria
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }

                let mensajeError = 'La central rechazó la solicitud de apoyo adicional.';
                try {
                  const errJson = await res.clone().json();
                  if (typeof errJson?.message === 'string' && errJson.message.trim()) {
                    mensajeError = errJson.message.trim();
                  } else if (typeof errJson?.error === 'string' && errJson.error.trim()) {
                    mensajeError = errJson.error.trim();
                  }
                } catch {
                  // Ignorar si la respuesta no contiene JSON
                }

                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  const listaActual = Array.isArray(
                    local.datosAdicionales?.solicitudesApoyoLocales
                  )
                    ? (local.datosAdicionales.solicitudesApoyoLocales as Array<
                      Record<string, unknown>
                    >)
                    : [];
                  const listaFiltrada = localIdAccion
                    ? listaActual.filter((item) => item.localId !== localIdAccion)
                    : listaActual.filter((item) => item.sincronizado !== false);
                  const quedanPendientes = listaFiltrada.some(
                    (item) => item.sincronizado === false
                  );
                  const requiereApoyoAdicional = listaFiltrada.length > 0;
                  const requiereCuadrillaAdicional = listaFiltrada.some((item) =>
                    Boolean(item.requiereCuadrillaAdicional)
                  );
                  const primerDetalle = listaFiltrada[0]?.detalleApoyoRequerido;
                  const ultimoDetalleApoyoRequerido =
                    typeof primerDetalle === 'string' && primerDetalle.trim()
                      ? primerDetalle
                      : null;

                  await guardarMisionLocal({
                    ...local,
                    sincronizacionPendiente: quedanPendientes,
                    actualizadoEn: new Date().toISOString(),
                    datosAdicionales: {
                      ...(local.datosAdicionales || {}),
                      requiereApoyoAdicional,
                      requiereCuadrillaAdicional,
                      ultimoDetalleApoyoRequerido,
                      solicitudesApoyoLocales: listaFiltrada,
                    },
                  });
                }

                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: 'SOLICITAR_APOYO',
                        misionId,
                        status: res.status,
                        mensaje: mensajeError,
                      },
                    })
                  );
                }

                await obtenerDetalleMision(misionId);
              } catch {
                // Ignorar fallos al reconciliar con el servidor
              }
            }
          }
        }

        if (accion.tipo === 'REPORTAR_LLEGADA') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/llegada/);
          const misionId = match?.[1];
          if (misionId) {
            if (esExito || esIdempotenteEnCurso) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  let fechaRegistro =
                    local.fechaLlegada || local.fechaInicio || new Date().toISOString();
                  if (esExito) {
                    try {
                      const bodyJson = await res.clone().json();
                      if (bodyJson?.data?.registradoEn) {
                        fechaRegistro = bodyJson.data.registradoEn;
                      }
                    } catch {
                      // Ignorar si no contiene JSON parseable
                    }
                  }
                  const datosActualizados = { ...(local.datosAdicionales || {}) };
                  if (typeof datosActualizados.hitoLlegada === 'string') {
                    datosActualizados.hitoLlegada = datosActualizados.hitoLlegada.replace(
                      /\s*\(Pendiente de sincronizar\)\s*$/i,
                      ''
                    );
                  }
                  await guardarMisionLocal({
                    ...local,
                    estado: 'EN_CURSO',
                    fechaLlegada: fechaRegistro,
                    fechaInicio: local.fechaInicio || fechaRegistro,
                    sincronizacionPendiente: false,
                    ...(Object.keys(datosActualizados).length > 0
                      ? { datosAdicionales: datosActualizados }
                      : {}),
                    actualizadoEn: new Date().toISOString(),
                  });
                }
              } catch {
                // Ignorar fallo secundario de actualización IndexedDB
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                let msgServidor = '';
                try {
                  const errJson = (await res.clone().json()) as {
                    message?: unknown;
                    error?: unknown;
                  } | null;
                  if (typeof errJson?.message === 'string' && errJson.message.trim()) {
                    msgServidor = errJson.message.trim();
                  } else if (
                    typeof errJson?.error === 'string' &&
                    errJson.error.trim()
                  ) {
                    msgServidor = errJson.error.trim();
                  }
                } catch {
                  // Sin cuerpo JSON legible
                }

                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  const datosRestaurados = { ...(local.datosAdicionales || {}) };
                  delete datosRestaurados.hitoLlegada;
                  await guardarMisionLocal({
                    ...local,
                    fechaLlegada: null,
                    sincronizacionPendiente: false,
                    datosAdicionales: datosRestaurados,
                    actualizadoEn: new Date().toISOString(),
                  });
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('sgrai:sync-error', {
                      detail: {
                        tipo: accion.tipo,
                        misionId,
                        status: res.status,
                        mensaje:
                          msgServidor ||
                          'El reporte de llegada a terreno enviado sin conexión fue rechazado por el servidor.',
                      },
                    })
                  );
                }
              } catch {
                // Ignorar fallos al refrescar estado real
              }
            }
          }
        }

        if (procesada && accion.tipo === 'RECHAZAR_MISION') {
          const match = accion.url.match(/\/api\/misiones\/([^/]+)\/rechazar/);
          const misionId = match?.[1];
          if (misionId) {
            if (esExito) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  let actualizadoServidor = local.actualizadoEn || new Date().toISOString();
                  try {
                    const bodyJson = await res.clone().json();
                    if (bodyJson?.data?.mision?.actualizadoEn) {
                      actualizadoServidor = bodyJson.data.mision.actualizadoEn;
                    }
                  } catch {
                    // Ignorar si no contiene JSON parseable
                  }
                  await guardarMisionLocal({
                    ...local,
                    estado: 'RECHAZADA',
                    sincronizacionPendiente: false,
                    actualizadoEn: actualizadoServidor,
                  });
                }
              } catch {
                // Ignorar fallos de lectura/escritura secundaria en IndexedDB
              }
            } else if (esConflictoTerminal || esErrorIrrecuperable) {
              try {
                const local = await obtenerMisionLocalPorId(misionId);
                if (local) {
                  const datosRestaurados = { ...(local.datosAdicionales || {}) };
                  delete datosRestaurados.justificacionRechazo;
                  await guardarMisionLocal({
                    ...local,
                    estado: local.estado === 'RECHAZADA' ? 'DESPACHADA' : local.estado,
                    sincronizacionPendiente: false,
                    datosAdicionales: datosRestaurados,
                    actualizadoEn: new Date().toISOString(),
                  });
                }
                if (typeof eliminarAccionOutbox === 'function') {
                  await eliminarAccionOutbox(accion.id);
                }
                await obtenerDetalleMision(misionId);
              } catch {
                // Ignorar fallos al refrescar estado real tras rollback local
              }
            }
          }
        }
        if (procesada && accion.tipo === 'ACK_NOTIFICACION') {
          const matchNotif = accion.url.match(
            /\/api\/terreno\/notificaciones\/([^/]+)\/estado/
          );
          const notificacionId =
            matchNotif?.[1] ||
            (typeof accion.payload?.notificacionId === 'string'
              ? accion.payload.notificacionId
              : undefined);

          if (notificacionId && (esExito || res.status === 404 || res.status === 409)) {
            try {
              const previa =
                typeof obtenerNotificacionLocal === 'function'
                  ? await obtenerNotificacionLocal(notificacionId)
                  : undefined;
              const estadoObjetivo: 'RECIBIDA' | 'LEIDA' =
                accion.payload?.estado === 'LEIDA' || previa?.estado === 'LEIDA'
                  ? 'LEIDA'
                  : 'RECIBIDA';
              const misionIdNotif =
                previa?.misionId ||
                (typeof accion.payload?.misionId === 'string'
                  ? accion.payload.misionId
                  : '');

              if (typeof guardarNotificacionLocal === 'function') {
                await guardarNotificacionLocal({
                  notificacionId,
                  misionId: misionIdNotif,
                  estado: estadoObjetivo,
                  procesadoEn: new Date().toISOString(),
                });
              }
            } catch {
              // Ignorar fallos de persistencia secundaria en notificaciones
            }
          }
        }

        return procesada;
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sgrai:outbox-synced'));
        window.dispatchEvent(new CustomEvent('sgrai:mision_actualizada'));
      }
    } catch (err) {
      console.warn('[OfflineQueue] Error durante la sincronización:', err);
    } finally {
      await actualizarPendientes();
      sincronizandoRef.current = false;
      setSincronizando(false);
    }
  }, [actualizarPendientes]);

  useEffect(() => {
    const verificarYSincronizar = async () => {
      if (sesionExpiradaRef.current) return;
      const total = await actualizarPendientes();
      if (
        !sesionExpiradaRef.current &&
        typeof navigator !== 'undefined' &&
        navigator.onLine &&
        total > 0 &&
        !sincronizandoRef.current
      ) {
        await sincronizar();
      }
    };

    void verificarYSincronizar();

    const handleOnline = () => {
      setOnline(true);
      void sincronizar();
    };

    const handleOffline = () => {
      setOnline(false);
      void actualizarPendientes();
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && (event.data as { type?: string }).type === 'PROCESS_OFFLINE_QUEUE') {
        void sincronizar();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      typeof navigator.serviceWorker?.addEventListener === 'function'
    ) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    // Revisar periódicamente el outbox y sincronizar si hay conexión activa y pendientes
    const interval = setInterval(() => {
      void verificarYSincronizar();
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (
        typeof navigator !== 'undefined' &&
        'serviceWorker' in navigator &&
        typeof navigator.serviceWorker?.removeEventListener === 'function'
      ) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      clearInterval(interval);
    };
  }, [sincronizar, actualizarPendientes]);

  let status: ConnectionStatus = 'connected';
  if (sincronizando) {
    status = 'syncing';
  } else if (!online) {
    status = 'offline';
  } else if (pendientes > 0) {
    status = 'syncing';
  }

  return {
    online,
    sincronizando,
    pendientes,
    status,
    sincronizar,
    actualizarPendientes,
  };
}
