'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { CuadranteLimiteItem } from '@/services/cuadrantesService';
import {
  TEXTURAS_CUADRANTE_CONFIG,
  asegurarDefsPatronesEnSvg,
  calcularCentroidePoligono,
  escapeHtml,
  generarTooltipCuadrantePwaHtml,
  normalizarColorCuadrante,
  normalizarTexturaCuadrante,
  obtenerPatternIdCuadrante,
} from '@/lib/maps/cuadrantePatterns';

interface MapaLeafletViewProps {
  latitud: number;
  longitud: number;
  titulo?: string;
  cuadrantes?: CuadranteLimiteItem[];
  mostrarCuadrantes?: boolean;
  modoDaltonismo?: boolean;
}

export default function MapaLeafletView({
  latitud,
  longitud,
  titulo,
  cuadrantes = [],
  mostrarCuadrantes = true,
  modoDaltonismo = false,
}: MapaLeafletViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const cuadrantesLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const lat = Number(latitud);
    const lng = Number(longitud);

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: true,
      attributionControl: true,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    if (typeof map.createPane === 'function') {
      const pane = map.createPane('cuadrantesPane');
      if (pane) pane.style.zIndex = '350';
    }
    cuadrantesLayerRef.current = L.layerGroup().addTo(map);

    // Pin institucional de emergencia sin dependencias externas
    const customIcon = L.divIcon({
      className: 'leaflet-sgrai-pin',
      html: `
        <div style="
          background-color: #1B6F7D;
          border: 2px solid #FFFFFF;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #FFFFFF;
          box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        ">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32],
    });

    const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);
    if (titulo) {
      const popupEl = document.createElement('strong');
      popupEl.textContent = titulo;
      marker.bindPopup(popupEl).openPopup();
    }

    // Invalidar tamaño al cargar para evitar render parcial en modal
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      cuadrantesLayerRef.current = null;
    };
  }, [latitud, longitud, titulo]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = cuadrantesLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!mostrarCuadrantes || cuadrantes.length === 0 || typeof L.geoJSON !== 'function') {
      return;
    }

    const renderer =
      typeof L.svg === 'function' ? L.svg({ padding: 0.5 }) : undefined;

    const defs: Array<{
      id: string;
      color: string;
      textura: ReturnType<typeof normalizarTexturaCuadrante>;
    }> = [];

    cuadrantes.forEach((cuadrante, index) => {
      const geom = cuadrante.geometry as
        | GeoJSON.Polygon
        | GeoJSON.MultiPolygon
        | null
        | undefined;
      if (!geom || !Array.isArray(geom.coordinates)) return;

      const color = normalizarColorCuadrante(cuadrante.color, index);
      const textura = normalizarTexturaCuadrante(cuadrante.textura, index);
      const patternId = obtenerPatternIdCuadrante(cuadrante.codigo, textura, color);
      const texturaCfg = TEXTURAS_CUADRANTE_CONFIG[textura];

      defs.push({ id: patternId, color, textura });

      const estiloBase: L.PathOptions = {
        color,
        weight: modoDaltonismo ? 3 : 2,
        opacity: 0.9,
        dashArray: modoDaltonismo ? texturaCfg.dashArray : undefined,
        fillColor: `url(#${patternId})`,
        fillOpacity: 1,
        renderer,
      };

      const feature: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon> = {
        type: 'Feature',
        properties: { id: cuadrante.id, codigo: cuadrante.codigo, nombre: cuadrante.nombre },
        geometry: geom,
      };

      const tooltipHtml = generarTooltipCuadrantePwaHtml(cuadrante, modoDaltonismo, index);

      try {
        const geoLayer = L.geoJSON(feature, {
          pane: map.getPane?.('cuadrantesPane') ? 'cuadrantesPane' : undefined,
          style: () => estiloBase,
          onEachFeature: (_feat, polyLayer) => {
            if (typeof polyLayer.bindTooltip === 'function') {
              polyLayer.bindTooltip(tooltipHtml, {
                sticky: true,
                direction: 'top',
                opacity: 0.96,
              });
            }
          },
        });
        geoLayer.addTo(layer);

        if (modoDaltonismo) {
          const centroide = calcularCentroidePoligono(cuadrante.geometry);
          if (centroide) {
            const colorSeguro = /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#2D5E6E';
            const labelIcon = L.divIcon({
              className: 'cuadrante-daltonismo-label',
              html: `<div style="background:rgba(255,255,255,0.92);border:1px solid ${colorSeguro};padding:2px 5px;font-size:10px;font-weight:700;color:#24272B;white-space:nowrap;">${escapeHtml(cuadrante.nombre)}</div>`,
              iconSize: [0, 0],
            });
            L.marker(centroide, { icon: labelIcon, interactive: false }).addTo(layer);
          }
        }
      } catch {
        // Ignorar geometría inválida
      }
    });

    const svgEl = map
      .getContainer?.()
      ?.querySelector<SVGElement>('svg.leaflet-zoom-animated');
    asegurarDefsPatronesEnSvg(svgEl, defs, modoDaltonismo);
  }, [cuadrantes, mostrarCuadrantes, modoDaltonismo]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
