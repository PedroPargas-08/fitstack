import { describe, expect, it } from 'vitest';
import { seedData } from './seed';
import {
  activePlan,
  completeSet,
  discardSession,
  finishSession,
  pauseSession,
  resumeSession,
  elapsedMs,
  savePlanVersion,
  startSession,
  todaysWorkout,
  updateSet,
  setProgram,
  clone,
} from './logic';
import { suggestProgression } from './progression';
import { buildReport, exerciseLine } from './report';
import type { AppData, Recuperacao } from './types';

const T0 = new Date('2026-12-01T10:00:00');

/** Executa uma sessão completa preenchendo todas as séries com o mesmo valor. */
function runSession(
  data: AppData,
  dayId: string,
  opts: { value?: (min: number, max: number) => number; rir?: number; dor?: boolean; skipLast?: boolean; recuperacao?: Recuperacao; at?: Date } = {},
): AppData {
  const plan = activePlan(data)!;
  const at = opts.at ?? T0;
  let { data: d, sessionId } = startSession(data, plan.id, dayId, at);
  const s = d.sessions.find((x) => x.id === sessionId)!;
  s.exercises.forEach((ex, i) => {
    ex.sets.forEach((set, j) => {
      const last = opts.skipLast && i === s.exercises.length - 1 && j === ex.sets.length - 1;
      if (last) return;
      const v = opts.value ? opts.value(ex.meta.min, ex.meta.max) : ex.meta.max;
      d = updateSet(d, sessionId, i, set.id, {
        [ex.unidade === 'reps' ? 'reps' : 'segundos']: v,
        rir: opts.rir ?? 3,
        tecnica: 'boa',
        dor: !!opts.dor,
      });
      d = completeSet(d, sessionId, i, set.id, at.getTime());
    });
  });
  return finishSession(d, sessionId, { recuperacao: opts.recuperacao ?? 'boa', notas: '' }, new Date(at.getTime() + 40 * 60000));
}

describe('seed', () => {
  it('pré-cadastra adaptação com metas por semana e Full Body A/B/C', () => {
    const d = seedData();
    const adapt = activePlan(d, 'adaptacao')!;
    expect(adapt.days.map((x) => x.nome)).toEqual([
      'Adaptação — Semana 1',
      'Adaptação — Semana 2',
      'Adaptação — Semana 3',
    ]);
    const flexS1 = adapt.days[0].prescriptions.find((p) => p.exerciseId === 'flexao-inclinada')!;
    const flexS3 = adapt.days[2].prescriptions.find((p) => p.exerciseId === 'flexao-inclinada')!;
    expect([flexS1.series, flexS1.min]).toEqual([2, 6]);
    expect([flexS3.series, flexS3.min]).toEqual([3, 10]);
    const fb = activePlan(d, 'fullbody')!;
    expect(fb.days.map((x) => x.nome)).toEqual(['Treino A', 'Treino B', 'Treino C']);
    expect(fb.days.every((day) => day.prescriptions.length === 7)).toBe(true);
  });
});

describe('sessão', () => {
  it('cria séries por lado para exercícios unilaterais', () => {
    let d = setProgram(seedData(), 'fullbody');
    const { data, sessionId } = startSession(d, activePlan(d)!.id, 'fb-b', T0);
    const s = data.sessions.find((x) => x.id === sessionId)!;
    const afundo = s.exercises.find((e) => e.exerciseId === 'afundo')!;
    expect(afundo.sets).toHaveLength(6);
    expect(afundo.sets.map((x) => x.lado)).toEqual(['dir', 'esq', 'dir', 'esq', 'dir', 'esq']);
  });

  it('não cria sessão duplicada enquanto há uma ativa', () => {
    const d0 = seedData();
    const plan = activePlan(d0)!;
    const a = startSession(d0, plan.id, 'adapt-s1', T0);
    const b = startSession(a.data, plan.id, 'adapt-s1', T0);
    expect(b.sessionId).toBe(a.sessionId);
    expect(b.data.sessions).toHaveLength(1);
  });

  it('rejeita valores negativos e série sem valor', () => {
    const d0 = seedData();
    const { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    const set = data.sessions[0].exercises[0].sets[0];
    expect(() => completeSet(data, sessionId, 0, set.id)).toThrow(/repetições/);
    const neg = updateSet(data, sessionId, 0, set.id, { reps: -2 });
    expect(() => completeSet(neg, sessionId, 0, set.id)).toThrow(/negativo/);
  });

  it('séries pendentes viram puladas e a sessão fica incompleta', () => {
    const d = runSession(seedData(), 'adapt-s1', { skipLast: true });
    const s = d.sessions[0];
    expect(s.status).toBe('incompleta');
    expect(s.exercises.at(-1)!.sets.at(-1)!.status).toBe('pulada');
    expect(d.activeSessionId).toBeNull();
  });

  it('sessão completa fica concluída; interrompida fica incompleta', () => {
    expect(runSession(seedData(), 'adapt-s1').sessions[0].status).toBe('concluida');
    const d0 = seedData();
    const { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    const f = finishSession(data, sessionId, { recuperacao: null, notas: 'tontura', interrompida: true });
    expect(f.sessions[0].status).toBe('incompleta');
    expect(f.sessions[0].interrompida).toBe(true);
  });

  it('pausa e retomada descontam o tempo pausado', () => {
    const d0 = seedData();
    let { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    data = pauseSession(data, sessionId, new Date(T0.getTime() + 5 * 60000));
    data = resumeSession(data, sessionId, new Date(T0.getTime() + 15 * 60000));
    const s = data.sessions[0];
    expect(elapsedMs(s, T0.getTime() + 20 * 60000)).toBe(10 * 60000);
  });

  it('sessão salva sobrevive a serialização (fechar e reabrir o app)', () => {
    const d0 = seedData();
    let { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    const set = data.sessions[0].exercises[0].sets[0];
    data = updateSet(data, sessionId, 0, set.id, { reps: 6, rir: 3 });
    data = completeSet(data, sessionId, 0, set.id);
    const reopened = JSON.parse(JSON.stringify(data)) as AppData;
    expect(reopened.activeSessionId).toBe(sessionId);
    expect(reopened.sessions[0].exercises[0].sets[0]).toMatchObject({ reps: 6, status: 'feita' });
  });

  it('não descarta sessão com séries registradas', () => {
    const d0 = seedData();
    let { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    expect(discardSession(data, sessionId).sessions).toHaveLength(0);
    const set = data.sessions[0].exercises[0].sets[0];
    data = completeSet(updateSet(data, sessionId, 0, set.id, { reps: 6 }), sessionId, 0, set.id);
    expect(() => discardSession(data, sessionId)).toThrow();
  });
});

describe('versionamento de plano', () => {
  it('edição cria nova versão e preserva histórico/snapshot', () => {
    let d = runSession(seedData(), 'adapt-s1');
    const before = clone(d.sessions[0]);
    const plan = activePlan(d)!;
    const days = clone(plan.days);
    days[0].prescriptions[0].min = 8;
    days[0].prescriptions[0].max = 8;
    d = savePlanVersion(d, 'adaptacao', days, 'ajuste flexão');
    const versions = d.plans.filter((p) => p.linhagem === 'adaptacao');
    expect(versions).toHaveLength(2);
    expect(versions.filter((p) => p.status === 'ativo')).toHaveLength(1);
    expect(activePlan(d)!.versao).toBe(2);
    expect(d.sessions[0]).toEqual(before);
    expect(d.sessions[0].exercises[0].meta.min).toBe(6);
  });

  it('rejeita prescrição inválida', () => {
    const d = seedData();
    const days = clone(activePlan(d)!.days);
    days[0].prescriptions[0].max = 1;
    expect(() => savePlanVersion(d, 'adaptacao', days, '')).toThrow();
  });
});

describe('treino do dia', () => {
  it('não avança de semana sozinho na adaptação', () => {
    let d = seedData();
    for (let i = 0; i < 5; i++) d = runSession(d, 'adapt-s1');
    expect(todaysWorkout(d)!.day.id).toBe('adapt-s1');
  });
  it('alterna A → B → C no Full Body', () => {
    let d = setProgram(seedData(), 'fullbody');
    expect(todaysWorkout(d)!.day.id).toBe('fb-a');
    d = runSession(d, 'fb-a');
    expect(todaysWorkout(d)!.day.id).toBe('fb-b');
  });
});

describe('progressão', () => {
  const fb = () => setProgram(seedData(), 'fullbody');
  const hasUp = (d: AppData, ex: string) =>
    suggestProgression(d, activePlan(d)!).some((s) => s.kind === 'aumentar' && s.exerciseId === ex && s.dayId === 'fb-a');

  it('sugere aumento após 2 sessões no teto com RIR 1–2', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { rir: 2 });
    expect(hasUp(d, 'flexao')).toBe(false);
    d = runSession(d, 'fb-a', { rir: 2 });
    expect(hasUp(d, 'flexao')).toBe(true);
  });

  it('dor bloqueia aumento e gera atenção', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { rir: 2 });
    d = runSession(d, 'fb-a', { rir: 2, dor: true });
    const sug = suggestProgression(d, activePlan(d)!);
    expect(sug.some((s) => s.kind === 'aumentar')).toBe(false);
    expect(sug.some((s) => s.kind === 'atencao' && s.exerciseId === 'flexao')).toBe(true);
  });

  it('baixa recuperação não aciona aumento', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { rir: 2 });
    d = runSession(d, 'fb-a', { rir: 2, recuperacao: 'ruim' });
    expect(hasUp(d, 'flexao')).toBe(false);
  });

  it('sessão incompleta não conta como comparável', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { rir: 2 });
    d = runSession(d, 'fb-a', { rir: 2, skipLast: true });
    expect(hasUp(d, 'flexao')).toBe(false);
  });

  it('RIR 3 (fácil demais, fora de 1–2) não aciona aumento', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { rir: 3 });
    d = runSession(d, 'fb-a', { rir: 3 });
    expect(hasUp(d, 'flexao')).toBe(false);
  });

  it('sugere redução abaixo do mínimo repetidamente', () => {
    let d = fb();
    d = runSession(d, 'fb-a', { value: (min) => min - 2, rir: 0 });
    d = runSession(d, 'fb-a', { value: (min) => min - 2, rir: 0 });
    const sug = suggestProgression(d, activePlan(d)!);
    expect(sug.some((s) => s.kind === 'reduzir' && s.exerciseId === 'flexao')).toBe(true);
  });

  it('na adaptação nunca sugere aumento', () => {
    let d = seedData();
    d = runSession(d, 'adapt-s1', { rir: 2 });
    d = runSession(d, 'adapt-s1', { rir: 2 });
    expect(suggestProgression(d, activePlan(d)!).some((s) => s.kind === 'aumentar')).toBe(false);
  });
});

describe('relatório', () => {
  it('é fiel às séries realizadas e marca ausências', () => {
    let d = runSession(seedData(), 'adapt-s1', { skipLast: true });
    const { markdown, json } = buildReport(d, '2026-11-30', '2026-12-06');
    expect(markdown).toContain('Flexão — inclinada (mãos elevadas) | meta 2×6 | 2 séries | 6, 6 reps | RIR 3, 3 | sem dor');
    expect(markdown).toContain('1 pulada');
    expect(markdown).toContain('Peso corporal não registrado');
    const j = json as { sessoesIncompletas: number; sessoesPrevistas: number };
    expect(j.sessoesIncompletas).toBe(1);
    expect(j.sessoesPrevistas).toBe(3);
  });

  it('linha de exercício com RIR ausente usa "?"', () => {
    const d0 = seedData();
    let { data, sessionId } = startSession(d0, activePlan(d0)!.id, 'adapt-s1', T0);
    const set = data.sessions[0].exercises[0].sets[0];
    data = completeSet(updateSet(data, sessionId, 0, set.id, { reps: 10 }), sessionId, 0, set.id);
    expect(exerciseLine(data.sessions[0].exercises[0])).toContain('RIR ?');
  });
});
