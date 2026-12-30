import React from 'react';
import { Heading } from '@/components/ui/Heading';
import { Button } from '@/components/ui/Button';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Estado vacío estándar para listados y bandejas de terreno (Flat UI, Mobile-First).
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`${styles.emptyContainer} ${className}`.trim()} role="status">
      {icon && (
        <div className={styles.iconBox} aria-hidden="true">
          {icon}
        </div>
      )}
      <Heading as="h3" variant="h4" color="charcoal-dark" align="center" noMargin>
        {title}
      </Heading>
      {description && <p className={styles.description}>{description}</p>}
      {actionLabel && onAction && (
        <div className={styles.actionWrapper}>
          <Button type="button" variant="outline" size="md" fullWidth onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export default EmptyState;
