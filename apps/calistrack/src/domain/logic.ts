import { addDays, isoDate, uid } from '@ui';
import type {
  AppData,
  Exercise,
  Fase,
  Plan,
  PlanDay,
  Recuperacao,
  Session,
  SessionExercise,
  SetLog,
} from './types';

export const clone = <T,>(v: T): T => structuredClone(v);

export function activePlan(data: AppData, linhagem: Fase = data.settings.programa): Plan | undefined {
  return data.plans.find((p) => p.linhagem === linhagem && p.status === 'ativo');
}

export function planVersions(data: AppData, linhagem: Fase): Plan[] {
  return data.plans.filter((p) => p.linhagem === linhagem).sort((a, b) => b.versao - a.versao);
}

export const exerciseById = (data: AppData, id: string): Exercise | undefined =>
  data.exercises.find((e) => e.id === id);

export const finishedSessions = (data: AppData) =>
  data.sessions
    .filter((s) => s.status !== 'em_andamento')
    .sort((a, b) => (a.inicio < b.inicio ? 1 : -1));

/** Treino sugerido para hoje. Nunca avança de fase/semana automaticamente. */
export function todaysWorkout(data: AppData): { plan: Plan; day: PlanDay } | null {
  const plan = activePlan(data);
  if (!plan || plan.days.length === 0) return null;
  const days = [...plan.days].sort((a, b) => a.ordem - b.ordem);
  if (plan.fase === 'adaptacao') {
    const day = days.find((d) => d.id === data.settings.semanaAdaptacao) ?? days[0];
    return { plan, day };
  }
  const last = finishedSessions(data).find((s) => s.status === 'concluida' && days.some((d) => d.id === s.dayId));
  if (!last) return { plan, day: days[0] };
  const idx = days.findIndex((d) => d.id === last.dayId);
  return { plan, day: days[(idx + 1) % days.length] };
}

/** Início da semana (segunda-feira) em AAAA-MM-DD. */
export function weekStart(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return isoDate(d);
}

export function sessionsInWeek(data: AppData, date = new Date()) {
  const start = weekStart(date);
  const end = addDays(start, 7);
  return finishedSessions(data).filter((s) => {
    const d = isoDate(new Date(s.inicio));
    return d >= start && d < end;
  });
}

/** Quantas sessões de cada semana da adaptação foram concluídas. */
export function countSessionsForDay(data: AppData, dayId: string) {
  return data.sessions.filter((s) => s.dayId === dayId && s.status === 'concluida').length;
}

export function plannedSessionsBetween(data: AppData, from: string, to: string): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const [y, m, day] = d.split('-').map(Number);
    if (data.settings.diasTreino.includes(new Date(y, m - 1, day).getDay())) n++;
  }
  return n;
}

function makeSets(series: number, unilateral: boolean): SetLog[] {
  const sets: SetLog[] = [];
  let ordem = 1;
  for (let i = 0; i < series; i++) {
    for (const lado of unilateral ? (['dir', 'esq'] as const) : [null]) {
      sets.push({
        id: uid(),
        ordem: ordem++,
        lado,
        reps: null,
        segundos: null,
        cargaKg: null,
        rir: null,
        tecnica: null,
        dor: false,
        status: 'pendente',
      });
    }
  }
  return sets;
}

export function startSession(data: AppData, planId: string, dayId: string, now = new Date()): { data: AppData; sessionId: string } {
  if (data.activeSessionId) return { data, sessionId: data.activeSessionId };
  const plan = data.plans.find((p) => p.id === planId);
  const day = plan?.days.find((d) => d.id === dayId);
  if (!plan || !day) throw new Error('Treino não encontrado');
  const exercises: SessionExercise[] = day.prescriptions.map((pr) => {
    const e = exerciseById(data, pr.exerciseId);
    if (!e) throw new Error(`Exercício ${pr.exerciseId} não encontrado`);
    return {
      exerciseId: e.id,
      nome: e.nome,
      variante: e.variante,
      unidade: e.unidade,
      unilateral: e.unilateral,
      instrucoes: e.instrucoes,
      meta: { series: pr.series, min: pr.min, max: pr.max, descansoS: pr.descansoS },
      sets: makeSets(pr.series, e.unilateral),
      observacoes: '',
    };
  });
  const session: Session = {
    id: uid(),
    planId: plan.id,
    planNome: plan.nome,
    planVersao: plan.versao,
    fase: plan.fase,
    dayId: day.id,
    dayNome: day.nome,
    inicio: now.toISOString(),
    fim: null,
    status: 'em_andamento',
    pausadaEm: null,
    pausadoMs: 0,
    notas: '',
    recuperacao: null,
    interrompida: false,
    exercises,
    currentIdx: 0,
    restEndsAt: null,
  };
  const next = clone(data);
  next.sessions.push(session);
  next.activeSessionId = session.id;
  return { data: next, sessionId: session.id };
}

function withSession(data: AppData, sessionId: string, fn: (s: Session) => void): AppData {
  const next = clone(data);
  const s = next.sessions.find((x) => x.id === sessionId);
  if (!s) throw new Error('Sessão não encontrada');
  if (s.status !== 'em_andamento') throw new Error('Sessão já finalizada');
  fn(s);
  return next;
}

export function updateSession(data: AppData, sessionId: string, patch: Partial<Pick<Session, 'currentIdx' | 'notas' | 'restEndsAt'>>) {
  return withSession(data, sessionId, (s) => Object.assign(s, patch));
}

export function updateObservacoes(data: AppData, sessionId: string, exIdx: number, text: string) {
  return withSession(data, sessionId, (s) => {
    s.exercises[exIdx].observacoes = text;
  });
}

export function updateSet(data: AppData, sessionId: string, exIdx: number, setId: string, patch: Partial<SetLog>) {
  return withSession(data, sessionId, (s) => {
    const set = s.exercises[exIdx]?.sets.find((x) => x.id === setId);
    if (!set) throw new Error('Série não encontrada');
    Object.assign(set, patch);
  });
}

export function validateSet(set: SetLog, unidade: 'reps' | 'segundos'): string | null {
  const v = unidade === 'reps' ? set.reps : set.segundos;
  if (v === null) return unidade === 'reps' ? 'Informe as repetições' : 'Informe os segundos';
  if (v < 0 || !Number.isFinite(v)) return 'Valor não pode ser negativo';
  if (unidade === 'reps' && !Number.isInteger(v)) return 'Repetições devem ser número inteiro';
  if (set.cargaKg !== null && set.cargaKg < 0) return 'Carga não pode ser negativa';
  if (set.rir !== null && (set.rir < 0 || set.rir > 10 || !Number.isInteger(set.rir))) return 'RIR deve ser entre 0 e 10';
  return null;
}

export function completeSet(data: AppData, sessionId: string, exIdx: number, setId: string, now = Date.now()) {
  return withSession(data, sessionId, (s) => {
    const ex = s.exercises[exIdx];
    const set = ex?.sets.find((x) => x.id === setId);
    if (!ex || !set) throw new Error('Série não encontrada');
    const err = validateSet(set, ex.unidade);
    if (err) throw new Error(err);
    set.status = 'feita';
    s.restEndsAt = now + ex.meta.descansoS * 1000;
  });
}

export function skipSet(data: AppData, sessionId: string, exIdx: number, setId: string) {
  return updateSet(data, sessionId, exIdx, setId, { status: 'pulada' });
}

export function reopenSet(data: AppData, sessionId: string, exIdx: number, setId: string) {
  return updateSet(data, sessionId, exIdx, setId, { status: 'pendente' });
}

export function pauseSession(data: AppData, sessionId: string, now = new Date()) {
  return withSession(data, sessionId, (s) => {
    if (!s.pausadaEm) s.pausadaEm = now.toISOString();
  });
}

export function resumeSession(data: AppData, sessionId: string, now = new Date()) {
  return withSession(data, sessionId, (s) => {
    if (s.pausadaEm) {
      s.pausadoMs += now.getTime() - new Date(s.pausadaEm).getTime();
      s.pausadaEm = null;
    }
  });
}

export function elapsedMs(s: Session, now = Date.now()): number {
  const end = s.fim ? new Date(s.fim).getTime() : now;
  const pausedNow = s.pausadaEm ? end - new Date(s.pausadaEm).getTime() : 0;
  return Math.max(0, end - new Date(s.inicio).getTime() - s.pausadoMs - pausedNow);
}

export function finishSession(
  data: AppData,
  sessionId: string,
  opts: { recuperacao: Recuperacao | null; notas: string; interrompida?: boolean },
  now = new Date(),
): AppData {
  let next = data;
  const s0 = data.sessions.find((x) => x.id === sessionId);
  if (s0?.pausadaEm) next = resumeSession(next, sessionId, now);
  next = withSession(next, sessionId, (s) => {
    let allDone = true;
    for (const ex of s.exercises)
      for (const set of ex.sets) {
        if (set.status === 'pendente') set.status = 'pulada';
        if (set.status !== 'feita') allDone = false;
      }
    s.fim = now.toISOString();
    s.recuperacao = opts.recuperacao;
    s.notas = opts.notas;
    s.interrompida = !!opts.interrompida;
    s.restEndsAt = null;
    s.status = allDone && !opts.interrompida ? 'concluida' : 'incompleta';
  });
  next.activeSessionId = null;
  return next;
}

/** Descarta sessão sem nenhuma série registrada (início acidental). */
export function discardSession(data: AppData, sessionId: string): AppData {
  const s = data.sessions.find((x) => x.id === sessionId);
  if (!s) return data;
  if (s.exercises.some((e) => e.sets.some((x) => x.status === 'feita')))
    throw new Error('A sessão já tem séries registradas; finalize-a em vez de descartar.');
  const next = clone(data);
  next.sessions = next.sessions.filter((x) => x.id !== sessionId);
  if (next.activeSessionId === sessionId) next.activeSessionId = null;
  return next;
}

/** Última execução de um exercício (mesma variante) antes de uma sessão. */
export function lastExecution(data: AppData, exerciseId: string, excludeSessionId?: string) {
  for (const s of finishedSessions(data)) {
    if (s.id === excludeSessionId) continue;
    const ex = s.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex && ex.sets.some((x) => x.status === 'feita')) return { session: s, exercise: ex };
  }
  return null;
}

/** Salva alteração de plano como NOVA versão. Versões antigas ficam arquivadas, nunca apagadas. */
export function savePlanVersion(data: AppData, linhagem: Fase, days: PlanDay[], nota: string, now = new Date()): AppData {
  const current = activePlan(data, linhagem);
  if (!current) throw new Error('Plano ativo não encontrado');
  for (const d of days)
    for (const p of d.prescriptions) {
      if (!exerciseById(data, p.exerciseId)) throw new Error('Exercício inválido no plano');
      if (p.series < 1 || p.min < 0 || p.max < p.min || p.descansoS < 0)
        throw new Error(`Valores inválidos em ${d.nome}: séries ≥ 1, mínimo ≤ máximo, sem negativos`);
    }
  const next = clone(data);
  const maxVersao = Math.max(...next.plans.filter((p) => p.linhagem === linhagem).map((p) => p.versao));
  for (const p of next.plans) if (p.linhagem === linhagem) p.status = 'arquivado';
  next.plans.push({
    ...clone(current),
    id: uid(),
    versao: maxVersao + 1,
    status: 'ativo',
    criadoEm: now.toISOString(),
    nota,
    days: clone(days),
  });
  return next;
}

export function setProgram(data: AppData, programa: Fase, semanaAdaptacao?: string): AppData {
  const next = clone(data);
  next.settings.programa = programa;
  if (semanaAdaptacao) next.settings.semanaAdaptacao = semanaAdaptacao;
  return next;
}

export function setValue(set: SetLog, unidade: 'reps' | 'segundos') {
  return unidade === 'reps' ? set.reps : set.segundos;
}

export const ladoLabel = (l: SetLog['lado']) => (l === 'dir' ? 'dir.' : l === 'esq' ? 'esq.' : '');

export function metaLabel(meta: { series: number; min: number; max: number }, unidade: 'reps' | 'segundos', unilateral: boolean) {
  const r = meta.min === meta.max ? `${meta.min}` : `${meta.min}–${meta.max}`;
  return `${meta.series}×${r}${unidade === 'segundos' ? 's' : ''}${unilateral ? ' por lado' : ''}`;
}

/** Aceita dados da v1.1 (schema 1) e migra para a v1.2 sem perder histórico. */
export function migrate(raw: unknown): AppData {
  const d = raw as Omit<AppData, 'schema'> & { schema: number };
  if (!d || (d.schema !== 1 && d.schema !== 2) || !Array.isArray(d.sessions)) throw new Error('Arquivo inválido');
  if (d.schema === 1) {
    const legacy = d.measurements ?? [];
    d.weighIns = legacy.filter((m) => m.pesoKg !== null).map((m) => ({ id: `w-${m.id}`, data: m.data, pesoKg: m.pesoKg! }));
    d.measurements = legacy.map((m) => ({ ...m, pesoKg: null }));
    d.checkins = [];
    d.photos = [];
    d.settings.pesoInicialKg ??= null;
    d.settings.frequenciaSemanal ??= d.settings.diasTreino.length || 3;
    d.schema = 2;
  }
  return d as AppData;
}
