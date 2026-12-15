import type { components, paths } from '@/types/api-generated';

/**
 * Tipos para persistencia local e IndexedDB (Offline-First)
 */

export type AccionOutboxTipo =
  | 'ACEPTAR_MISION'
  | 'RECHAZAR_MISION'
  | 'REPORTAR_LLEGADA'
  | 'ACTUALIZAR_TIPOLOGIA'
  | 'AJUSTAR_PRIORIDAD'
  | 'ENVIAR_REPORTE'
  | 'SUBIR_EVIDENCIA'
  | 'SOLICITAR_APOYO'
  | 'CERRAR_FAENA'
  | 'REPORTAR_CIERRE_RECUPERACION'
  | 'ACK_NOTIFICACION';

type MisionDetalleRecuperacionApi = NonNullable<
  NonNullable<
    paths['/api/misiones/{id}']['get']['responses'][200]['content']['application/json']['data']
  >['recuperacion']
>;

export type RecursoRecuperacionMisionItem =
  MisionDetalleRecuperacionApi['recursos'][number];

export type ReportePatrullaRecuperacionLocal = NonNullable<
  MisionDetalleRecuperacionApi['reportePatrulla']
>;

export type RecuperacionMisionDetalleLocal = MisionDetalleRecuperacionApi;

/**
 * Payload validado contra el contrato OpenAPI generado antes de encolarse en IndexedDB (GEMINI.md §5.3).
 */
export type ReportarCierreRecuperacionPayload =
  components['schemas']['ReportarCierreRecuperacionInput'];

export type AceptarMisionPayload = NonNullable<
  paths['/api/misiones/{id}/aceptar']['post']['requestBody']
>['content']['application/json'];

/**
 * Payload para el endpoint de reporte de llegada en terreno (H42),
 * tipado estrictamente contra el contrato OpenAPI generado.
 */
export type ReportarLlegadaPayload = NonNullable<
  paths['/api/misiones/{id}/llegada']['post']['requestBody']
>['content']['application/json'];
export type ReportarLlegadaResponseData = paths['/api/misiones/{id}/llegada']['post']['responses'][201]['content']['application/json'];

export type RechazarMisionPayload = NonNullable<
  paths['/api/misiones/{id}/rechazar']['post']['requestBody']
>['content']['application/json'];

export interface AdjuntoLocal {
  id: string;
  nombreArchivo: string;
  url: string;
  tipoMime: string;
  tamanoBytes: number;
  creadoEn: string;
  sincronizacionPendiente?: boolean;
  errorSincronizacion?: string;
}

export interface EvidenciaOutboxPayload extends Record<string, unknown> {
  adjuntoLocalId: string;
  misionId: string;
  incidente_id?: string;
  reporte_terreno_id?: string;
  nombreArchivo: string;
  tipoMime: string;
  tamanoBytes: number;
  dataUrl: string;
}

export interface AccionOutbox {
  id: string;
  tipo: AccionOutboxTipo;
  url: string;
  metodo: 'POST' | 'PATCH' | 'PUT';
  payload: Record<string, unknown>;
  timestamp: string;
  intentos: number;
  errorUltimoIntento?: string;
}

export interface MisionBitacoraHitoLocal {
  id?: string;
  hito: string;
  codigoHito?: string;
  descripcion?: string;
  fecha: string;
  hora: string;
  timestamp?: string;
  latitud?: number | null;
  longitud?: number | null;
  registradoPorNombre?: string | null;
}

export type TipoMisionOperativa = NonNullable<
  paths['/api/misiones']['get']['responses'][200]['content']['application/json']['data'][number]['tipoMision']
>;

export interface MisionLocal {
  id: string;
  incidenteId: string;
  codigoIncidente: string;
  tipoMision?: TipoMisionOperativa | string;
  tipologia: string;
  direccion: string;
  coordenadas?: {
    lat: number;
    lng: number;
  };
  prioridad: string;
  estado: string;
  fechaDespacho: string;
  fechaInicio?: string | null;
  fechaLlegada?: string | null;
  fechaCierre?: string | null;
  notificacionId?: string | null;
  trazabilidadNotificacion?: 'PENDIENTE_ENVIO' | 'ENVIADA' | 'RECIBIDA' | 'LEIDA' | null;
  sincronizacionPendiente?: boolean;
  bitacoraTiempos?: MisionBitacoraHitoLocal[];
  datosAdicionales?: Record<string, unknown>;
  actualizadoEn: string;
}

export interface CatalogoLocal {
  clave: string; // ej: 'tipologias', 'prioridades'
  datos: unknown[];
  actualizadoEn: string;
}

export type TipoIncidenteCatalogoItem = components['schemas']['TipoIncidenteCatalogoItem'];

export type ReclasificarTipologiaPayload = NonNullable<
  paths['/api/incidentes/{id}/tipologia']['patch']['requestBody']
>['content']['application/json'];

export type PrioridadIncidente = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export type NivelCompromisoVivienda =
  | 'SIN_DANO'
  | 'LEVE'
  | 'MODERADO'
  | 'GRAVE_INHABITABLE';

export type SexoPersona = 'H' | 'M';

export type ClasificacionAfectacionPersonaSenapred =
  | 'AFECTADAS'
  | 'AISLADAS'
  | 'ALBERGADAS'
  | 'DAMNIFICADAS'
  | 'DAMNIFICADAS_LABORALES'
  | 'DESAPARECIDAS'
  | 'EVACUADAS'
  | 'EXTRAVIADAS'
  | 'FALLECIDAS'
  | 'LESIONADAS';

export interface IntegranteFamiliaItem {
  id?: string;
  sexo: SexoPersona;
  edad: number;
  clasificacionSenapred?: ClasificacionAfectacionPersonaSenapred;
}

export interface FamiliaAfectadaItem {
  id: string;
  referencia?: string; // Ej: "Familia Pérez", "Casa 2", "Depto 201"
  nucleoFamiliarTotal: number;
  cantidadNinos: number;
  cantidadAdultosMayores: number;
  personasDiscapacitadas: number;
  personasElectrodependientes: number;
  mascotasAfectadas: number;
  nivelCompromisoVivienda: NivelCompromisoVivienda;
  contactoNombre?: string;
  contactoTelefono?: string;
  contactoRut?: string;
  integrantes?: IntegranteFamiliaItem[];
}

export interface EvaluacionTerrenoPrioridadForm {
  familias: FamiliaAfectadaItem[];
  nucleoFamiliarTotal: number;
  cantidadNinos: number;
  cantidadAdultosMayores: number;
  personasDiscapacitadas: number;
  personasElectrodependientes: number;
  mascotasAfectadas: number;
  viviendasAfectadas: number;
  nivelCompromisoVivienda: NivelCompromisoVivienda;
  riesgoElectrico: boolean;
  riesgoEstructural: boolean;
  riesgoQuimicoSanitario: boolean;
  aislamientoVial: boolean;
  requiereEvacuacion: boolean;
  requiereApoyoAdicional: boolean;
  detallesAdicionales: string;
}

export interface EvaluadorReporteTerreno {
  id?: string;
  nombre: string;
  email?: string;
  rut?: string | null;
}

export interface ReportePrioridadTerrenoLocal {
  id?: string;
  versionReporte: number;
  evaluacion: EvaluacionTerrenoPrioridadForm;
  prioridadSugerida: PrioridadIncidente;
  prioridadAsignada: PrioridadIncidente;
  factoresGatillantes: string[];
  justificacionPrioridad: string;
  evaluador?: EvaluadorReporteTerreno;
  creadoEn: string;
  sincronizado: boolean;
}

export type CalcularPrioridadPayload = NonNullable<
  paths['/api/incidentes/{id}/prioridad/calcular']['post']['requestBody']
>['content']['application/json'];

export type AsignarPrioridadPayload = NonNullable<
  paths['/api/incidentes/{id}/prioridad']['patch']['requestBody']
>['content']['application/json'];

export type DictamenAtencion = 'REQUIERE_CUADRILLA' | 'NO_ABORDABLE';

export type EstadoTerrenoVerificacion =
  | 'CRITICO'
  | 'ESTABLE'
  | 'INACCESIBLE'
  | 'CONTROLADO'
  | 'FINALIZADO';

export interface AdjuntoReportePreliminar {
  id?: string;
  nombreArchivo?: string;
  url?: string;
  tipoMime?: string;
  tamanoBytes?: number;
}

export interface ReporteVerificacionTerrenoForm {
  dictamen: DictamenAtencion;
  motivo_no_abordable: string;
  resumen_tecnico: string;
  estado_terreno: EstadoTerrenoVerificacion;
  personas_afectadas: number;
  danos_estimados: string;
  observaciones: string;
  requiere_asistencia_social: boolean;
  familias?: FamiliaAfectadaItem[];
  adjuntoIds: string[];
  adjuntos: AdjuntoReportePreliminar[];
}

export interface ReporteVerificacionTerrenoLocal extends ReporteVerificacionTerrenoForm {
  id?: string;
  misionId: string;
  evaluador?: EvaluadorReporteTerreno;
  creadoEn: string;
  sincronizado: boolean;
}

export type CrearReporteVerificacionPayload = NonNullable<
  paths['/api/misiones/{id}/reporte']['post']['requestBody']
>['content']['application/json'];

// ========================================================
// HU-33: Misiones de Prevención y Recursos Logísticos Asignados
// ========================================================

export type EventoPrevencionDetalleApi =
  paths['/api/eventos-atp/prevencion/{id}']['get']['responses'][200]['content']['application/json']['data'];

export type RecursoAsignadoPrevencionApi =
  EventoPrevencionDetalleApi['recursosAsignados'][number];

export type AsignarRecursosPrevencionResponseData =
  paths['/api/eventos-atp/prevencion/{id}/recursos']['post']['responses'][200]['content']['application/json']['data'];

export interface RecursoPrevencionLocal {
  id?: string;
  recursoId: string;
  nombre: string;
  esIndividual: boolean;
  cantidadAsignada: number;
  cantidadEnUso?: number;
  estadoRecurso?: string;
  unidad?: string | null;
  misionId?: string | null;
  creadoEn?: string;
}

export interface PuntoCriticoPrevencionLocal {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  tipoRiesgo?: string | null;
  prioridad?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  delegacionNombre?: string | null;
}

export interface EventoPrevencionResumenLocal {
  id: string;
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  sector?: string | null;
  direccionTexto?: string | null;
  estado?: string | null;
  prioridad?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  delegacionNombre?: string | null;
  fechaEstimadaFin?: string | null;
}

// ========================================================
// HU-68: Cierre de Misión e Informe Técnico Final de Cuadrilla
// ========================================================

export type CerrarMisionCuadrillaPayload = NonNullable<
  paths['/api/misiones/{id}/cerrar']['post']['requestBody']
>['content']['application/json'];

export type CerrarMisionCuadrillaResponseData =
  paths['/api/misiones/{id}/cerrar']['post']['responses'][201]['content']['application/json']['data'];

export type MaterialConsumidoPayload = NonNullable<
  CerrarMisionCuadrillaPayload['materiales_consumidos']
>[number];

export type EstadoTerrenoCierreCuadrilla =
  | 'FINALIZADO'
  | 'CONTROLADO'
  | 'ESTABLE'
  | 'REQUIERE_SEGUIMIENTO'
  | 'CRITICO'
  | 'INACCESIBLE';

export interface RecursoAsignadoCuadrillaLocal {
  id: string;
  nombre: string;
  tipo: string;
  cantidadAsignada: number;
  esIndividual?: boolean;
  unidad?: string | null;
}

export interface RecursoCatalogoConsumible {
  id: string;
  nombre: string;
  tipo: string;
  unidad?: string | null;
  cantidadDisponible: number;
  cantidadAsignada?: number;
  esIndividual: boolean;
  asignadoACuadrilla: boolean;
  estado?: string;
}

export interface MaterialConsumidoFormItem {
  recurso_id: string;
  nombre?: string;
  cantidad: number;
  unidad?: string;
  observacion?: string;
}

export interface CierreMisionCuadrillaForm {
  resumen_faenas: string;
  horas_hombre: number;
  estado_terreno: EstadoTerrenoCierreCuadrilla;
  materiales_consumidos: MaterialConsumidoFormItem[];
  danos_estimados: string;
  observaciones: string;
  requiere_apoyo_adicional: boolean;
  adjunto_ids: string[];
  adjuntos: AdjuntoReportePreliminar[];
}

export interface ReporteCierreCuadrillaLocal extends CierreMisionCuadrillaForm {
  id?: string;
  misionId: string;
  etiquetaReporte?: string;
  evaluador?: EvaluadorReporteTerreno;
  creadoEn: string;
  sincronizado: boolean;
}

// ========================================================
// HU-44: Solicitud de Apoyo Adicional en Terreno (Cuadrilla)
// ========================================================

export type SolicitarApoyoPayload = NonNullable<
  paths['/api/misiones/{id}/apoyo']['post']['requestBody']
>['content']['application/json'];

export type SolicitarApoyoResponseData =
  paths['/api/misiones/{id}/apoyo']['post']['responses'][201]['content']['application/json']['data'];

export interface SolicitudApoyoCuadrillaForm {
  requiereApoyoAdicional: boolean;
  requiereCuadrillaAdicional: boolean;
  detalleApoyoRequerido: string;
  resumenTecnico: string;
  observaciones: string;
}

export interface SolicitudApoyoLocal extends SolicitudApoyoCuadrillaForm {
  id?: string;
  localId?: string;
  misionId: string;
  evaluador?: EvaluadorReporteTerreno;
  creadoEn: string;
  sincronizado: boolean;
}
