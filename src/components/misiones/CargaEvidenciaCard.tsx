'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Video,
  Upload,
  FileText,
  CheckCircle2,
  WifiOff,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import {
  esMimeImagen,
  esMimeVideo,
  formatearTamanoBytes,
  validarArchivoEvidencia,
} from '@/lib/utils/mediaUtils';
import { subirEvidenciaMultimedia } from '@/services/evidenciaService';
import type { AdjuntoLocal } from '@/types/offline';
import styles from './CargaEvidenciaCard.module.css';

export interface CargaEvidenciaCardProps {
  misionId: string;
  incidenteId?: string;
  reporteTerrenoId?: string;
  adjuntos: AdjuntoLocal[];
  soloLectura?: boolean;
  embebida?: boolean;
  alAdjuntarEvidencia?: (adjunto: AdjuntoLocal, enColaOffline: boolean) => void | Promise<void>;
}

/**
 * Resuelve la URL pública de un adjunto contra la URL base de sgrai-api
 * cuando proviene como ruta relativa (`/uploads/evidencia/...`), manteniendo
 * intactas las URLs `blob:`, `data:` o absolutas (`http://`, `https://`).
 */
export function resolverUrlEvidencia(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const limpia = url.trim();
  if (!limpia) return '';

  const lower = limpia.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return '';
  }

  if (
    lower.startsWith('blob:') ||
    lower.startsWith('data:image/') ||
    lower.startsWith('data:video/') ||
    lower.startsWith('data:application/pdf')
  ) {
    return limpia;
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    try {
      const parsed = new URL(limpia);
      const apiRaw = process.env.NEXT_PUBLIC_API_URL?.trim();
      const apiOrigin = apiRaw ? new URL(apiRaw).origin : null;
      const windowOrigin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : null;
      if (
        (windowOrigin && parsed.origin === windowOrigin) ||
        (apiOrigin && parsed.origin === apiOrigin)
      ) {
        return limpia;
      }
    } catch {
      return '';
    }
    return '';
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(limpia) || limpia.startsWith('//') || limpia.includes('\\')) {
    return '';
  }

  const normalizada = limpia.startsWith('/') ? limpia : `/${limpia}`;
  if (normalizada.startsWith('/uploads/')) {
    return normalizada;
  }
  if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'test') {
    return normalizada;
  }
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
  if (!apiBase) return normalizada;
  return `${apiBase}${normalizada}`;
}

export function CargaEvidenciaCard({
  misionId,
  incidenteId,
  reporteTerrenoId,
  adjuntos,
  soloLectura = false,
  embebida = false,
  alAdjuntarEvidencia,
}: CargaEvidenciaCardProps) {
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const archivoInputRef = useRef<HTMLInputElement>(null);

  const [subiendo, setSubiendo] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [archivoEnCurso, setArchivoEnCurso] = useState<string | null>(null);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);
  const [estadoMensaje, setEstadoMensaje] = useState<{
    texto: string;
    offline: boolean;
  } | null>(null);

  const procesarArchivos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMensaje(null);
    setEstadoMensaje(null);

    const lista = Array.from(files);
    const erroresAcumulados: string[] = [];

    for (const archivo of lista) {
      const validacion = validarArchivoEvidencia(archivo);
      if (!validacion.valido) {
        erroresAcumulados.push(validacion.error || 'Archivo no válido.');
        continue;
      }

      setSubiendo(true);
      setProgreso(5);
      setArchivoEnCurso(archivo.name);
      try {
        const resultado = await subirEvidenciaMultimedia({
          archivo,
          misionId,
          incidenteId,
          reporteTerrenoId,
          onProgress: (pct) => setProgreso(pct),
        });

        setEstadoMensaje({
          texto: resultado.mensaje,
          offline: resultado.enColaOffline,
        });

        if (alAdjuntarEvidencia) {
          await alAdjuntarEvidencia(resultado.adjunto, resultado.enColaOffline);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo procesar o cargar la evidencia.';
        erroresAcumulados.push(msg);
      } finally {
        setSubiendo(false);
        setProgreso(0);
        setArchivoEnCurso(null);
      }
    }

    if (erroresAcumulados.length > 0) {
      setErrorMensaje(erroresAcumulados.join(' '));
    }

    if (fotoInputRef.current) fotoInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (archivoInputRef.current) archivoInputRef.current.value = '';
  };

  return (
    <section
      className={embebida ? `${styles.card} ${styles.cardEmbebida}` : styles.card}
      aria-label="Carga de evidencia multimedia en terreno"
    >
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <Camera size={18} color="var(--color-primary-teal)" aria-hidden="true" />
          <h2 className={styles.title}>Evidencia Multimedia</h2>
        </div>
      </div>

      <p className={styles.hint}>
        Adjunte fotografías (JPEG, PNG, WebP), videos (MP4, WebM, MOV) o documentos
        técnicos (PDF) de hasta 10 MB. Si no hay red, se guardarán localmente para
        sincronización automática.
      </p>

      {!soloLectura && (
        <>
          <input
            ref={fotoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className={styles.hiddenInput}
            aria-label="Capturar fotografía con cámara"
            data-testid="input-captura-foto"
            onChange={(e) => void procesarArchivos(e.target.files)}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            capture="environment"
            className={styles.hiddenInput}
            aria-label="Grabar video con cámara"
            data-testid="input-captura-video"
            onChange={(e) => void procesarArchivos(e.target.files)}
          />
          <input
            ref={archivoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,application/pdf"
            multiple
            className={styles.hiddenInput}
            aria-label="Seleccionar archivos desde galería o documentos"
            data-testid="input-seleccion-archivo"
            onChange={(e) => void procesarArchivos(e.target.files)}
          />

          <div className={styles.actionsGrid}>
            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              icon={<Camera size={18} />}
              disabled={subiendo}
              onClick={() => fotoInputRef.current?.click()}
            >
              Tomar Foto
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              icon={<Video size={18} />}
              disabled={subiendo}
              onClick={() => videoInputRef.current?.click()}
            >
              Grabar Video
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              icon={<Upload size={18} />}
              disabled={subiendo}
              onClick={() => archivoInputRef.current?.click()}
            >
              Galería / PDF
            </Button>
          </div>
        </>
      )}

      {subiendo && (
        <div
          className={styles.progressWrapper}
          role="progressbar"
          aria-valuenow={progreso}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso de carga de evidencia"
        >
          <div className={styles.progressHeader}>
            <span>Procesando: {archivoEnCurso || 'evidencia'}</span>
            <span>{progreso}%</span>
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{ width: `${progreso}%` }}
            />
          </div>
        </div>
      )}

      {errorMensaje && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{errorMensaje}</span>
        </div>
      )}

      {estadoMensaje && (
        <div
          className={estadoMensaje.offline ? styles.alertOffline : styles.alertSuccess}
          role="status"
        >
          {estadoMensaje.offline ? (
            <WifiOff size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <CheckCircle2 size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <span>{estadoMensaje.texto}</span>
        </div>
      )}

      {adjuntos.length > 0 && (
        <div className={styles.galleryList}>
          <h3 className={styles.galleryTitle}>
            Archivos adjuntos ({adjuntos.length})
          </h3>
          {adjuntos.map((item) => {
            const esImagen = esMimeImagen(item.tipoMime);
            const esVideo = esMimeVideo(item.tipoMime);
            const mediaUrl = resolverUrlEvidencia(item.url);
            const esUrlDescargable =
              item.url.startsWith('/uploads/') ||
              item.url.startsWith('http') ||
              item.url.startsWith('data:application/pdf') ||
              item.url.startsWith('blob:');

            return (
              <div key={item.id} className={styles.attachmentItem}>
                {esVideo && mediaUrl ? (
                  <video
                    controls
                    preload="metadata"
                    src={mediaUrl}
                    className={styles.videoPreview}
                    aria-label={`Previsualización de video ${item.nombreArchivo}`}
                  />
                ) : null}

                <div className={styles.attachmentMediaRow}>
                  {esImagen && mediaUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mediaUrl}
                      alt={`Miniatura de ${item.nombreArchivo}`}
                      className={styles.thumbnailImg}
                    />
                  ) : !esVideo ? (
                    <div className={styles.docIconBox} aria-hidden="true">
                      <FileText size={24} />
                    </div>
                  ) : (
                    <div className={styles.docIconBox} aria-hidden="true">
                      <Video size={24} />
                    </div>
                  )}

                  <div className={styles.attachmentMeta}>
                    <span className={styles.fileName} title={item.nombreArchivo}>
                      {item.nombreArchivo}
                    </span>
                    <span className={styles.fileDetails}>
                      {item.tipoMime} — {formatearTamanoBytes(item.tamanoBytes)}
                    </span>

                    <div className={styles.statusRow}>
                      {item.errorSincronizacion ? (
                        <Chip
                          variant="danger"
                          size="sm"
                          multiline
                          icon={<AlertCircle size={12} aria-hidden="true" />}
                        >
                          {item.errorSincronizacion}
                        </Chip>
                      ) : item.sincronizacionPendiente ? (
                        <Chip
                          variant="warning"
                          size="sm"
                          icon={<WifiOff size={12} aria-hidden="true" />}
                        >
                          Pendiente offline
                        </Chip>
                      ) : (
                        <Chip
                          variant="success"
                          size="sm"
                          icon={<CheckCircle2 size={12} aria-hidden="true" />}
                        >
                          Sincronizado
                        </Chip>
                      )}

                      {!esImagen && !esVideo && esUrlDescargable && (
                        <a
                          href={mediaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={
                            item.url.startsWith('data:') ? item.nombreArchivo : undefined
                          }
                          className={styles.downloadLink}
                        >
                          <ExternalLink size={12} aria-hidden="true" />
                          Ver PDF
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default CargaEvidenciaCard;
