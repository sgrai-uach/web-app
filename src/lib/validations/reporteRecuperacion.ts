import { z } from 'zod';
import type { RecursoRecuperacionMisionItem } from '@/types/offline';

export const RESUMEN_CIERRE_RECUPERACION_MIN = 10;
export const RESUMEN_CIERRE_RECUPERACION_MAX = 2000;

export const consumoRecuperacionItemSchema = z.object({
  recursoId: z
    .string()
    .uuid('El identificador del recurso debe ser un UUID válido.'),
  cantidadConsumida: z
    .number({ message: 'La cantidad consumida debe ser un número válido.' })
    .finite('La cantidad consumida debe ser un número finito.')
    .min(0, 'La cantidad consumida no puede ser negativa.'),
});

export const reportarCierreRecuperacionSchema = z
  .object({
    resumenCierre: z
      .string({
        message: 'El resumen de cierre del operativo es obligatorio.',
      })
      .trim()
      .min(
        RESUMEN_CIERRE_RECUPERACION_MIN,
        `El resumen de cierre debe tener al menos ${RESUMEN_CIERRE_RECUPERACION_MIN} caracteres.`
      )
      .max(
        RESUMEN_CIERRE_RECUPERACION_MAX,
        `El resumen de cierre no puede exceder los ${RESUMEN_CIERRE_RECUPERACION_MAX} caracteres.`
      ),
    consumos: z.array(consumoRecuperacionItemSchema).default([]),
    latitud: z.number().finite().min(-90).max(90).optional(),
    longitud: z.number().finite().min(-180).max(180).optional(),
  })
  .superRefine((data, ctx) => {
    const vistos = new Set<string>();
    data.consumos.forEach((item, index) => {
      if (vistos.has(item.recursoId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['consumos', index, 'recursoId'],
          message: 'No puede haber consumos duplicados para el mismo recurso.',
        });
      }
      vistos.add(item.recursoId);
    });

    const tieneLat = data.latitud !== undefined;
    const tieneLng = data.longitud !== undefined;
    if (tieneLat !== tieneLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [tieneLat ? 'longitud' : 'latitud'],
        message: 'Las coordenadas de latitud y longitud deben informarse juntas.',
      });
    }
  });

export type ReportarCierreRecuperacionFormValues = z.infer<
  typeof reportarCierreRecuperacionSchema
>;

export interface ResultadoValidacionReporteRecuperacion {
  valido: boolean;
  errorGeneral?: string;
  erroresPorRecurso: Record<string, string>;
}

/**
 * Valida resumen, estructura Zod y reglas de negocio contra los recursos asignados:
 * - No exceder `cantidadAsignada`.
 * - Activos individuales (`esIndividual: true`) no admiten consumo (> 0).
 */
export function validarReporteCierreRecuperacion(
  input: {
    resumenCierre: string;
    consumos: Array<{ recursoId: string; cantidadConsumida: number }>;
    latitud?: number;
    longitud?: number;
  },
  recursosAsignados: RecursoRecuperacionMisionItem[] = []
): ResultadoValidacionReporteRecuperacion {
  const erroresPorRecurso: Record<string, string> = {};
  const parsed = reportarCierreRecuperacionSchema.safeParse(input);

  if (!parsed.success) {
    let errorGeneral: string | undefined;
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === 'consumos' && typeof issue.path[1] === 'number') {
        const item = input.consumos[issue.path[1]];
        if (item?.recursoId && !erroresPorRecurso[item.recursoId]) {
          erroresPorRecurso[item.recursoId] = issue.message;
        }
      } else if (!errorGeneral) {
        errorGeneral = issue.message;
      }
    }
    return {
      valido: false,
      errorGeneral:
        errorGeneral || 'Revise los datos del reporte de cierre antes de enviar.',
      erroresPorRecurso,
    };
  }

  if (recursosAsignados.length > 0) {
    const mapaRecursos = new Map(
      recursosAsignados.map((r) => [r.recursoId, r])
    );

    for (const consumo of parsed.data.consumos) {
      const recurso = mapaRecursos.get(consumo.recursoId);
      if (!recurso) {
        erroresPorRecurso[consumo.recursoId] =
          'El recurso indicado no está asignado a este operativo.';
        continue;
      }
      if (recurso.esIndividual && consumo.cantidadConsumida > 0) {
        erroresPorRecurso[consumo.recursoId] =
          'Los activos individuales no se consumen; deben reintegrarse íntegros.';
        continue;
      }
      if (consumo.cantidadConsumida > recurso.cantidadAsignada) {
        erroresPorRecurso[consumo.recursoId] =
          `No puede consumir más de lo asignado (${recurso.cantidadAsignada}).`;
      }
    }
  }

  const tieneErroresRecurso = Object.keys(erroresPorRecurso).length > 0;
  return {
    valido: !tieneErroresRecurso,
    errorGeneral: tieneErroresRecurso
      ? 'Revise las cantidades consumidas registradas por recurso.'
      : undefined,
    erroresPorRecurso,
  };
}
