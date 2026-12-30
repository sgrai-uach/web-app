import { describe, it, expect } from 'vitest';
import {
  VALORES_INICIALES_EVALUACION_PRIORIDAD,
  MAX_INTEGRANTES_SINCRONIZADOS,
  asignarPrioridadSchema,
  calcularPrioridadSugerida,
  esFamiliaVaciaPlaceholder,
  familiaAfectadaSchema,
  hidratarFamiliaConIntegrantes,
  normalizarFamiliasTerreno,
  sincronizarIntegrantesPorEtario,
  sincronizarIntegrantesPorTotal,
  validarCoherenciaFamiliaTerreno,
} from '../prioridad';
import { validarRutChileno, formatearRut } from '../rut';

describe('Validaciones y cálculo de prioridad en terreno (H38)', () => {
  describe('calcularPrioridadSugerida', () => {
    it('sugiere prioridad BAJA cuando no hay vulnerables, daños ni peligros activos', () => {
      const resultado = calcularPrioridadSugerida(
        VALORES_INICIALES_EVALUACION_PRIORIDAD
      );

      expect(resultado.prioridadSugerida).toBe('BAJA');
      expect(resultado.factoresGatillantes).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Sin afectación humana directa/i),
        ])
      );
    });

    it('sugiere prioridad MEDIA cuando hay núcleo familiar afectado o daño leve en vivienda', () => {
      const resultado = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        familias: [],
        nucleoFamiliarTotal: 3,
        cantidadNinos: 1,
        viviendasAfectadas: 1,
        nivelCompromisoVivienda: 'LEVE',
      });

      expect(resultado.prioridadSugerida).toBe('MEDIA');
      expect(resultado.factoresGatillantes).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Personas afectadas en el núcleo/i),
          expect.stringMatching(/Niños afectados/i),
          expect.stringMatching(/Compromiso de vivienda LEVE/i),
        ])
      );
    });

    it('sugiere prioridad ALTA cuando hay personas vulnerables y daño moderado', () => {
      const resultado = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        familias: [],
        nucleoFamiliarTotal: 4,
        cantidadAdultosMayores: 1,
        aislamientoVial: true,
        nivelCompromisoVivienda: 'MODERADO',
      });

      expect(resultado.prioridadSugerida).toBe('ALTA');
      expect(resultado.factoresGatillantes).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/Adultos mayores afectados/i),
          expect.stringMatching(/Aislamiento vial/i),
          expect.stringMatching(/Compromiso de vivienda MODERADO/i),
        ])
      );
    });

    it('sugiere prioridad CRITICA cuando hay personas electrodependientes, riesgo eléctrico o vivienda inhabitable', () => {
      const resultado = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        familias: [],
        personasElectrodependientes: 1,
        riesgoElectrico: true,
        nivelCompromisoVivienda: 'GRAVE_INHABITABLE',
      });

      expect(resultado.prioridadSugerida).toBe('CRITICA');
      expect(resultado.factoresGatillantes).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/electrodependientes/i),
          expect.stringMatching(/Riesgo eléctrico activo/i),
          expect.stringMatching(/GRAVE \/ INHABITABLE/i),
        ])
      );
    });

    it('homologa riesgoEstructural aislado a MEDIA (25 pts) igual que sgrai-api y permite decrementar a 0 en familia única', () => {
      const resEstructural = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        riesgoEstructural: true,
      });
      expect(resEstructural.prioridadSugerida).toBe('MEDIA');

      const trasDecremento = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        personasElectrodependientes: 1,
        familias: [
          {
            ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
            personasElectrodependientes: 0,
          },
        ],
      });
      expect(trasDecremento.prioridadSugerida).toBe('BAJA');
    });
    it('no considera requiereApoyoAdicional en el cálculo de prioridad sugerida', () => {
      const resultado = calcularPrioridadSugerida({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        requiereApoyoAdicional: true,
      });

      expect(resultado.prioridadSugerida).toBe('BAJA');
      expect(resultado.factoresGatillantes).not.toContain(
        'Requiere apoyo operativo adicional'
      );
    });

    it('no incluye Ficha FIBE (requiereAsistenciaSocial) en la evaluación ni factores de HU-38 tras su traslado a HU-39', () => {
      expect(VALORES_INICIALES_EVALUACION_PRIORIDAD).not.toHaveProperty(
        'requiereAsistenciaSocial'
      );
      const resultado = calcularPrioridadSugerida(
        VALORES_INICIALES_EVALUACION_PRIORIDAD
      );
      expect(resultado.factoresGatillantes).not.toContain(
        'Requiere levantamiento social (FIBE)'
      );
    });
  });

  describe('asignarPrioridadSchema', () => {
    it('aprueba la validación sin justificación cuando la prioridad seleccionada coincide con la sugerida', () => {
      const parsed = asignarPrioridadSchema.safeParse({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        prioridadSugerida: 'ALTA',
        prioridad: 'ALTA',
        justificacionPrioridad: '',
      });

      expect(parsed.success).toBe(true);
    });

    it('rechaza cuando se modifica la prioridad sugerida sin justificación o con menos de 5 caracteres', () => {
      const parsedVacio = asignarPrioridadSchema.safeParse({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        prioridadSugerida: 'MEDIA',
        prioridad: 'CRITICA',
        justificacionPrioridad: 'abc',
      });

      expect(parsedVacio.success).toBe(false);
      if (!parsedVacio.success) {
        expect(parsedVacio.error.issues[0]?.message).toMatch(
          /al menos 5 caracteres/i
        );
      }
    });

    it('aprueba cuando se modifica la prioridad sugerida con una justificación de al menos 5 caracteres', () => {
      const parsed = asignarPrioridadSchema.safeParse({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        prioridadSugerida: 'MEDIA',
        prioridad: 'CRITICA',
        justificacionPrioridad:
          'Se constata riesgo inminente de caída de poste sobre vivienda habitada.',
      });

      expect(parsed.success).toBe(true);
    });

    it('rechaza en familiaAfectadaSchema cuando niños + adultos mayores, discapacidad o electrodependientes superan el núcleo familiar', () => {
      const baseFamilia = {
        nucleoFamiliarTotal: 3,
        cantidadNinos: 2,
        cantidadAdultosMayores: 2,
        personasDiscapacitadas: 0,
        personasElectrodependientes: 0,
        mascotasAfectadas: 5,
        nivelCompromisoVivienda: 'SIN_DANO' as const,
      };

      const resEtario = familiaAfectadaSchema.safeParse(baseFamilia);
      expect(resEtario.success).toBe(false);

      const resDiscapacidad = familiaAfectadaSchema.safeParse({
        ...baseFamilia,
        cantidadNinos: 1,
        cantidadAdultosMayores: 1,
        personasDiscapacitadas: 4,
      });
      expect(resDiscapacidad.success).toBe(false);

      const resElectro = familiaAfectadaSchema.safeParse({
        ...baseFamilia,
        cantidadNinos: 1,
        cantidadAdultosMayores: 1,
        personasElectrodependientes: 4,
      });
      expect(resElectro.success).toBe(false);
    });

    it('BUG-H31-PWA-04: rechaza RUT con prefijos basura como "RUT: 12.345.678-5", normaliza con formatearRut y limita electrodependientes a 500', () => {
      expect(validarRutChileno('RUT: 12.345.678-5')).toBe(false);
      expect(validarRutChileno('12.345.678-5')).toBe(true);
      expect(formatearRut('12.345.678-k', false)).toBe('12345678-K');

      const resBasura = familiaAfectadaSchema.safeParse({
        nucleoFamiliarTotal: 2,
        cantidadNinos: 0,
        cantidadAdultosMayores: 0,
        personasDiscapacitadas: 0,
        personasElectrodependientes: 0,
        mascotasAfectadas: 0,
        nivelCompromisoVivienda: 'SIN_DANO',
        contactoRut: 'RUT: 12.345.678-5',
      });
      expect(resBasura.success).toBe(false);

      const resNormalizado = familiaAfectadaSchema.safeParse({
        nucleoFamiliarTotal: 2,
        cantidadNinos: 0,
        cantidadAdultosMayores: 0,
        personasDiscapacitadas: 0,
        personasElectrodependientes: 0,
        mascotasAfectadas: 0,
        nivelCompromisoVivienda: 'SIN_DANO',
        contactoRut: '12.345.678-5',
      });
      expect(resNormalizado.success).toBe(true);
      if (resNormalizado.success) {
        expect(resNormalizado.data.contactoRut).toBe('12345678-5');
      }

      const resElectro501 = familiaAfectadaSchema.safeParse({
        nucleoFamiliarTotal: 600,
        cantidadNinos: 0,
        cantidadAdultosMayores: 0,
        personasDiscapacitadas: 0,
        personasElectrodependientes: 501,
        mascotasAfectadas: 0,
        nivelCompromisoVivienda: 'SIN_DANO',
      });
      expect(resElectro501.success).toBe(false);

      const errCoherencia = validarCoherenciaFamiliaTerreno(
        {
          id: 'f1',
          nucleoFamiliarTotal: 600,
          cantidadNinos: 0,
          cantidadAdultosMayores: 0,
          personasDiscapacitadas: 0,
          personasElectrodependientes: 501,
          mascotasAfectadas: 0,
          nivelCompromisoVivienda: 'SIN_DANO',
        },
        false
      );
      expect(errCoherencia.personasElectrodependientes).toContain('500');
    });

    it('BUG-H31-PWA-08: rechaza personasElectrodependientes > 500 en raíz de asignarPrioridadSchema, valida topes de contacto y detecta placeholders vacíos', () => {
      const resRaiz600 = asignarPrioridadSchema.safeParse({
        ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
        familias: [
          {
            ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
            id: 'fam-1',
            nucleoFamiliarTotal: 300,
            personasElectrodependientes: 300,
          },
          {
            ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
            id: 'fam-2',
            nucleoFamiliarTotal: 300,
            personasElectrodependientes: 300,
          },
        ],
        nucleoFamiliarTotal: 600,
        personasElectrodependientes: 600,
        prioridadSugerida: 'CRITICA',
        prioridad: 'CRITICA',
      });
      expect(resRaiz600.success).toBe(false);

      const errLargos = validarCoherenciaFamiliaTerreno(
        {
          id: 'fam-larga',
          referencia: 'r'.repeat(121),
          nucleoFamiliarTotal: 1,
          cantidadNinos: 0,
          cantidadAdultosMayores: 0,
          personasDiscapacitadas: 0,
          personasElectrodependientes: 0,
          mascotasAfectadas: 0,
          nivelCompromisoVivienda: 'SIN_DANO',
          contactoNombre: 'n'.repeat(151),
          contactoTelefono: '9'.repeat(51),
          contactoRut: '1'.repeat(21),
        },
        false
      );
      expect(errLargos.referencia).toContain('120');
      expect(errLargos.contactoNombre).toContain('150');
      expect(errLargos.contactoTelefono).toContain('50');
      expect(errLargos.contactoRut).toContain('20');

      expect(
        esFamiliaVaciaPlaceholder(VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0])
      ).toBe(true);
      expect(
        esFamiliaVaciaPlaceholder({
          ...VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0],
          mascotasAfectadas: 1,
        })
      ).toBe(false);
    });
  });

  describe('Sincronización y validación cruzada de integrantes (BUG-H46-PWA-01..03)', () => {
    const famBase = VALORES_INICIALES_EVALUACION_PRIORIDAD.familias[0];

    it('tope homologado a 500 en sincronizarIntegrantesPorTotal y rechazo de inconsistencias en schema/coherencia', () => {
      const sinc = sincronizarIntegrantesPorTotal(famBase, 505);
      expect(sinc.nucleoFamiliarTotal).toBe(MAX_INTEGRANTES_SINCRONIZADOS);
      expect(sinc.integrantes).toHaveLength(MAX_INTEGRANTES_SINCRONIZADOS);
      expect(
        familiaAfectadaSchema.safeParse({ ...famBase, ...sinc }).success
      ).toBe(true);

      const desalineada = {
        ...famBase,
        nucleoFamiliarTotal: 4,
        cantidadNinos: 0,
        integrantes: [{ id: 'i1', sexo: 'M' as const, edad: 10 }],
      };
      expect(familiaAfectadaSchema.safeParse(desalineada).success).toBe(false);
      expect(validarCoherenciaFamiliaTerreno(desalineada).nucleoFamiliarTotal).toBeDefined();

      const etario = sincronizarIntegrantesPorEtario(
        { ...famBase, ...sincronizarIntegrantesPorTotal(famBase, 2) },
        'cantidadNinos',
        1
      );
      expect(etario.integrantes?.filter((i) => i.edad < 18)).toHaveLength(1);
    });

    it('hidratarFamiliaConIntegrantes materializa filas faltantes y normalizarFamiliasTerreno sanitiza nulls', () => {
      const hidratada = hidratarFamiliaConIntegrantes({
        ...famBase,
        nucleoFamiliarTotal: 3,
      });
      expect(hidratada.integrantes).toHaveLength(3);

      const normalizadas = normalizarFamiliasTerreno([
        {
          id: 'fam-1',
          nucleoFamiliarTotal: 1,
          contactoNombre: null,
          integrantes: [
            { id: 'int-1', sexo: 'M', edad: null },
            { id: 'int-2', sexo: 'H', edad: 28 },
          ],
        },
      ]);
      expect(normalizadas[0]?.contactoNombre).toBe('');
      expect(normalizadas[0]?.integrantes).toEqual([
        { id: 'int-2', sexo: 'H', edad: 28 },
      ]);
    });
  });

  it('no expone enums en mayúsculas en factores gatillantes ni mensajes de validación', () => {
    const resCritica = calcularPrioridadSugerida({
      ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
      familias: [
        {
          ...(VALORES_INICIALES_EVALUACION_PRIORIDAD.familias?.[0] ?? {
            id: 'fam-1',
            referencia: 'Familia 1',
            cantidadNinos: 0,
            cantidadAdultosMayores: 0,
            personasDiscapacitadas: 0,
            mascotasAfectadas: 0,
            integrantes: [],
          }),
          nucleoFamiliarTotal: 2,
          personasElectrodependientes: 1,
          nivelCompromisoVivienda: 'GRAVE_INHABITABLE',
        },
      ],
    });
    const textoFactores = resCritica.factoresGatillantes.join(' | ');
    expect(textoFactores).toContain('Prioridad Crítica directa');
    expect(textoFactores).toContain('Compromiso de vivienda Grave / Inhabitable');
    expect(textoFactores).not.toMatch(/\b(CRÍTICA|GRAVE|INHABITABLE|MODERADO|LEVE)\b/);

    const parseInvalido = asignarPrioridadSchema.safeParse({
      ...VALORES_INICIALES_EVALUACION_PRIORIDAD,
      prioridad: 'INVALIDA',
      prioridadSugerida: 'BAJA',
    });
    expect(parseInvalido.success).toBe(false);
    if (!parseInvalido.success) {
      const msg = parseInvalido.error.issues.map((i) => i.message).join(' ');
      expect(msg).not.toMatch(/\b(BAJA|MEDIA|ALTA|CRITICA)\b/);
    }
  });
});

