import { describe, expect, it } from 'vitest';
import {
  addVideo,
  allWords,
  applyAnswer,
  compareSpeech,
  completeDailyVideo,
  dueReviews,
  exportReport,
  gameWords,
  isMastered,
  learnWord,
  lessons,
  matchesWord,
  mission,
  newReview,
  normalize,
  pickDailyVideo,
  recordAttempt,
  replaceDailyVideo,
  seedData,
  showTranslit,
  unseenWords,
  wordById,
  youtubeId,
} from './logic';
import { wordsRu } from './content-ru';
import type { AppData } from './types';

const NOW = new Date('2026-12-03T10:00:00');
const TODAY = '2026-12-03';
const rand0 = () => 0;
const addDaysT = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

describe('conteúdo', () => {
  it('russo tem acento tônico e transliteração; idiomas não se misturam', () => {
    const d = seedData();
    expect(wordById(d, 'ru-privet')!.lema).toBe('приве́т');
    expect(allWords(d, 'ru').every((w) => w.lang === 'ru' && !!w.translit)).toBe(true);
    expect(allWords(d, 'en').every((w) => w.lang === 'en')).toBe(true);
  });
  it('todo exercício de escolha aponta para uma opção existente', () => {
    for (const l of ['en', 'ru'] as const)
      for (const les of lessons(l))
        for (const ex of les.exercicios) if (ex.tipo === 'escolha') expect(ex.opcoes[ex.correta]).toBeDefined();
  });
  it('ids de palavras são únicos', () => {
    const d = seedData();
    const ids = [...allWords(d, 'en'), ...allWords(d, 'ru')].map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('normalização', () => {
  it('ignora acento tônico, ё, maiúsculas e pontuação', () => {
    expect(normalize('Приве́т!', 'ru')).toBe('привет');
    expect(normalize('Живёшь', 'ru')).toBe('живешь');
    expect(normalize('  Hello,  World. ', 'en')).toBe('hello world');
  });
  it('aceita forma base do verbo em inglês', () => {
    const w = wordById(seedData(), 'en-have')!;
    expect(matchesWord('have', w)).toBe(true);
    expect(matchesWord('To have', w)).toBe(true);
    expect(matchesWord('has', w)).toBe(false);
    expect(matchesWord('спасибо', wordsRu.find((x) => x.id === 'ru-spasibo')!)).toBe(true);
  });
  it('compara fala com a frase esperada', () => {
    const r = compareSpeech('I am from Brazil', 'i am from brasil', 'en');
    expect(r.acerto).toBe(true);
    expect(r.faltando).toEqual(['brazil']);
    expect(compareSpeech('I am from Brazil', 'hello', 'en').acerto).toBe(false);
  });
});

describe('repetição espaçada (FSRS-6)', () => {
  const w = () => wordById(seedData(), 'en-hello')!;
  const at = (d: string, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`);
  it('palavra nova vence amanhã; "já conheço" vence hoje para ser comprovada', () => {
    expect(newReview(w(), TODAY).due).toBe('2026-12-04');
    expect(newReview(w(), TODAY, true).due).toBe(TODAY);
    expect(newReview(w(), TODAY).algoritmo).toBe('fsrs-6');
  });
  it('acertos espaçados aumentam o intervalo; erro encurta e registra dificuldade', () => {
    let r = newReview(w(), TODAY);
    r = applyAnswer(r, 3, 'revisao', at('2026-12-04'));
    r = applyAnswer(r, 3, 'revisao', at('2026-12-04', 11));
    expect(r.card.state).toBe(2);
    const first = r.card.scheduled_days;
    r = applyAnswer(r, 3, 'revisao', at(r.due));
    expect(r.card.scheduled_days).toBeGreaterThan(first);
    const lapse = applyAnswer(r, 1, 'revisao', at(r.due));
    expect(lapse.dificuldade).toBe(1);
    expect(lapse.card.lapses).toBe(1);
    expect(lapse.due <= addDaysT(r.due, 1)).toBe(true);
  });
  it('"Fácil" agenda mais longe que "Difícil"', () => {
    const r = newReview(w(), TODAY);
    const hard = applyAnswer(r, 2, 'revisao', at('2026-12-04'));
    const easy = applyAnswer(r, 4, 'revisao', at('2026-12-04'));
    expect(easy.card.due > hard.card.due).toBe(true);
  });
  it('domínio exige estabilidade, dias distintos e modalidades diferentes', () => {
    let r = newReview(w(), '2026-12-01');
    let day = '2026-12-02';
    for (let i = 0; i < 6; i++) {
      r = applyAnswer(r, 3, 'revisao', at(day));
      day = r.due > day ? r.due : addDaysT(day, 1);
    }
    expect(isMastered(r)).toBe(false); // só uma modalidade
    r = applyAnswer(r, 3, 'ditado', at(day));
    expect(r.card.stability).toBeGreaterThanOrEqual(21);
    expect(isMastered(r)).toBe(true);
  });
  it('jogos de reconhecimento não alteram o agendamento', () => {
    let d = learnWord(seedData(), 'en-hello', false, NOW);
    const before = d.reviews[0].card;
    d = recordAttempt(d, { id: 'm1', lang: 'en', itemId: 'en-hello', itemTipo: 'palavra', modalidade: 'memoria', acerto: true }, NOW);
    expect(d.reviews[0].card).toEqual(before);
    d = recordAttempt(d, { id: 't1', lang: 'en', itemId: 'en-hello', itemTipo: 'palavra', modalidade: 'traducao', acerto: true }, NOW);
    expect(d.reviews[0].card.reps).toBe(1);
    expect(d.attempts[1].nota).toBe(3);
  });
});

describe('tentativas e idiomas', () => {
  const learned = () => {
    let d = seedData();
    d = learnWord(d, 'en-hello', false, NOW);
    d = learnWord(d, 'ru-privet', false, NOW);
    return d;
  };
  it('tentativa com a mesma chave não duplica (falha de rede)', () => {
    let d = learned();
    const a = { id: 'k1', lang: 'en' as const, itemId: 'en-hello', itemTipo: 'palavra' as const, modalidade: 'revisao' as const, acerto: false };
    d = recordAttempt(d, a, NOW);
    d = recordAttempt(d, a, NOW);
    expect(d.attempts).toHaveLength(1);
    expect(d.reviews.find((r) => r.wordId === 'en-hello')!.dificuldade).toBe(1);
  });
  it('alternar idioma não mistura progresso', () => {
    let d = learned();
    d = recordAttempt(d, { id: 'k2', lang: 'en', itemId: 'en-hello', itemTipo: 'palavra', modalidade: 'revisao', acerto: false }, NOW);
    expect(d.reviews.find((r) => r.wordId === 'ru-privet')!.dificuldade).toBe(0);
    expect(dueReviews(d, 'ru', '2026-12-04').map((r) => r.wordId)).toEqual(['ru-privet']);
    expect(unseenWords(d, 'en').some((w) => w.lang === 'ru')).toBe(false);
  });
  it('revisão persiste após serialização (recarregar)', () => {
    const d = learned();
    const back = JSON.parse(JSON.stringify(d)) as AppData;
    expect(dueReviews(back, 'en', '2026-12-04')).toHaveLength(1);
  });
  it('jogos usam só palavras vistas e priorizam vencidas/difíceis', () => {
    let d = seedData();
    for (const id of ['en-hello', 'en-name', 'en-from']) d = learnWord(d, id, false, NOW);
    d.reviews.find((r) => r.wordId === 'en-from')!.dificuldade = 3;
    const ws = gameWords(d, 'en', 10, TODAY, rand0);
    expect(ws.map((w) => w.id)[0]).toBe('en-from');
    expect(ws).toHaveLength(3);
    expect(gameWords(d, 'ru', 10, TODAY)).toHaveLength(0);
  });
});

describe('missão diária', () => {
  it('meta de 15 min prioriza revisões quando há muitas vencidas', () => {
    let d = seedData();
    d.enrollments.en.meta = 15;
    for (const w of allWords(d, 'en').slice(0, 20)) d = learnWord(d, w.id, false, new Date('2026-12-01T10:00:00'));
    expect(mission(d, 'en', TODAY).map((t) => t.id)).toEqual(['revisar', 'jogo']);
  });
  it('meta de 30 min tem as seis atividades e marca aprendizado', () => {
    let d = seedData();
    expect(mission(d, 'en', TODAY)).toHaveLength(6);
    for (const w of allWords(d, 'en').slice(0, 5)) d = learnWord(d, w.id, false, NOW);
    expect(mission(d, 'en', TODAY).find((t) => t.id === 'aprender')!.feito).toBe(true);
  });
});

describe('vídeo do dia', () => {
  const withCatalog = () => {
    let d = seedData();
    for (const t of ['A', 'B', 'C']) d = addVideo(d, { lang: 'en', url: `https://www.youtube.com/watch?v=abcdefghij${t}`, titulo: t, nivel: 'A1', duracaoMin: 5, tema: 'x' });
    return d;
  };
  it('um vídeo por idioma e data', () => {
    let d = withCatalog();
    const a = pickDailyVideo(d, 'en', TODAY, rand0);
    const b = pickDailyVideo(a.data, 'en', TODAY, () => 0.99);
    expect(b.daily!.videoId).toBe(a.daily!.videoId);
    expect(b.data.dailyVideos).toHaveLength(1);
    expect(pickDailyVideo(b.data, 'ru', TODAY).daily).toBeNull(); // sem catálogo russo → indisponível
  });
  it('evita repetição recente', () => {
    let d = withCatalog();
    d = pickDailyVideo(d, 'en', '2026-12-01', rand0).data;
    d = pickDailyVideo(d, 'en', '2026-12-02', rand0).data;
    const third = pickDailyVideo(d, 'en', TODAY, rand0).daily!;
    expect(new Set(d.dailyVideos.map((v) => v.videoId).concat(third.videoId)).size).toBe(3);
  });
  it('substituição registra motivo e conclusão marca a missão', () => {
    let d = pickDailyVideo(withCatalog(), 'en', TODAY, rand0).data;
    expect(() => replaceDailyVideo(d, 'en', '', TODAY)).toThrow();
    d = replaceDailyVideo(d, 'en', 'vídeo removido', TODAY, rand0);
    expect(d.dailyVideos.find((v) => v.status === 'substituido')!.motivo).toBe('vídeo removido');
    d = completeDailyVideo(d, 'en', ['a', 'b', 'c'], 70, TODAY);
    expect(mission(d, 'en', TODAY).find((t) => t.id === 'video')!.feito).toBe(true);
  });
  it('aceita só links https e extrai id do YouTube', () => {
    expect(() => addVideo(seedData(), { lang: 'en', url: 'http://x.com', titulo: 'x', nivel: 'A1', duracaoMin: null, tema: '' })).toThrow();
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ');
  });
});

describe('transliteração e exportação', () => {
  it('transliteração some quando a palavra avança (modo automático)', () => {
    let d = learnWord(seedData(), 'ru-privet', false, NOW);
    const w = wordById(d, 'ru-privet')!;
    expect(showTranslit(d, w)).toBe(true);
    d.reviews[0].acertosDias = ['2026-12-04', '2026-12-05'];
    expect(showTranslit(d, w)).toBe(false);
    d.settings.translit = 'sempre';
    expect(showTranslit(d, w)).toBe(true);
  });
  it('exportação inclui período, idioma, acertos, erros recorrentes e sugestões', () => {
    let d = learnWord(seedData(), 'en-hello', false, NOW);
    for (const k of ['a', 'b']) d = recordAttempt(d, { id: k, lang: 'en', itemId: 'en-hello', itemTipo: 'palavra', modalidade: 'traducao', acerto: false }, NOW);
    const r = exportReport(d, 'en', TODAY, TODAY);
    expect(r.markdown).toContain('Inglês');
    expect(r.markdown).toContain('hello (olá): 2 erros');
    expect(r.markdown).toContain('## Sugestões de revisão');
    expect((r.json as { erros: number }).erros).toBe(2);
    expect(r.csv.split('\n')).toHaveLength(3);
  });
});
