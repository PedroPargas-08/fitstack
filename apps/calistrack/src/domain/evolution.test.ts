import { describe, expect, it } from 'vitest';
import { addMeasurement, addWeighIn, emptyCheckin, saveCheckin, weekSummary, weeklyReport } from './evolution';
import { migrate, startSession, completeSet, updateSet, finishSession } from './logic';
import { seedData } from './seed';
import type { AppData } from './types';

const WS = '2026-11-30'; // segunda-feira

describe('evolução semanal', () => {
  it('perfil inicial da v1.2', () => {
    const s = seedData().settings;
    expect([s.alturaCm, s.pesoInicialKg, s.frequenciaSemanal, s.objetivo]).toEqual([175, 56, 3, 'Desenvolvimento muscular']);
  });
  it('uma ficha por semana: salvar de novo substitui', () => {
    let d = saveCheckin(seedData(), { ...emptyCheckin(WS), energia: 3 });
    d = saveCheckin(d, { ...emptyCheckin(WS), energia: 4, sonoHoras: 7.5 });
    expect(d.checkins).toHaveLength(1);
    expect(d.checkins[0].energia).toBe(4);
    expect(() => saveCheckin(d, { ...emptyCheckin('2026-12-01') })).toThrow(); // não é segunda
    expect(() => saveCheckin(d, { ...emptyCheckin(WS), energia: 6 })).toThrow();
  });
  it('média de peso só com pesagens existentes; ausentes não viram zero', () => {
    let d = seedData();
    expect(weekSummary(d, WS).pesoMedioKg).toBeNull();
    d = addWeighIn(d, '2026-11-30', 56);
    d = addWeighIn(d, '2026-12-02', 56.5);
    const w = weekSummary(d, WS);
    expect([w.pesoMedioKg, w.pesagens]).toEqual([56.3, 2]);
    expect(w.ausentes).toContain('Ficha semanal não preenchida.');
  });
  it('medidas são opcionais mas exigem ao menos um valor válido', () => {
    expect(() => addMeasurement(seedData(), { data: WS, peitoralCm: null, cinturaCm: null, bracoCm: null, coxaCm: null, notas: '' })).toThrow();
    const d = addMeasurement(seedData(), { data: WS, peitoralCm: 88, cinturaCm: null, bracoCm: null, coxaCm: null, notas: '' });
    expect(weekSummary(d, WS).medidas[0].peitoralCm).toBe(88);
  });
  it('semana sem treino e relatório fiel a sessão incompleta', () => {
    let d: AppData = seedData('2026-11-01T10:00:00.000Z');
    const plan = d.plans[0];
    const r = startSession(d, plan.id, plan.days[0].id, new Date('2026-12-01T10:00:00'));
    d = r.data;
    const s = d.sessions[0];
    d = updateSet(d, s.id, 0, s.exercises[0].sets[0].id, { reps: 6, rir: 3 });
    d = completeSet(d, s.id, 0, s.exercises[0].sets[0].id);
    d = finishSession(d, s.id, { notas: '', recuperacao: 'boa', interrompida: false }, new Date('2026-12-01T10:40:00'));
    const w = weekSummary(d, WS);
    expect(w.incompletas + w.concluidas).toBe(1);
    expect(w.series).toBe(1);
    expect(weekSummary(d, '2026-12-07').ausentes).toContain('Nenhum treino registrado.');
    const rep = weeklyReport(d, WS, '2026-12-06');
    expect(rep.markdown).toContain('6 reps');
    expect(rep.markdown).not.toMatch(/foto[^s]/i);
    expect(rep.csv.split('\n')).toHaveLength(2);
  });
  it('dor intensa ou tontura gera alerta de interrupção', () => {
    const d = saveCheckin(seedData(), { ...emptyCheckin(WS), dorNivel: 8 });
    expect(weekSummary(d, WS).alerta).toBe(true);
    expect(weeklyReport(d, WS, '2026-12-06').markdown).toContain('procurar avaliação');
  });
  it('migra dados da v1.1 sem perder pesos', () => {
    const old = { ...seedData(), schema: 1, measurements: [{ id: 'm1', data: '2026-12-01', pesoKg: 56.2, cinturaCm: 70, bracoCm: null, notas: '' }] } as unknown;
    const d = migrate(old);
    expect(d.schema).toBe(2);
    expect(d.weighIns[0].pesoKg).toBe(56.2);
    expect(d.measurements[0].cinturaCm).toBe(70);
  });
});
