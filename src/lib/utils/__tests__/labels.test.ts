import { describe, it, expect } from 'vitest';
import {
  formatearEtiquetaSegura,
  limpiarTituloMision,
  ETIQUETAS_ESTADO,
  ETIQUETAS_PRIORIDAD,
  ETIQUETAS_TIPOLOGIA,
  ETIQUETAS_TIPO_MISION,
} from '../labels';
import { formatearTipoMision, esMisionDePrevencion } from '../formatters';

describe('labels — Mapeo estricto a lenguaje natural y respaldo seguro', () => {
  it('mapea correctamente enums conocidos de estado', () => {
    expect(formatearEtiquetaSegura('EN_CURSO', ETIQUETAS_ESTADO)).toBe('En curso');
    expect(formatearEtiquetaSegura('DESPACHADA', ETIQUETAS_ESTADO)).toBe('Despachada');
    expect(formatearEtiquetaSegura('COMPLETADA', ETIQUETAS_ESTADO)).toBe('Finalizada');
  });

  it('mapea los estados del ciclo de incidente con tildes correctas (HU-86)', () => {
    expect(formatearEtiquetaSegura('REPORTADO', ETIQUETAS_ESTADO)).toBe('Reportado');
    expect(formatearEtiquetaSegura('VERIFICANDO', ETIQUETAS_ESTADO)).toBe('Verificando');
    expect(formatearEtiquetaSegura('EN_ATENCION', ETIQUETAS_ESTADO)).toBe('En atención');
    expect(formatearEtiquetaSegura('RESUELTO', ETIQUETAS_ESTADO)).toBe('Resuelto');
  });

  it('mapea prioridades a lenguaje natural', () => {
    expect(formatearEtiquetaSegura('CRITICA', ETIQUETAS_PRIORIDAD)).toBe('Crítica');
    expect(formatearEtiquetaSegura('ALTA', ETIQUETAS_PRIORIDAD)).toBe('Alta');
  });

  it('mapea tipologías a lenguaje natural', () => {
    expect(formatearEtiquetaSegura('CAIDA_ARBOL', ETIQUETAS_TIPOLOGIA)).toBe('Caída de árbol');
    expect(formatearEtiquetaSegura('ANEGAMIENTO', ETIQUETAS_TIPOLOGIA)).toBe('Anegamiento');
  });

  it('aplica respaldo seguro convirtiendo mayúsculas y guiones bajos en caso no registrado', () => {
    expect(formatearEtiquetaSegura('CAMION_ALJIBE_DESCONOCIDO')).toBe('Camion aljibe desconocido');
  });

  it('limpia prefijos de títulos de misión (Triage, Evaluación de, Verificación)', () => {
    expect(limpiarTituloMision('Triage Caída de árbol en tendido')).toBe('Caída de árbol en tendido');
    expect(limpiarTituloMision('Triage: Deslizamiento')).toBe('Deslizamiento');
    expect(limpiarTituloMision('Evaluación de anegamiento en calzada')).toBe('anegamiento en calzada');
    expect(limpiarTituloMision('Verificación: Anegamiento - INC-592395-562')).toBe('Anegamiento');
    expect(limpiarTituloMision('Despeje regular')).toBe('Despeje regular');
  });

  it('mapea estados y tipología de misiones preventivas (HU-33)', () => {
    expect(formatearEtiquetaSegura('EN_PREVENCION', ETIQUETAS_ESTADO)).toBe('En prevención');
    expect(formatearEtiquetaSegura('BAJO_STOCK', ETIQUETAS_ESTADO)).toBe('Bajo stock');
    expect(formatearEtiquetaSegura('ASIGNADO', ETIQUETAS_ESTADO)).toBe('Asignado');
    expect(formatearEtiquetaSegura('PREVENCION', ETIQUETAS_TIPO_MISION)).toBe(
      'Prevención territorial'
    );
    expect(formatearTipoMision('PREVENCION')).toBe('Prevención territorial');
    expect(esMisionDePrevencion({ tipoMision: 'PREVENCION' })).toBe(true);
    expect(esMisionDePrevencion({ tipoMision: 'VERIFICACION' })).toBe(
      false
    );
  });
});
