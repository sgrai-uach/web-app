import { describe, it, expect } from 'vitest';
import {
  guardarMisionesLocales,
  obtenerMisionesLocales,
  obtenerMisionLocalPorId,
  guardarMisionLocal,
  limpiarMisionesLocales,
  limpiarAlmacenamientoOffline,
  obtenerEvaluacionMisionCache,
  guardarCatalogoLocal,
  obtenerCatalogoLocal,
  encolarAccionOutbox,
  obtenerAccionesOutbox,
  eliminarAccionOutbox,
  contarAccionesPendientes,
  sincronizarColaOutbox,
  revertirCierreCuadrillaOptimista,
} from '../offlineQueue';
import type { MisionLocal } from '@/types/offline';

describe('offlineQueue (IndexedDB Offline Store)', () => {
  const misionEjemplo: MisionLocal = {
    id: 'mision-01',
    incidenteId: 'inc-01',
    codigoIncidente: 'INC-2026-0001',
    tipologia: 'CAIDA_ARBOL',
    direccion: 'Av. Alemania 450, Valdivia',
    coordenadas: { lat: -39.81, lng: -73.24 },
    prioridad: 'ALTA',
    estado: 'ASIGNADA',
    fechaDespacho: '2026-10-27T10:00:00Z',
    actualizadoEn: '2026-10-27T10:00:00Z',
  };

  it('guarda y recupera misiones en IndexedDB', async () => {
    await guardarMisionesLocales([misionEjemplo]);
    const mision = await obtenerMisionLocalPorId('mision-01');
    expect(mision).toBeDefined();
    expect(mision?.codigoIncidente).toBe('INC-2026-0001');

    const lista = await obtenerMisionesLocales();
    expect(lista.length).toBeGreaterThanOrEqual(1);
  });

  it('guarda y recupera catálogos en IndexedDB', async () => {
    const tipologias = [
      { id: '1', nombre: 'Árbol Caído' },
      { id: '2', nombre: 'Inundación' },
    ];
    await guardarCatalogoLocal('tipologias', tipologias);

    const recuperadas = await obtenerCatalogoLocal('tipologias');
    expect(recuperadas).toEqual(tipologias);
  });

  it('encola acciones en outbox y reporta conteo de pendientes', async () => {
    const accion = await encolarAccionOutbox({
      tipo: 'ACEPTAR_MISION',
      url: '/api/misiones/mision-01/aceptar',
      metodo: 'POST',
      payload: { misionId: 'mision-01' },
    });

    expect(accion.id).toBeDefined();
    expect(accion.intentos).toBe(0);

    const pendientes = await contarAccionesPendientes();
    expect(pendientes).toBeGreaterThan(0);

    const listaOutbox = await obtenerAccionesOutbox();
    expect(listaOutbox.some((a) => a.id === accion.id)).toBe(true);

    await eliminarAccionOutbox(accion.id);
  });

  it('sincroniza cola procesando y eliminando mutaciones exitosas', async () => {
    const accion1 = await encolarAccionOutbox({
      tipo: 'REPORTAR_LLEGADA',
      url: '/api/misiones/mision-01/llegada',
      metodo: 'POST',
      payload: { lat: -39.81, lng: -73.24 },
    });

    const resultado = await sincronizarColaOutbox(async (item) => {
      return item.id === accion1.id;
    });

    expect(resultado.exitosas).toBeGreaterThanOrEqual(1);
    const listaActual = await obtenerAccionesOutbox();
    expect(listaActual.some((a) => a.id === accion1.id)).toBe(false);
  });

  it('preserva evaluaciones cacheadas de misión ante limpiarAlmacenamientoOffline y las refusiona al guardar misiones', async () => {
    const misionConEvaluaciones: MisionLocal = {
      ...misionEjemplo,
      id: 'mision-cambio-usuario',
      tipologia: 'Inundación',
      estado: 'EN_CURSO',
      datosAdicionales: {
        tipologiaEvaluada: true,
        esReclasificacion: true,
        justificacionTipologia: 'Desborde verificado en terreno.',
        evaluadorTipologia: {
          id: 'usr-patrulla-1',
          nombre: 'Patrulla Uno',
          email: 'patrulla@valdivia.cl',
        },
        prioridadEvaluada: true,
        versionReportePrioridad: 1,
      },
    };

    await guardarMisionLocal(misionConEvaluaciones);
    expect(obtenerEvaluacionMisionCache('mision-cambio-usuario')?.tipologiaEvaluada).toBe(true);

    // Simula logout() del primer usuario
    await limpiarAlmacenamientoOffline();
    expect(await obtenerMisionLocalPorId('mision-cambio-usuario')).toBeUndefined();
    expect(obtenerEvaluacionMisionCache('mision-cambio-usuario')?.prioridadEvaluada).toBe(true);

    // Simula login de patrulla2@valdivia.cl y sincronización resumida desde GET /api/misiones
    await guardarMisionesLocales([
      {
        ...misionEjemplo,
        id: 'mision-cambio-usuario',
        tipologia: 'Caída de árbol',
        estado: 'EN_CURSO',
      },
    ]);

    const restaurada = await obtenerMisionLocalPorId('mision-cambio-usuario');
    expect(restaurada?.tipologia).toBe('Inundación');
    expect(restaurada?.datosAdicionales?.tipologiaEvaluada).toBe(true);
    expect(restaurada?.datosAdicionales?.prioridadEvaluada).toBe(true);
    expect(restaurada?.datosAdicionales?.evaluadorTipologia).toEqual({
      id: 'usr-patrulla-1',
      nombre: 'Patrulla Uno',
      email: 'patrulla@valdivia.cl',
    });
  });

  it('respeta el orden causal por misión en sincronizarColaOutbox si una acción previa falla', async () => {
    const misionId = 'mision-causal-01';
    const aceptar = await encolarAccionOutbox({
      tipo: 'ACEPTAR_MISION',
      url: `/api/misiones/${misionId}/aceptar`,
      metodo: 'POST',
      payload: { misionId },
    });
    const tipificar = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-causal-01/tipologia',
      metodo: 'PATCH',
      payload: {
        misionId,
        tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
        justificacion: 'Cambio tras llegada',
      },
    });

    const ejecutadas: string[] = [];
    await sincronizarColaOutbox(async (accion) => {
      ejecutadas.push(accion.id);
      return accion.id !== aceptar.id;
    });

    expect(ejecutadas).toContain(aceptar.id);
    expect(ejecutadas).not.toContain(tipificar.id);

    await eliminarAccionOutbox(aceptar.id);
    await eliminarAccionOutbox(tipificar.id);
  });

  it('preserva cambios locales pendientes en guardarMisionesLocales si hay acciones en outbox', async () => {
    const misionLocalPendiente: MisionLocal = {
      ...misionEjemplo,
      id: 'mision-pendiente-01',
      incidenteId: 'inc-pendiente-01',
      tipologia: 'Inundación',
      sincronizacionPendiente: true,
      datosAdicionales: { tipologiaEvaluada: true },
    };
    await guardarMisionesLocales([misionLocalPendiente]);
    const accion = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-pendiente-01/tipologia',
      metodo: 'PATCH',
      payload: { misionId: 'mision-pendiente-01' },
    });

    await guardarMisionesLocales([
      {
        ...misionLocalPendiente,
        tipologia: 'Caída de árbol',
        sincronizacionPendiente: false,
        datosAdicionales: { trabajo: 'Remoto' },
      },
    ]);

    const recuperada = await obtenerMisionLocalPorId('mision-pendiente-01');
    expect(recuperada?.tipologia).toBe('Inundación');
    expect(recuperada?.sincronizacionPendiente).toBe(true);
    expect(recuperada?.datosAdicionales?.tipologiaEvaluada).toBe(true);

    await eliminarAccionOutbox(accion.id);
  });

  it('deduplica acciones en outbox con mismo tipo y url (BUG-H36-PWA-04)', async () => {
    const primera = await encolarAccionOutbox({
      tipo: 'ACEPTAR_MISION',
      url: '/api/misiones/mision-dup/aceptar',
      metodo: 'POST',
      payload: { latitud: -39.81, longitud: -73.24 },
    });

    const segunda = await encolarAccionOutbox({
      tipo: 'ACEPTAR_MISION',
      url: '/api/misiones/mision-dup/aceptar',
      metodo: 'POST',
      payload: { latitud: -39.82, longitud: -73.25 },
    });

    expect(segunda.id).toBe(primera.id);
    const accionesMismoTipoUrl = (await obtenerAccionesOutbox()).filter(
      (a) => a.tipo === 'ACEPTAR_MISION' && a.url === '/api/misiones/mision-dup/aceptar'
    );
    expect(accionesMismoTipoUrl).toHaveLength(1);
    expect(accionesMismoTipoUrl[0].payload).toEqual({ latitud: -39.82, longitud: -73.25 });

    await eliminarAccionOutbox(primera.id);
  });

  it('preserva misión EN_CURSO con ACTUALIZAR_TIPOLOGIA en outbox y elimina obsoletas sin pendientes en guardarMisionesLocales (BUG-H37-PWA-03)', async () => {
    const misionObsoleta: MisionLocal = {
      ...misionEjemplo,
      id: 'mision-obsoleta-01',
      incidenteId: 'inc-obsoleto-01',
      estado: 'FINALIZADA',
      sincronizacionPendiente: false,
    };
    const misionEnCursoPendiente: MisionLocal = {
      ...misionEjemplo,
      id: 'mision-en-curso-tip-01',
      incidenteId: 'inc-en-curso-tip-01',
      estado: 'EN_CURSO',
      tipologia: 'Inundación',
      sincronizacionPendiente: true,
      datosAdicionales: { tipologiaEvaluada: true },
    };

    await guardarMisionesLocales([misionObsoleta, misionEnCursoPendiente]);
    const accion = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-en-curso-tip-01/tipologia',
      metodo: 'PATCH',
      payload: {
        misionId: 'mision-en-curso-tip-01',
        tipoIncidenteId: '40000000-0000-4000-8000-000000000001',
        justificacion: 'Inundación constatada en terreno',
      },
    });

    // Sincronización trae versión remota desactualizada y ya no incluye misionObsoleta
    await guardarMisionesLocales([
      {
        ...misionEnCursoPendiente,
        tipologia: 'Caída de árbol',
        sincronizacionPendiente: false,
        datosAdicionales: { trabajo: 'Remoto' },
      },
    ]);

    const obsoleta = await obtenerMisionLocalPorId('mision-obsoleta-01');
    const preservada = await obtenerMisionLocalPorId('mision-en-curso-tip-01');

    expect(obsoleta).toBeUndefined();
    expect(preservada?.estado).toBe('EN_CURSO');
    expect(preservada?.tipologia).toBe('Inundación');
    expect(preservada?.sincronizacionPendiente).toBe(true);
    expect(preservada?.datosAdicionales?.tipologiaEvaluada).toBe(true);

    await eliminarAccionOutbox(accion.id);
  });
  it('limpia almacenamiento offline y misiones locales correctamente', async () => {
    await guardarMisionesLocales([misionEjemplo]);
    await encolarAccionOutbox({
      tipo: 'RECHAZAR_MISION',
      url: '/api/misiones/mision-01/rechazar',
      metodo: 'POST',
      payload: { justificacion_rechazo: 'Falla mecánica' },
    });

    await limpiarMisionesLocales();
    const misiones = await obtenerMisionesLocales();
    expect(misiones.length).toBe(0);

    await limpiarAlmacenamientoOffline();
    const pendientes = await contarAccionesPendientes();
    expect(pendientes).toBe(0);
  });

  it('preserva prioridad optimista y reportes locales en guardarMisionesLocales si existe AJUSTAR_PRIORIDAD en outbox (BUG-INT-PWA-09)', async () => {
    const misionPrioridadPendiente: MisionLocal = {
      ...misionEjemplo,
      id: 'mision-prio-pendiente-01',
      incidenteId: 'inc-prio-pendiente-01',
      estado: 'EN_CURSO',
      prioridad: 'CRITICA',
      sincronizacionPendiente: true,
      datosAdicionales: {
        prioridadEvaluada: true,
        versionReportePrioridad: 1,
        reportesPrioridad: [{ versionReporte: 1, prioridadAsignada: 'CRITICA', sincronizado: false }],
      },
    };

    await guardarMisionesLocales([misionPrioridadPendiente]);
    const accion = await encolarAccionOutbox({
      tipo: 'AJUSTAR_PRIORIDAD',
      url: '/api/incidentes/inc-prio-pendiente-01/prioridad',
      metodo: 'PATCH',
      payload: {
        misionId: 'mision-prio-pendiente-01',
        prioridad: 'CRITICA',
      },
    });

    await guardarMisionesLocales([
      {
        ...misionPrioridadPendiente,
        prioridad: 'MEDIA',
        sincronizacionPendiente: false,
        datosAdicionales: { trabajo: 'Remoto desactualizado' },
      },
    ]);

    const recuperada = await obtenerMisionLocalPorId('mision-prio-pendiente-01');
    expect(recuperada?.prioridad).toBe('CRITICA');
    expect(recuperada?.sincronizacionPendiente).toBe(true);
    expect(recuperada?.datosAdicionales?.prioridadEvaluada).toBe(true);

    await eliminarAccionOutbox(accion.id);
  });

  it('garantiza orden causal FIFO determinista en outbox aunque se encolen múltiples mutaciones en el mismo milisegundo (BUG-INT-PWA-12)', async () => {
    const misionId = 'mision-fifo-01';
    const a1 = await encolarAccionOutbox({
      tipo: 'ACEPTAR_MISION',
      url: `/api/misiones/${misionId}/aceptar`,
      metodo: 'POST',
      payload: { misionId },
    });
    const a2 = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-fifo-01/tipologia',
      metodo: 'PATCH',
      payload: { misionId },
    });
    const a3 = await encolarAccionOutbox({
      tipo: 'AJUSTAR_PRIORIDAD',
      url: '/api/incidentes/inc-fifo-01/prioridad',
      metodo: 'PATCH',
      payload: { misionId, prioridad: 'CRITICA' },
    });

    const ordenadas = (await obtenerAccionesOutbox()).filter((a) =>
      [a1.id, a2.id, a3.id].includes(a.id)
    );
    expect(ordenadas.map((a) => a.tipo)).toEqual([
      'ACEPTAR_MISION',
      'ACTUALIZAR_TIPOLOGIA',
      'AJUSTAR_PRIORIDAD',
    ]);
    expect(Date.parse(a1.timestamp)).toBeLessThan(Date.parse(a2.timestamp));
    expect(Date.parse(a2.timestamp)).toBeLessThan(Date.parse(a3.timestamp));

    await eliminarAccionOutbox(a1.id);
    await eliminarAccionOutbox(a2.id);
    await eliminarAccionOutbox(a3.id);
  });

  it('bloquea acciones posteriores de la misma misión si falla SUBIR_EVIDENCIA por orden causal (BUG-H43-PWA-04)', async () => {
    const misionId = 'mision-causal-ev-01';
    const aEv = await encolarAccionOutbox({
      tipo: 'SUBIR_EVIDENCIA',
      url: '/api/evidencia/adjuntos',
      metodo: 'POST',
      payload: {
        adjuntoLocalId: 'local-ev-1',
        misionId,
        nombreArchivo: 'foto.jpg',
        tipoMime: 'image/jpeg',
        tamanoBytes: 1200,
        dataUrl: 'data:image/jpeg;base64,abcd',
      },
    });
    const aRep = await encolarAccionOutbox({
      tipo: 'ENVIAR_REPORTE',
      url: `/api/misiones/${misionId}/reporte`,
      metodo: 'POST',
      payload: {
        misionId,
        dictamen: 'REQUIERE_CUADRILLA',
        resumen_tecnico: 'Evaluación técnica completa en terreno',
      },
    });

    const ejecutadas: string[] = [];
    const res = await sincronizarColaOutbox(async (accion) => {
      ejecutadas.push(accion.tipo);
      return accion.tipo !== 'SUBIR_EVIDENCIA';
    });

    expect(ejecutadas).toEqual(['SUBIR_EVIDENCIA']);
    expect(res.fallidas).toBeGreaterThanOrEqual(2);

    await eliminarAccionOutbox(aEv.id);
    await eliminarAccionOutbox(aRep.id);
  });

  it('preserva timestamp causal original al deduplicar una acción previa para no desplazarla detrás de ENVIAR_REPORTE (BUG-INT-PWA-14)', async () => {
    const misionId = 'mision-dedup-causal-01';
    const tipificar = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-dedup-01/tipologia',
      metodo: 'PATCH',
      payload: { misionId, tipoIncidenteId: 'tipo-1' },
    });
    const cerrar = await encolarAccionOutbox({
      tipo: 'ENVIAR_REPORTE',
      url: `/api/misiones/${misionId}/reporte`,
      metodo: 'POST',
      payload: { dictamen: 'REQUIERE_CUADRILLA' },
    });

    const tipificarActualizada = await encolarAccionOutbox({
      tipo: 'ACTUALIZAR_TIPOLOGIA',
      url: '/api/incidentes/inc-dedup-01/tipologia',
      metodo: 'PATCH',
      payload: { misionId, tipoIncidenteId: 'tipo-2' },
    });

    expect(tipificarActualizada.id).toBe(tipificar.id);
    expect(tipificarActualizada.timestamp).toBe(tipificar.timestamp);

    const ordenadas = (await obtenerAccionesOutbox()).filter((a) =>
      [tipificar.id, cerrar.id].includes(a.id)
    );
    expect(ordenadas.map((a) => a.tipo)).toEqual([
      'ACTUALIZAR_TIPOLOGIA',
      'ENVIAR_REPORTE',
    ]);

    await eliminarAccionOutbox(tipificar.id);
    await eliminarAccionOutbox(cerrar.id);
  });

  it('BUG-H68-PWA-01: revertirCierreCuadrillaOptimista purga IndexedDB y localStorage (sgrai_evaluaciones_mision_v1)', async () => {
    const misionId = 'mision-rollback-cierre-01';
    await guardarMisionLocal({
      id: misionId,
      incidenteId: 'inc-rb-01',
      codigoIncidente: 'INC-2026-0099',
      tipologia: 'Inundación',
      direccion: 'Valdivia',
      prioridad: 'ALTA',
      estado: 'COMPLETADA',
      fechaDespacho: '2026-11-18T10:00:00Z',
      actualizadoEn: '2026-11-18T12:00:00Z',
      sincronizacionPendiente: true,
      datosAdicionales: {
        trabajo: 'Contención',
        reporteCuadrillaEnviado: true,
        reporteCuadrillaEnviadoEn: '2026-11-18T12:00:00Z',
        reporteCuadrilla: { id: 'rep-cuadrilla-1', sincronizado: false },
        fechaCierre: '2026-11-18T12:00:00Z',
        estadoCuadrilla: 'DISPONIBLE',
        reporteTerrenoId: 'rep-cuadrilla-1',
        reportesTerreno: [
          { id: 'rep-cuadrilla-1', tipoReporte: 'REPORTE_CUADRILLA' },
          { id: 'rep-patrulla-1', tipoReporte: 'VERIFICACION_CIERRE' },
        ],
      },
    });

    expect(obtenerEvaluacionMisionCache(misionId)?.reporteCuadrillaEnviado).toBe(true);

    await revertirCierreCuadrillaOptimista(misionId);

    const recuperada = await obtenerMisionLocalPorId(misionId);
    expect(recuperada?.estado).toBe('EN_CURSO');
    expect(recuperada?.sincronizacionPendiente).toBe(false);
    expect(recuperada?.datosAdicionales?.reporteCuadrillaEnviado).toBeUndefined();
    expect(recuperada?.datosAdicionales?.reporteCuadrilla).toBeUndefined();
    expect(recuperada?.datosAdicionales?.fechaCierre).toBeUndefined();
    expect(recuperada?.datosAdicionales?.reportesTerreno).toEqual([
      { id: 'rep-patrulla-1', tipoReporte: 'VERIFICACION_CIERRE' },
    ]);

    const cacheTrasRollback = obtenerEvaluacionMisionCache(misionId);
    expect(cacheTrasRollback?.reporteCuadrillaEnviado).toBeUndefined();
    expect(cacheTrasRollback?.reporteCuadrilla).toBeUndefined();
    expect(cacheTrasRollback?.fechaCierre).toBeUndefined();
    expect(cacheTrasRollback?.reportesTerreno).toEqual([
      { id: 'rep-patrulla-1', tipoReporte: 'VERIFICACION_CIERRE' },
    ]);
  });

  it('BUG-H44-PWA-01: encolarAccionOutbox preserva múltiples SOLICITAR_APOYO consecutivos en orden FIFO sin sobrescribir', async () => {
    const url = '/api/misiones/mis-h44-fifo/apoyo';

    const primera = await encolarAccionOutbox({
      tipo: 'SOLICITAR_APOYO',
      url,
      metodo: 'POST',
      payload: {
        requiereApoyoAdicional: true,
        detalleApoyoRequerido: 'Motoniveladora sector norte',
        _localId: 'apoyo-local-1',
      },
    });

    const segunda = await encolarAccionOutbox({
      tipo: 'SOLICITAR_APOYO',
      url,
      metodo: 'POST',
      payload: {
        requiereApoyoAdicional: true,
        requiereCuadrillaAdicional: true,
        detalleApoyoRequerido: 'Cuadrilla adicional de despeje',
        _localId: 'apoyo-local-2',
      },
    });

    const acciones = await obtenerAccionesOutbox();
    const apoyos = acciones.filter((a) => a.tipo === 'SOLICITAR_APOYO');

    expect(apoyos).toHaveLength(2);
    expect(primera.id).not.toBe(segunda.id);
    expect(apoyos[0].payload?._localId).toBe('apoyo-local-1');
    expect(apoyos[1].payload?._localId).toBe('apoyo-local-2');
    expect(apoyos[0].timestamp <= apoyos[1].timestamp).toBe(true);
  });
});
