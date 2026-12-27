'use client';

import React, { useState, useEffect, useId, useMemo } from 'react';
import {
  CheckCircle,
  ClipboardCheck,
  AlertOctagon,
  Truck,
  Users,
  Plus,
  Minus,
  HeartHandshake,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { CargaEvidenciaCard } from './CargaEvidenciaCard';
import { formatearTelefonoVisual } from '@/lib/validations/telefono';
import { FamiliasTerrenoSection } from './FamiliasTerrenoSection';
import { ModalConfirmacionReporteCierre } from './ModalConfirmacionReporteCierre';
import {
  AlertaFeedbackReporte,
  CampoResumenReporte,
  ContadorCaracteresReporte,
  NotaInformativaReporte,
  ResumenReporteTerreno,
  SwitchReporteTerreno,
  formatearAutorReporte,
  type FeedbackReporteState,
} from './ReporteTerrenoBase';
import {
  DICTAMENES_ATENCION,
  ESTADOS_TERRENO_VERIFICACION,
  MOTIVO_NO_ABORDABLE_MIN,
  RESUMEN_TECNICO_MIN,
  VALORES_INICIALES_REPORTE_VERIFICACION,
} from '@/lib/validations/reporteVerificacion';
import {
  obtenerPersonasAfectadasPrevias,
  obtenerUltimoReportePrioridad,
} from '@/services/prioridadService';
import {
  esFamiliaVaciaPlaceholder,
  hidratarFamiliaConIntegrantes,
  sincronizarIntegrantesPorTotal,
  validarCoherenciaFamiliaTerreno,
} from '@/lib/validations/prioridad';
import {
  enviarReporteVerificacionTerreno,
  obtenerReporteVerificacionMision,
  type ResultadoEnvioReporteVerificacion,
} from '@/services/reporteVerificacionService';
import {
  formatearDictamenAtencion,
  formatearEstadoTerreno,
} from '@/lib/utils/formatters';
import { extraerAdjuntosDeMision } from '@/services/offlineQueue';
import type {
  AdjuntoLocal,
  DictamenAtencion,
  EstadoTerrenoVerificacion,
  FamiliaAfectadaItem,
  MisionLocal,
  ReporteVerificacionTerrenoForm,
} from '@/types/offline';
import styles from './EvaluacionReporteCierreCard.module.css';

const TEXTAREA_MAX = 2000;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function esUuidValido(val?: string | null): val is string {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

export interface EvaluacionReporteCierreCardProps {
  misionActual: MisionLocal;
  usuarioActualId?: string;
  onReporteEnviado?: (resultado: ResultadoEnvioReporteVerificacion) => void;
  deshabilitado?: boolean;
}

export function EvaluacionReporteCierreCard({
  misionActual,
  onReporteEnviado,
  deshabilitado = false,
}: EvaluacionReporteCierreCardProps) {
  const motivoId = useId();
  const resumenId = useId();
  const estadoTerrenoId = useId();
  const personasId = useId();
  const danosId = useId();
  const observacionesId = useId();

  const reporteExistente = useMemo(
    () => obtenerReporteVerificacionMision(misionActual),
    [misionActual]
  );

  const infoPersonasPrevias = useMemo(
    () => obtenerPersonasAfectadasPrevias(misionActual),
    [misionActual]
  );

  const familiasPrevias = useMemo<FamiliaAfectadaItem[]>(() => {
    const ultimo = obtenerUltimoReportePrioridad(misionActual);
    return (ultimo?.evaluacion?.familias ?? []).filter(
      (fam) => !esFamiliaVaciaPlaceholder(fam)
    );
  }, [misionActual]);

  const yaEnviado =
    Boolean(reporteExistente) ||
    Boolean(misionActual?.datosAdicionales?.reporteVerificacionEnviado);

  const [personasEditadasManualmente, setPersonasEditadasManualmente] =
    useState<boolean>(false);
  const [familiasEditadasManualmente, setFamiliasEditadasManualmente] =
    useState<boolean>(false);

  const [form, setForm] = useState<ReporteVerificacionTerrenoForm>(() => {
    const sumaInicial = familiasPrevias.reduce(
      (acc, f) => acc + f.nucleoFamiliarTotal,
      0
    );
    return {
      ...VALORES_INICIALES_REPORTE_VERIFICACION,
      personas_afectadas:
        familiasPrevias.length > 0
          ? sumaInicial
          : infoPersonasPrevias.cantidad,
      familias: familiasPrevias,
    };
  });

  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const [modalConfirmacionAbierto, setModalConfirmacionAbierto] =
    useState<boolean>(false);
  const [adjuntosEvidencia, setAdjuntosEvidencia] = useState<AdjuntoLocal[]>(() =>
    extraerAdjuntosDeMision(misionActual)
  );
  const reporteTerrenoIdActual =
    typeof misionActual.datosAdicionales?.reporteTerrenoId === 'string' &&
    misionActual.datosAdicionales.reporteTerrenoId.trim().length > 0
      ? misionActual.datosAdicionales.reporteTerrenoId.trim()
      : undefined;
  const incidenteIdActual =
    typeof misionActual.incidenteId === 'string' &&
    misionActual.incidenteId.trim().length > 0
      ? misionActual.incidenteId.trim()
      : undefined;
  const [feedback, setFeedback] = useState<FeedbackReporteState | null>(null);

  useEffect(() => {
    setAdjuntosEvidencia(extraerAdjuntosDeMision(misionActual));
  }, [misionActual]);

  // Sincronizar personas_afectadas y familias desde HU-38 si el usuario no las ha modificado manualmente
  useEffect(() => {
    if (yaEnviado) return;
    setForm((prev) => {
      const siguienteFamilias = familiasEditadasManualmente
        ? prev.familias || []
        : familiasPrevias;
      const familiasConDatos = siguienteFamilias.filter(
        (f) => !esFamiliaVaciaPlaceholder(f)
      );
      const sumaFamilias = familiasConDatos.reduce(
        (acc, f) => acc + f.nucleoFamiliarTotal,
        0
      );
      const siguientePersonas =
        familiasConDatos.length > 0
          ? sumaFamilias
          : personasEditadasManualmente
            ? prev.personas_afectadas
            : infoPersonasPrevias.cantidad;

      return {
        ...prev,
        familias: siguienteFamilias,
        personas_afectadas: siguientePersonas,
      };
    });
  }, [
    infoPersonasPrevias.cantidad,
    familiasPrevias,
    yaEnviado,
    personasEditadasManualmente,
    familiasEditadasManualmente,
  ]);

  // Cerrar modal de confirmación automáticamente si la misión se cierra o deshabilita concurrentemente
  useEffect(() => {
    if ((yaEnviado || deshabilitado) && modalConfirmacionAbierto) {
      setModalConfirmacionAbierto(false);
    }
  }, [yaEnviado, deshabilitado, modalConfirmacionAbierto]);

  const fechaReporteCierre =
    reporteExistente?.creadoEn ||
    (typeof misionActual?.datosAdicionales?.reporteVerificacionEnviadoEn === 'string'
      ? misionActual.datosAdicionales.reporteVerificacionEnviadoEn
      : misionActual?.actualizadoEn);

  const dictamenActual =
    reporteExistente?.dictamen ||
    String(
      misionActual?.datosAdicionales?.dictamenVerificacion || 'REQUIERE_CUADRILLA'
    );

  const adjuntosResumenCierre = useMemo<AdjuntoLocal[]>(() => {
    const mapa = new Map<string, AdjuntoLocal>();
    const existentesReporte = Array.isArray(reporteExistente?.adjuntos)
      ? reporteExistente.adjuntos
      : [];

    existentesReporte.forEach((a, idx) => {
      const id = a.id || `rep-adj-${idx}`;
      if (!mapa.has(id)) {
        mapa.set(id, {
          id,
          nombreArchivo: a.nombreArchivo || `Adjunto #${idx + 1}`,
          url: typeof a.url === 'string' ? a.url : '',
          tipoMime:
            typeof a.tipoMime === 'string'
              ? a.tipoMime
              : 'application/octet-stream',
          tamanoBytes: typeof a.tamanoBytes === 'number' ? a.tamanoBytes : 0,
          creadoEn: fechaReporteCierre || misionActual.actualizadoEn,
          sincronizacionPendiente: false,
        });
      }
    });

    for (const adj of adjuntosEvidencia) {
      if (adj.id && !mapa.has(adj.id)) {
        mapa.set(adj.id, adj);
      }
    }

    return Array.from(mapa.values());
  }, [
    adjuntosEvidencia,
    fechaReporteCierre,
    misionActual.actualizadoEn,
    reporteExistente,
  ]);

  const esNoAbordable = form.dictamen === 'NO_ABORDABLE';
  const resumenLimpio = form.resumen_tecnico.trim();
  const motivoLimpio = form.motivo_no_abordable.trim();

  const resumenValido =
    esNoAbordable || resumenLimpio.length >= RESUMEN_TECNICO_MIN;
  const motivoValido = !esNoAbordable || motivoLimpio.length >= MOTIVO_NO_ABORDABLE_MIN;
  const familiasConDatos = (form.familias || []).filter(
    (fam) => !esFamiliaVaciaPlaceholder(fam)
  );
  const tieneFamiliasDeclaradas = familiasConDatos.length > 0;
  const familiasParaEnvio = form.requiere_asistencia_social
    ? form.familias || []
    : familiasConDatos;

  const errorFamiliasValidacion: { mensaje: string; fieldId?: string } | null = (() => {
    const familiasActuales = form.familias || [];
    if (form.requiere_asistencia_social && familiasActuales.length === 0) {
      return {
        mensaje:
          'Cuando se requiere asistencia social (posterior FIBE), debe declarar al menos una familia afectada con sus datos de contacto preliminares.',
      };
    }

    for (let i = 0; i < familiasActuales.length; i++) {
      const fam = familiasActuales[i];
      const erroresFam = validarCoherenciaFamiliaTerreno(
        fam,
        form.requiere_asistencia_social
      );
      const primerCampo = Object.keys(erroresFam)[0];
      if (primerCampo) {
        const mapaFieldId: Record<string, string> = {
          contactoNombre: `fam-contacto-nombre-${fam.id}`,
          contactoTelefono: `fam-contacto-telefono-${fam.id}`,
          contactoRut: `fam-contacto-rut-${fam.id}`,
        };
        return {
          mensaje: `Familia #${i + 1}: ${erroresFam[primerCampo]}`,
          fieldId: mapaFieldId[primerCampo],
        };
      }
    }

    return null;
  })();

  const formularioValido =
    resumenValido &&
    motivoValido &&
    form.personas_afectadas >= 0 &&
    !errorFamiliasValidacion;

  const ajustarPersonas = (delta: number) => {
    setPersonasEditadasManualmente(true);
    setForm((prev) => ({
      ...prev,
      personas_afectadas: Math.max(0, Math.min(5000, prev.personas_afectadas + delta)),
    }));
    setErrorValidacion(null);
  };

  const handleCambioPersonasInput = (valorRaw: string) => {
    setPersonasEditadasManualmente(true);
    if (valorRaw === '') {
      setForm((prev) => ({ ...prev, personas_afectadas: 0 }));
      return;
    }
    const parsed = Number.parseInt(valorRaw, 10);
    if (!Number.isNaN(parsed)) {
      setForm((prev) => ({
        ...prev,
        personas_afectadas: Math.max(0, Math.min(5000, parsed)),
      }));
    }
    setErrorValidacion(null);
  };

  const handlePreConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorValidacion(null);
    setFeedback(null);

    if (esNoAbordable && !motivoValido) {
      setErrorValidacion(
        `Cuando el dictamen es No abordable, el motivo es obligatorio y debe contener al menos ${MOTIVO_NO_ABORDABLE_MIN} caracteres (actual: ${motivoLimpio.length}).`
      );
      if (typeof document !== 'undefined') {
        const el = document.getElementById(motivoId);
        if (el) {
          el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
          el.focus?.();
        }
      }
      return;
    }

    if (!esNoAbordable && resumenLimpio.length < RESUMEN_TECNICO_MIN) {
      setErrorValidacion(
        `El resumen técnico del siniestro es obligatorio y debe contener al menos ${RESUMEN_TECNICO_MIN} caracteres (actual: ${resumenLimpio.length}).`
      );
      if (typeof document !== 'undefined') {
        const el = document.getElementById(resumenId);
        if (el) {
          el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
          el.focus?.();
        }
      }
      return;
    }

    if (errorFamiliasValidacion) {
      setErrorValidacion(errorFamiliasValidacion.mensaje);
      if (typeof document !== 'undefined' && errorFamiliasValidacion.fieldId) {
        const el = document.getElementById(errorFamiliasValidacion.fieldId);
        if (el) {
          el.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
          el.focus?.();
        }
      }
      return;
    }

    setModalConfirmacionAbierto(true);
  };

  const handleEjecutarEnvio = async () => {
    setModalConfirmacionAbierto(false);
    setGuardando(true);
    setErrorValidacion(null);

    try {
      const resultado = await enviarReporteVerificacionTerreno(
        misionActual.id,
        {
          ...form,
          familias: familiasParaEnvio,
          adjuntoIds: form.adjuntoIds || [],
          adjuntos: form.adjuntos || [],
        },
        misionActual
      );

      setFeedback(
        resultado.offline
          ? { tipo: 'offline', texto: resultado.mensaje }
          : null
      );

      if (onReporteEnviado) {
        onReporteEnviado(resultado);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al enviar el informe técnico de verificación.';
      setFeedback({
        tipo: 'error',
        texto: msg,
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className={styles.container}
      role="group"
      aria-label="Informe técnico de verificación y cierre"
    >
      <AlertaFeedbackReporte
        feedback={feedback}
        errorValidacion={errorValidacion}
      />

      {yaEnviado ? (
        <ResumenReporteTerreno
          testId="resumen-reporte-cierre"
          titulo="Informe Técnico de Verificación y Cierre"
          chip={
            <Chip
              variant={dictamenActual === 'NO_ABORDABLE' ? 'danger' : 'success'}
              size="sm"
            >
              {formatearDictamenAtencion(dictamenActual)}
            </Chip>
          }
          registradoPor={formatearAutorReporte(
            reporteExistente?.evaluador,
            fechaReporteCierre,
            'Operador de Patrulla'
          )}
        >
          {reporteExistente && (
            <>
              <CampoResumenReporte
                label="Dictamen de Atención"
                valor={formatearDictamenAtencion(reporteExistente.dictamen)}
              />

              {reporteExistente.dictamen === 'NO_ABORDABLE' &&
                reporteExistente.motivo_no_abordable && (
                  <CampoResumenReporte
                    label="Motivo de No Abordabilidad"
                    valor={reporteExistente.motivo_no_abordable}
                    esBloqueTexto
                  />
                )}

              <CampoResumenReporte
                label="Resumen Técnico del Siniestro"
                valor={reporteExistente.resumen_tecnico}
                esBloqueTexto
              />

              {reporteExistente.estado_terreno && (
                <CampoResumenReporte
                  label="Estado del Terreno"
                  valor={formatearEstadoTerreno(reporteExistente.estado_terreno)}
                />
              )}

              <CampoResumenReporte
                label="Personas Damnificadas"
                valor={reporteExistente.personas_afectadas}
              />

              <CampoResumenReporte
                label="Asistencia Social (Ficha FIBE)"
                valor={
                  reporteExistente.requiere_asistencia_social
                    ? 'Requiere levantamiento social (FIBE)'
                    : 'No requiere asistencia social'
                }
              />

              {Array.isArray(reporteExistente.familias) &&
                reporteExistente.familias.length > 0 && (
                  <CampoResumenReporte
                    label="Catastro Preliminar por Familia"
                    valor={
                      <ul
                        data-testid="resumen-familias-cierre"
                        style={{ margin: 0, paddingLeft: '18px' }}
                      >
                        {reporteExistente.familias.map((fam, idx) => (
                          <li key={fam.id || idx}>
                            Familia #{idx + 1}
                            {fam.referencia ? ` (${fam.referencia})` : ''}:{' '}
                            {fam.nucleoFamiliarTotal} integrante(s)
                            {fam.contactoNombre
                              ? ` · Contacto: ${fam.contactoNombre}${fam.contactoTelefono ? ` (${formatearTelefonoVisual(fam.contactoTelefono)})` : ''}`
                              : ''}
                          </li>
                        ))}
                      </ul>
                    }
                    esBloqueTexto
                  />
                )}

              {reporteExistente.danos_estimados && (
                <CampoResumenReporte
                  label="Daños Materiales Estimados"
                  valor={reporteExistente.danos_estimados}
                  esBloqueTexto
                />
              )}

              {reporteExistente.observaciones && (
                <CampoResumenReporte
                  label="Observaciones Generales"
                  valor={reporteExistente.observaciones}
                  esBloqueTexto
                />
              )}

              {adjuntosResumenCierre.length > 0 && (
                <div style={{ marginTop: 'var(--space-2, 8px)' }}>
                  <CargaEvidenciaCard
                    misionId={misionActual.id}
                    incidenteId={incidenteIdActual}
                    reporteTerrenoId={reporteExistente?.id || reporteTerrenoIdActual}
                    adjuntos={adjuntosResumenCierre}
                    soloLectura
                  />
                </div>
              )}
            </>
          )}
        </ResumenReporteTerreno>
      ) : (
        <form onSubmit={handlePreConfirmar} className={styles.form} noValidate>
          {/* 1. Dictamen de Atención */}
          <div className={styles.blockSection}>
            <h4 className={styles.blockTitle}>
              <ClipboardCheck size={16} aria-hidden="true" />
              <span>1. Dictamen de Atención</span>
            </h4>

            <div
              className={styles.dictamenGrid}
              role="radiogroup"
              aria-label="Dictamen de atención operativa"
            >
              {DICTAMENES_ATENCION.map((opcion) => {
                const seleccionado = form.dictamen === opcion;
                const esOpNoAbordable = opcion === 'NO_ABORDABLE';
                return (
                  <button
                    key={opcion}
                    type="button"
                    role="radio"
                    aria-checked={seleccionado}
                    disabled={deshabilitado || guardando}
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        dictamen: opcion as DictamenAtencion,
                      }));
                      setErrorValidacion(null);
                    }}
                    className={`${styles.dictamenBtn} ${
                      seleccionado
                        ? esOpNoAbordable
                          ? styles.dictamenBtnSelectedDanger
                          : styles.dictamenBtnSelectedTeal
                        : ''
                    }`}
                  >
                    <span className={styles.dictamenBtnTitle}>
                      {esOpNoAbordable ? (
                        <AlertOctagon size={18} aria-hidden="true" />
                      ) : (
                        <Truck size={18} aria-hidden="true" />
                      )}
                      <span>{formatearDictamenAtencion(opcion)}</span>
                    </span>
                    <span className={styles.dictamenBtnDesc}>
                      {esOpNoAbordable
                        ? 'Predio privado inaccesible, faja fiscal externa o falsa alarma'
                        : 'Emergencia validada que requiere despacho de cuadrilla'}
                    </span>
                  </button>
                );
              })}
            </div>

            {esNoAbordable && (
              <div className={styles.noAbordablePanel}>
                <div className={styles.noAbordableNotice} role="note">
                  <AlertOctagon
                    size={16}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: '2px' }}
                  />
                  <span>
                    Al enviar este dictamen, la misión cerrará y el incidente pasará
                    a estado No abordable, liberando la patrulla a Disponible.
                  </span>
                </div>

                <div className={styles.fieldGroup}>
                  <Textarea
                    id={motivoId}
                    label="Motivo de No Abordabilidad"
                    requiredIndicator
                    rows={3}
                    maxLength={TEXTAREA_MAX}
                    value={form.motivo_no_abordable}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        motivo_no_abordable: e.target.value,
                      }));
                      setErrorValidacion(null);
                    }}
                    placeholder="Detalle fundadamente por qué la emergencia no es abordable por cuadrillas municipales (mínimo 15 caracteres)"
                    disabled={deshabilitado || guardando}
                    aria-describedby={`${motivoId}-counter`}
                    className={styles.textareaField}
                  />
                  <ContadorCaracteresReporte
                    id={`${motivoId}-counter`}
                    actual={motivoLimpio.length}
                    minimo={MOTIVO_NO_ABORDABLE_MIN}
                    maximo={TEXTAREA_MAX}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. Diagnóstico Técnico y Terreno */}
          <div className={styles.blockSection}>
            <h4 className={styles.blockTitle}>
              <FileText size={16} aria-hidden="true" />
              <span>2. Diagnóstico Técnico y Terreno</span>
            </h4>

            <div className={styles.fieldGroup}>
              <Textarea
                id={resumenId}
                label={
                  esNoAbordable
                    ? 'Resumen técnico del siniestro (opcional)'
                    : 'Resumen técnico del siniestro'
                }
                requiredIndicator={!esNoAbordable}
                rows={4}
                maxLength={TEXTAREA_MAX}
                value={form.resumen_tecnico}
                onChange={(e) => {
                  setForm((prev) => ({
                    ...prev,
                    resumen_tecnico: e.target.value,
                  }));
                  setErrorValidacion(null);
                }}
                placeholder={
                  esNoAbordable
                    ? 'Opcional: agregue antecedentes técnicos adicionales del diagnóstico observado en terreno'
                    : 'Describa el diagnóstico consolidado de la emergencia observado en terreno (mínimo 10 caracteres)'
                }
                disabled={deshabilitado || guardando}
                aria-describedby={`${resumenId}-counter`}
                className={styles.textareaField}
              />
              <ContadorCaracteresReporte
                id={`${resumenId}-counter`}
                actual={resumenLimpio.length}
                minimo={esNoAbordable ? undefined : RESUMEN_TECNICO_MIN}
                maximo={TEXTAREA_MAX}
              />
            </div>

            <div className={styles.fieldGroup}>
              <Select
                id={estadoTerrenoId}
                label="Estado del terreno"
                requiredIndicator
                value={form.estado_terreno ?? 'ESTABLE'}
                disabled={deshabilitado || guardando}
                onChange={(e) => {
                  setForm((prev) => ({
                    ...prev,
                    estado_terreno: e.target.value as EstadoTerrenoVerificacion,
                  }));
                  setErrorValidacion(null);
                }}
                options={ESTADOS_TERRENO_VERIFICACION.map((opcion) => ({
                  value: opcion,
                  label: formatearEstadoTerreno(opcion),
                }))}
              />
            </div>
          </div>

          {/* 3. Personas Damnificadas / Afectadas (precargado de HU-38) */}
          <div className={styles.blockSection}>
            <h4 className={styles.blockTitle}>
              <Users size={16} aria-hidden="true" />
              <span>3. Personas Damnificadas y Daños</span>
            </h4>

            <div className={styles.personasCard}>
              <label htmlFor={personasId} className={styles.fieldLabel}>
                Personas damnificadas / afectadas <span className={styles.requiredMark}>*</span>
              </label>

              <NotaInformativaReporte testId="nota-personas-previas">
                {tieneFamiliasDeclaradas
                  ? `Calculado automáticamente como la suma de integrantes de las ${familiasConDatos.length} familia(s) declarada(s) en el catastro preliminar.`
                  : `Rescatado de la evaluación de prioridad previa; puede modificarlo si constató un número distinto${
                      infoPersonasPrevias.evaluadorNombre
                        ? ` (evaluación previa registrada por ${infoPersonasPrevias.evaluadorNombre})`
                        : ''
                    }.`}
              </NotaInformativaReporte>

              <div className={styles.personasControlRow}>
                <button
                  type="button"
                  className={styles.counterBtn}
                  onClick={() => ajustarPersonas(-1)}
                  disabled={
                    deshabilitado ||
                    guardando ||
                    tieneFamiliasDeclaradas ||
                    form.personas_afectadas <= 0
                  }
                  aria-label="Disminuir personas damnificadas"
                >
                  <Minus size={18} aria-hidden="true" />
                </button>

                <input
                  id={personasId}
                  type="number"
                  min={0}
                  max={5000}
                  step={1}
                  inputMode="numeric"
                  className={styles.personasNumberInput}
                  value={form.personas_afectadas}
                  readOnly={tieneFamiliasDeclaradas}
                  disabled={deshabilitado || guardando || tieneFamiliasDeclaradas}
                  onChange={(e) => handleCambioPersonasInput(e.target.value)}
                />

                <button
                  type="button"
                  className={styles.counterBtn}
                  onClick={() => ajustarPersonas(1)}
                  disabled={
                    deshabilitado ||
                    guardando ||
                    tieneFamiliasDeclaradas ||
                    form.personas_afectadas >= 5000
                  }
                  aria-label="Aumentar personas damnificadas"
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            <Textarea
              id={danosId}
              label="Daños materiales estimados (opcional)"
              rows={3}
              maxLength={TEXTAREA_MAX}
              value={form.danos_estimados}
              disabled={deshabilitado || guardando}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  danos_estimados: e.target.value,
                }))
              }
              placeholder="Detalle afectación en viviendas, cercos, vehículos o infraestructura pública"
              className={styles.textareaField}
            />

            <Textarea
              id={observacionesId}
              label="Observaciones generales (opcional)"
              rows={3}
              maxLength={TEXTAREA_MAX}
              value={form.observaciones}
              disabled={deshabilitado || guardando}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  observaciones: e.target.value,
                }))
              }
              placeholder="Indique condiciones de acceso, seguridad vial o recomendaciones para la cuadrilla"
              className={styles.textareaField}
            />
          </div>

          {/* 4. Asistencia Social (Ficha FIBE) y Evidencia Multimedia */}
          <div className={styles.blockSection}>
            <h4 className={styles.blockTitle}>
              <HeartHandshake size={16} aria-hidden="true" />
              <span>4. Derivación Social y Evidencia</span>
            </h4>

            <SwitchReporteTerreno
              activo={form.requiere_asistencia_social}
              disabled={deshabilitado || guardando}
              icono={<HeartHandshake size={18} aria-hidden="true" />}
              etiqueta="Requiere Asistencia Social (Levantamiento Ficha FIBE)"
              textoActivo="Sí"
              textoInactivo="No"
              onChange={(siguienteEstado) => {
                setFamiliasEditadasManualmente(true);
                setErrorValidacion(null);
                setForm((prev) => {
                  const familiasActuales = prev.familias || [];
                  let familiasActualizadas = familiasActuales;
                  if (siguienteEstado && familiasActuales.length === 0) {
                    const objetivo = Math.max(1, prev.personas_afectadas);
                    const famBase = {
                      id: `fam-${Date.now()}`,
                      referencia: '',
                      nucleoFamiliarTotal: objetivo,
                      cantidadNinos: 0,
                      cantidadAdultosMayores: 0,
                      personasDiscapacitadas: 0,
                      personasElectrodependientes: 0,
                      mascotasAfectadas: 0,
                      nivelCompromisoVivienda: 'SIN_DANO' as const,
                      contactoNombre: '',
                      contactoTelefono: '',
                      contactoRut: '',
                    };
                    familiasActualizadas = [
                      {
                        ...famBase,
                        ...sincronizarIntegrantesPorTotal(famBase, objetivo),
                      },
                    ];
                  } else if (siguienteEstado && familiasActuales.length === 1) {
                    const f0 = familiasActuales[0];
                    const objetivo =
                      f0.nucleoFamiliarTotal < 1
                        ? Math.max(1, prev.personas_afectadas)
                        : f0.nucleoFamiliarTotal;
                    familiasActualizadas = [
                      hidratarFamiliaConIntegrantes({
                        ...f0,
                        nucleoFamiliarTotal: objetivo,
                      }),
                    ];
                  } else if (siguienteEstado && familiasActuales.length > 1) {
                    familiasActualizadas = familiasActuales.map((fam) =>
                      hidratarFamiliaConIntegrantes(
                        fam.nucleoFamiliarTotal < 1
                          ? { ...fam, nucleoFamiliarTotal: 1 }
                          : fam
                      )
                    );
                  }
                  const sumaFamilias = familiasActualizadas.reduce(
                    (acc, f) => acc + f.nucleoFamiliarTotal,
                    0
                  );
                  return {
                    ...prev,
                    requiere_asistencia_social: siguienteEstado,
                    familias: familiasActualizadas,
                    ...(familiasActualizadas.length > 0
                      ? { personas_afectadas: sumaFamilias }
                      : {}),
                  };
                });
              }}
            />

            <FamiliasTerrenoSection
              titulo={
                form.requiere_asistencia_social
                  ? 'Catastro Preliminar por Familia (Contacto Obligatorio)'
                  : 'Catastro Preliminar por Familia (Opcional)'
              }
              familias={form.familias || []}
              contactoObligatorio={form.requiere_asistencia_social}
              permitirListaVacia={!form.requiere_asistencia_social}
              disabled={deshabilitado || guardando}
              onChange={(familiasActualizadas) => {
                setFamiliasEditadasManualmente(true);
                const familiasConDatosActualizadas = familiasActualizadas.filter(
                  (f) => !esFamiliaVaciaPlaceholder(f)
                );
                const totalFamilias = familiasConDatosActualizadas.reduce(
                  (acc, f) => acc + f.nucleoFamiliarTotal,
                  0
                );
                setForm((prev) => ({
                  ...prev,
                  familias: familiasActualizadas,
                  personas_afectadas:
                    familiasConDatosActualizadas.length > 0
                      ? totalFamilias
                      : personasEditadasManualmente
                        ? prev.personas_afectadas
                        : infoPersonasPrevias.cantidad,
                }));
                setErrorValidacion(null);
              }}
            />

            <CargaEvidenciaCard
              embebida
              misionId={misionActual.id}
              incidenteId={incidenteIdActual}
              reporteTerrenoId={incidenteIdActual ? undefined : reporteTerrenoIdActual}
              adjuntos={adjuntosEvidencia}
              soloLectura={deshabilitado || guardando}
              alAdjuntarEvidencia={(adjunto) => {
                setAdjuntosEvidencia((prev) => [
                  adjunto,
                  ...prev.filter((item) => item.id !== adjunto.id),
                ]);
                if (
                  !adjunto.sincronizacionPendiente &&
                  esUuidValido(adjunto.id) &&
                  !adjunto.url.startsWith('data:') &&
                  !adjunto.url.startsWith('blob:')
                ) {
                  setForm((prev) => ({
                    ...prev,
                    adjuntoIds: prev.adjuntoIds?.includes(adjunto.id)
                      ? prev.adjuntoIds
                      : [...(prev.adjuntoIds ?? []), adjunto.id],
                    adjuntos: [
                      ...(prev.adjuntos ?? []).filter((item) => item.id !== adjunto.id),
                      {
                        id: adjunto.id,
                        nombreArchivo: adjunto.nombreArchivo,
                        url: adjunto.url,
                        tipoMime: adjunto.tipoMime,
                        tamanoBytes: adjunto.tamanoBytes,
                      },
                    ],
                  }));
                }
              }}
            />
          </div>

          {!formularioValido && !errorValidacion && (
            <p
              role="note"
              style={{
                margin: 0,
                fontSize: '0.8rem',
                color: 'var(--color-text-muted, #5F676E)',
                textAlign: 'center',
              }}
            >
              Para enviar el reporte falta completar:{' '}
              {!resumenValido
                ? `resumen técnico (${resumenLimpio.length}/${RESUMEN_TECNICO_MIN} caracteres mínimos)`
                : !motivoValido
                  ? `motivo de no abordabilidad (${motivoLimpio.length}/${MOTIVO_NO_ABORDABLE_MIN} caracteres mínimos)`
                  : errorFamiliasValidacion?.mensaje || 'datos de familias afectadas'}
              .
            </p>
          )}

          <Button
            type="submit"
            variant={esNoAbordable ? 'destructive' : 'primary'}
            size="lg"
            fullWidth
            loading={guardando}
            disabled={deshabilitado || guardando}
            icon={<CheckCircle size={18} />}
            className={styles.submitBtn}
          >
            {guardando ? 'Enviando reporte...' : 'Enviar Reporte y Cerrar Tarea'}
          </Button>
        </form>
      )}

      <ModalConfirmacionReporteCierre
        abierto={modalConfirmacionAbierto}
        dictamen={form.dictamen}
        motivoNoAbordable={esNoAbordable ? motivoLimpio : undefined}
        estadoTerreno={form.estado_terreno ?? 'ESTABLE'}
        resumenTecnico={resumenLimpio}
        personasAfectadas={form.personas_afectadas}
        requiereAsistenciaSocial={form.requiere_asistencia_social}
        familias={familiasParaEnvio}
        cargando={guardando}
        alConfirmar={handleEjecutarEnvio}
        alCancelar={() => setModalConfirmacionAbierto(false)}
      />
    </div>
  );
}

export default EvaluacionReporteCierreCard;
