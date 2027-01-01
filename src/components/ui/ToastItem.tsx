'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  const totalDuration = toast.durationMs ?? 5000;

  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const remainingTimeRef = useRef<number>(totalDuration);
  const startTimeRef = useRef<number>(0);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startTimer = () => {
    if (remainingTimeRef.current <= 0) return;
    clearTimer();
    startTimeRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onRemove(toast.id);
    }, remainingTimeRef.current);
  };

  useEffect(() => {
    if (totalDuration > 0) {
      startTimer();
    }
    return () => clearTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  const pauseTimer = () => {
    if (isPausedRef.current || totalDuration <= 0) return;
    isPausedRef.current = true;
    clearTimer();
    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
    setIsPaused(true);
  };

  const resumeTimer = () => {
    if (!isPausedRef.current || totalDuration <= 0) return;
    isPausedRef.current = false;
    setIsPaused(false);
    startTimer();
  };

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      resumeTimer();
    }
  };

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
      onMouseEnter={pauseTimer}
      onMouseLeave={resumeTimer}
      onFocus={pauseTimer}
      onBlur={handleBlur}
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

      {totalDuration > 0 && (
        <div className={styles.progressTrack} aria-hidden="true">
          <div
            data-testid="toast-progress-bar"
            data-paused={isPaused ? 'true' : 'false'}
            className={`${styles.progressBar} ${isPaused ? styles.progressBarPaused : ''}`.trim()}
            style={{ animationDuration: `${totalDuration}ms` }}
          />
        </div>
      )}
    </div>
  );
}
