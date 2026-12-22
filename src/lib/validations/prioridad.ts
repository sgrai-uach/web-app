import { z } from 'zod';
import { normalizarRut, validarRutChileno } from './rut';
import {
  normalizarTelefonoParaEnvio,
  validarTelefonoChileno,
} from './telefono';
import type {
  EvaluacionTerrenoPrioridadForm,
  FamiliaAfectadaItem,
  IntegranteFamiliaItem,
  NivelCompromisoVivienda,
  PrioridadIncidente,
} from '@/types/offline';

export const PRIORIDADES_CANONICAS = [
  'BAJA',
  'MEDIA',
  'ALTA',
  'CRITICA',
] as const;

export const NIVELES_COMPROMISO_VIVIENDA = [
  'SIN_DANO',
  'LEVE',
  'MODERADO',
  'GRAVE_INHABITABLE',
] as const;

export const VALORES_INICIALES_EVALUACION_PRIORIDAD: EvaluacionTerrenoPrioridadForm = {
  familias: [
    {
      id: 'fam-1',
      referencia: '',
      nucleoFamiliarTotal: 0,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 0,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: 'SIN_DANO',
    },
  ],
  nucleoFamiliarTotal: 0,
  cantidadNinos: 0,
  cantidadAdultosMayores: 0,
  personasDiscapacitadas: 0,
  personasElectrodependientes: 0,
  mascotasAfectadas: 0,
  viviendasAfectadas: 1,
  nivelCompromisoVivienda: 'SIN_DANO',
  riesgoElectrico: false,
  riesgoEstructural: false,
  riesgoQuimicoSanitario: false,
  aislamientoVial: false,
  requiereEvacuacion: false,
  requiereApoyoAdicional: false,
  detallesAdicionales: '',
};

const contadorEnteroSchema = z
  .number({ message: 'Debe ser un número válido.' })
  .int({ message: 'Debe ser un número entero.' })
  .min(0, { message: 'El valor no puede ser negativo.' })
  .max(999, { message: 'El valor excede el límite permitido.' });

const contadorElectrodependientesSchema = z
  .number({ message: 'Debe ser un número válido.' })
  .int({ message: 'Debe ser un número entero.' })
  .min(0, { message: 'El valor no puede ser negativo.' })
  .max(500, { message: 'La cantidad de electrodependientes no puede superar 500.' });

export interface ContadoresFamiliaLimites {
  nucleoFamiliarTotal: number;
  cantidadNinos: number;
  cantidadAdultosMayores: number;
  personasDiscapacitadas: number;
  personasElectrodependientes: number;
}

/**
 * Calcula los límites derivados del tamaño del núcleo familiar para evitar
 * registrar más integrantes que el total declarado de la familia.
 */
export function calcularLimitesFamilia(fam: ContadoresFamiliaLimites) {
  const totalEtarios = fam.cantidadNinos + fam.cantidadAdultosMayores;
  const minimoNucleo = Math.max(
    totalEtarios,
    fam.personasDiscapacitadas,
    fam.personasElectrodependientes
  );

  return {
    totalEtarios,
    minimoNucleo,
    cupoEtarioDisponible: Math.max(0, fam.nucleoFamiliarTotal - totalEtarios),
  };
}

function validarLimitesNucleoFamiliar(
  data: ContadoresFamiliaLimites,
  ctx: z.RefinementCtx,
  pathPrefix: Array<string | number> = []
) {
  if (data.cantidadNinos + data.cantidadAdultosMayores > data.nucleoFamiliarTotal) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'La suma de niños y adultos mayores no puede superar el tamaño del núcleo familiar.',
      path: [...pathPrefix, 'cantidadNinos'],
    });
  }
  if (data.personasDiscapacitadas > data.nucleoFamiliarTotal) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'Las personas con discapacidad no pueden superar el tamaño del núcleo familiar.',
      path: [...pathPrefix, 'personasDiscapacitadas'],
    });
  }
  if (data.personasElectrodependientes > data.nucleoFamiliarTotal) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'Las personas electrodependientes no pueden superar el tamaño del núcleo familiar.',
      path: [...pathPrefix, 'personasElectrodependientes'],
    });
  }
}

export const integranteFamiliaSchema = z.object({
  id: z.string().trim().max(100).optional(),
  sexo: z.enum(['H', 'M']),
  edad: z.number().int().min(0).max(120),
  clasificacionSenapred: z
    .enum([
      'AFECTADAS',
      'AISLADAS',
      'ALBERGADAS',
      'DAMNIFICADAS',
      'DAMNIFICADAS_LABORALES',
      'DESAPARECIDAS',
      'EVACUADAS',
      'EXTRAVIADAS',
      'FALLECIDAS',
      'LESIONADAS',
    ])
    .optional(),
});

export function resumirIntegrantesFamilia(integrantes?: IntegranteFamiliaItem[]) {
  const lista = Array.isArray(integrantes) ? integrantes : [];
  let ninos = 0;
  let adultosMayores = 0;
  let adultasH = 0;
  let adultasM = 0;
  let nnaH = 0;
  let nnaM = 0;

  for (const item of lista) {
    if (item.edad < 18) {
      ninos += 1;
      if (item.sexo === 'H') nnaH += 1;
      else nnaM += 1;
    } else {
      if (item.edad >= 65) adultosMayores += 1;
      if (item.sexo === 'H') adultasH += 1;
      else adultasM += 1;
    }
  }

  return {
    total: lista.length,
    ninos,
    adultosMayores,
    adultasH,
    adultasM,
    nnaH,
    nnaM,
  };
}

export const MAX_INTEGRANTES_SINCRONIZADOS = 500;

const contadorNucleoSchema = z
  .number({ message: 'Debe ser un número válido.' })
  .int({ message: 'Debe ser un número entero.' })
  .min(0, { message: 'El valor no puede ser negativo.' })
  .max(MAX_INTEGRANTES_SINCRONIZADOS, {
    message: `El total del núcleo familiar no puede superar ${MAX_INTEGRANTES_SINCRONIZADOS}.`,
  });

export function crearIntegrantePorDefecto(
  edad = 30,
  prefijo = 'int'
): IntegranteFamiliaItem {
  return {
    id: `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sexo: 'H',
    edad,
  };
}

function materializarIntegrantesDesdeContadores(
  total: number,
  cantidadNinos: number,
  cantidadAdultosMayores: number
): IntegranteFamiliaItem[] {
  const limite = Math.max(0, Math.min(MAX_INTEGRANTES_SINCRONIZADOS, Math.trunc(total)));
  const ninos = Math.max(0, Math.min(limite, Math.trunc(cantidadNinos)));
  const mayores = Math.max(
    0,
    Math.min(limite - ninos, Math.trunc(cantidadAdultosMayores))
  );
  const adultos = Math.max(0, limite - ninos - mayores);

  const lista: IntegranteFamiliaItem[] = [];
  for (let i = 0; i < adultos; i++) lista.push(crearIntegrantePorDefecto(30));
  for (let i = 0; i < ninos; i++) lista.push(crearIntegrantePorDefecto(10));
  for (let i = 0; i < mayores; i++) lista.push(crearIntegrantePorDefecto(70));
  return lista;
}

export function sincronizarIntegrantesPorTotal(
  fam: FamiliaAfectadaItem,
  nuevoTotal: number
): Pick<
  FamiliaAfectadaItem,
  'integrantes' | 'nucleoFamiliarTotal' | 'cantidadNinos' | 'cantidadAdultosMayores'
> {
  const totalEntero = Math.max(0, Math.trunc(nuevoTotal));
  const objetivo = Math.min(MAX_INTEGRANTES_SINCRONIZADOS, totalEntero);

  if (objetivo === 0) {
    return {
      integrantes: [],
      nucleoFamiliarTotal: 0,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
    };
  }

  const base =
    Array.isArray(fam.integrantes) && fam.integrantes.length > 0
      ? fam.integrantes.map((item) => ({ ...item }))
      : materializarIntegrantesDesdeContadores(
          Math.min(Math.max(0, fam.nucleoFamiliarTotal), objetivo),
          fam.cantidadNinos,
          fam.cantidadAdultosMayores
        );

  while (base.length < objetivo) {
    base.push(crearIntegrantePorDefecto(30));
  }

  while (base.length > objetivo) {
    let idxEliminar = -1;
    for (let i = base.length - 1; i >= 0; i--) {
      const edad = base[i]?.edad ?? 30;
      if (edad >= 18 && edad < 65) {
        idxEliminar = i;
        break;
      }
    }
    if (idxEliminar === -1) {
      idxEliminar = base.length - 1;
    }
    base.splice(idxEliminar, 1);
  }

  const resumen = resumirIntegrantesFamilia(base);
  return {
    integrantes: base,
    nucleoFamiliarTotal: objetivo,
    cantidadNinos: resumen.ninos,
    cantidadAdultosMayores: resumen.adultosMayores,
  };
}

export function hidratarFamiliaConIntegrantes(
  fam: FamiliaAfectadaItem
): FamiliaAfectadaItem {
  if (
    fam.nucleoFamiliarTotal >= 1 &&
    (!Array.isArray(fam.integrantes) || fam.integrantes.length === 0)
  ) {
    return {
      ...fam,
      ...sincronizarIntegrantesPorTotal(fam, fam.nucleoFamiliarTotal),
    };
  }
  return fam;
}

const NIVELES_COMPROMISO_SET = new Set<string>(NIVELES_COMPROMISO_VIVIENDA);

export function normalizarFamiliasTerreno(raw: unknown): FamiliaAfectadaItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object' && !Array.isArray(f))
    .map((f, fIdx) => {
      const compRaw = String(f.nivelCompromisoVivienda ?? '').trim().toUpperCase();
      const nivelCompromisoVivienda: NivelCompromisoVivienda = NIVELES_COMPROMISO_SET.has(compRaw)
        ? (compRaw as NivelCompromisoVivienda)
        : 'SIN_DANO';

      const integrantes = Array.isArray(f.integrantes)
        ? (f.integrantes as Record<string, unknown>[])
            .filter(
              (it) =>
                it &&
                (it.sexo === 'H' || it.sexo === 'M') &&
                typeof it.edad === 'number' &&
                Number.isFinite(it.edad) &&
                it.edad >= 0 &&
                it.edad <= 120
            )
            .map((it) => ({
              ...(typeof it.id === 'string' && it.id.trim() ? { id: it.id.trim() } : {}),
              sexo: it.sexo as 'H' | 'M',
              edad: Math.trunc(Number(it.edad)),
              ...(typeof it.clasificacionSenapred === 'string' && it.clasificacionSenapred.trim()
                ? {
                    clasificacionSenapred:
                      it.clasificacionSenapred as IntegranteFamiliaItem['clasificacionSenapred'],
                  }
                : {}),
            }))
        : undefined;

      const contactoNombreRaw = f.contactoNombre ?? f.contacto_nombre;
      const contactoTelRaw = f.contactoTelefono ?? f.contacto_telefono;
      const contactoRutRaw = f.contactoRut ?? f.contacto_rut;

      return {
        id: typeof f.id === 'string' && f.id.trim() ? f.id.trim() : `fam-${fIdx + 1}`,
        referencia: typeof f.referencia === 'string' ? f.referencia : '',
        nucleoFamiliarTotal: Math.max(0, Math.trunc(Number(f.nucleoFamiliarTotal ?? f.personasAfectadas ?? 0) || 0)),
        cantidadNinos: Math.max(0, Math.trunc(Number(f.cantidadNinos ?? 0) || 0)),
        cantidadAdultosMayores: Math.max(0, Math.trunc(Number(f.cantidadAdultosMayores ?? 0) || 0)),
        personasDiscapacitadas: Math.max(0, Math.trunc(Number(f.personasDiscapacitadas ?? 0) || 0)),
        personasElectrodependientes: Math.max(0, Math.trunc(Number(f.personasElectrodependientes ?? 0) || 0)),
        mascotasAfectadas: Math.max(0, Math.trunc(Number(f.mascotasAfectadas ?? 0) || 0)),
        nivelCompromisoVivienda,
        contactoNombre: typeof contactoNombreRaw === 'string' ? contactoNombreRaw : '',
        contactoTelefono: typeof contactoTelRaw === 'string' ? contactoTelRaw : '',
        contactoRut: typeof contactoRutRaw === 'string' ? contactoRutRaw : '',
        ...(integrantes && integrantes.length > 0 ? { integrantes } : {}),
      };
    });
}

export function sincronizarIntegrantesPorEtario(
  fam: FamiliaAfectadaItem,
  campo: 'cantidadNinos' | 'cantidadAdultosMayores',
  nuevoValor: number
): Partial<FamiliaAfectadaItem> {
  const valorEntero = Math.max(0, Math.trunc(nuevoValor));
  if (fam.nucleoFamiliarTotal <= 0) {
    return { [campo]: valorEntero };
  }

  const base =
    Array.isArray(fam.integrantes) && fam.integrantes.length > 0
      ? fam.integrantes.map((item) => ({ ...item }))
      : materializarIntegrantesDesdeContadores(
          fam.nucleoFamiliarTotal,
          fam.cantidadNinos,
          fam.cantidadAdultosMayores
        );

  const esNinos = campo === 'cantidadNinos';
  const actualesEnGrupo = base.filter((item) =>
    esNinos ? item.edad < 18 : item.edad >= 65
  ).length;
  const diff = valorEntero - actualesEnGrupo;

  if (diff > 0) {
    let pendientes = diff;
    for (let i = base.length - 1; i >= 0 && pendientes > 0; i--) {
      const edad = base[i]?.edad ?? 30;
      if (edad >= 18 && edad < 65) {
        base[i] = { ...base[i]!, edad: esNinos ? 10 : 70 };
        pendientes -= 1;
      }
    }
  } else if (diff < 0) {
    let pendientes = Math.abs(diff);
    for (let i = base.length - 1; i >= 0 && pendientes > 0; i--) {
      const edad = base[i]?.edad ?? 30;
      const pertenece = esNinos ? edad < 18 : edad >= 65;
      if (pertenece) {
        base[i] = { ...base[i]!, edad: 30 };
        pendientes -= 1;
      }
    }
  }

  return {
    integrantes: base,
    [campo]: valorEntero,
  };
}

export const familiaAfectadaSchema = z
  .object({
    id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
    referencia: z.string().trim().max(120).optional().default(''),
    nucleoFamiliarTotal: contadorNucleoSchema,
    cantidadNinos: contadorNucleoSchema,
    cantidadAdultosMayores: contadorNucleoSchema,
    personasDiscapacitadas: contadorNucleoSchema,
    personasElectrodependientes: contadorElectrodependientesSchema,
    mascotasAfectadas: contadorEnteroSchema,
    nivelCompromisoVivienda: z.enum(NIVELES_COMPROMISO_VIVIENDA),
    contactoNombre: z
      .string()
      .trim()
      .max(150, 'El nombre de contacto no puede superar 150 caracteres.')
      .optional()
      .default(''),
    contactoTelefono: z
      .string()
      .trim()
      .max(50, 'El teléfono de contacto no puede superar 50 caracteres.')
      .optional()
      .default('')
      .transform((val) =>
        val && validarTelefonoChileno(val) ? normalizarTelefonoParaEnvio(val) : val
      ),
    contactoRut: z
      .string()
      .trim()
      .max(20, 'El RUT de contacto no puede superar 20 caracteres.')
      .optional()
      .default('')
      .transform((val) => (val && validarRutChileno(val) ? normalizarRut(val) : val)),
    integrantes: z.array(integranteFamiliaSchema).max(MAX_INTEGRANTES_SINCRONIZADOS).optional(),
  })
  .superRefine((data, ctx) => {
    validarLimitesNucleoFamiliar(data, ctx);
    if (Array.isArray(data.integrantes) && data.integrantes.length > 0) {
      const resumen = resumirIntegrantesFamilia(data.integrantes);
      if (data.integrantes.length !== data.nucleoFamiliarTotal) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'La cantidad de integrantes desglosados debe coincidir con el total del núcleo familiar.',
          path: ['integrantes'],
        });
      }
      if (resumen.ninos !== data.cantidadNinos) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'La cantidad de niños/adolescentes debe coincidir con el desglose de integrantes.',
          path: ['cantidadNinos'],
        });
      }
      if (resumen.adultosMayores !== data.cantidadAdultosMayores) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'La cantidad de adultos mayores debe coincidir con el desglose de integrantes.',
          path: ['cantidadAdultosMayores'],
        });
      }
    }
    if (data.contactoRut && data.contactoRut.trim().length > 0 && !validarRutChileno(data.contactoRut)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El RUT preliminar ingresado no es válido.',
        path: ['contactoRut'],
      });
    }
    if (
      data.contactoTelefono &&
      data.contactoTelefono.trim().length > 0 &&
      !validarTelefonoChileno(data.contactoTelefono)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El teléfono preliminar debe ser un número chileno válido (ej. +56912345678).',
        path: ['contactoTelefono'],
      });
    }
  });

export function esFamiliaVaciaPlaceholder(fam: FamiliaAfectadaItem): boolean {
  return (
    fam.nucleoFamiliarTotal === 0 &&
    fam.cantidadNinos === 0 &&
    fam.cantidadAdultosMayores === 0 &&
    fam.personasDiscapacitadas === 0 &&
    fam.personasElectrodependientes === 0 &&
    fam.mascotasAfectadas === 0 &&
    fam.nivelCompromisoVivienda === 'SIN_DANO' &&
    !(fam.referencia?.trim()) &&
    !(fam.contactoNombre?.trim()) &&
    !(fam.contactoTelefono?.trim()) &&
    !(fam.contactoRut?.trim()) &&
    (fam.integrantes?.length ?? 0) === 0
  );
}

export function validarCoherenciaFamiliaTerreno(
  fam: FamiliaAfectadaItem,
  contactoObligatorio = false
): Record<string, string> {
  const errores: Record<string, string> = {};
  if ((fam.referencia?.trim().length ?? 0) > 120) {
    errores.referencia = 'La referencia del hogar no puede superar 120 caracteres.';
  }
  if (contactoObligatorio && fam.nucleoFamiliarTotal < 1) {
    errores.nucleoFamiliarTotal = 'Cada familia debe registrar al menos 1 integrante.';
  }
  if (fam.nucleoFamiliarTotal > MAX_INTEGRANTES_SINCRONIZADOS) {
    errores.nucleoFamiliarTotal = `El total de integrantes no puede superar ${MAX_INTEGRANTES_SINCRONIZADOS}.`;
  }
  if (Array.isArray(fam.integrantes) && fam.integrantes.length > 0) {
    const res = resumirIntegrantesFamilia(fam.integrantes);
    if (fam.integrantes.length !== fam.nucleoFamiliarTotal) {
      errores.nucleoFamiliarTotal =
        'El total de integrantes debe coincidir con el listado desglosado.';
    } else if (res.ninos !== fam.cantidadNinos) {
      errores.cantidadNinos =
        'La cantidad de niños debe coincidir con el listado desglosado.';
    } else if (res.adultosMayores !== fam.cantidadAdultosMayores) {
      errores.cantidadAdultosMayores =
        'La cantidad de adultos mayores debe coincidir con el listado desglosado.';
    }
  }
  if (fam.cantidadNinos + fam.cantidadAdultosMayores > fam.nucleoFamiliarTotal) {
    errores.cantidadNinos =
      'La suma de niños y adultos mayores no puede superar el total de integrantes.';
  }
  if (fam.personasDiscapacitadas > fam.nucleoFamiliarTotal) {
    errores.personasDiscapacitadas =
      'Las personas con discapacidad no pueden superar el total de integrantes.';
  }
  if (fam.personasElectrodependientes > 500) {
    errores.personasElectrodependientes =
      'Las personas electrodependientes no pueden superar 500.';
  } else if (fam.personasElectrodependientes > fam.nucleoFamiliarTotal) {
    errores.personasElectrodependientes =
      'Las personas electrodependientes no pueden superar el total de integrantes.';
  }
  if ((fam.contactoNombre?.trim().length ?? 0) > 150) {
    errores.contactoNombre =
      'El nombre de contacto no puede superar 150 caracteres.';
  } else if (contactoObligatorio && (fam.contactoNombre?.trim().length ?? 0) < 2) {
    errores.contactoNombre =
      'El nombre de contacto preliminar es obligatorio (mínimo 2 caracteres).';
  }
  if ((fam.contactoTelefono?.trim().length ?? 0) > 50) {
    errores.contactoTelefono =
      'El teléfono de contacto no puede superar 50 caracteres.';
  } else if (contactoObligatorio && !(fam.contactoTelefono?.trim())) {
    errores.contactoTelefono =
      'El teléfono de contacto preliminar es obligatorio (ej. +56 9 1234 5678).';
  } else if (
    fam.contactoTelefono &&
    fam.contactoTelefono.trim().length > 0 &&
    !validarTelefonoChileno(fam.contactoTelefono)
  ) {
    errores.contactoTelefono =
      'El teléfono preliminar debe ser un número chileno válido (ej. +56 9 1234 5678).';
  }
  if ((fam.contactoRut?.trim().length ?? 0) > 20) {
    errores.contactoRut =
      'El RUT de contacto no puede superar 20 caracteres.';
  } else if (
    fam.contactoRut &&
    fam.contactoRut.trim().length > 0 &&
    !validarRutChileno(fam.contactoRut)
  ) {
    errores.contactoRut = 'El RUT preliminar ingresado no es válido.';
  }
  return errores;
}

export function validarFamiliasRequerimientoSocial(
  familias: FamiliaAfectadaItem[] | undefined,
  ctx: z.RefinementCtx
): void {
  if (!Array.isArray(familias) || familias.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['familias'],
      message:
        'Cuando se requiere asistencia social (posterior FIBE), debe declarar al menos una familia afectada con sus datos de contacto preliminares.',
    });
    return;
  }

  familias.forEach((fam, idx) => {
    if (fam.nucleoFamiliarTotal < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['familias', idx, 'nucleoFamiliarTotal'],
        message: `Familia #${idx + 1}: debe registrar al menos 1 integrante.`,
      });
    }
    validarLimitesNucleoFamiliar(fam, ctx, ['familias', idx]);
    if ((fam.contactoNombre?.trim().length ?? 0) < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['familias', idx, 'contactoNombre'],
        message: `Familia #${idx + 1}: el nombre de contacto preliminar es obligatorio (mínimo 2 caracteres).`,
      });
    }
    if (!fam.contactoTelefono || !validarTelefonoChileno(fam.contactoTelefono)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['familias', idx, 'contactoTelefono'],
        message: `Familia #${idx + 1}: el teléfono de contacto preliminar es obligatorio y debe ser un número chileno válido (ej. +56912345678).`,
      });
    }
    if (fam.contactoRut && fam.contactoRut.trim().length > 0 && !validarRutChileno(fam.contactoRut)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['familias', idx, 'contactoRut'],
        message: `Familia #${idx + 1}: el RUT preliminar ingresado no es válido.`,
      });
    }
  });
}

const evaluacionTerrenoBaseSchema = z.object({
  familias: z.array(familiaAfectadaSchema).optional().default([]),
  nucleoFamiliarTotal: contadorEnteroSchema,
  cantidadNinos: contadorEnteroSchema,
  cantidadAdultosMayores: contadorEnteroSchema,
  personasDiscapacitadas: contadorEnteroSchema,
  personasElectrodependientes: contadorElectrodependientesSchema,
  mascotasAfectadas: contadorEnteroSchema,
  viviendasAfectadas: contadorEnteroSchema,
  nivelCompromisoVivienda: z.enum(NIVELES_COMPROMISO_VIVIENDA, {
    message: 'Seleccione un nivel de compromiso de vivienda válido.',
  }),
  riesgoElectrico: z.boolean(),
  riesgoEstructural: z.boolean(),
  riesgoQuimicoSanitario: z.boolean(),
  aislamientoVial: z.boolean(),
  requiereEvacuacion: z.boolean(),
  requiereApoyoAdicional: z.boolean().optional().default(false),
  detallesAdicionales: z
    .string()
    .trim()
    .max(1000, { message: 'Los detalles adicionales no pueden exceder los 1000 caracteres.' })
    .optional()
    .default(''),
});

export const evaluacionTerrenoSchema = evaluacionTerrenoBaseSchema.superRefine(
  validarLimitesNucleoFamiliar
);

export const asignarPrioridadSchema = evaluacionTerrenoBaseSchema
  .extend({
    prioridad: z.enum(PRIORIDADES_CANONICAS, {
      message: 'Seleccione un nivel de prioridad canónico válido (BAJA, MEDIA, ALTA o CRITICA).',
    }),
    prioridadSugerida: z.enum(PRIORIDADES_CANONICAS, {
      message: 'La prioridad sugerida debe ser un nivel canónico válido.',
    }),
    justificacionPrioridad: z
      .string()
      .trim()
      .max(1000, { message: 'La justificación no puede exceder los 1000 caracteres.' })
      .optional()
      .default(''),
    factoresGatillantes: z.array(z.string()).optional().default([]),
    misionId: z
      .string()
      .uuid({ message: 'El identificador de la misión debe ser un UUID válido.' })
      .optional(),
    versionReporte: z.number().int().min(1).optional().default(1),
  })
  .superRefine(validarLimitesNucleoFamiliar)
  .refine(
    (data) => {
      if (data.prioridad === data.prioridadSugerida) {
        return true;
      }
      return (data.justificacionPrioridad?.trim().length ?? 0) >= 5;
    },
    {
      message:
        'La justificación técnica es obligatoria y debe contener al menos 5 caracteres al modificar la prioridad sugerida.',
      path: ['justificacionPrioridad'],
    }
  );

export type AsignarPrioridadInput = z.input<typeof asignarPrioridadSchema>;
export type AsignarPrioridadValidado = z.output<typeof asignarPrioridadSchema>;

export interface ResultadoCalculoPrioridad {
  prioridadSugerida: PrioridadIncidente;
  factoresGatillantes: string[];
}

export function consolidarEvaluacionFamilias(
  evaluacion: EvaluacionTerrenoPrioridadForm
): EvaluacionTerrenoPrioridadForm {
  if (!evaluacion.familias || evaluacion.familias.length === 0) {
    return evaluacion;
  }

  let totalPersonas = 0;
  let totalNinos = 0;
  let totalAdultosMayores = 0;
  let totalDiscapacitados = 0;
  let totalElectrodependientes = 0;
  let totalMascotas = 0;

  const ordenCompromiso: Record<NivelCompromisoVivienda, number> = {
    SIN_DANO: 0,
    LEVE: 1,
    MODERADO: 2,
    GRAVE_INHABITABLE: 3,
  };
  let maxCompromiso: NivelCompromisoVivienda = 'SIN_DANO';

  for (const fam of evaluacion.familias) {
    totalPersonas += fam.nucleoFamiliarTotal;
    totalNinos += fam.cantidadNinos;
    totalAdultosMayores += fam.cantidadAdultosMayores;
    totalDiscapacitados += fam.personasDiscapacitadas;
    totalElectrodependientes += fam.personasElectrodependientes;
    totalMascotas += fam.mascotasAfectadas;
    if (ordenCompromiso[fam.nivelCompromisoVivienda] > ordenCompromiso[maxCompromiso]) {
      maxCompromiso = fam.nivelCompromisoVivienda;
    }
  }

  return {
    ...evaluacion,
    nucleoFamiliarTotal: totalPersonas,
    cantidadNinos: totalNinos,
    cantidadAdultosMayores: totalAdultosMayores,
    personasDiscapacitadas: totalDiscapacitados,
    personasElectrodependientes: totalElectrodependientes,
    mascotasAfectadas: totalMascotas,
    viviendasAfectadas: evaluacion.familias.length,
    nivelCompromisoVivienda: maxCompromiso,
  };
}

/**
 * Calcula en vivo la prioridad sugerida y sus factores gatillantes a partir
 * de los datos constatados por la Patrulla Verificadora en terreno (HU-38),
 * homologado 1:1 con `sgrai-api` (`prioridad.utils.ts`).
 */
export function calcularPrioridadSugerida(
  evaluacionRaw: EvaluacionTerrenoPrioridadForm
): ResultadoCalculoPrioridad {
  const evaluacion = consolidarEvaluacionFamilias(evaluacionRaw);
  let puntajeTotal = 0;
  const factoresGatillantes: string[] = [];
  let forzarCritica = false;

  // 1. Tamaño del núcleo familiar afectado
  if (evaluacion.nucleoFamiliarTotal >= 8) {
    puntajeTotal += 20;
    factoresGatillantes.push(
      `Núcleo familiar numeroso afectado: ${evaluacion.nucleoFamiliarTotal} personas (+20 pts)`
    );
  } else if (evaluacion.nucleoFamiliarTotal >= 4) {
    puntajeTotal += 12;
    factoresGatillantes.push(
      `Núcleo familiar afectado: ${evaluacion.nucleoFamiliarTotal} personas (+12 pts)`
    );
  } else if (evaluacion.nucleoFamiliarTotal >= 1) {
    puntajeTotal += 5;
    factoresGatillantes.push(
      `Personas afectadas en el núcleo: ${evaluacion.nucleoFamiliarTotal} (+5 pts)`
    );
  }

  // 2. Niños, niñas y adolescentes (< 14 años)
  if (evaluacion.cantidadNinos > 0) {
    const ptsNinos = Math.min(24, evaluacion.cantidadNinos * 6);
    puntajeTotal += ptsNinos;
    factoresGatillantes.push(`Niños afectados: ${evaluacion.cantidadNinos} (+${ptsNinos} pts)`);
  }

  // 3. Adultos mayores (>= 65 años)
  if (evaluacion.cantidadAdultosMayores > 0) {
    const ptsMayores = Math.min(28, evaluacion.cantidadAdultosMayores * 7);
    puntajeTotal += ptsMayores;
    factoresGatillantes.push(
      `Adultos mayores afectados: ${evaluacion.cantidadAdultosMayores} (+${ptsMayores} pts)`
    );
  }

  // 4. Personas con discapacidad o movilidad reducida
  if (evaluacion.personasDiscapacitadas > 0) {
    const ptsDiscapacidad = Math.min(36, evaluacion.personasDiscapacitadas * 12);
    puntajeTotal += ptsDiscapacidad;
    factoresGatillantes.push(
      `Personas con discapacidad o movilidad reducida: ${evaluacion.personasDiscapacitadas} (+${ptsDiscapacidad} pts)`
    );
  }

  // 5. Personas electrodependientes (Disparo directo a CRITICA)
  if (evaluacion.personasElectrodependientes > 0) {
    const ptsElectro = evaluacion.personasElectrodependientes * 50;
    puntajeTotal += ptsElectro;
    forzarCritica = true;
    factoresGatillantes.push(
      `Pacientes electrodependientes en riesgo vital: ${evaluacion.personasElectrodependientes} (+${ptsElectro} pts — Prioridad CRÍTICA directa)`
    );
  }

  // 6. Mascotas o animales afectados
  if (evaluacion.mascotasAfectadas >= 4) {
    const ptsMascotas = Math.min(10, 5 + (evaluacion.mascotasAfectadas - 4));
    puntajeTotal += ptsMascotas;
    factoresGatillantes.push(
      `Mascotas/animales afectados: ${evaluacion.mascotasAfectadas} (+${ptsMascotas} pts)`
    );
  } else if (evaluacion.mascotasAfectadas >= 1) {
    const ptsMascotas = evaluacion.mascotasAfectadas * 2;
    puntajeTotal += ptsMascotas;
    factoresGatillantes.push(
      `Mascotas afectadas: ${evaluacion.mascotasAfectadas} (+${ptsMascotas} pts)`
    );
  }

  // 7. Nivel de compromiso habitacional y cantidad de viviendas
  if (evaluacion.nivelCompromisoVivienda === 'GRAVE_INHABITABLE') {
    puntajeTotal += 45;
    factoresGatillantes.push('Compromiso de vivienda GRAVE / INHABITABLE (+45 pts)');
  } else if (evaluacion.nivelCompromisoVivienda === 'MODERADO') {
    puntajeTotal += 22;
    factoresGatillantes.push('Compromiso de vivienda MODERADO (+22 pts)');
  } else if (evaluacion.nivelCompromisoVivienda === 'LEVE') {
    puntajeTotal += 8;
    factoresGatillantes.push('Compromiso de vivienda LEVE (+8 pts)');
  }

  if (evaluacion.viviendasAfectadas >= 6) {
    puntajeTotal += 20;
    factoresGatillantes.push(
      `Afectación multi-vivienda severa: ${evaluacion.viviendasAfectadas} inmuebles (+20 pts)`
    );
  } else if (evaluacion.viviendasAfectadas >= 3) {
    puntajeTotal += 10;
    factoresGatillantes.push(
      `Múltiples viviendas afectadas: ${evaluacion.viviendasAfectadas} inmuebles (+10 pts)`
    );
  }

  // 8. Evacuación y riesgos activos en el sitio
  if (evaluacion.requiereEvacuacion) {
    puntajeTotal += 35;
    factoresGatillantes.push('Requiere evacuación inmediata de residentes (+35 pts)');
    if (
      evaluacion.personasDiscapacitadas > 0 ||
      evaluacion.cantidadAdultosMayores > 0 ||
      evaluacion.cantidadNinos > 0 ||
      evaluacion.nivelCompromisoVivienda === 'GRAVE_INHABITABLE'
    ) {
      forzarCritica = true;
    }
  }

  if (evaluacion.riesgoEstructural) {
    puntajeTotal += 25;
    factoresGatillantes.push('Riesgo estructural / peligro de colapso activo (+25 pts)');
  }
  if (evaluacion.riesgoElectrico) {
    puntajeTotal += 20;
    factoresGatillantes.push('Riesgo eléctrico activo en el lugar (+20 pts)');
  }
  if (evaluacion.riesgoQuimicoSanitario) {
    puntajeTotal += 15;
    factoresGatillantes.push('Riesgo químico o sanitario activo (+15 pts)');
  }
  if (evaluacion.aislamientoVial) {
    puntajeTotal += 15;
    factoresGatillantes.push('Aislamiento vial / bloqueo de accesos (+15 pts)');
  }

  if (factoresGatillantes.length === 0) {
    factoresGatillantes.push(
      'Sin afectación humana directa ni riesgos críticos detectados (0 pts)'
    );
  }

  let prioridadSugerida: PrioridadIncidente;
  if (forzarCritica || puntajeTotal >= 60) {
    prioridadSugerida = 'CRITICA';
  } else if (puntajeTotal >= 35) {
    prioridadSugerida = 'ALTA';
  } else if (puntajeTotal >= 15) {
    prioridadSugerida = 'MEDIA';
  } else {
    prioridadSugerida = 'BAJA';
  }

  return {
    prioridadSugerida,
    factoresGatillantes,
  };
}

