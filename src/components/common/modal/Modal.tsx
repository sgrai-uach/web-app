'use client';

import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import styles from './Modal.module.css';

export type ModalSize = 'sm' | 'md' | 'fullscreen';
export type ModalTone = 'institutional' | 'danger' | 'warning';
export type ModalBodyPadding = 'default' | 'none';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerBadges?: React.ReactNode;
  icon?: React.ReactNode;
  size?: ModalSize;
  tone?: ModalTone;
  bodyPadding?: ModalBodyPadding;
  children: React.ReactNode;
  footerNote?: React.ReactNode;
  footerActions?: React.ReactNode;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  formNoValidate?: boolean;
  busy?: boolean;
  disableEscapeClose?: boolean;
  closeOnBackdropClick?: boolean;
  closeButtonLabel?: string;
  titleId?: string;
  ariaDescribedBy?: string;
  testId?: string;
}

const SIZE_CLASS_MAP: Record<ModalSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  fullscreen: styles.sizeFullscreen,
};

const TONE_CLASS_MAP: Record<ModalTone, string> = {
  institutional: styles.toneInstitutional,
  danger: styles.toneDanger,
  warning: styles.toneWarning,
};

/**
 * Ventana modal estándar Mobile-First para sgrai-pwa (Flat UI, 0px, sin blur ni sombras).
 */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  headerBadges,
  icon,
  size = 'md',
  tone = 'institutional',
  bodyPadding = 'default',
  children,
  footerNote,
  footerActions,
  onSubmit,
  formNoValidate = false,
  busy = false,
  disableEscapeClose = false,
  closeOnBackdropClick = true,
  closeButtonLabel = 'Cerrar ventana modal',
  titleId,
  ariaDescribedBy,
  testId,
}: ModalProps) {
  const autoTitleId = useId();
  const resolvedTitleId = titleId || autoTitleId;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !disableEscapeClose &&
        !busy &&
        !event.defaultPrevented
      ) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, disableEscapeClose, busy, onClose]);

  if (!isOpen) return null;

  const isFullscreen = size === 'fullscreen';
  const sizeClass = SIZE_CLASS_MAP[size] || styles.sizeMd;
  const toneClass = TONE_CLASS_MAP[tone] || styles.toneInstitutional;
  const hasFooter = Boolean(footerNote || footerActions);

  const bodyNode = (
    <div
      className={`${styles.body} ${
        bodyPadding === 'none' ? styles.bodyNoPadding : ''
      }`.trim()}
    >
      {children}
    </div>
  );

  const footerNode = hasFooter ? (
    <footer className={styles.footer}>
      {footerNote && <div className={styles.footerNote}>{footerNote}</div>}
      {footerActions && (
        <div className={styles.footerActions}>{footerActions}</div>
      )}
    </footer>
  ) : null;

  return (
    <div
      className={`${styles.backdrop} ${
        isFullscreen ? styles.backdropFullscreen : ''
      }`.trim()}
      role="presentation"
      onClick={(event) => {
        if (
          closeOnBackdropClick &&
          !busy &&
          event.target === event.currentTarget
        ) {
          onClose();
        }
      }}
    >
      <div
        className={`${styles.dialog} ${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={resolvedTitleId}
        aria-describedby={ariaDescribedBy}
        data-testid={testId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className={`${styles.header} ${toneClass}`}>
          <div className={styles.headerMain}>
            <div className={styles.headerTitleRow}>
              {icon && (
                <span className={styles.headerIcon} aria-hidden="true">
                  {icon}
                </span>
              )}
              <h2 id={resolvedTitleId} className={styles.title}>
                {title}
              </h2>
            </div>
            {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
            {headerBadges && (
              <div className={styles.headerBadges}>{headerBadges}</div>
            )}
          </div>

          <button
            type="button"
            className={`${styles.closeButton} ${
              isFullscreen ? styles.closeButtonFullscreen : ''
            }`.trim()}
            onClick={onClose}
            disabled={busy}
            aria-label={closeButtonLabel}
            title={closeButtonLabel}
          >
            <X size={isFullscreen ? 24 : 20} aria-hidden="true" />
          </button>
        </header>

        {onSubmit ? (
          <form
            className={styles.formWrapper}
            onSubmit={onSubmit}
            noValidate={formNoValidate}
          >
            {bodyNode}
            {footerNode}
          </form>
        ) : (
          <>
            {bodyNode}
            {footerNode}
          </>
        )}
      </div>
    </div>
  );
}

export default Modal;
