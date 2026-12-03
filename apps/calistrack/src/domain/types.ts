export type Unidade = 'reps' | 'segundos';
export type Fase = 'adaptacao' | 'fullbody';

export interface Exercise {
  id: string;
  nome: string;
  grupo: string;
  variante: string;
  unidade: Unidade;
  unilateral: boolean;
  instrucoes: string;
}

export interface Prescription {
  id: string;
  exerciseId: string;
  series: number;
  min: number;
  max: number;
  descansoS: number;
}

export interface PlanDay {
  /** Estável entre versões do plano. */
  id: string;
  nome: string;
  ordem: number;
  prescriptions: Prescription[];
}

export interface Plan {
  /** Único por versão. */
  id: string;
  /** Identifica o programa através das versões (adaptacao | fullbody | outro). */
  linhagem: Fase;
  nome: string;
  versao: number;
  fase: Fase;
  status: 'ativo' | 'arquivado';
  criadoEm: string;
  nota: string;
  days: PlanDay[];
}

export type SetStatus = 'pendente' | 'feita' | 'pulada';

export interface SetLog {
  id: string;
  ordem: number;
  lado: 'esq' | 'dir' | null;
  reps: number | null;
  segundos: number | null;
  cargaKg: number | null;
  rir: number | null;
  tecnica: 'boa' | 'ajustar' | null;
  dor: boolean;
  status: SetStatus;
}

export interface Meta {
  series: number;
  min: number;
  max: number;
  descansoS: number;
}

/** Snapshot do exercício e da meta no momento da sessão (preserva histórico). */
export interface SessionExercise {
  exerciseId: string;
  nome: string;
  variante: string;
  unidade: Unidade;
  unilateral: boolean;
  instrucoes: string;
  meta: Meta;
  sets: SetLog[];
  observacoes: string;
}

export type Recuperacao = 'boa' | 'regular' | 'ruim';

export interface Session {
  id: string;
  planId: string;
  planNome: string;
  planVersao: number;
  fase: Fase;
  dayId: string;
  dayNome: string;
  inicio: string;
  fim: string | null;
  status: 'em_andamento' | 'concluida' | 'incompleta';
  pausadaEm: string | null;
  pausadoMs: number;
  notas: string;
  recuperacao: Recuperacao | null;
  interrompida: boolean;
  exercises: SessionExercise[];
  currentIdx: number;
  restEndsAt: number | null;
}

/** Medidas opcionais (preferencialmente mensais). pesoKg é legado da v1.1. */
export interface Measurement {
  id: string;
  data: string;
  pesoKg: number | null;
  peitoralCm?: number | null;
  cinturaCm: number | null;
  bracoCm: number | null;
  coxaCm?: number | null;
  notas: string;
}

export interface WeighIn {
  id: string;
  data: string;
  pesoKg: number;
}

/** Ficha semanal: uma por semana (segunda-feira como início). Escalas 1–5; dor 0–10. */
export interface WeeklyCheckin {
  weekStart: string;
  sonoHoras: number | null;
  sonoQualidade: number | null;
  energia: number | null;
  recuperacao: number | null;
  dorNivel: number | null;
  dorLocal: string;
  dorObs: string;
  tontura: boolean;
  dificuldades: string;
  notas: string;
  atualizadoEm: string;
}

export type PhotoAngle = 'frente' | 'costas' | 'perfil';

/** Metadados; a imagem fica só no IndexedDB do aparelho e nunca é exportada nem enviada. */
export interface ProgressPhoto {
  id: string;
  data: string;
  angulo: PhotoAngle;
}

export interface Settings {
  /** 0 = domingo … 6 = sábado */
  diasTreino: number[];
  programa: Fase;
  /** dayId da semana de adaptação atual */
  semanaAdaptacao: string;
  alturaCm: number | null;
  pesoInicialKg: number | null;
  frequenciaSemanal: number;
  objetivo: string;
}

export interface AppData {
  schema: 2;
  exercises: Exercise[];
  plans: Plan[];
  sessions: Session[];
  measurements: Measurement[];
  weighIns: WeighIn[];
  checkins: WeeklyCheckin[];
  photos: ProgressPhoto[];
  settings: Settings;
  activeSessionId: string | null;
}
