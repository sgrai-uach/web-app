'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Eye, EyeOff, Layers } from 'lucide-react';
import { Modal } from '@/components/common/modal';
import {
  obtenerLimitesCuadrantesPwa,
  type CuadranteLimiteItem,
} from '@/services/cuadrantesService';
import styles from './MapaModal.module.css';

const STORAGE_KEY_DALTONISMO = 'sgrai:pwa:modo-daltonismo';

// Carga dinámica de Leaflet exclusivamente en el cliente sin SSR
const MapaLeafletView = dynamic(() => import('./MapaLeafletView'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--color-text-muted)',
      }}
    >
      Cargando visor cartográfico...
    </div>
  ),
});

interface MapaModalProps {
  abierto: boolean;
  alCerrar: () => void;
  latitud?: number | null;
  longitud?: number | null;
  titulo?: string;
  direccion?: string;
}

export function MapaModal({
  abierto,
  alCerrar,
  latitud,
  longitud,
  titulo = 'Ubicación de la emergencia',
  direccion,
}: MapaModalProps) {
  const [cuadrantes, setCuadrantes] = useState<CuadranteLimiteItem[]>([]);
  const [mostrarCuadrantes, setMostrarCuadrantes] = useState<boolean>(true);
  const [modoDaltonismo, setModoDaltonismo] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(STORAGE_KEY_DALTONISMO) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!abierto) return;
    const controller = new AbortController();
    void obtenerLimitesCuadrantesPwa(controller.signal).then((items) => {
      if (!controller.signal.aborted) {
        setCuadrantes(items);
      }
    });
    return () => controller.abort();
  }, [abierto]);

  const handleToggleDaltonismo = () => {
    setModoDaltonismo((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_KEY_DALTONISMO, String(next));
        } catch {
          // Ignorar errores de almacenamiento
        }
      }
      return next;
    });
  };

  // Coordenadas fijas de fallback (Plaza de la República de Valdivia)
  const latValdivia = -39.8142;
  const lngValdivia = -73.2459;
  const lat = typeof latitud === 'number' && !isNaN(latitud) ? latitud : latValdivia;
  const lng = typeof longitud === 'number' && !isNaN(longitud) ? longitud : lngValdivia;

  return (
    <Modal
      isOpen={abierto}
      onClose={alCerrar}
      size="fullscreen"
      bodyPadding="none"
      icon={<MapPin size={20} />}
      title={titulo}
      titleId="mapa-modal-titulo"
      closeButtonLabel="Cerrar visor de mapa"
      footerNote={
        <>
          {direccion && (
            <div className={styles.locationAddress}>
              <MapPin size={16} color="var(--color-primary-teal)" aria-hidden="true" />
              <span>{direccion}</span>
            </div>
          )}
          <div className={styles.coordinatesNotice}>
            Coordenadas GPS: {lat.toFixed(6)}, {lng.toFixed(6)} · Valdivia
          </div>
        </>
      }
    >
      {/* Visor Leaflet / OpenStreetMap */}
      <div className={styles.mapContainer}>
        <MapaLeafletView
          latitud={lat}
          longitud={lng}
          titulo={titulo}
          cuadrantes={cuadrantes}
          mostrarCuadrantes={mostrarCuadrantes}
          modoDaltonismo={modoDaltonismo}
        />
        <div
          className={styles.controlsBar}
          data-testid="pwa-cuadrantes-controls"
        >
          <button
            type="button"
            onClick={() => setMostrarCuadrantes((prev) => !prev)}
            aria-pressed={mostrarCuadrantes}
            className={`${styles.controlBtn} ${
              mostrarCuadrantes ? styles.controlBtnActiveTeal : ''
            }`.trim()}
          >
            {mostrarCuadrantes ? (
              <Eye size={14} aria-hidden="true" />
            ) : (
              <EyeOff size={14} aria-hidden="true" />
            )}
            <span>Cuadrantes</span>
          </button>

          {mostrarCuadrantes && (
            <button
              type="button"
              onClick={handleToggleDaltonismo}
              aria-pressed={modoDaltonismo}
              className={`${styles.controlBtn} ${
                modoDaltonismo ? styles.controlBtnActiveDark : ''
              }`.trim()}
            >
              <Layers size={14} aria-hidden="true" />
              <span>Texturas</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default MapaModal;
