import { exerciseById, finishedSessions, setValue } from './logic';
import type { AppData, Plan, Prescription, Session, SessionExercise } from './types';

export type SuggestionKind = 'aumentar' | 'reduzir' | 'atencao';

export interface Suggestion {
  kind: SuggestionKind;
  dayId: string;
  dayNome: string;
  prescriptionId: string;
  exerciseId: string;
  exerciseNome: string;
  motivo: string;
  acao: string;
}

/**
 * Motor de progressão — apenas SUGERE; nunca altera o plano.
 * Regras (especificação §03):
 *  - Comparáveis: sessões CONCLUÍDAS (não incompletas/interrompidas) com o mesmo exercício/variante e a mesma meta.
 *  - Aumentar: teto atingido em todas as séries, técnica adequada, RIR 1–2, sem dor e recuperação não ruim,
 *    em duas sessões comparáveis seguidas. Na adaptação não sugere aumento (preservar RIR ≈ 3).
 *  - Reduzir: abaixo do mínimo nas duas últimas comparáveis.
 *  - Adaptação: RIR ≤ 1 na última comparável → reduzir intensidade.
 *  - Dor registrada → atenção, bloqueia aumento.
 */
export function suggestProgression(data: AppData, plan: Plan): Suggestion[] {
  const out: Suggestion[] = [];
  const sessions = finishedSessions(data);
  for (const day of plan.days) {
    for (const pr of day.prescriptions) {
      const ex = exerciseById(data, pr.exerciseId);
      if (!ex) continue;
      const base = {
        dayId: day.id,
        dayNome: day.nome,
        prescriptionId: pr.id,
        exerciseId: ex.id,
        exerciseNome: `${ex.nome} (${ex.variante})`,
      };
      const comparable = comparableEntries(sessions, pr, 2);
      const recentPain = sessions
        .slice(0, 6)
        .some((s) => s.exercises.some((e) => e.exerciseId === pr.exerciseId && e.sets.some((x) => x.status === 'feita' && x.dor)));
      if (recentPain) {
        out.push({
          ...base,
          kind: 'atencao',
          motivo: 'Dor registrada recentemente neste exercício.',
          acao: 'Não progredir. Reveja técnica, amplitude ou variante; se a dor persistir, procure um profissional.',
        });
        continue;
      }
      if (comparable.length < 2) {
        if (plan.fase === 'adaptacao' && comparable.length === 1 && lowRir(comparable[0].ex)) {
          out.push({
            ...base,
            kind: 'reduzir',
            motivo: 'RIR 0–1 registrado na adaptação.',
            acao: 'Mantenha cerca de 3 repetições em reserva: use variante mais fácil ou menos repetições.',
          });
        }
        continue;
      }
      const [a, b] = comparable;
      if (plan.fase === 'adaptacao') {
        if (lowRir(a.ex)) {
          out.push({
            ...base,
            kind: 'reduzir',
            motivo: 'RIR 0–1 registrado na adaptação.',
            acao: 'Mantenha cerca de 3 repetições em reserva: use variante mais fácil ou menos repetições.',
          });
        } else if (belowMin(a.ex, pr) && belowMin(b.ex, pr)) {
          out.push({ ...base, kind: 'reduzir', motivo: 'Abaixo da meta mínima em 2 sessões seguidas.', acao: 'Reduza a meta desta semana ou use variante mais fácil.' });
        }
        continue;
      }
      if (hitTop(a, pr) && hitTop(b, pr)) {
        out.push({
          ...base,
          kind: 'aumentar',
          motivo: `Teto de ${pr.max} atingido em todas as séries, RIR 1–2 e técnica adequada em 2 sessões.`,
          acao: 'Aumente pouco a carga (ex.: +1 a 2 kg na mochila) ou passe para uma variante mais difícil.',
        });
      } else if (belowMin(a.ex, pr) && belowMin(b.ex, pr)) {
        out.push({
          ...base,
          kind: 'reduzir',
          motivo: `Abaixo do mínimo (${pr.min}) em 2 sessões seguidas.`,
          acao: 'Reduza carga, meta ou use uma variante mais fácil.',
        });
      }
    }
  }
  return out;
}

interface Entry {
  s: Session;
  ex: SessionExercise;
}

function comparableEntries(sessions: Session[], pr: Prescription, n: number): Entry[] {
  const out: Entry[] = [];
  for (const s of sessions) {
    if (s.status !== 'concluida' || s.interrompida) continue;
    const ex = s.exercises.find(
      (e) =>
        e.exerciseId === pr.exerciseId &&
        e.meta.series === pr.series &&
        e.meta.min === pr.min &&
        e.meta.max === pr.max,
    );
    if (ex) out.push({ s, ex });
    if (out.length >= n) break;
  }
  return out;
}

function hitTop({ s, ex }: Entry, pr: Prescription): boolean {
  if (s.recuperacao === 'ruim') return false;
  const done = ex.sets.filter((x) => x.status === 'feita');
  if (done.length !== ex.sets.length || done.length === 0) return false;
  return done.every((x) => {
    const v = setValue(x, ex.unidade);
    return v !== null && v >= pr.max && x.tecnica !== 'ajustar' && !x.dor && x.rir !== null && x.rir >= 1 && x.rir <= 2;
  });
}

function belowMin(ex: SessionExercise, pr: Prescription): boolean {
  const done = ex.sets.filter((x) => x.status === 'feita');
  return done.some((x) => {
    const v = setValue(x, ex.unidade);
    return v !== null && v < pr.min;
  });
}

function lowRir(ex: SessionExercise): boolean {
  return ex.sets.some((x) => x.status === 'feita' && x.rir !== null && x.rir <= 1);
}
