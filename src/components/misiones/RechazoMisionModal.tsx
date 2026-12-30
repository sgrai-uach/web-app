'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, XCircle, MapPin, AlertCircle } from 'lucide-react';
import { Modal, ModalAlertBox } from '@/components/common/modal';
import { Button } from '@/components/ui/Button';
import styles from './RechazoMisionModal.module.css';

export interface CoordenadasGPS {
  lat: number;
  lng: number;
}

export interface RechazoMisionModalProps {
  abierto: boolean;
  codigoMision: string;
  titulo?: string;
  unidadEtiqueta?: string;
  alConfirmar: (justificacion: string, coordenadas?: CoordenadasGPS) => Promise<void>;
  alCancelar: () => void;
}

export function RechazoMisionModal({
  abierto,
  codigoMision,
  titulo = 'Rechazar Misión de Verificación',
  unidadEtiqueta = 'patrulla',
  alConfirmar,
  alCancelar,
}: RechazoMisionModalProps) {
  const [justificacion, setJustificacion] = useState<string>('');
  const [errorApi, setErrorApi] = useState<string | null>(null);
  const [cargando, setCargando] = useState<boolean>(false);
  const [coordenadas, setCoordenadas] = useState<CoordenadasGPS | undefined>(undefined);
  const [obteniendoGps, setObteniendoGps] = useState<boolean>(false);
  const [tocado, setTocado] = useState<boolean>(false);

  // Obtener geolocalización GPS en terreno de forma transparente al abrir el modal
  useEffect(() => {
    if (!abierto) {
      setJustificacion('');
      setErrorApi(null);
      setCargando(false);
      setTocado(false);
      setCoordenadas(undefined);
      setObteniendoGps(false);
      return;
    }

    let cancelado = false;

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      setObteniendoGps(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (cancelado) return;
          setCoordenadas({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setObteniendoGps(false);
        },
        () => {
          if (cancelado) return;
          // Si el GPS falla o el usuario no da permiso, se continúa sin coordenadas
          setObteniendoGps(false);
        },
        { timeout: 5000, enableHighAccuracy: true }
      );
    }

    return () => {
      cancelado = true;
    };
  }, [abierto]);

  const longitudTrim = justificacion.trim().length;
  const esValido = longitudTrim >= 5;
  const mostrarErrorLongitud = tocado && !esValido;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setTocado(true);

      if (!esValido || cargando) {
        return;
      }

      setCargando(true);
      setErrorApi(null);

      try {
        await alConfirmar(justificacion.trim(), coordenadas);
      } catch (err) {
        const mensaje =
          err instanceof Error
            ? err.message
            : 'Error inesperado al registrar el rechazo de la misión.';
        setErrorApi(mensaje);
      } finally {
        setCargando(false);
      }
    },
    [esValido, cargando, justificacion, coordenadas, alConfirmar]
  );

  return (
    <Modal
      isOpen={abierto}
      onClose={alCancelar}
      size="md"
      tone="danger"
      icon={<AlertTriangle size={20} />}
      title={titulo}
      subtitle={codigoMision}
      titleId="rechazo-modal-title"
      ariaDescribedBy="rechazo-modal-desc"
      busy={cargando}
      closeButtonLabel="Cerrar ventana de rechazo"
      onSubmit={handleSubmit}
      formNoValidate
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
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="destructive"
            size="md"
            fullWidth
            disabled={!esValido || cargando}
            loading={cargando}
            icon={<XCircle size={18} />}
          >
            Confirmar Rechazo
          </Button>
        </>
      }
    >
      {/* Descripción normativa */}
      <ModalAlertBox id="rechazo-modal-desc" variant="info">
        Por normativa de despacho de emergencia, el rechazo de una misión
        exige una justificación técnica obligatoria (desperfecto de vehículo, corte de
        ruta, emergencia crítica) para liberar la {unidadEtiqueta} y permitir la
        reasignación inmediata en el Centro de Mando.
      </ModalAlertBox>

      {/* Mensaje de error retornado por la API */}
      {errorApi && (
        <ModalAlertBox variant="danger" role="alert">
          {errorApi}
        </ModalAlertBox>
      )}

      <div className={styles.formGroup}>
        <div className={styles.labelRow}>
          <label htmlFor="justificacion-rechazo-input" className={styles.label}>
            Motivo del Rechazo <span className={styles.required}>*</span>
          </label>
          <span
            className={`${styles.counter} ${
              esValido ? styles.counterValid : longitudTrim > 0 ? styles.counterInvalid : ''
            }`}
            aria-live="polite"
          >
            {longitudTrim} / 5 caracteres mín.
          </span>
        </div>

        <textarea
          id="justificacion-rechazo-input"
          value={justificacion}
          onChange={(e) => {
            setJustificacion(e.target.value);
            if (errorApi) setErrorApi(null);
          }}
          onBlur={() => setTocado(true)}
          placeholder="Describa el motivo técnico por el cual no es posible concurrir al incidente..."
          className={`${styles.textarea} ${mostrarErrorLongitud ? styles.textareaError : ''}`}
          rows={4}
          disabled={cargando}
          aria-required="true"
          aria-invalid={mostrarErrorLongitud ? 'true' : undefined}
          aria-describedby={mostrarErrorLongitud ? 'rechazo-error-msg' : undefined}
        />

        {mostrarErrorLongitud && (
          <div id="rechazo-error-msg" className={styles.feedbackRow} role="alert">
            <AlertCircle size={14} aria-hidden="true" />
            <span>La justificación debe contener al menos 5 caracteres.</span>
          </div>
        )}

        {/* Indicador de geolocalización */}
        <div className={styles.gpsIndicator}>
          <MapPin size={13} aria-hidden="true" />
          <span>
            {obteniendoGps
              ? 'Obteniendo coordenadas GPS de terreno...'
              : coordenadas
                ? `GPS registrado (${coordenadas.lat.toFixed(4)}, ${coordenadas.lng.toFixed(4)})`
                : 'Ubicación GPS no disponible (se registrará sin coordenadas)'}
          </span>
        </div>
      </div>
    </Modal>
  );
}

export default RechazoMisionModal;
