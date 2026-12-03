import { addDays, fmtDate, isoDate, uid } from '@ui';
import { clone, plannedSessionsBetween, weekStart } from './logic';
import type { AppData, Measurement, PhotoAngle, Session, WeeklyCheckin } from './types';

/* Evolução semanal (v1.2). Sem IA; nada é estimado a partir de peso ou fotos. */

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
export const weekEnd = (ws: string) => addDays(ws, 6);
export const weekLabel = (ws: string) => `${fmtDate(ws)} a ${fmtDate(weekEnd(ws))}`;

function check(v: number | null, min: number, max: number, nome: string) {
  if (v !== null && (Number.isNaN(v) || v < min || v > max)) throw new Error(`${nome}: use um valor entre ${min} e ${max}`);
}

export function emptyCheckin(ws: string): WeeklyCheckin {
  return { weekStart: ws, sonoHoras: null, sonoQualidade: null, energia: null, recuperacao: null, dorNivel: null, dorLocal: '', dorObs: '', tontura: false, dificuldades: '', notas: '', atualizadoEm: '' };
}

/** Uma ficha por semana: salvar de novo substitui (sem duplicar). */
export function saveCheckin(data: AppData, c: WeeklyCheckin, now = new Date()): AppData {
  if (weekStart(new Date(`${c.weekStart}T12:00:00`)) !== c.weekStart) throw new Error('Semana inválida');
  check(c.sonoHoras, 0, 16, 'Sono');
  check(c.sonoQualidade, 1, 5, 'Qualidade do sono');
  check(c.energia, 1, 5, 'Energia');
  check(c.recuperacao, 1, 5, 'Recuperação');
  check(c.dorNivel, 0, 10, 'Dor');
  const next = clone(data);
  const row = { ...c, atualizadoEm: now.toISOString() };
  const i = next.checkins.findIndex((x) => x.weekStart === c.weekStart);
  if (i >= 0) next.checkins[i] = row;
  else next.checkins.push(row);
  return next;
}

export function addWeighIn(data: AppData, dia: string, pesoKg: number | null): AppData {
  if (pesoKg === null || pesoKg < 25 || pesoKg > 300) throw new Error('Peso entre 25 e 300 kg');
  if (dia > isoDate()) throw new Error('Data no futuro');
  const next = clone(data);
  next.weighIns.push({ id: uid(), data: dia, pesoKg: round1(pesoKg) });
  return next;
}

export function addMeasurement(data: AppData, m: Omit<Measurement, 'id' | 'pesoKg'>): AppData {
  const vals = [m.peitoralCm, m.cinturaCm, m.bracoCm, m.coxaCm];
  if (vals.every((v) => v === null || v === undefined)) throw new Error('Informe ao menos uma medida');
  for (const v of vals) if (v !== null && v !== undefined && (v < 10 || v > 250)) throw new Error('Medidas entre 10 e 250 cm');
  const next = clone(data);
  next.measurements.push({ ...m, id: uid(), pesoKg: null });
  return next;
}

export function addPhotoMeta(data: AppData, id: string, dia: string, angulo: PhotoAngle): AppData {
  const next = clone(data);
  next.photos.push({ id, data: dia, angulo });
  return next;
}

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;
const sessionDay = (s: Session) => isoDate(new Date(s.inicio));

export interface ExerciseWeek {
  nome: string;
  variante: string;
  unidade: 'reps' | 'segundos';
  series: number;
  total: number;
  cargaMaxKg: number | null;
  rirMedio: number | null;
  comDor: number;
}

/** Indicadores automáticos da semana. Dados ausentes ficam null, nunca zero. */
export function weekSummary(data: AppData, ws: string) {
  const we = weekEnd(ws);
  const sessions = data.sessions.filter((s) => s.status !== 'em_andamento' && inRange(sessionDay(s), ws, we));
  const pesos = data.weighIns.filter((w) => inRange(w.data, ws, we)).map((w) => w.pesoKg);
  const ex = new Map<string, ExerciseWeek & { rirs: number[] }>();
  let series = 0;
  let reps = 0;
  let segundos = 0;
  for (const s of sessions)
    for (const e of s.exercises) {
      // Variantes diferentes nunca são somadas como se fossem o mesmo exercício.
      const key = `${e.exerciseId}|${e.variante}`;
      const row = ex.get(key) ?? { nome: e.nome, variante: e.variante, unidade: e.unidade, series: 0, total: 0, cargaMaxKg: null, rirMedio: null, comDor: 0, rirs: [] };
      for (const set of e.sets.filter((x) => x.status === 'feita')) {
        row.series++;
        series++;
        const v = e.unidade === 'reps' ? set.reps : set.segundos;
        if (v !== null) {
          row.total += v;
          if (e.unidade === 'reps') reps += v;
          else segundos += v;
        }
        if (set.cargaKg !== null) row.cargaMaxKg = Math.max(row.cargaMaxKg ?? 0, set.cargaKg);
        if (set.rir !== null) row.rirs.push(set.rir);
        if (set.dor) row.comDor++;
      }
      ex.set(key, row);
    }
  const exercicios: ExerciseWeek[] = [...ex.values()].filter((r) => r.series > 0).map(({ rirs, ...r }) => ({ ...r, rirMedio: avg(rirs) }));
  const checkin = data.checkins.find((c) => c.weekStart === ws) ?? null;
  const medidas = data.measurements.filter((m) => inRange(m.data, ws, we));
  const fotos = data.photos.filter((p) => inRange(p.data, ws, we));
  const ausentes: string[] = [];
  if (!pesos.length) ausentes.push('Sem pesagens nesta semana.');
  if (!checkin) ausentes.push('Ficha semanal não preenchida.');
  else {
    if (checkin.sonoHoras === null) ausentes.push('Horas de sono não informadas.');
    if (checkin.energia === null) ausentes.push('Energia não informada.');
    if (checkin.recuperacao === null) ausentes.push('Recuperação não informada.');
  }
  if (!sessions.length) ausentes.push('Nenhum treino registrado.');
  const alerta = !!checkin && (checkin.tontura || (checkin.dorNivel ?? 0) >= 7);
  return {
    weekStart: ws,
    weekEnd: we,
    pesoMedioKg: avg(pesos),
    pesagens: pesos.length,
    previstas: Math.min(plannedSessionsBetween(data, ws, we), data.settings.frequenciaSemanal || 99),
    concluidas: sessions.filter((s) => s.status === 'concluida').length,
    incompletas: sessions.filter((s) => s.status === 'incompleta').length,
    series,
    reps,
    segundos,
    exercicios,
    checkin,
    medidas,
    fotos: fotos.length,
    ausentes,
    alerta,
  };
}
export type WeekSummary = ReturnType<typeof weekSummary>;

/** Semanas (segunda-feira) que intersectam o período, em ordem. */
export function weeksBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let w = weekStart(new Date(`${from}T12:00:00`)); w <= to; w = addDays(w, 7)) out.push(w);
  return out;
}

export function compareWeeks(a: WeekSummary, b: WeekSummary) {
  const diff = (x: number | null, y: number | null) => (x === null || y === null ? null : round1(y - x));
  return {
    pesoKg: diff(a.pesoMedioKg, b.pesoMedioKg),
    concluidas: b.concluidas - a.concluidas,
    series: b.series - a.series,
    energia: diff(a.checkin?.energia ?? null, b.checkin?.energia ?? null),
    sonoHoras: diff(a.checkin?.sonoHoras ?? null, b.checkin?.sonoHoras ?? null),
    recuperacao: diff(a.checkin?.recuperacao ?? null, b.checkin?.recuperacao ?? null),
  };
}

const v = (x: number | null | undefined, unit = '') => (x === null || x === undefined ? 'não informado' : `${String(x).replace('.', ',')}${unit}`);
const sign = (x: number | null, unit = '') => (x === null ? 'sem dados' : `${x > 0 ? '+' : ''}${String(x).replace('.', ',')}${unit}`);

/** Relatório semanal para análise manual (ChatGPT etc.). Fotos nunca entram. */
export function weeklyReport(data: AppData, from: string, to: string) {
  const weeks = weeksBetween(from, to).map((w) => weekSummary(data, w));
  const md: string[] = [`# CalisTrack — relatório semanal (${fmtDate(from)} a ${fmtDate(to)})`, ''];
  const st = data.settings;
  md.push(`- Perfil: altura ${v(st.alturaCm, ' cm')}, peso inicial ${v(st.pesoInicialKg, ' kg')}, ${st.frequenciaSemanal} treinos/semana, objetivo: ${st.objetivo}`);
  md.push('- Fotos corporais não são incluídas. Nenhum ganho muscular é estimado a partir de peso ou fotos.', '');
  weeks.forEach((w, i) => {
    const prev = i > 0 ? weeks[i - 1] : weekSummary(data, addDays(w.weekStart, -7));
    const cmp = compareWeeks(prev, w);
    md.push(`## Semana ${weekLabel(w.weekStart)}`);
    md.push(`- Peso médio: ${v(w.pesoMedioKg, ' kg')} (${w.pesagens} pesagem(ns)); variação vs. semana anterior: ${sign(cmp.pesoKg, ' kg')}`);
    md.push(`- Treinos: ${w.concluidas} concluídos, ${w.incompletas} incompletos, ${w.previstas} previstos`);
    md.push(`- Volume: ${w.series} séries, ${w.reps} repetições, ${w.segundos} s isométricos`);
    if (w.checkin) {
      const c = w.checkin;
      md.push(`- Sono: ${v(c.sonoHoras, ' h')} por noite, qualidade ${v(c.sonoQualidade)}/5`);
      md.push(`- Energia ${v(c.energia)}/5 · Recuperação ${v(c.recuperacao)}/5`);
      md.push(`- Dor: ${c.dorNivel === null ? 'não informada' : `${c.dorNivel}/10`}${c.dorLocal ? ` (${c.dorLocal})` : ''}${c.dorObs ? ` — ${c.dorObs}` : ''}${c.tontura ? ' · relatou tontura' : ''}`);
      if (c.dificuldades) md.push(`- Dificuldades: ${c.dificuldades}`);
      if (c.notas) md.push(`- Notas: ${c.notas}`);
    }
    for (const m of w.medidas)
      md.push(`- Medidas (${fmtDate(m.data)}): peitoral ${v(m.peitoralCm, ' cm')}, cintura ${v(m.cinturaCm, ' cm')}, braço ${v(m.bracoCm, ' cm')}, coxa ${v(m.coxaCm, ' cm')}`);
    if (w.exercicios.length) {
      md.push('', '### Exercícios');
      for (const e of w.exercicios)
        md.push(`- ${e.nome} (${e.variante}) | ${e.series} séries | ${e.total} ${e.unidade === 'reps' ? 'reps' : 's'} | carga máx. ${e.cargaMaxKg === null ? 'sem carga' : `${String(e.cargaMaxKg).replace('.', ',')} kg`} | RIR médio ${v(e.rirMedio)}${e.comDor ? ` | dor em ${e.comDor} série(s)` : ''}`);
    }
    if (w.alerta) md.push('', '> Dor intensa ou tontura registrada: interromper treinos e procurar avaliação profissional; não progredir.');
    md.push('', `Dados ausentes: ${w.ausentes.length ? w.ausentes.join(' ') : 'nenhum.'}`, '');
  });
  const json = {
    app: 'CalisTrack',
    tipo: 'relatorio-semanal',
    periodo: { de: from, ate: to },
    perfil: { alturaCm: st.alturaCm, pesoInicialKg: st.pesoInicialKg, frequenciaSemanal: st.frequenciaSemanal, objetivo: st.objetivo },
    semanas: weeks.map(({ fotos, ...w }) => ({ ...w, fotosRegistradas: fotos })),
  };
  const esc = (x: unknown) => {
    const s = x === null || x === undefined ? '' : String(x);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ['semana', 'peso_medio_kg', 'pesagens', 'treinos_previstos', 'concluidos', 'incompletos', 'series', 'reps', 'segundos', 'sono_h', 'sono_qualidade', 'energia', 'recuperacao', 'dor', 'dor_local', 'tontura'];
  const rows = weeks.map((w) => [w.weekStart, w.pesoMedioKg, w.pesagens, w.previstas, w.concluidas, w.incompletas, w.series, w.reps, w.segundos, w.checkin?.sonoHoras, w.checkin?.sonoQualidade, w.checkin?.energia, w.checkin?.recuperacao, w.checkin?.dorNivel, w.checkin?.dorLocal, w.checkin ? (w.checkin.tontura ? 'sim' : 'não') : '']);
  const csv = [head, ...rows].map((r) => r.map(esc).join(',')).join('\n');
  return { markdown: md.join('\n'), json, csv, weeks };
}
