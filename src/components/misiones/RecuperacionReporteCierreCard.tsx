'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PackageCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToastOptional } from '@/components/ui/Toast';
import {
  AlertaFeedbackReporte,
  BloqueFormularioReporte,
  CampoResumenReporte,
  ResumenReporteTerreno,
  type FeedbackReporteState,
} from '@/components/misiones/ReporteTerrenoBase';
import { ModalConfirmacionCierreRecuperacion } from '@/components/misiones/ModalConfirmacionCierreRecuperacion';
import {
  obtenerRecuperacionDeMision,
  reportarCierreRecuperacionTerreno,
} from '@/services/reporteRecuperacionService';
import { validarReporteCierreRecuperacion } from '@/lib/validations/reporteRecuperacion';
import { formatearFechaHora24h } from '@/lib/utils/formatters';
import type { MisionLocal } from '@/types/offline';
import styles from './RecuperacionReporteCierreCard.module.css';

export interface RecuperacionReporteCierreCardProps {
  misionActual: MisionLocal;
  onReporteEnviado?: (misionActualizada: MisionLocal) => void;
  deshabilitado?: boolean;
}

/**
 * Formulario de cierre en terreno para misiones de tipo RECUPERACION.
 * Reutiliza las primitivas visuales y de flujo de H39 (ReporteTerrenoBase + ConfirmModal)
 * y envía el resumen + consumos para confirmación en el Centro de Mando.
 */
export function RecuperacionReporteCierreCard({
  misionActual,
  onReporteEnviado,
  deshabilitado = false,
}: RecuperacionReporteCierreCardProps) {
  const toast = useToastOptional();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const recuperacion = useMemo(
    () => obtenerRecuperacionDeMision(misionActual),
    [misionActual]
  );

  const recursos = useMemo(() => recuperacion?.recursos ?? [], [recuperacion]);
  const reporteExistente = recuperacion?.reportePatrulla ?? null;

  const firmaRecursos = useMemo(
    () =>
      recursos
        .map(
          (rec) =>
            `${rec.recursoId}:${rec.cantidadAsignada}:${Boolean(rec.esIndividual)}`
        )
        .join('|'),
    [recursos]
  );

  const construirMapaInicialConsumos = (
    lista: typeof recursos
  ): Record<string, string> => {
    const inicial: Record<string, string> = {};
    for (const rec of lista) {
      inicial[rec.recursoId] = rec.esIndividual
        ? '0'
        : String(rec.cantidadAsignada);
    }
    return inicial;
  };

  const [resumenCierre, setResumenCierre] = useState<string>('');
  const [consumosPorRecurso, setConsumosPorRecurso] = useState<
    Record<string, string>
  >(() => construirMapaInicialConsumos(recursos));
  const [guardando, setGuardando] = useState<boolean>(false);
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackReporteState | null>(null);

  useEffect(() => {
    setConsumosPorRecurso(construirMapaInicialConsumos(recursos));
    setErrorValidacion(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [misionActual.id, firmaRecursos]);

  useEffect(() => {
    const handleSyncError = (event: Event) => {
      const customEv = event as CustomEvent<{
        tipo?: string;
        misionId?: string;
        mensaje?: string;
      }>;
      const det = customEv.detail;
      if (
        det?.tipo === 'REPORTAR_CIERRE_RECUPERACION' &&
        det?.misionId === misionActual.id
      ) {
        const msg =
          det.mensaje ||
          'El reporte de cierre de recuperación enviado sin conexión fue rechazado por el servidor. Corrige los datos y vuelve a enviarlo.';
        setFeedback({ tipo: 'error', texto: msg });
        toastRef.current?.showError(msg, 'Error al sincronizar reporte');
      }
    };
    window.addEventListener('sgrai:sync-error', handleSyncError);
    return () => {
      window.removeEventListener('sgrai:sync-error', handleSyncError);
    };
  }, [misionActual.id]);

  const obtenerValorNumericoConsumo = (rec: (typeof recursos)[number]): number => {
    if (rec.esIndividual) return 0;
    const raw = consumosPorRecurso[rec.recursoId];
    if (raw === undefined) return rec.cantidadAsignada;
    if (raw.trim() === '') return Number.NaN;
    return Number(raw);
  };

  const totales = useMemo(() => {
    let asignado = 0;
    let consumido = 0;
    for (const rec of recursos) {
      if (rec.esIndividual) continue;
      const raw = consumosPorRecurso[rec.recursoId];
      const val =
        raw === undefined
          ? rec.cantidadAsignada
          : raw.trim() === ''
            ? 0
            : Number(raw);
      const clamped = Number.isFinite(val)
        ? Math.max(0, Math.min(rec.cantidadAsignada, val))
        : 0;
      asignado += rec.cantidadAsignada;
      consumido += clamped;
    }
    return { asignado, consumido };
  }, [recursos, consumosPorRecurso]);

  if (reporteExistente) {
    return (
      <div className={styles.card} data-testid="recuperacion-reporte-enviado-card">
        <ResumenReporteTerreno
          testId="resumen-reporte-cierre-recuperacion"
          titulo="Reporte de cierre enviado desde terreno"
          chip={
            <Chip variant="warning" size="sm" icon={<Clock size={12} />}>
              Pendiente de confirmación
            </Chip>
          }
          registradoPor={
            reporteExistente.reportadoPor?.nombre
              ? `${reporteExistente.reportadoPor.nombre} · ${formatearFechaHora24h(
                  reporteExistente.reportadoEn
                )}`
              : formatearFechaHora24h(reporteExistente.reportadoEn)
          }
        >
          <CampoResumenReporte
            label="Resumen de cierre"
            valor={reporteExistente.resumen}
            esBloqueTexto
          />
          {recursos.map((rec) => {
            const consumoReportado = reporteExistente.consumos.find(
              (c) => c.recursoId === rec.recursoId
            );
            const cantConsumida = rec.esIndividual
              ? 0
              : (consumoReportado?.cantidadConsumida ?? rec.cantidadAsignada);
            const cantDevuelta = Math.max(0, rec.cantidadAsignada - cantConsumida);
            return (
              <CampoResumenReporte
                key={rec.recursoId}
                label={rec.nombre}
                valor={
                  rec.esIndividual
                    ? `Consumido: 0 / ${rec.cantidadAsignada} un. (Devolver: ${cantDevuelta} un. · Activo individual)`
                    : `Consumido: ${cantConsumida} / ${rec.cantidadAsignada} un. (Devolver: ${cantDevuelta} un.)`
                }
              />
            );
          })}
        </ResumenReporteTerreno>

        <div className={styles.pendingNotice} role="status">
          <Clock size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
          <span>
            El reporte fue enviado al Centro de Mando. Solo resta que el Encargado
            confirme la conclusión formal para liberar la patrulla y reintegrar el inventario.
          </span>
        </div>
      </div>
    );
  }

  const handleAbrirConfirmacion = () => {
    setErrorValidacion(null);
    setFeedback(null);

    const consumosParaValidar = recursos.map((rec) => {
      const num = obtenerValorNumericoConsumo(rec);
      return {
        recursoId: rec.recursoId,
        cantidadConsumida: Number.isFinite(num) ? num : -1,
      };
    });

    for (const rec of recursos) {
      if (rec.esIndividual) continue;
      const raw = consumosPorRecurso[rec.recursoId];
      if (raw !== undefined && raw.trim() === '') {
        setErrorValidacion(
          `Indique la cantidad consumida de "${rec.nombre}" (use 0 si no hubo consumo).`
        );
        return;
      }
    }

    const validacion = validarReporteCierreRecuperacion(
      {
        resumenCierre: resumenCierre.trim(),
        consumos: consumosParaValidar,
      },
      recursos
    );

    if (!validacion.valido) {
      const primerErrorRecurso = Object.values(validacion.erroresPorRecurso)[0];
      setErrorValidacion(
        primerErrorRecurso ||
          validacion.errorGeneral ||
          'Revise los datos del reporte antes de continuar.'
      );
      return;
    }

    setModalAbierto(true);
  };

  const handleConfirmarEnvio = async () => {
    setGuardando(true);
    setErrorValidacion(null);
    try {
      const consumos = recursos.map((rec) => {
        const val = obtenerValorNumericoConsumo(rec);
        return {
          recursoId: rec.recursoId,
          cantidadConsumida: rec.esIndividual
            ? 0
            : Number.isFinite(val)
              ? val
              : rec.cantidadAsignada,
        };
      });

      const resultado = await reportarCierreRecuperacionTerreno(misionActual.id, {
        resumenCierre: resumenCierre.trim(),
        consumos,
        misionActual,
      });

      setModalAbierto(false);
      setFeedback(
        resultado.enColaOffline
          ? { tipo: 'offline', texto: resultado.mensaje }
          : null
      );

      if (resultado.enColaOffline) {
        toast?.showWarning(resultado.mensaje, 'Guardado sin conexión');
      } else {
        toast?.showSuccess(resultado.mensaje, 'Reporte enviado');
      }

      onReporteEnviado?.(resultado.mision);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No fue posible enviar el reporte de cierre.';
      setModalAbierto(false);
      setFeedback({ tipo: 'error', texto: msg });
      toast?.showError(msg, 'Error al reportar cierre');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className={styles.card} data-testid="recuperacion-reporte-cierre-card">
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <ClipboardCheck size={18} color="var(--color-primary-teal, #1B6F7D)" />
          <h3 className={styles.title}>Cierre de Operativo en Terreno</h3>
        </div>
        <Chip variant="info" size="sm">
          En ejecución
        </Chip>
      </div>

      <AlertaFeedbackReporte
        feedback={feedback}
        errorValidacion={errorValidacion}
      />

      <BloqueFormularioReporte
        icono={<ClipboardCheck size={16} />}
        titulo="1. Resumen de entrega y rehabilitación"
      >
        <Textarea
          aria-label="Resumen de cierre en terreno"
          rows={3}
          maxLength={2000}
          value={resumenCierre}
          onChange={(e) => {
            setResumenCierre(e.target.value);
            setErrorValidacion(null);
          }}
          placeholder="Detalle las ayudas entregadas, familias atendidas o trabajos de rehabilitación completados (mín. 10 caracteres)..."
          disabled={deshabilitado || guardando}
        />
        <div className={styles.charCount}>
          {resumenCierre.trim().length} / 2000 caracteres
        </div>
      </BloqueFormularioReporte>

      {recursos.length > 0 && (
        <BloqueFormularioReporte
          icono={<PackageCheck size={16} />}
          titulo="2. Consumo de insumos asignados"
        >
          <div className={styles.recursosLista}>
            {recursos.map((rec) => {
              const rawValor = rec.esIndividual
                ? '0'
                : (consumosPorRecurso[rec.recursoId] ??
                  String(rec.cantidadAsignada));
              const parsed = rawValor.trim() === '' ? 0 : Number(rawValor);
              const consumidoNum = Number.isFinite(parsed)
                ? Math.max(0, parsed)
                : 0;
              const devolver = Math.max(0, rec.cantidadAsignada - consumidoNum);

              return (
                <div key={rec.recursoId} className={styles.recursoItem}>
                  <div className={styles.recursoInfo}>
                    <span className={styles.recursoNombre}>{rec.nombre}</span>
                    <span className={styles.recursoMeta}>
                      {rec.esIndividual ? (
                        <>
                          Asignado: {rec.cantidadAsignada} un. ·{' '}
                          <strong>Activo individual (se reintegra íntegro)</strong>
                        </>
                      ) : (
                        <>
                          Asignado: {rec.cantidadAsignada} un. · Remanente a devolver:{' '}
                          <strong>{devolver} un.</strong>
                        </>
                      )}
                    </span>
                  </div>
                  <div className={styles.recursoInputBox}>
                    <Input
                      aria-label={`Consumido de ${rec.nombre}`}
                      type="number"
                      min={0}
                      max={rec.esIndividual ? 0 : rec.cantidadAsignada}
                      step={1}
                      value={rawValor}
                      onChange={(e) => {
                        if (rec.esIndividual) return;
                        setConsumosPorRecurso((prev) => ({
                          ...prev,
                          [rec.recursoId]: e.target.value,
                        }));
                        setErrorValidacion(null);
                      }}
                      disabled={deshabilitado || guardando || Boolean(rec.esIndividual)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </BloqueFormularioReporte>
      )}

      <Button
        type="button"
        variant="primary"
        size="lg"
        fullWidth
        loading={guardando}
        disabled={deshabilitado || guardando}
        icon={<CheckCircle2 size={18} />}
        onClick={handleAbrirConfirmacion}
      >
        Enviar Reporte de Cierre
      </Button>

      <ModalConfirmacionCierreRecuperacion
        abierto={modalAbierto}
        resumenCierre={resumenCierre.trim()}
        totalInsumosAsignados={totales.asignado}
        totalInsumosConsumidos={totales.consumido}
        cargando={guardando}
        alConfirmar={handleConfirmarEnvio}
        alCancelar={() => setModalAbierto(false)}
      />
    </div>
  );
}

export default RecuperacionReporteCierreCard;
