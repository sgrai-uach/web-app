'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CheckCircle, Clock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { sincronizarMisiones } from '@/services/misionesService';
import { EstadoBadge } from '@/components/misiones/EstadoBadge';
import { Chip } from '@/components/ui/Chip';
import {
  formatearPrioridad,
  formatearFechaHora24h,
  ordenarMisionesPorPrioridadYFecha,
  esMisionDePrevencion,
  formatearTipologia,
} from '@/lib/utils/formatters';
import type { MisionLocal } from '@/types/offline';
import styles from './TerrenoSiguienteMision.module.css';

export function TerrenoSiguienteMision() {
  const { usuario, esCuadrilla, tieneUnidadAsignada, estadoAsignacion } = useAuth();
  const [misionesActivas, setMisionesActivas] = useState<MisionLocal[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);

  useEffect(() => {
    let cancelado = false;

    async function buscarMisiones() {
      try {
        if (!tieneUnidadAsignada || !usuario?.unidadId) {
          if (!cancelado) {
            setMisionesActivas([]);
          }
          return;
        }

        const misiones = await sincronizarMisiones({
          ...(esCuadrilla ? { tipoMision: 'ATENCION_CUADRILLA' as const } : {}),
          patrullaId: !esCuadrilla ? usuario?.unidadId || undefined : undefined,
          cuadrillaId: esCuadrilla ? usuario?.unidadId || undefined : undefined,
        });
        if (cancelado) return;

        // Misiones actualmente activas (en curso, en terreno o en ruta)
        const enCurso = misiones.filter((m) => {
          const e = m.estado?.toUpperCase();
          return e === 'EN_CURSO' || e === 'EN_TERRENO' || e === 'EN_RUTA';
        });

        setMisionesActivas(ordenarMisionesPorPrioridadYFecha(enCurso));
      } catch {
        // En caso de error, mantener neutro
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    void buscarMisiones();

    const handleActualizar = () => {
      void buscarMisiones();
    };

    window.addEventListener('sgrai:mision_asignada', handleActualizar);
    window.addEventListener('sgrai:mision_actualizada', handleActualizar);
    window.addEventListener('sgrai:mision-sincronizada', handleActualizar);
    window.addEventListener('sgrai:mision-rechazada', handleActualizar);
    window.addEventListener('sgrai:outbox-synced', handleActualizar);

    return () => {
      cancelado = true;
      window.removeEventListener('sgrai:mision_asignada', handleActualizar);
      window.removeEventListener('sgrai:mision_actualizada', handleActualizar);
      window.removeEventListener('sgrai:mision-sincronizada', handleActualizar);
      window.removeEventListener('sgrai:mision-rechazada', handleActualizar);
      window.removeEventListener('sgrai:outbox-synced', handleActualizar);
    };
  }, [esCuadrilla, tieneUnidadAsignada, usuario?.unidadId]);

  if (cargando) {
    return (
      <div className={styles.sectionWrapper}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Misiones en atención</span>
        </div>
        <div className={styles.emptyCard}>
          <span>Buscando misiones activas...</span>
        </div>
      </div>
    );
  }

  const rutaBase = esCuadrilla ? '/cuadrilla/misiones' : '/patrulla/misiones';

  if (misionesActivas.length === 0) {
    return (
      <div className={styles.sectionWrapper}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Misiones en atención</span>
        </div>
        <div className={styles.emptyCard}>
          <CheckCircle size={20} color="var(--color-success, #2E7D32)" aria-hidden="true" />
          <span>
            {!tieneUnidadAsignada || estadoAsignacion === 'SIN_ASIGNACION'
              ? 'Sin asignación operativa. Comunícate con el Centro de Mando.'
              : estadoAsignacion === 'DESACTIVADA'
                ? 'Unidad inactiva en modo de solo lectura.'
                : 'Sin misiones en curso actualmente.'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.sectionWrapper}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>Misiones en atención</span>
      </div>

      <div className={styles.misionesList}>
        {misionesActivas.map((mision) => {
          const normPrioridad = mision.prioridad?.toUpperCase() || '';
          let prioridadClase = styles.priorityNeutro;
          if (normPrioridad === 'CRITICA') {
            prioridadClase = styles.priorityCritica;
          } else if (normPrioridad === 'ALTA') {
            prioridadClase = styles.priorityAlta;
          }

          return (
            <Link
              key={mision.id}
              href={`${rutaBase}/${mision.id}`}
              className={styles.compactCard}
              title={`Ver detalle de misión ${mision.codigoIncidente}`}
            >
              <div className={styles.cardMainInfo}>
                <div className={styles.metaRow}>
                  <span className={styles.code}>{mision.codigoIncidente}</span>
                  <span className={`${styles.priorityChip} ${prioridadClase}`}>
                    {formatearPrioridad(mision.prioridad)}
                  </span>
                  {esMisionDePrevencion(mision) && (
                    <Chip variant="teal" size="sm">
                      Prevención
                    </Chip>
                  )}
                  <EstadoBadge estado={mision.estado} />
                </div>
                <div className={styles.typology}>{formatearTipologia(mision.tipologia)}</div>
                <div className={styles.timestampRow}>
                  <Clock size={12} aria-hidden="true" />
                  <span>
                    Actualizada {formatearFechaHora24h(mision.actualizadoEn || mision.fechaDespacho)}
                  </span>
                </div>
              </div>

              <div className={styles.chevronArea} aria-hidden="true">
                <ChevronRight size={22} />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default TerrenoSiguienteMision;
