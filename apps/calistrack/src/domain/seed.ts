import type { AppData, Exercise, Plan, PlanDay, Prescription } from './types';

const ex = (
  id: string,
  nome: string,
  grupo: string,
  variante: string,
  instrucoes: string,
  opts: { segundos?: boolean; unilateral?: boolean } = {},
): Exercise => ({
  id,
  nome,
  grupo,
  variante,
  unidade: opts.segundos ? 'segundos' : 'reps',
  unilateral: !!opts.unilateral,
  instrucoes,
});

export const seedExercises: Exercise[] = [
  ex('flexao-inclinada', 'Flexão', 'Empurrar', 'inclinada (mãos elevadas)',
    'Mãos num apoio estável (mesa, sofá). Corpo em linha, desça o peito até perto do apoio e empurre. Quanto mais alto o apoio, mais fácil.'),
  ex('flexao', 'Flexão', 'Empurrar', 'padrão (no chão)',
    'Mãos um pouco além da largura dos ombros, abdômen e glúteos contraídos. Desça controlando até o peito quase tocar o chão.'),
  ex('flexao-fechada', 'Flexão', 'Empurrar', 'fechada',
    'Mãos abaixo dos ombros, cotovelos rentes ao corpo. Ênfase em tríceps. Use apoio elevado se precisar.'),
  ex('pike', 'Flexão pike', 'Ombros', 'pés no chão',
    'Quadril alto formando um "V" invertido. Desça a cabeça em direção ao chão entre as mãos e empurre.'),
  ex('elevacao-lateral', 'Elevação lateral', 'Ombros', 'com mochila/garrafas',
    'Em pé, braços ao lado do corpo segurando carga leve. Eleve até a altura dos ombros, cotovelos levemente flexionados.'),
  ex('remada-mochila', 'Remada', 'Puxar', 'curvada com mochila',
    'Tronco inclinado à frente, coluna neutra. Puxe a mochila em direção ao umbigo, apertando as escápulas.'),
  ex('remada-unilateral', 'Remada unilateral', 'Puxar', 'com mochila e apoio',
    'Uma mão e um joelho apoiados. Puxe a mochila com o outro braço, cotovelo junto ao corpo.', { unilateral: true }),
  ex('agachamento', 'Agachamento', 'Pernas', 'livre (peso corporal)',
    'Pés na largura dos ombros. Sente para trás e para baixo mantendo o peito aberto e os joelhos alinhados com os pés.'),
  ex('afundo', 'Afundo', 'Pernas', 'alternado',
    'Passo à frente e desça até ambos os joelhos ficarem perto de 90°. Tronco ereto. Conte repetições por perna.', { unilateral: true }),
  ex('bulgaro', 'Agachamento búlgaro', 'Pernas', 'pé de trás elevado',
    'Pé de trás apoiado num banco/sofá. Desça o quadril em linha reta controlando o joelho da frente.', { unilateral: true }),
  ex('elevacao-pelvica', 'Elevação pélvica', 'Posterior', 'bilateral',
    'Deitado, joelhos flexionados. Eleve o quadril contraindo os glúteos, sem arquear a lombar.'),
  ex('elevacao-pelvica-uni', 'Elevação pélvica', 'Posterior', 'unilateral',
    'Como a bilateral, mas com uma perna estendida no ar. Mantenha o quadril nivelado.', { unilateral: true }),
  ex('stiff', 'Stiff', 'Posterior', 'com mochila',
    'Joelhos levemente flexionados, leve o quadril para trás descendo a mochila rente às pernas. Coluna neutra.'),
  ex('panturrilha', 'Panturrilha em pé', 'Pernas', 'bilateral',
    'Na borda de um degrau, suba na ponta dos pés e desça alongando. Apoie a mão para equilíbrio.'),
  ex('panturrilha-uni', 'Panturrilha em pé', 'Pernas', 'unilateral',
    'Mesmo movimento em uma perna só, com apoio para equilíbrio.', { unilateral: true }),
  ex('prancha', 'Prancha', 'Core', 'frontal (antebraços)',
    'Antebraços no chão, corpo em linha reta da cabeça aos pés. Contraia abdômen e glúteos. Respire.', { segundos: true }),
  ex('prancha-lateral', 'Prancha lateral', 'Core', 'antebraço',
    'Apoiado num antebraço, corpo de lado em linha reta, quadril elevado. Conte tempo por lado.', { segundos: true, unilateral: true }),
  ex('abdominal-reverso', 'Abdominal reverso', 'Core', 'no chão',
    'Deitado, joelhos dobrados. Leve os joelhos ao peito tirando o quadril do chão, desça devagar.'),
];

const p = (dayId: string, exerciseId: string, series: number, min: number, max: number, descansoS: number): Prescription => ({
  id: `${dayId}:${exerciseId}`,
  exerciseId,
  series,
  min,
  max,
  descansoS,
});

/** Semanas 1–3: cada valor corresponde a uma semana (mesmo treino 3×/semana). */
function adaptationWeek(w: 0 | 1 | 2): PlanDay {
  const id = `adapt-s${w + 1}`;
  const pick = <T,>(a: [T, T, T]) => a[w];
  const set = (exId: string, s: [number, number, number], r: [number, number, number]) =>
    p(id, exId, pick(s), pick(r), pick(r), 90);
  return {
    id,
    nome: `Adaptação — Semana ${w + 1}`,
    ordem: w,
    prescriptions: [
      set('flexao-inclinada', [2, 2, 3], [6, 10, 10]),
      set('agachamento', [2, 2, 3], [10, 12, 15]),
      set('remada-mochila', [2, 2, 3], [8, 10, 12]),
      set('elevacao-pelvica', [2, 2, 3], [12, 15, 15]),
      set('panturrilha', [2, 2, 3], [15, 20, 20]),
      set('prancha', [2, 2, 3], [20, 30, 40]),
    ],
  };
}

export function seedPlans(now: string): Plan[] {
  const adaptacao: Plan = {
    id: 'plan-adaptacao-v1',
    linhagem: 'adaptacao',
    nome: 'Adaptação (semanas 1–3)',
    versao: 1,
    fase: 'adaptacao',
    status: 'ativo',
    criadoEm: now,
    nota: 'Plano inicial pré-cadastrado.',
    days: [adaptationWeek(0), adaptationWeek(1), adaptationWeek(2)],
  };
  const R = 120;
  const fullbody: Plan = {
    id: 'plan-fullbody-v1',
    linhagem: 'fullbody',
    nome: 'Full Body A/B/C',
    versao: 1,
    fase: 'fullbody',
    status: 'ativo',
    criadoEm: now,
    nota: 'Plano inicial pré-cadastrado (a partir da semana 4).',
    days: [
      {
        id: 'fb-a',
        nome: 'Treino A',
        ordem: 0,
        prescriptions: [
          p('fb-a', 'flexao', 3, 8, 12, R),
          p('fb-a', 'remada-mochila', 3, 10, 15, R),
          p('fb-a', 'agachamento', 3, 12, 20, R),
          p('fb-a', 'pike', 2, 6, 10, R),
          p('fb-a', 'elevacao-pelvica', 3, 12, 15, R),
          p('fb-a', 'panturrilha', 3, 15, 25, 90),
          p('fb-a', 'prancha', 3, 30, 60, 90),
        ],
      },
      {
        id: 'fb-b',
        nome: 'Treino B',
        ordem: 1,
        prescriptions: [
          p('fb-b', 'remada-unilateral', 3, 10, 15, R),
          p('fb-b', 'flexao-fechada', 3, 6, 12, R),
          p('fb-b', 'afundo', 3, 8, 12, R),
          p('fb-b', 'elevacao-lateral', 3, 12, 15, 90),
          p('fb-b', 'stiff', 3, 10, 15, R),
          p('fb-b', 'panturrilha-uni', 3, 12, 20, 90),
          p('fb-b', 'abdominal-reverso', 3, 10, 15, 90),
        ],
      },
      {
        id: 'fb-c',
        nome: 'Treino C',
        ordem: 2,
        prescriptions: [
          p('fb-c', 'flexao', 3, 8, 15, R),
          p('fb-c', 'remada-mochila', 3, 10, 15, R),
          p('fb-c', 'bulgaro', 3, 8, 12, R),
          p('fb-c', 'pike', 2, 6, 12, R),
          p('fb-c', 'elevacao-pelvica-uni', 3, 10, 15, R),
          p('fb-c', 'panturrilha', 3, 15, 25, 90),
          p('fb-c', 'prancha-lateral', 3, 20, 40, 90),
        ],
      },
    ],
  };
  return [adaptacao, fullbody];
}

export function seedData(now = new Date().toISOString()): AppData {
  return {
    schema: 2,
    exercises: seedExercises,
    plans: seedPlans(now),
    sessions: [],
    measurements: [],
    weighIns: [],
    checkins: [],
    photos: [],
    settings: {
      diasTreino: [1, 3, 5],
      programa: 'adaptacao',
      semanaAdaptacao: 'adapt-s1',
      alturaCm: 175,
      pesoInicialKg: 56,
      frequenciaSemanal: 3,
      objetivo: 'Desenvolvimento muscular',
    },
    activeSessionId: null,
  };
}
