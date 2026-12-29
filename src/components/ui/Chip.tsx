'use client';

import React from 'react';
import styles from './Chip.module.css';

export type ChipVariant =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'teal'
  | 'solid-teal'
  | 'sage'
  | 'inverse';

export type ChipSize = 'sm' | 'md';

export interface ChipProps extends Omit<React.HTMLAttributes<HTMLElement>, 'onClick'> {
  variant?: ChipVariant;
  size?: ChipSize;
  icon?: React.ReactNode;
  dot?: boolean;
  dotPulse?: boolean;
  multiline?: boolean;
  touchTarget?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}

const VARIANT_CLASS_MAP: Record<ChipVariant, string> = {
  neutral: styles.neutral,
  info: styles.info,
  success: styles.success,
  warning: styles.warning,
  danger: styles.danger,
  teal: styles.teal,
  'solid-teal': styles.solidTeal,
  sage: styles.sage,
  inverse: styles.inverse,
};

export const Chip: React.FC<ChipProps> = ({
  variant = 'neutral',
  size = 'sm',
  icon,
  dot = false,
  dotPulse = false,
  multiline = false,
  touchTarget = false,
  onClick,
  className = '',
  children,
  ...rest
}) => {
  const sizeClass = size === 'md' ? styles.md : styles.sm;
  const variantClass = VARIANT_CLASS_MAP[variant] || styles.neutral;
  const interactiveClass = onClick ? styles.interactive : '';
  const multilineClass = multiline ? styles.multiline : '';
  const touchTargetClass = onClick && touchTarget ? styles.touchTarget : '';
  const combinedClassName = `${styles.chip} ${sizeClass} ${variantClass} ${interactiveClass} ${multilineClass} ${touchTargetClass} ${className}`.trim();

  const dotElement = dot ? (
    <span
      className={`${styles.dot} ${dotPulse ? styles.dotPulse : ''}`.trim()}
      aria-hidden="true"
    />
  ) : null;

  const iconElement = icon ? (
    <span className={styles.icon} aria-hidden="true">
      {icon}
    </span>
  ) : null;

  if (onClick) {
    return (
      <button
        type="button"
        className={combinedClassName}
        onClick={onClick}
        {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {dotElement}
        {iconElement}
        <span>{children}</span>
      </button>
    );
  }

  return (
    <span
      className={combinedClassName}
      {...(rest as React.HTMLAttributes<HTMLSpanElement>)}
    >
      {dotElement}
      {iconElement}
      <span>{children}</span>
    </span>
  );
};

export default Chip;
