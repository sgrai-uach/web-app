import React from 'react';
import Link from 'next/link';
import styles from './MunicipalBrand.module.css';

export type MunicipalBrandVariant = 'vertical-white' | 'vertical-gray';
export type MunicipalBrandSize = 'xs' | 'sm' | 'md';

export interface MunicipalBrandProps {
  variant?: MunicipalBrandVariant;
  size?: MunicipalBrandSize;
  showDirection?: boolean;
  directionText?: string;
  href?: string;
  className?: string;
}

const BRAND_ASSETS: Record<
  MunicipalBrandVariant,
  { src: string; alt: string }
> = {
  'vertical-white': {
    src: '/terreno/branding/logo-valdivia-blanco.png',
    alt: 'Ilustre Municipalidad de Valdivia',
  },
  'vertical-gray': {
    src: '/terreno/branding/logo-valdivia-gris.png',
    alt: 'Ilustre Municipalidad de Valdivia',
  },
};

const SIZE_CLASS: Record<MunicipalBrandSize, string> = {
  xs: styles.sizeXs,
  sm: styles.sizeSm,
  md: styles.sizeMd,
};

/**
 * Componente institucional de marca conforme al Manual de Marca 2021
 * de la Ilustre Municipalidad de Valdivia (adaptado a basePath /terreno).
 */
export function MunicipalBrand({
  variant = 'vertical-white',
  size = 'sm',
  showDirection = false,
  directionText = 'Dirección de Gestión de Riesgos de Desastres',
  href,
  className = '',
}: MunicipalBrandProps) {
  const asset = BRAND_ASSETS[variant];
  const toneClass = variant === 'vertical-white' ? styles.toneLight : styles.toneDark;

  const content = (
    <span className={`${styles.brandRoot} ${SIZE_CLASS[size]} ${className}`.trim()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset.src} alt={asset.alt} className={styles.logoImage} />
      {showDirection && (
        <span className={`${styles.directionBlock} ${toneClass}`}>
          <span className={styles.directionText}>{directionText}</span>
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link href={href} className={styles.brandLink} aria-label={asset.alt}>
        {content}
      </Link>
    );
  }

  return content;
}

export default MunicipalBrand;
