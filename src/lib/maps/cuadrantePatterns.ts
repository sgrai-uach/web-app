import type { CuadranteLimiteItem } from '@/services/cuadrantesService';

export type TexturaCuadrante =
  | 'SOLIDO'
  | 'DIAGONAL_DER'
  | 'DIAGONAL_IZQ'
  | 'CUADRICULA'
  | 'PUNTOS'
  | 'HORIZONTAL'
  | 'VERTICAL'
  | 'ROMBOS';

export const TEXTURAS_CUADRANTE: readonly TexturaCuadrante[] = [
  'SOLIDO',
  'DIAGONAL_DER',
  'DIAGONAL_IZQ',
  'CUADRICULA',
  'PUNTOS',
  'HORIZONTAL',
  'VERTICAL',
  'ROMBOS',
] as const;

export interface ConfigTexturaCuadrante {
  etiqueta: string;
  dashArray?: string;
}

export const TEXTURAS_CUADRANTE_CONFIG: Record<TexturaCuadrante, ConfigTexturaCuadrante> = {
  SOLIDO: { etiqueta: 'Sólido', dashArray: undefined },
  DIAGONAL_DER: { etiqueta: 'Diagonal derecha', dashArray: '8, 4' },
  DIAGONAL_IZQ: { etiqueta: 'Diagonal izquierda', dashArray: '8, 4, 2, 4' },
  CUADRICULA: { etiqueta: 'Cuadrícula', dashArray: '6, 3, 2, 3' },
  PUNTOS: { etiqueta: 'Puntos', dashArray: '2, 5' },
  HORIZONTAL: { etiqueta: 'Rayas horizontales', dashArray: '4, 4' },
  VERTICAL: { etiqueta: 'Rayas verticales', dashArray: '10, 4, 2, 4' },
  ROMBOS: { etiqueta: 'Rombos', dashArray: '12, 4, 4, 4' },
};

const PALETA_FALLBACK = [
  '#0072B2',
  '#E69F00',
  '#009E73',
  '#CC79A7',
  '#D55E00',
  '#56B4E9',
  '#F0E442',
  '#3B3F45',
];

export function normalizarColorCuadrante(color?: string | null, index = 0): string {
  if (color && /^#[0-9A-Fa-f]{6}$/.test(color.trim())) {
    return color.trim().toUpperCase();
  }
  return PALETA_FALLBACK[index % PALETA_FALLBACK.length] ?? '#1B6F7D';
}

export function normalizarTexturaCuadrante(
  textura?: string | null,
  index = 0
): TexturaCuadrante {
  if (textura && (TEXTURAS_CUADRANTE as readonly string[]).includes(textura)) {
    return textura as TexturaCuadrante;
  }
  return TEXTURAS_CUADRANTE[index % TEXTURAS_CUADRANTE.length] ?? 'SOLIDO';
}

export function obtenerPatternIdCuadrante(
  codigo: string,
  textura: TexturaCuadrante,
  colorHex: string
): string {
  const safeCode = codigo.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeColor = colorHex.replace('#', '');
  return `pwa-cua-pat-${safeCode}-${textura}-${safeColor}`;
}

function escapeAttr(v: string): string {
  return v.replace(/[^a-zA-Z0-9_#.-]/g, '');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function construirContenidoSvgPattern(
  textura: TexturaCuadrante,
  color: string,
  opacidadTrazo: number
): string {
  const c = escapeAttr(color);
  switch (textura) {
    case 'SOLIDO':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.24" />`;
    case 'DIAGONAL_DER':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.1" /><path d="M-2,2 l4,-4 M0,12 l12,-12 M10,14 l4,-4" stroke="${c}" stroke-width="2.2" stroke-opacity="${opacidadTrazo}" />`;
    case 'DIAGONAL_IZQ':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.1" /><path d="M-2,10 l4,4 M0,0 l12,12 M10,-2 l4,4" stroke="${c}" stroke-width="2.2" stroke-opacity="${opacidadTrazo}" />`;
    case 'HORIZONTAL':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.1" /><path d="M0,3 L12,3 M0,9 L12,9" stroke="${c}" stroke-width="2.2" stroke-opacity="${opacidadTrazo}" />`;
    case 'VERTICAL':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.1" /><path d="M3,0 L3,12 M9,0 L9,12" stroke="${c}" stroke-width="2.2" stroke-opacity="${opacidadTrazo}" />`;
    case 'CUADRICULA':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.08" /><path d="M0,6 L12,6 M6,0 L6,12" stroke="${c}" stroke-width="1.8" stroke-opacity="${opacidadTrazo}" />`;
    case 'PUNTOS':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.1" /><circle cx="3" cy="3" r="1.8" fill="${c}" fill-opacity="${opacidadTrazo}" /><circle cx="9" cy="9" r="1.8" fill="${c}" fill-opacity="${opacidadTrazo}" />`;
    case 'ROMBOS':
      return `<rect width="12" height="12" fill="${c}" fill-opacity="0.08" /><path d="M6,1 L11,6 L6,11 L1,6 Z" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity="${opacidadTrazo}" />`;
  }
}

export function asegurarDefsPatronesEnSvg(
  svgEl: SVGElement | null | undefined,
  definiciones: Array<{ id: string; color: string; textura: TexturaCuadrante }>,
  modoDaltonismo: boolean
): void {
  if (!svgEl || typeof document === 'undefined') return;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  let defs = svgEl.querySelector('defs[data-cuadrantes-patterns="true"]');
  if (!defs) {
    defs = document.createElementNS(SVG_NS, 'defs');
    defs.setAttribute('data-cuadrantes-patterns', 'true');
    svgEl.insertBefore(defs, svgEl.firstChild);
  }

  const opacidadTrazo = modoDaltonismo ? 0.85 : 0.45;
  for (const def of definiciones) {
    if (defs.querySelector(`[id="${def.id}"]`)) continue;
    const pattern = document.createElementNS(SVG_NS, 'pattern');
    pattern.setAttribute('id', def.id);
    pattern.setAttribute('patternUnits', 'userSpaceOnUse');
    pattern.setAttribute('width', '12');
    pattern.setAttribute('height', '12');
    pattern.innerHTML = construirContenidoSvgPattern(def.textura, def.color, opacidadTrazo);
    defs.appendChild(pattern);
  }
}

export function calcularCentroidePoligono(
  geometry: CuadranteLimiteItem['geometry']
): [number, number] | null {
  if (!geometry || typeof geometry !== 'object') return null;
  const geo = geometry as { type?: string; coordinates?: unknown };
  if (!Array.isArray(geo.coordinates)) return null;

  const anillo =
    geo.type === 'Polygon'
      ? (geo.coordinates[0] as unknown)
      : (geo.coordinates[0] as unknown[] | undefined)?.[0];

  if (!Array.isArray(anillo) || anillo.length === 0) return null;

  let sumLat = 0;
  let sumLng = 0;
  let count = 0;

  for (const pt of anillo) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      sumLat += lat;
      sumLng += lng;
      count++;
    }
  }

  if (count === 0) return null;
  return [sumLat / count, sumLng / count];
}

export function generarTooltipCuadrantePwaHtml(
  cuadrante: Pick<CuadranteLimiteItem, 'codigo' | 'nombre' | 'color' | 'textura'>,
  modoDaltonismo: boolean,
  index = 0
): string {
  const color = normalizarColorCuadrante(cuadrante.color, index);
  const textura = normalizarTexturaCuadrante(cuadrante.textura, index);
  const texturaCfg = TEXTURAS_CUADRANTE_CONFIG[textura];
  const swatch = `<svg width="16" height="16" viewBox="0 0 12 12" style="display:inline-block;vertical-align:middle;border:1px solid ${escapeAttr(color)};flex-shrink:0;" aria-hidden="true">${construirContenidoSvgPattern(textura, color, 0.9)}</svg>`;

  const daltonismoHtml = modoDaltonismo
    ? `<div style="font-size:10px;color:#5F676E;margin-top:2px;">${escapeHtml(texturaCfg.etiqueta)}</div>`
    : '';

  return `
    <div style="font-family:var(--font-noto-sans,sans-serif);font-size:12px;line-height:1.35;min-width:130px;">
      <div style="display:flex;align-items:center;gap:6px;">
        ${swatch}
        <strong style="color:#24272B;">${escapeHtml(cuadrante.nombre)}</strong>
      </div>
      ${daltonismoHtml}
    </div>
  `;
}
