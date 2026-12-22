'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { X, MapPin, Eye, EyeOff, Layers } from 'lucide-react';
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
  useEffect(() => {
    if (!abierto) return;

    function manejarEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        alCerrar();
      }
    }

    document.addEventListener('keydown', manejarEscape);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', manejarEscape);
      document.body.style.overflow = '';
    };
  }, [abierto, alCerrar]);

  if (!abierto) return null;

  // Coordenadas fijas de fallback (Plaza de la República de Valdivia)
  const latValdivia = -39.8142;
  const lngValdivia = -73.2459;
  const lat = typeof latitud === 'number' && !isNaN(latitud) ? latitud : latValdivia;
  const lng = typeof longitud === 'number' && !isNaN(longitud) ? longitud : lngValdivia;

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapa-modal-titulo"
    >
      <div className={styles.modalContent}>
        {/* Cabecera plana de alto contraste */}
        <div className={styles.headerBar}>
          <div className={styles.titleArea}>
            <MapPin size={20} color="var(--color-accent-mint)" aria-hidden="true" />
            <span id="mapa-modal-titulo" className={styles.titleText}>
              {titulo}
            </span>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            onClick={alCerrar}
            aria-label="Cerrar visor de mapa"
            title="Cerrar visor"
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        {/* Visor Leaflet / OpenStreetMap */}
        <div className={styles.mapContainer} style={{ position: 'relative' }}>
          <MapaLeafletView
            latitud={lat}
            longitud={lng}
            titulo={titulo}
            cuadrantes={cuadrantes}
            mostrarCuadrantes={mostrarCuadrantes}
            modoDaltonismo={modoDaltonismo}
          />
          <div
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              zIndex: 500,
              display: 'flex',
              gap: '6px',
              backgroundColor: 'rgba(255, 255, 255, 0.96)',
              border: '1px solid #3B3F45',
              padding: '4px',
            }}
            data-testid="pwa-cuadrantes-controls"
          >
            <button
              type="button"
              onClick={() => setMostrarCuadrantes((prev) => !prev)}
              aria-pressed={mostrarCuadrantes}
              style={{
                minHeight: '44px',
                padding: '0 10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 700,
                border: '1px solid #CBD5E1',
                borderRadius: '0px',
                backgroundColor: mostrarCuadrantes ? '#1B6F7D' : '#FFFFFF',
                color: mostrarCuadrantes ? '#FFFFFF' : '#2B2B2B',
                cursor: 'pointer',
              }}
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
                style={{
                  minHeight: '44px',
                  padding: '0 10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  fontWeight: 700,
                  border: '1px solid #CBD5E1',
                  borderRadius: '0px',
                  backgroundColor: modoDaltonismo ? '#24272B' : '#FFFFFF',
                  color: modoDaltonismo ? '#FFFFFF' : '#2B2B2B',
                  cursor: 'pointer',
                }}
              >
                <Layers size={14} aria-hidden="true" />
                <span>Texturas</span>
              </button>
            )}
          </div>
        </div>

        {/* Barra inferior con dirección y coordenadas de respaldo */}
        <div className={styles.footerBar}>
          {direccion && (
            <div className={styles.locationAddress}>
              <MapPin size={16} color="var(--color-primary-teal)" aria-hidden="true" />
              <span>{direccion}</span>
            </div>
          )}
          <div className={styles.coordinatesNotice}>
            Coordenadas GPS: {lat.toFixed(6)}, {lng.toFixed(6)} · Valdivia
          </div>
        </div>
      </div>
    </div>
  );
}

export default MapaModal;
