'use client';

import React from 'react';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import styles from './Modal.module.css';

export type ModalAlertVariant = 'info' | 'warning' | 'danger';

export interface ModalAlertBoxProps {
  id?: string;
  variant?: ModalAlertVariant;
  icon?: React.ReactNode;
  role?: 'alert' | 'status';
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASS_MAP: Record<ModalAlertVariant, string> = {
  info: styles.alertInfo,
  warning: styles.alertWarning,
  danger: styles.alertDanger,
};

function renderDefaultIcon(variant: ModalAlertVariant): React.ReactNode {
  switch (variant) {
    case 'warning':
      return <AlertTriangle size={18} aria-hidden="true" />;
    case 'danger':
      return <AlertCircle size={18} aria-hidden="true" />;
    case 'info':
    default:
      return <Info size={18} aria-hidden="true" />;
  }
}

export function ModalAlertBox({
  id,
  variant = 'info',
  icon,
  role,
  children,
  className = '',
}: ModalAlertBoxProps) {
  const variantClass = VARIANT_CLASS_MAP[variant] || styles.alertInfo;

  return (
    <div
      id={id}
      className={`${styles.alertBox} ${variantClass} ${className}`.trim()}
      role={role}
    >
      <span className={styles.alertIcon} aria-hidden="true">
        {icon ?? renderDefaultIcon(variant)}
      </span>
      <div>{children}</div>
    </div>
  );
}

export default ModalAlertBox;
