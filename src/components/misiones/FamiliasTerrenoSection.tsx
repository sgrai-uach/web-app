'use client';

import React, { useState } from 'react';
import { formatearRut } from '@/lib/validations/rut';
import {
  Users,
  Baby,
  UserCheck,
  Accessibility,
  Zap,
  HeartHandshake,
  Plus,
  Minus,
  Info,
  Phone,
  UserPlus,
  Trash2,
} from 'lucide-react';
import { Chip } from '@/components/ui/Chip';
import {
  MAX_INTEGRANTES_SINCRONIZADOS,
  NIVELES_COMPROMISO_VIVIENDA,
  calcularLimitesFamilia,
  crearIntegrantePorDefecto,
  resumirIntegrantesFamilia,
  sincronizarIntegrantesPorEtario,
  sincronizarIntegrantesPorTotal,
  validarCoherenciaFamiliaTerreno,
} from '@/lib/validations/prioridad';
import { ETIQUETAS_COMPROMISO_VIVIENDA } from '@/lib/utils/labels';
import type {
  FamiliaAfectadaItem,
  IntegranteFamiliaItem,
  NivelCompromisoVivienda,
  SexoPersona,
} from '@/types/offline';
import styles from './FamiliasTerrenoSection.module.css';

export interface FamiliasTerrenoSectionProps {
  titulo?: string;
  familias: FamiliaAfectadaItem[];
  onChange: (familias: FamiliaAfectadaItem[]) => void;
  contactoObligatorio?: boolean;
  disabled?: boolean;
  permitirListaVacia?: boolean;
}

type CampoContador =
  | 'nucleoFamiliarTotal'
  | 'cantidadNinos'
  | 'cantidadAdultosMayores'
  | 'personasDiscapacitadas'
  | 'personasElectrodependientes'
  | 'mascotasAfectadas';

function obtenerRangoContadorFamilia(
  fam: FamiliaAfectadaItem,
  campo: CampoContador,
  contactoObligatorio = false
): { min: number; max: number } {
  const { totalEtarios, minimoNucleo, cupoEtarioDisponible } =
    calcularLimitesFamilia(fam);

  switch (campo) {
    case 'nucleoFamiliarTotal':
      return {
        min: Math.max(contactoObligatorio ? 1 : 0, minimoNucleo),
        max: MAX_INTEGRANTES_SINCRONIZADOS,
      };
    case 'cantidadNinos':
      return { min: 0, max: fam.cantidadNinos + cupoEtarioDisponible };
    case 'cantidadAdultosMayores':
      return { min: 0, max: fam.cantidadAdultosMayores + cupoEtarioDisponible };
    case 'personasDiscapacitadas':
      return { min: 0, max: fam.nucleoFamiliarTotal };
    case 'personasElectrodependientes':
      return { min: 0, max: Math.min(500, fam.nucleoFamiliarTotal) };
    case 'mascotasAfectadas':
      return { min: 0, max: 999 };
    default: {
      void totalEtarios;
      return { min: 0, max: 999 };
    }
  }
}

export function FamiliasTerrenoSection({
  titulo = 'Familias y Viviendas Afectadas',
  familias,
  onChange,
  contactoObligatorio = false,
  disabled = false,
  permitirListaVacia = false,
}: FamiliasTerrenoSectionProps) {
  const [borradoresEdad, setBorradoresEdad] = useState<Record<string, string>>({});

  const obtenerMinimoIntegrantes = (fam: FamiliaAfectadaItem): number =>
    Math.max(
      contactoObligatorio ? 1 : 0,
      fam.personasDiscapacitadas,
      fam.personasElectrodependientes
    );
  const agregarFamilia = () => {
    const nueva: FamiliaAfectadaItem = {
      id: `fam-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      referencia: '',
      nucleoFamiliarTotal: contactoObligatorio ? 1 : 0,
      cantidadNinos: 0,
      cantidadAdultosMayores: 0,
      personasDiscapacitadas: 0,
      personasElectrodependientes: 0,
      mascotasAfectadas: 0,
      nivelCompromisoVivienda: 'SIN_DANO',
      contactoNombre: '',
      contactoTelefono: '',
      contactoRut: '',
      ...(contactoObligatorio ? { integrantes: [crearIntegrantePorDefecto(30)] } : {}),
    };
    onChange([...familias, nueva]);
  };

  const eliminarFamilia = (famId: string) => {
    if (!permitirListaVacia && familias.length <= 1) return;
    onChange(familias.filter((f) => f.id !== famId));
  };

  const actualizarFamilia = (
    famId: string,
    parche: Partial<FamiliaAfectadaItem>
  ) => {
    onChange(familias.map((f) => (f.id === famId ? { ...f, ...parche } : f)));
  };

  const ajustarContador = (
    fam: FamiliaAfectadaItem,
    campo: CampoContador,
    delta: number
  ) => {
    const { min, max } = obtenerRangoContadorFamilia(fam, campo, contactoObligatorio);
    const siguienteValor = Math.max(min, Math.min(max, fam[campo] + delta));

    if (campo === 'nucleoFamiliarTotal') {
      actualizarFamilia(fam.id, sincronizarIntegrantesPorTotal(fam, siguienteValor));
      return;
    }

    if (campo === 'cantidadNinos' || campo === 'cantidadAdultosMayores') {
      actualizarFamilia(fam.id, sincronizarIntegrantesPorEtario(fam, campo, siguienteValor));
      return;
    }

    actualizarFamilia(fam.id, { [campo]: siguienteValor });
  };

  const aplicarIntegrantes = (
    fam: FamiliaAfectadaItem,
    nuevosIntegrantes: IntegranteFamiliaItem[]
  ) => {
    if (nuevosIntegrantes.length === 0) {
      actualizarFamilia(fam.id, {
        integrantes: [],
        nucleoFamiliarTotal: contactoObligatorio ? 1 : 0,
        cantidadNinos: 0,
        cantidadAdultosMayores: 0,
      });
      return;
    }
    const resumen = resumirIntegrantesFamilia(nuevosIntegrantes);
    actualizarFamilia(fam.id, {
      integrantes: nuevosIntegrantes,
      nucleoFamiliarTotal: resumen.total,
      cantidadNinos: resumen.ninos,
      cantidadAdultosMayores: resumen.adultosMayores,
    });
  };

  const agregarIntegrante = (fam: FamiliaAfectadaItem) => {
    const objetivo = Math.min(
      MAX_INTEGRANTES_SINCRONIZADOS,
      Math.max(fam.nucleoFamiliarTotal, fam.integrantes?.length ?? 0) + 1
    );
    actualizarFamilia(fam.id, sincronizarIntegrantesPorTotal(fam, objetivo));
  };

  const actualizarIntegrante = (
    fam: FamiliaAfectadaItem,
    index: number,
    parche: Partial<IntegranteFamiliaItem>
  ) => {
    const actuales = fam.integrantes ?? [];
    const actualizados = actuales.map((item, idx) =>
      idx === index ? { ...item, ...parche } : item
    );
    aplicarIntegrantes(fam, actualizados);
  };

  const eliminarIntegrante = (fam: FamiliaAfectadaItem, index: number) => {
    const actuales = fam.integrantes ?? [];
    if (actuales.length <= obtenerMinimoIntegrantes(fam)) return;
    aplicarIntegrantes(
      fam,
      actuales.filter((_, idx) => idx !== index)
    );
  };

  return (
    <div className={styles.section}>
      <div className={styles.headerRow}>
        <h4 className={styles.sectionTitle}>
          <Users size={16} aria-hidden="true" />
          <span>{titulo}</span>
        </h4>
        <Chip variant="neutral" size="sm">
          {familias.length}{' '}
          {familias.length === 1 ? 'Hogar / Vivienda' : 'Hogares / Viviendas'}
        </Chip>
      </div>

      <div className={styles.preliminarNotice} role="note">
        <Info size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>
          Antecedentes preliminares de terreno para eventual derivación social. No
          corresponden a la FIBE (Ficha Básica de Emergencias).
        </span>
      </div>

      {familias.length > 0 && (
        <div className={styles.familiasList}>
          {familias.map((fam, fIndex) => {
            const errores = validarCoherenciaFamiliaTerreno(fam, contactoObligatorio);
            const { totalEtarios } = calcularLimitesFamilia(fam);

            return (
              <div key={fam.id} className={styles.familiaCard}>
                <div className={styles.familiaHeader}>
                  <div className={styles.familiaTitleGroup}>
                    <Chip variant="solid-teal" size="sm">
                      Familia #{fIndex + 1}
                    </Chip>
                    <input
                      type="text"
                      className={styles.familiaRefInput}
                      maxLength={100}
                      placeholder="Referencia (ej: Familia Pérez, Casa 2)"
                      value={fam.referencia || ''}
                      disabled={disabled}
                      onChange={(e) =>
                        actualizarFamilia(fam.id, { referencia: e.target.value })
                      }
                      aria-label={`Referencia para Familia #${fIndex + 1}`}
                    />
                  </div>

                  {(permitirListaVacia || familias.length > 1) && (
                    <button
                      type="button"
                      className={styles.btnEliminarFamilia}
                      disabled={disabled}
                      onClick={() => eliminarFamilia(fam.id)}
                      aria-label={`Eliminar Familia #${fIndex + 1}`}
                    >
                      <Minus size={14} aria-hidden="true" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>

                <div className={styles.countersGrid}>
                  {[
                    {
                      campo: 'nucleoFamiliarTotal' as const,
                      etiqueta: 'Tamaño núcleo familiar',
                      icono: <Users size={16} />,
                    },
                    {
                      campo: 'cantidadNinos' as const,
                      etiqueta: 'Cantidad de niños',
                      icono: <Baby size={16} />,
                    },
                    {
                      campo: 'cantidadAdultosMayores' as const,
                      etiqueta: 'Adultos mayores',
                      icono: <UserCheck size={16} />,
                    },
                    {
                      campo: 'personasDiscapacitadas' as const,
                      etiqueta: 'Personas con discapacidad',
                      icono: <Accessibility size={16} />,
                    },
                    {
                      campo: 'personasElectrodependientes' as const,
                      etiqueta: 'Personas electrodependientes',
                      icono: <Zap size={16} />,
                    },
                    {
                      campo: 'mascotasAfectadas' as const,
                      etiqueta: 'Mascotas afectadas',
                      icono: <HeartHandshake size={16} />,
                    },
                  ].map((item) => {
                    const valorActual = fam[item.campo];
                    const { min, max } = obtenerRangoContadorFamilia(
                      fam,
                      item.campo,
                      contactoObligatorio
                    );
                    return (
                      <div key={item.campo} className={styles.counterCard}>
                        <div className={styles.counterLabelGroup}>
                          <span className={styles.counterIcon}>{item.icono}</span>
                          <span className={styles.counterLabel}>{item.etiqueta}</span>
                        </div>
                        <div className={styles.counterControls}>
                          <button
                            type="button"
                            className={styles.counterBtn}
                            onClick={() => ajustarContador(fam, item.campo, -1)}
                            disabled={disabled || valorActual <= min}
                            aria-label={`Disminuir ${item.etiqueta} Familia #${fIndex + 1}`}
                          >
                            <Minus size={18} aria-hidden="true" />
                          </button>
                          <span
                            className={styles.counterValue}
                            data-testid={
                              fIndex === 0 ? `valor-${item.campo}` : undefined
                            }
                          >
                            {valorActual}
                          </span>
                          <button
                            type="button"
                            className={styles.counterBtn}
                            onClick={() => ajustarContador(fam, item.campo, 1)}
                            disabled={disabled || valorActual >= max}
                            aria-label={`Aumentar ${item.etiqueta} Familia #${fIndex + 1}`}
                          >
                            <Plus size={18} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {fam.nucleoFamiliarTotal === 0 ? (
                  <div className={styles.cupoInfoHint} role="status">
                    <Info size={14} aria-hidden="true" />
                    <span>
                      Defina el tamaño del núcleo familiar para registrar integrantes.
                    </span>
                  </div>
                ) : totalEtarios >= fam.nucleoFamiliarTotal ? (
                  <div className={styles.cupoInfoHint} role="status">
                    <Info size={14} aria-hidden="true" />
                    <span>
                      Cupo de integrantes etarios completo ({totalEtarios}/
                      {fam.nucleoFamiliarTotal}).
                    </span>
                  </div>
                ) : null}

                {errores.nucleoFamiliarTotal && (
                  <p className={styles.errorText} role="alert">
                    {errores.nucleoFamiliarTotal}
                  </p>
                )}
                {errores.cantidadNinos && (
                  <p className={styles.errorText} role="alert">
                    {errores.cantidadNinos}
                  </p>
                )}
                {errores.personasDiscapacitadas && (
                  <p className={styles.errorText} role="alert">
                    {errores.personasDiscapacitadas}
                  </p>
                )}
                {errores.personasElectrodependientes && (
                  <p className={styles.errorText} role="alert">
                    {errores.personasElectrodependientes}
                  </p>
                )}

                <div className={styles.integrantesBox}>
                  <div className={styles.integrantesHeader}>
                    <span className={styles.infoLabel}>
                      Integrantes del hogar (Sexo y Edad — SENAPRED)
                    </span>
                    <button
                      type="button"
                      className={styles.btnAgregarIntegrante}
                      disabled={disabled}
                      onClick={() => agregarIntegrante(fam)}
                    >
                      <UserPlus size={16} aria-hidden="true" />
                      <span>Agregar integrante</span>
                    </button>
                  </div>

                  {(fam.integrantes?.length ?? 0) > 0 && (
                    <>
                      {(() => {
                        const res = resumirIntegrantesFamilia(fam.integrantes);
                        return (
                          <div className={styles.integrantesResumenRow}>
                            <Chip variant="info" size="sm">
                              Adultas: {res.adultasH} H / {res.adultasM} M
                            </Chip>
                            <Chip variant="teal" size="sm">
                              NNA (&lt;18): {res.nnaH} H / {res.nnaM} M
                            </Chip>
                          </div>
                        );
                      })()}

                      <div className={styles.integrantesList}>
                        {(fam.integrantes ?? []).map((intg, iIdx) => (
                          <div
                            key={intg.id || `int-${iIdx}`}
                            className={styles.integranteRow}
                          >
                            <span className={styles.integranteIndex}>#{iIdx + 1}</span>
                            <div
                              className={styles.sexoToggleGroup}
                              role="group"
                              aria-label={`Sexo integrante #${iIdx + 1} Familia #${fIndex + 1}`}
                            >
                              {(['H', 'M'] as SexoPersona[]).map((sx) => (
                                <button
                                  key={sx}
                                  type="button"
                                  disabled={disabled}
                                  aria-pressed={intg.sexo === sx}
                                  onClick={() =>
                                    actualizarIntegrante(fam, iIdx, { sexo: sx })
                                  }
                                  className={`${styles.sexoBtn} ${
                                    intg.sexo === sx ? styles.sexoBtnActive : ''
                                  }`.trim()}
                                >
                                  {sx === 'H' ? 'Hombre (H)' : 'Mujer (M)'}
                                </button>
                              ))}
                            </div>

                            <label className={styles.edadField}>
                              <span className={styles.edadLabel}>Edad</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={120}
                                step={1}
                                disabled={disabled}
                                value={
                                  borradoresEdad[`${fam.id}:${intg.id ?? iIdx}`] ??
                                  String(intg.edad)
                                }
                                aria-label={`Edad integrante #${iIdx + 1} Familia #${fIndex + 1}`}
                                onChange={(e) => {
                                  const clave = `${fam.id}:${intg.id ?? iIdx}`;
                                  const raw = e.target.value;
                                  setBorradoresEdad((prev) => ({ ...prev, [clave]: raw }));
                                  if (raw.trim() === '') return;
                                  if (/^\d+$/.test(raw.trim())) {
                                    const num = Math.max(0, Math.min(120, Math.trunc(Number(raw.trim()))));
                                    actualizarIntegrante(fam, iIdx, { edad: num });
                                  }
                                }}
                                onBlur={(e) => {
                                  const clave = `${fam.id}:${intg.id ?? iIdx}`;
                                  const raw = e.target.value.trim();
                                  setBorradoresEdad((prev) => {
                                    const next = { ...prev };
                                    delete next[clave];
                                    return next;
                                  });
                                  if (raw === '') return;
                                  const num = Math.max(0, Math.min(120, Math.trunc(Number(raw) || 0)));
                                  actualizarIntegrante(fam, iIdx, { edad: num });
                                }}
                                className={styles.edadInput}
                              />
                            </label>

                            <button
                              type="button"
                              disabled={
                                disabled ||
                                (fam.integrantes?.length ?? 0) <= obtenerMinimoIntegrantes(fam)
                              }
                              onClick={() => eliminarIntegrante(fam, iIdx)}
                              aria-label={`Quitar integrante #${iIdx + 1} Familia #${fIndex + 1}`}
                              className={styles.btnQuitarIntegrante}
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <div className={styles.fieldGroup}>
                  <span className={styles.infoLabel}>
                    Compromiso de vivienda de esta familia
                  </span>
                  <div
                    className={styles.prioritySelectorGrid}
                    role="radiogroup"
                    aria-label={`Nivel de compromiso de vivienda Familia #${fIndex + 1}`}
                  >
                    {NIVELES_COMPROMISO_VIVIENDA.map((nivel) => {
                      const activo = fam.nivelCompromisoVivienda === nivel;
                      return (
                        <button
                          key={nivel}
                          type="button"
                          role="radio"
                          aria-checked={activo}
                          disabled={disabled}
                          onClick={() =>
                            actualizarFamilia(fam.id, {
                              nivelCompromisoVivienda: nivel as NivelCompromisoVivienda,
                            })
                          }
                          className={`${styles.priorityOptionBtn} ${
                            activo
                              ? nivel === 'GRAVE_INHABITABLE'
                                ? styles.priorityOptionSelectedCritica
                                : nivel === 'MODERADO'
                                  ? styles.priorityOptionSelectedAlta
                                  : styles.priorityOptionSelectedMedia
                              : ''
                          }`}
                        >
                          <span>{ETIQUETAS_COMPROMISO_VIVIENDA[nivel]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={styles.contactoBox}>
                  <h5 className={styles.contactoTitle}>
                    <Phone size={14} aria-hidden="true" />
                    <span>
                      Datos Preliminares de Contacto{' '}
                      {contactoObligatorio ? '(Obligatorio)' : '(Opcional)'}
                    </span>
                  </h5>

                  <div className={styles.contactoGrid}>
                    <div className={styles.contactoField}>
                      <label
                        htmlFor={`fam-contacto-nombre-${fam.id}`}
                        className={styles.contactoLabel}
                      >
                        Nombre de contacto{' '}
                        {contactoObligatorio && (
                          <span className={styles.requiredMark}>*</span>
                        )}
                      </label>
                      <input
                        id={`fam-contacto-nombre-${fam.id}`}
                        type="text"
                        maxLength={150}
                        className={styles.contactoInput}
                        placeholder="Ej: Ana Veas"
                        value={fam.contactoNombre || ''}
                        disabled={disabled}
                        onChange={(e) =>
                          actualizarFamilia(fam.id, { contactoNombre: e.target.value })
                        }
                      />
                      {errores.contactoNombre && (
                        <p className={styles.errorText} role="alert">
                          {errores.contactoNombre}
                        </p>
                      )}
                    </div>

                    <div className={styles.contactoField}>
                      <label
                        htmlFor={`fam-contacto-telefono-${fam.id}`}
                        className={styles.contactoLabel}
                      >
                        Teléfono de contacto{' '}
                        {contactoObligatorio && (
                          <span className={styles.requiredMark}>*</span>
                        )}
                      </label>
                      <input
                        id={`fam-contacto-telefono-${fam.id}`}
                        type="tel"
                        maxLength={50}
                        className={styles.contactoInput}
                        placeholder="Ej: +56 9 1234 5678"
                        value={fam.contactoTelefono || ''}
                        disabled={disabled}
                        onChange={(e) =>
                          actualizarFamilia(fam.id, {
                            contactoTelefono: e.target.value,
                          })
                        }
                      />
                      {errores.contactoTelefono && (
                        <p className={styles.errorText} role="alert">
                          {errores.contactoTelefono}
                        </p>
                      )}
                    </div>

                    <div className={styles.contactoField}>
                      <label
                        htmlFor={`fam-contacto-rut-${fam.id}`}
                        className={styles.contactoLabel}
                      >
                        RUT preliminar (Opcional)
                      </label>
                      <input
                        id={`fam-contacto-rut-${fam.id}`}
                        type="text"
                        maxLength={20}
                        className={styles.contactoInput}
                        placeholder="Ej: 12.345.678-5"
                        value={fam.contactoRut || ''}
                        disabled={disabled}
                        onChange={(e) =>
                          actualizarFamilia(fam.id, {
                            contactoRut: formatearRut(e.target.value, true),
                          })
                        }
                      />
                      {errores.contactoRut && (
                        <p className={styles.errorText} role="alert">
                          {errores.contactoRut}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className={styles.btnAgregarFamilia}
        disabled={disabled}
        onClick={agregarFamilia}
      >
        <Plus size={16} aria-hidden="true" />
        <span>Añadir otra familia afectada</span>
      </button>
    </div>
  );
}

export default FamiliasTerrenoSection;
