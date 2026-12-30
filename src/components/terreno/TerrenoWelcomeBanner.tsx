'use client';

import React from 'react';
import { Car, HardHat } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Heading } from '@/components/ui/Heading';
import { Chip } from '@/components/ui/Chip';
import { MunicipalBrand } from '@/components/common/MunicipalBrand';
import { formatRolLabel } from '@/lib/utils/labels';
import styles from './TerrenoWelcomeBanner.module.css';

export function TerrenoWelcomeBanner() {
  const { usuario, esCuadrilla } = useAuth();

  const nombreOperador = usuario?.nombre || 'Operador de Terreno';
  const rolTexto =
    usuario?.rolNombre ||
    formatRolLabel(usuario?.rolCodigo) ||
    (esCuadrilla ? 'Operador de Cuadrilla' : 'Operador de Patrulla');

  // Si existe unidad asignada diferente al rol (ej: "Patrulla Móvil Alfa 01"), se muestra con separador.
  // Si no hay unidad asignada o es idéntica al rol, se muestra únicamente el rol para evitar duplicación.
  const tieneUnidadEspecifica =
    usuario?.unidadNombre &&
    usuario.unidadNombre.trim().toLowerCase() !== rolTexto.trim().toLowerCase();

  const textoBadge = tieneUnidadEspecifica
    ? `${usuario?.unidadNombre} · ${rolTexto}`
    : rolTexto;

  const UnidadIcon = esCuadrilla ? HardHat : Car;

  return (
    <section className={styles.banner} aria-label="Bienvenida del operador de terreno">
      <div className={styles.content}>
        <div className={styles.greetingArea}>
          <MunicipalBrand variant="vertical-white" size="xs" />
          <Heading as="h1" variant="h2" color="white" noMargin className={styles.heading}>
            Bienvenido/a, {nombreOperador}
          </Heading>
        </div>

        <div className={styles.metaArea}>
          <Chip
            variant="sage"
            size="md"
            multiline
            icon={<UnidadIcon size={15} aria-hidden="true" />}
            className={styles.roleChip}
          >
            {textoBadge}
          </Chip>
        </div>
      </div>
    </section>
  );
}

export default TerrenoWelcomeBanner;
