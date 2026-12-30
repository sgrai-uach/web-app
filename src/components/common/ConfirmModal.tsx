'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Modal } from '@/components/common/modal';
import { Button, type ButtonVariant } from '@/components/ui/Button';
import styles from './ConfirmModal.module.css';

export type ConfirmModalVariante = 'danger' | 'teal';
export type ConfirmModalTamano = 'sm' | 'md';

export interface ConfirmModalProps {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCargando?: string;
  textoCancelar?: string;
  variante?: ConfirmModalVariante;
  tamano?: ConfirmModalTamano;
  icono?: React.ReactNode;
  variantConfirmar?: ButtonVariant;
  iconoConfirmar?: React.ReactNode;
  cargando?: boolean;
  titleId?: string;
  children?: React.ReactNode;
  alConfirmar: () => void;
  alCancelar: () => void;
}

/**
 * Modal de confirmación plano institucional compartido en SGRAI-PWA.
 * Soporta variantes de alerta destructiva (`danger`) y flujo operativo (`teal`).
 */
export function ConfirmModal({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Aceptar',
  textoCargando,
  textoCancelar = 'Cancelar',
  variante = 'danger',
  tamano = 'sm',
  icono,
  variantConfirmar,
  iconoConfirmar,
  cargando = false,
  titleId = 'confirm-modal-title',
  children,
  alConfirmar,
  alCancelar,
}: ConfirmModalProps) {
  const esTeal = variante === 'teal';
  const botonConfirmarVariante: ButtonVariant =
    variantConfirmar ?? (esTeal ? 'primary' : 'destructive');
  const iconoRenderizado = icono ?? (
    <AlertCircle size={20} aria-hidden="true" />
  );

  return (
    <Modal
      isOpen={abierto}
      onClose={alCancelar}
      size={tamano}
      tone={esTeal ? 'institutional' : 'danger'}
      icon={iconoRenderizado}
      title={titulo}
      titleId={titleId}
      busy={cargando}
      closeButtonLabel="Cerrar confirmación"
      footerActions={
        <>
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            onClick={alCancelar}
            disabled={cargando}
          >
            {textoCancelar}
          </Button>
          <Button
            type="button"
            variant={botonConfirmarVariante}
            size="md"
            fullWidth
            onClick={alConfirmar}
            loading={cargando}
            icon={iconoConfirmar}
          >
            {cargando ? (textoCargando ?? textoConfirmar) : textoConfirmar}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.message}>{mensaje}</p>
        {children}
      </div>
    </Modal>
  );
}

export default ConfirmModal;
