import { createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from 'ts-fsrs';
import { addDays, isoDate, uid } from '@ui';
import { dialogsEn, lessonsEn, tracksEn, wordsEn } from './content-en';
import { dialogsRu, lessonsRu, tracksRu, wordsRu } from './content-ru';
import type {
  AppData,
  Attempt,
  DailyVideo,
  Lang,
  Meta,
  Modalidade,
  Nota,
  ReviewState,
  StoredCard,
  Video,
  Word,
} from './types';

export const LANGS: { value: Lang; label: string; speech: string }[] = [
  { value: 'en', label: 'Inglês', speech: 'en-US' },
  { value: 'ru', label: 'Russo', speech: 'ru-RU' },
];
export const langLabel = (l: Lang) => (l === 'en' ? 'Inglês' : 'Russo');
export const speechLang = (l: Lang) => (l === 'en' ? 'en-US' : 'ru-RU');

export const clone = <T,>(v: T): T => structuredClone(v);

/* ---------------- Conteúdo ---------------- */

export const tracks = (l: Lang) => (l === 'en' ? tracksEn : tracksRu);
export const lessons = (l: Lang) => (l === 'en' ? lessonsEn : lessonsRu);
export const dialogs = (l: Lang) => (l === 'en' ? dialogsEn : dialogsRu);
export const allWords = (data: AppData, l: Lang): Word[] => [
  ...(l === 'en' ? wordsEn : wordsRu),
  ...data.customWords.filter((w) => w.lang === l),
];
export const wordById = (data: AppData, id: string) =>
  [...wordsEn, ...wordsRu, ...data.customWords].find((w) => w.id === id);

/** Normaliza para comparar respostas: minúsculas, sem acento tônico russo, ё→е, sem pontuação. */
export function normalize(s: string, l: Lang): string {
  let t = s.toLowerCase().replace(/́/g, '').replace(/[’`´]/g, "'");
  if (l === 'ru') t = t.replace(/ё/g, 'е');
  else t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return t
    .replace(/[.,!?;:"«»()—–\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Resposta para "tradução rápida" e ditado: aceita "have" para "to have". */
export function matchesWord(answer: string, w: Word): boolean {
  const a = normalize(answer, w.lang);
  const t = normalize(w.lema, w.lang);
  return a === t || (w.lang === 'en' && t.startsWith('to ') && a === t.slice(3));
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** Similaridade 0..1 entre textos normalizados. */
export function similarity(a: string, b: string, l: Lang): number {
  const x = normalize(a, l);
  const y = normalize(b, l);
  if (!x && !y) return 1;
  return 1 - levenshtein(x, y) / Math.max(x.length, y.length);
}

/** Compara transcrição com a frase esperada: palavras faltando e similaridade. */
export function compareSpeech(expected: string, heard: string, l: Lang) {
  const exp = normalize(expected, l).split(' ').filter(Boolean);
  const got = new Set(normalize(heard, l).split(' ').filter(Boolean));
  const faltando = exp.filter((w) => !got.has(w));
  return { similaridade: similarity(expected, heard, l), faltando, acerto: similarity(expected, heard, l) >= 0.8 };
}

/* ---------------- Repetição espaçada (FSRS-6) ---------------- */

export const ALGORITMO = 'fsrs-6' as const;
/** Modalidades que exigem recuperação ativa e por isso alimentam o FSRS. Reconhecimento (memória, cirílico) não. */
export const RECUPERACAO_ATIVA: Modalidade[] = ['revisao', 'ditado', 'traducao', 'fala'];

const toCard = (c: StoredCard): Card => ({
  ...c,
  due: new Date(c.due),
  last_review: c.last_review ? new Date(c.last_review) : undefined,
}) as Card;
const fromCard = (c: Card): StoredCard => ({
  due: c.due.toISOString(),
  stability: c.stability,
  difficulty: c.difficulty,
  scheduled_days: c.scheduled_days,
  reps: c.reps,
  lapses: c.lapses,
  learning_steps: c.learning_steps,
  state: c.state as StoredCard['state'],
  last_review: c.last_review ? new Date(c.last_review).toISOString() : null,
});
const scheduler = (retencao = 0.9) => fsrs(generatorParameters({ request_retention: retencao, enable_fuzz: false }));

/** Início do dia local seguinte. */
const startOfDay = (day: string) => new Date(`${day}T00:00:00`);

/**
 * Palavra vista pela primeira vez (exposição, não domínio): cartão novo, vence amanhã.
 * "Já conheço" vence hoje, para ser comprovado por recuperação ativa.
 */
export function newReview(w: Word, today: string, jaConhece = false): ReviewState {
  const due = jaConhece ? today : addDays(today, 1);
  const card = fromCard(createEmptyCard(startOfDay(due)));
  return { wordId: w.id, lang: w.lang, algoritmo: ALGORITMO, card, due, dificuldade: 0, vistaEm: today, acertosDias: [], modalidades: [] };
}

/** Aplica uma nota FSRS. Notas 2–4 contam como acerto; 1 como erro. */
export function applyAnswer(r: ReviewState, nota: Nota, modalidade: Modalidade, now: Date, retencao = 0.9): ReviewState {
  const n = clone(r);
  const rec = scheduler(retencao).next(toCard(n.card), now, nota as unknown as Grade);
  n.card = fromCard(rec.card);
  n.due = isoDate(rec.card.due);
  const day = isoDate(now);
  if (nota >= 2) {
    if (!n.acertosDias.includes(day)) n.acertosDias.push(day);
    if (!n.modalidades.includes(modalidade)) n.modalidades.push(modalidade);
  } else n.dificuldade += 1;
  return n;
}

/** Domínio ≠ exposição: em revisão, estabilidade ≥ 21 dias, acertos em ≥ 3 dias distintos e ≥ 2 modalidades. */
export const isMastered = (r: ReviewState) =>
  r.card.state === 2 && r.card.stability >= 21 && r.acertosDias.length >= 3 && r.modalidades.length >= 2;

export function wordStatus(r: ReviewState | undefined): 'nova' | 'aprendendo' | 'revisando' | 'dominada' {
  if (!r) return 'nova';
  if (isMastered(r)) return 'dominada';
  return r.card.state === 2 ? 'revisando' : 'aprendendo';
}

/** Próximo intervalo previsto por nota (para mostrar nos botões). */
export function previewIntervals(r: ReviewState, now: Date, retencao = 0.9): Record<Nota, string> {
  const s = scheduler(retencao).repeat(toCard(r.card), now);
  const fmt = (d: Date) => {
    const min = Math.round((d.getTime() - now.getTime()) / 60000);
    if (min < 60) return `${Math.max(1, min)} min`;
    if (min < 1440) return `${Math.round(min / 60)} h`;
    return `${Math.round(min / 1440)} d`;
  };
  return { 1: fmt(s[1].card.due), 2: fmt(s[2].card.due), 3: fmt(s[3].card.due), 4: fmt(s[4].card.due) };
}

export const reviewsFor = (data: AppData, l: Lang) => data.reviews.filter((r) => r.lang === l);
export const dueReviews = (data: AppData, l: Lang, today = isoDate()) =>
  reviewsFor(data, l)
    .filter((r) => r.due <= today)
    .sort((a, b) => b.dificuldade - a.dificuldade || a.card.due.localeCompare(b.card.due));

export function unseenWords(data: AppData, l: Lang): Word[] {
  const seen = new Set(reviewsFor(data, l).map((r) => r.wordId));
  return allWords(data, l).filter((w) => !seen.has(w.id));
}

export function learnWord(data: AppData, wordId: string, jaConhece: boolean, now = new Date()): AppData {
  const w = wordById(data, wordId);
  if (!w) throw new Error('Palavra não encontrada');
  if (data.reviews.some((r) => r.wordId === wordId)) return data;
  const next = clone(data);
  next.reviews.push(newReview(w, isoDate(now), jaConhece));
  return next;
}

/**
 * Registra tentativa (idempotente pela chave). Em palavras:
 * - recuperação ativa → aplica nota FSRS (informada, ou Bom/Errei pelo resultado);
 * - reconhecimento → só registra o erro, sem mexer no agendamento.
 */
export function recordAttempt(data: AppData, a: Omit<Attempt, 'data'> & { data?: string }, now = new Date()): AppData {
  if (data.attempts.some((x) => x.id === a.id)) return data;
  if (a.lang !== 'en' && a.lang !== 'ru') throw new Error('Idioma inválido');
  const next = clone(data);
  const when = a.data ? new Date(a.data) : now;
  const attempt: Attempt = { ...a, data: when.toISOString() };
  if (a.itemTipo === 'palavra') {
    const i = next.reviews.findIndex((r) => r.wordId === a.itemId);
    if (i >= 0) {
      if (RECUPERACAO_ATIVA.includes(a.modalidade)) {
        const nota: Nota = a.nota ?? (a.acerto ? 3 : 1);
        attempt.nota = nota;
        next.reviews[i] = applyAnswer(next.reviews[i], nota, a.modalidade, when, next.settings.retencao);
      } else if (!a.acerto) next.reviews[i].dificuldade += 1;
    }
  }
  next.attempts.push(attempt);
  return next;
}

/* ---------------- Palavras para jogos (somente já vistas) ---------------- */

export function gameWords(data: AppData, l: Lang, n: number, today = isoDate(), rand = Math.random): Word[] {
  const revs = reviewsFor(data, l);
  const score = (r: ReviewState) => (r.due <= today ? 100 : 0) + r.dificuldade * 10 + rand();
  return revs
    .sort((a, b) => score(b) - score(a))
    .map((r) => wordById(data, r.wordId))
    .filter((w): w is Word => !!w)
    .slice(0, n);
}

export function shuffle<T>(arr: T[], rand = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Divide frase em palavras para "Frase quebrada" (mantém acento tônico na exibição). */
export const sentenceTokens = (s: string) => s.replace(/[.,!?;:«»"—]/g, ' ').split(/\s+/).filter(Boolean);

export function recordGame(data: AppData, lang: Lang, jogo: string, acertos: number, total: number, now = new Date()): AppData {
  const next = clone(data);
  next.games.push({ id: uid(), lang, jogo, data: now.toISOString(), acertos, total });
  return next;
}

/* ---------------- Missão diária ---------------- */

export type TaskId = 'revisar' | 'aprender' | 'gramatica' | 'fala' | 'video' | 'jogo';
export interface MissionTask {
  id: TaskId;
  titulo: string;
  detalhe: string;
  feito: boolean;
}

const attemptsOn = (data: AppData, l: Lang, day: string) => data.attempts.filter((a) => a.lang === l && isoDate(new Date(a.data)) === day);

export function mission(data: AppData, l: Lang, today = isoDate()): MissionTask[] {
  const meta: Meta = data.enrollments[l].meta;
  const due = dueReviews(data, l, today).length;
  const learnedToday = reviewsFor(data, l).filter((r) => r.vistaEm === today).length;
  const alvoNovas = meta === 45 ? 10 : 5;
  const restantes = unseenWords(data, l).length;
  const att = attemptsOn(data, l, today);
  const gamesToday = data.games.filter((g) => g.lang === l && isoDate(new Date(g.data)) === today).length;
  const video = data.dailyVideos.find((v) => v.lang === l && v.data === today && v.status === 'feito');

  const all: Record<TaskId, MissionTask> = {
    revisar: { id: 'revisar', titulo: 'Revisar palavras vencidas', detalhe: due ? `${due} vencida(s)` : 'Nada vencido', feito: due === 0 },
    aprender: {
      id: 'aprender',
      titulo: `Aprender ${alvoNovas} palavras`,
      detalhe: restantes === 0 ? 'Sem palavras novas disponíveis' : `${Math.min(learnedToday, alvoNovas)}/${alvoNovas} hoje`,
      feito: learnedToday >= alvoNovas || restantes === 0,
    },
    gramatica: { id: 'gramatica', titulo: 'Gramática e frases', detalhe: 'Uma lição', feito: att.some((a) => a.modalidade === 'licao') },
    fala: { id: 'fala', titulo: 'Fala ou diálogo', detalhe: 'Pratique em voz alta ou por texto', feito: att.some((a) => a.modalidade === 'fala' || a.modalidade === 'dialogo') },
    video: { id: 'video', titulo: 'Vídeo do dia', detalhe: 'Assista e responda', feito: !!video },
    jogo: { id: 'jogo', titulo: 'Minigame', detalhe: 'Com palavras já vistas', feito: gamesToday > 0 },
  };
  // Pouco tempo → revisões vencidas primeiro; se houver muitas, elas substituem as palavras novas.
  if (meta === 15) return due > 15 ? [all.revisar, all.jogo] : [all.revisar, all.aprender, all.jogo];
  return [all.revisar, all.aprender, all.gramatica, all.fala, all.video, all.jogo];
}

/* ---------------- Vídeo do dia ---------------- */

/** Um vídeo por idioma e data local; evita os usados nos últimos 7 dias quando possível. */
export function pickDailyVideo(data: AppData, l: Lang, today = isoDate(), rand = Math.random): { data: AppData; daily: DailyVideo | null } {
  const existing = data.dailyVideos.find((d) => d.lang === l && d.data === today && d.status !== 'substituido');
  if (existing) return { data, daily: existing };
  const catalog = data.videos.filter((v) => v.lang === l);
  if (catalog.length === 0) return { data, daily: null };
  const since = addDays(today, -7);
  const recent = new Set(data.dailyVideos.filter((d) => d.lang === l && d.data >= since).map((d) => d.videoId));
  const nivel = data.enrollments[l].nivel;
  const fresh = catalog.filter((v) => !recent.has(v.id));
  const pool = fresh.length ? fresh : catalog;
  const sameLevel = pool.filter((v) => v.nivel === nivel);
  const choices = sameLevel.length ? sameLevel : pool;
  const v = choices[Math.floor(rand() * choices.length)];
  const daily: DailyVideo = { lang: l, data: today, videoId: v.id, status: 'pendente' };
  const next = clone(data);
  next.dailyVideos.push(daily);
  return { data: next, daily };
}

export function replaceDailyVideo(data: AppData, l: Lang, motivo: string, today = isoDate(), rand = Math.random): AppData {
  if (!motivo.trim()) throw new Error('Informe o motivo da substituição');
  const next = clone(data);
  const cur = next.dailyVideos.find((d) => d.lang === l && d.data === today && d.status !== 'substituido');
  const pool = next.videos.filter((v) => v.lang === l && v.id !== cur?.videoId);
  if (pool.length === 0) throw new Error('Não há outro vídeo no catálogo deste idioma');
  if (cur) {
    cur.status = 'substituido';
    cur.motivo = motivo.trim();
  }
  const v = pool[Math.floor(rand() * pool.length)];
  next.dailyVideos.push({ lang: l, data: today, videoId: v.id, status: 'pendente' });
  return next;
}

export function completeDailyVideo(data: AppData, l: Lang, respostas: string[], compreensao: number, today = isoDate()): AppData {
  const next = clone(data);
  const cur = next.dailyVideos.find((d) => d.lang === l && d.data === today && d.status !== 'substituido');
  if (!cur) throw new Error('Nenhum vídeo do dia');
  cur.status = 'feito';
  cur.respostas = respostas;
  cur.compreensao = compreensao;
  return next;
}

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function addVideo(data: AppData, v: Omit<Video, 'id'>): AppData {
  let url: URL;
  try {
    url = new URL(v.url.trim());
  } catch {
    throw new Error('Link inválido');
  }
  if (url.protocol !== 'https:') throw new Error('Use um link https');
  if (!v.titulo.trim()) throw new Error('Informe um título');
  const next = clone(data);
  next.videos.push({ ...v, url: url.toString(), id: uid() });
  return next;
}

/* ---------------- Tempo de estudo ---------------- */

export function addStudyTime(data: AppData, l: Lang, segundos: number, today = isoDate()): AppData {
  const next = clone(data);
  const row = next.tempo.find((t) => t.lang === l && t.data === today);
  if (row) row.segundos += segundos;
  else next.tempo.push({ lang: l, data: today, segundos });
  return next;
}

/* ---------------- Progresso e exportação ---------------- */

export function progress(data: AppData, l: Lang, from: string, to: string) {
  const att = data.attempts.filter((a) => {
    const d = isoDate(new Date(a.data));
    return a.lang === l && d >= from && d <= to;
  });
  const acertos = att.filter((a) => a.acerto).length;
  const porModalidade: Record<string, { acertos: number; total: number }> = {};
  for (const a of att) {
    porModalidade[a.modalidade] ??= { acertos: 0, total: 0 };
    porModalidade[a.modalidade].total++;
    if (a.acerto) porModalidade[a.modalidade].acertos++;
  }
  const erros = new Map<string, number>();
  for (const a of att) if (!a.acerto && a.itemTipo === 'palavra') erros.set(a.itemId, (erros.get(a.itemId) ?? 0) + 1);
  const errosRecorrentes = [...erros]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id, n]) => ({ palavra: wordById(data, id)?.lema ?? id, traducao: wordById(data, id)?.traducao ?? '', erros: n }));
  const revs = reviewsFor(data, l);
  const segundos = data.tempo.filter((t) => t.lang === l && t.data >= from && t.data <= to).reduce((s, t) => s + t.segundos, 0);
  const sugestoes = [
    ...dueReviews(data, l, to).slice(0, 10).map((r) => wordById(data, r.wordId)?.lema ?? r.wordId),
    ...revs.filter((r) => r.dificuldade >= 2).map((r) => wordById(data, r.wordId)?.lema ?? r.wordId),
  ].filter((v, i, arr) => arr.indexOf(v) === i);
  return {
    total: att.length,
    acertos,
    erros: att.length - acertos,
    precisao: att.length ? Math.round((acertos / att.length) * 100) : null,
    porModalidade,
    errosRecorrentes,
    minutos: Math.round(segundos / 60),
    palavras: {
      vistas: revs.length,
      aprendendo: revs.filter((r) => wordStatus(r) === 'aprendendo').length,
      revisando: revs.filter((r) => wordStatus(r) === 'revisando').length,
      dominadas: revs.filter(isMastered).length,
    },
    sugestoesRevisao: sugestoes,
  };
}

const modLabel: Record<string, string> = {
  revisao: 'Revisão',
  memoria: 'Memória',
  ditado: 'Ditado',
  frase: 'Frase quebrada',
  traducao: 'Tradução rápida',
  cirilico: 'Cirílico',
  licao: 'Lições',
  fala: 'Fala',
  dialogo: 'Diálogos',
  video: 'Vídeo',
};
export const modalidadeLabel = (m: string) => modLabel[m] ?? m;

export function exportReport(data: AppData, l: Lang, from: string, to: string) {
  const p = progress(data, l, from, to);
  const md = [
    `# LinguaTrack — ${langLabel(l)} — ${from} a ${to}`,
    '',
    `- Nível escolhido: ${data.enrollments[l].nivel} (autoavaliação; não é certificação)`,
    `- Tempo de estudo ativo: ${p.minutos} min`,
    `- Tentativas: ${p.total} · acertos ${p.acertos} · erros ${p.erros}${p.precisao !== null ? ` · precisão ${p.precisao}%` : ''}`,
    `- Palavras: ${p.palavras.vistas} vistas · ${p.palavras.aprendendo} aprendendo · ${p.palavras.revisando} revisando · ${p.palavras.dominadas} dominadas`,
    '',
    '## Por modalidade',
    ...(Object.keys(p.porModalidade).length
      ? Object.entries(p.porModalidade).map(([m, v]) => `- ${modalidadeLabel(m)}: ${v.acertos}/${v.total}`)
      : ['- Sem tentativas no período.']),
    '',
    '## Erros recorrentes',
    ...(p.errosRecorrentes.length ? p.errosRecorrentes.map((e) => `- ${e.palavra} (${e.traducao}): ${e.erros} erros`) : ['- Nenhum.']),
    '',
    '## Sugestões de revisão',
    ...(p.sugestoesRevisao.length ? p.sugestoesRevisao.map((s) => `- ${s}`) : ['- Nada pendente.']),
  ].join('\n');
  const json = { app: 'LinguaTrack', idioma: l, periodo: { de: from, ate: to }, nivel: data.enrollments[l].nivel, ...p };
  const rows = data.attempts
    .filter((a) => a.lang === l && isoDate(new Date(a.data)) >= from && isoDate(new Date(a.data)) <= to)
    .map((a) => [a.data, a.lang, a.modalidade, a.itemTipo, a.itemId, a.acerto ? 'acerto' : 'erro', a.resposta ?? '', a.esperado ?? '']);
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = [['data', 'idioma', 'modalidade', 'tipo', 'item', 'resultado', 'resposta', 'esperado'], ...rows].map((r) => r.map(esc).join(',')).join('\n');
  return { markdown: md, json, csv };
}

export function migrate(raw: unknown): AppData {
  const d = raw as AppData;
  if (!d || d.schema !== 2 || !Array.isArray(d.attempts) || !d.enrollments || !d.settings) throw new Error('Arquivo inválido');
  d.settings.retencao ??= 0.9;
  return d;
}

export function seedData(): AppData {
  return {
    schema: 2,
    enrollments: {
      en: { nivel: 'A1', meta: 30, definido: false },
      ru: { nivel: 'A0', meta: 30, definido: false },
    },
    customWords: [],
    reviews: [],
    attempts: [],
    videos: [],
    dailyVideos: [],
    games: [],
    tempo: [],
    settings: { idioma: 'en', translit: 'auto', vozVelocidade: 0.9, micConsent: false, retencao: 0.9 },
  };
}

/** Transliteração some gradualmente: no modo automático, só até a palavra ter acertos ativos em 2 dias. */
export function showTranslit(data: AppData, w: Word): boolean {
  if (!w.translit) return false;
  if (data.settings.translit === 'sempre') return true;
  if (data.settings.translit === 'nunca') return false;
  const r = data.reviews.find((x) => x.wordId === w.id);
  return !r || r.acertosDias.length < 2;
}
