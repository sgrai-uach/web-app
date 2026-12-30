import React from 'react';
import { Heading } from '@/components/ui/Heading';
import styles from './SectionHeader.module.css';

export interface SectionHeaderProps {
  title: string;
  icon?: React.ReactNode;
  count?: number;
  actionSlot?: React.ReactNode;
  as?: 'h2' | 'h3';
  className?: string;
}

/**
 * Cabecera estándar de sección para vistas operativas de terreno.
 */
export function SectionHeader({
  title,
  icon,
  count,
  actionSlot,
  as = 'h2',
  className = '',
}: SectionHeaderProps) {
  return (
    <div className={`${styles.sectionHeader} ${className}`.trim()}>
      <div className={styles.titleGroup}>
        {icon && (
          <span className={styles.icon} aria-hidden="true">
            {icon}
          </span>
        )}
        <Heading as={as} variant="h3" color="charcoal-dark" noMargin className={styles.title}>
          {title}
        </Heading>
        {typeof count === 'number' && (
          <span className={styles.countBadge} aria-label={`${count} elementos`}>
            {count}
          </span>
        )}
      </div>
      {actionSlot && <div className={styles.actionSlot}>{actionSlot}</div>}
    </div>
  );
}

export default SectionHeader;
