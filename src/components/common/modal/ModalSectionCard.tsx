'use client';

import React from 'react';
import styles from './Modal.module.css';

export interface ModalSectionCardProps {
  title?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ModalSectionCard({
  title,
  icon,
  children,
  className = '',
}: ModalSectionCardProps) {
  return (
    <section className={`${styles.sectionCard} ${className}`.trim()}>
      {(title || icon) && (
        <div className={styles.sectionHeader}>
          {icon && <span aria-hidden="true">{icon}</span>}
          {title && <span>{title}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export default ModalSectionCard;
