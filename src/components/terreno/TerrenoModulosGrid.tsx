'use client';

import React from 'react';
import {
  Compass,
  CheckSquare,
  Archive,
  HardHat,
  Camera,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { LucideProps } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Heading } from '@/components/ui/Heading';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/common/EmptyState';
import styles from './TerrenoModulosGrid.module.css';

export interface ModuloTerrenoConfig {
  id: string;
  titulo: string;
  descripcion: string;
  href: string;
  icon: ComponentType<LucideProps>;
  unidadRequerida: 'PATRULLA' | 'CUADRILLA';
  requiredPermissions: string[];
  accionPrimaria: string;
  soloLecturaEnInactividad?: boolean;
}

const MODULOS_TERRENO: ModuloTerrenoConfig[] = [
  // --- Módulos de Patrulla Verificadora ---
  {
    id: 'patrulla-misiones',
    titulo: 'Bandeja de Misiones de Patrulla',
    descripcion:
      'Recepción de despachos de verificación en tiempo real, aceptación o rechazo motivado y consulta de ubicación del incidente.',
    href: '/patrulla/misiones',
    icon: Compass,
    unidadRequerida: 'PATRULLA',
    requiredPermissions: ['terreno:patrulla:asignable', 'misiones:terreno:verificar', 'misiones:leer'],
    accionPrimaria: 'Ver Misiones de Patrulla',
    soloLecturaEnInactividad: true,
  },
  {
    id: 'patrulla-triage',
    titulo: 'Triage, Tipología y Prioridad',
    descripcion:
      'Evaluación en sitio desde catálogo oficial, ajuste fundado de prioridad e informe técnico de situación o dictamen de no abordabilidad.',
    href: '/patrulla/misiones',
    icon: CheckSquare,
    unidadRequerida: 'PATRULLA',
    requiredPermissions: ['misiones:terreno:verificar', 'incidentes:tipologia:actualizar'],
    accionPrimaria: 'Evaluar Incidente en Curso',
    soloLecturaEnInactividad: true,
  },
  {
    id: 'patrulla-historial',
    titulo: 'Historial de Misiones de Triage',
    descripcion:
      'Consulta de verificaciones efectuadas previamente por la patrulla, incluyendo registros almacenados localmente sin conexión.',
    href: '/patrulla/misiones',
    icon: Archive,
    unidadRequerida: 'PATRULLA',
    requiredPermissions: ['terreno:patrulla:asignable', 'misiones:leer'],
    accionPrimaria: 'Consultar Historial de Patrulla',
    soloLecturaEnInactividad: true,
  },

  // --- Módulos de Cuadrilla Operativa ---
  {
    id: 'cuadrilla-misiones',
    titulo: 'Bandeja de Faenas de Cuadrilla',
    descripcion:
      'Consulta y seguimiento de faenas de cuadrilla asignadas por el Centro de Mando, y gestión de arribo para delegados.',
    href: '/cuadrilla/misiones',
    icon: HardHat,
    unidadRequerida: 'CUADRILLA',
    requiredPermissions: ['terreno:cuadrilla:asignable', 'misiones:terreno:ejecutar', 'misiones:leer'],
    accionPrimaria: 'Ver Faenas de Cuadrilla',
    soloLecturaEnInactividad: true,
  },
  {
    id: 'cuadrilla-ejecucion',
    titulo: 'Evidencia, Apoyos y Cierre de Faena',
    descripcion:
      'Captura fotográfica, video y documentos técnicos en terreno, solicitud estructurada de apoyos e informe final de faena.',
    href: '/cuadrilla/misiones',
    icon: Camera,
    unidadRequerida: 'CUADRILLA',
    requiredPermissions: ['reportes:crear', 'misiones:terreno:ejecutar'],
    accionPrimaria: 'Gestionar Faena Activa',
    soloLecturaEnInactividad: true,
  },
  {
    id: 'cuadrilla-historial',
    titulo: 'Historial de Faenas Operativas',
    descripcion:
      'Registro histórico de intervenciones ejecutadas por la cuadrilla con soporte de consulta offline e historial previo a desactivación.',
    href: '/cuadrilla/misiones',
    icon: Archive,
    unidadRequerida: 'CUADRILLA',
    requiredPermissions: ['terreno:cuadrilla:asignable', 'misiones:leer'],
    accionPrimaria: 'Consultar Historial de Faenas',
    soloLecturaEnInactividad: true,
  },
];

export function TerrenoModulosGrid() {
  const { esPatrulla, esCuadrilla, unidadActiva, tieneAlgunPermiso } = useAuth();

  const modulosAutorizados = MODULOS_TERRENO.filter((mod) => {
    const unidadHabilitada =
      (mod.unidadRequerida === 'PATRULLA' && esPatrulla) ||
      (mod.unidadRequerida === 'CUADRILLA' && esCuadrilla);
    return unidadHabilitada && tieneAlgunPermiso(mod.requiredPermissions);
  });

  return (
    <section
      className={styles.section}
      aria-label="Módulos de terreno"
    >
      {modulosAutorizados.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert size={26} aria-hidden="true" />}
          title="Sin Módulos de Terreno Asignados"
          description="Su cuenta no registra módulos habilitados en la aplicación de terreno. Comuníquese con el Encargado de Operaciones o Administrador del sistema."
        />
      ) : (
        <div className={styles.grid}>
          {modulosAutorizados.map((modulo) => {
            const Icon = modulo.icon;
            const enModoHistorico = !unidadActiva && modulo.soloLecturaEnInactividad;
            const textoAccion = enModoHistorico
              ? 'Ver en Modo Lectura'
              : modulo.accionPrimaria;

            return (
              <article key={modulo.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.iconRow}>
                    <div className={styles.iconBox} aria-hidden="true">
                      <Icon size={22} />
                    </div>
                  </div>

                  <Heading as="h3" variant="h4" color="teal" noMargin>
                    {modulo.titulo}
                  </Heading>

                  <p className={styles.description}>{modulo.descripcion}</p>
                </div>

                <div className={styles.actionsRow}>
                  <Button
                    variant={enModoHistorico ? 'secondary' : 'primary'}
                    size="md"
                    fullWidth
                    href={modulo.href}
                    icon={<ArrowRight size={18} />}
                    iconPosition="right"
                  >
                    {textoAccion}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default TerrenoModulosGrid;
