export type Lang = 'en' | 'ru';
export type Nivel = 'A0' | 'A1' | 'A2' | 'B1';
export type Meta = 15 | 30 | 45;

export interface Exemplo {
  texto: string;
  traducao: string;
}

export interface Word {
  id: string;
  lang: Lang;
  /** Russo: com acento tônico (sinal agudo). */
  lema: string;
  traducao: string;
  classe: string;
  trilha: string;
  nivel: Nivel;
  exemplos: Exemplo[];
  translit?: string;
  formas?: string;
  variante?: string;
  versao: number;
  personalizada?: boolean;
}

export type Exercise =
  | { tipo: 'escolha'; pergunta: string; opcoes: string[]; correta: number; explicacao: string }
  | { tipo: 'ordenar'; frase: string; traducao: string }
  | { tipo: 'escrever'; pergunta: string; respostas: string[]; explicacao: string };

export interface Lesson {
  id: string;
  lang: Lang;
  trilha: string;
  titulo: string;
  nivel: Nivel;
  explicacao: string[];
  exercicios: Exercise[];
  disponivel: boolean;
  versao: number;
}

export interface DialogStep {
  fala: string;
  traducao: string;
  tarefa: string;
  aceitas: string[];
  /** Expressões regulares (para respostas livres como o próprio nome). */
  padroes?: string[];
  modelo: string;
  explicacao: string;
  alternativa: string;
}

export interface Dialog {
  id: string;
  lang: Lang;
  cenario: string;
  titulo: string;
  nivel: Nivel;
  passos: DialogStep[];
}

export interface Track {
  id: string;
  lang: Lang;
  nome: string;
  disponivel: boolean;
}

/** Cartão FSRS serializável (datas em ISO). */
export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  /** 0 nova, 1 aprendendo, 2 revisão, 3 reaprendendo. */
  state: 0 | 1 | 2 | 3;
  last_review: string | null;
}

/** Nota FSRS: 1 Errei (Again), 2 Difícil (Hard), 3 Bom (Good), 4 Fácil (Easy). */
export type Nota = 1 | 2 | 3 | 4;

export interface ReviewState {
  wordId: string;
  lang: Lang;
  algoritmo: 'fsrs-6';
  card: StoredCard;
  /** Data local (AAAA-MM-DD) do vencimento, derivada de card.due. */
  due: string;
  /** Contagem de erros (prioriza jogos e revisões). */
  dificuldade: number;
  vistaEm: string;
  /** Dias distintos com recuperação ativa correta. */
  acertosDias: string[];
  /** Modalidades com recuperação ativa correta. */
  modalidades: string[];
}

export type Modalidade =
  | 'revisao'
  | 'memoria'
  | 'ditado'
  | 'frase'
  | 'traducao'
  | 'cirilico'
  | 'licao'
  | 'fala'
  | 'dialogo'
  | 'video';

export interface Attempt {
  /** Chave de idempotência. */
  id: string;
  lang: Lang;
  itemId: string;
  itemTipo: 'palavra' | 'licao' | 'letra' | 'dialogo' | 'video' | 'frase';
  modalidade: Modalidade;
  acerto: boolean;
  data: string;
  resposta?: string;
  esperado?: string;
  /** Nota FSRS aplicada, quando houve recuperação ativa. */
  nota?: Nota;
}

export interface Video {
  id: string;
  lang: Lang;
  url: string;
  titulo: string;
  nivel: Nivel;
  duracaoMin: number | null;
  tema: string;
}

export interface DailyVideo {
  lang: Lang;
  data: string;
  videoId: string;
  status: 'pendente' | 'feito' | 'substituido';
  motivo?: string;
  respostas?: string[];
  compreensao?: number;
}

export interface GameResult {
  id: string;
  lang: Lang;
  jogo: string;
  data: string;
  acertos: number;
  total: number;
}

export interface Enrollment {
  nivel: Nivel;
  meta: Meta;
  definido: boolean;
}

export interface Settings {
  idioma: Lang;
  translit: 'auto' | 'sempre' | 'nunca';
  vozVelocidade: number;
  micConsent: boolean;
  /** Retenção desejada do FSRS (0,90 por padrão). */
  retencao: number;
}

export interface AppData {
  schema: 2;
  enrollments: Record<Lang, Enrollment>;
  customWords: Word[];
  reviews: ReviewState[];
  attempts: Attempt[];
  videos: Video[];
  dailyVideos: DailyVideo[];
  games: GameResult[];
  /** Segundos de estudo ativo por idioma e data. */
  tempo: { lang: Lang; data: string; segundos: number }[];
  settings: Settings;
}
