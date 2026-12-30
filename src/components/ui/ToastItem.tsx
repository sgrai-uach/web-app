'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import Button from './Button';
import type { ToastMessage } from './Toast';
import styles from './ToastItem.module.css';

interface ToastItemProps {
  toast: ToastMessage;
  onRemove: (id: string) => void;
}

const TONE_CLASS_MAP: Record<string, string> = {
  success: styles.toneSuccess,
  error: styles.toneError,
  warning: styles.toneWarning,
  info: styles.toneInfo,
};

export default function ToastItem({ toast, onRemove }: ToastItemProps) {
  const toneClass = TONE_CLASS_MAP[toast.type] || styles.toneInfo;

  const renderIcon = () => {
    switch (toast.type) {
      case 'success':
        return <CheckCircle2 size={20} />;
      case 'error':
        return <AlertCircle size={20} />;
      case 'warning':
        return <AlertTriangle size={20} />;
      case 'info':
      default:
        return <Info size={20} />;
    }
  };

  return (
    <div
      role="alert"
      className={`${styles.toast} ${toneClass}`}
    >
      <div className={styles.icon}>
        {renderIcon()}
      </div>
      <div className={styles.content}>
        {toast.title && (
          <div className={styles.title}>
            {toast.title}
          </div>
        )}
        <div className={styles.message}>
          {toast.message}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={styles.closeBtn}
        onClick={() => onRemove(toast.id)}
        aria-label="Cerrar notificación"
      >
        <X size={18} />
      </Button>
    </div>
  );
}
