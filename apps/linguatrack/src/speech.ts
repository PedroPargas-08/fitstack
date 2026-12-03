import { useEffect, useState } from 'react';
import type { Lang } from './domain/types';
import { speechLang } from './domain/logic';

/* Síntese e reconhecimento de voz do próprio navegador (gratuitos). Não são avaliação fonética. */

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Vozes carregam de forma assíncrona no Chrome: expõe estado de carregamento. */
export function useVoices(l: Lang) {
  const [state, setState] = useState<{ loading: boolean; voice: SpeechSynthesisVoice | null }>({ loading: ttsSupported(), voice: null });
  useEffect(() => {
    if (!ttsSupported()) return;
    const pick = () => {
      const vs = speechSynthesis.getVoices();
      if (!vs.length) return false;
      const code = speechLang(l);
      const v = vs.find((x) => x.lang === code) ?? vs.find((x) => x.lang.startsWith(l)) ?? null;
      setState({ loading: false, voice: v });
      return true;
    };
    if (pick()) return;
    const on = () => pick();
    speechSynthesis.addEventListener('voiceschanged', on);
    const t = setTimeout(() => setState((s) => ({ ...s, loading: false })), 3000);
    return () => {
      speechSynthesis.removeEventListener('voiceschanged', on);
      clearTimeout(t);
    };
  }, [l]);
  return state;
}

export function speak(text: string, l: Lang, rate: number, voice: SpeechSynthesisVoice | null) {
  if (!ttsSupported()) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\u0301/g, ''));
  u.lang = speechLang(l);
  u.rate = rate;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
  return true;
}

type Rec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};

export const recognitionSupported = () =>
  typeof window !== 'undefined' && !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);

export type ListenError = 'negado' | 'sem-fala' | 'rede' | 'indisponivel' | 'outro';

/** Escuta uma frase. O áudio não é gravado pelo app; o Chrome pode processá-lo em servidor do Google. */
export function listen(l: Lang): { promise: Promise<string>; abort: () => void } {
  const W = window as unknown as Record<string, new () => Rec>;
  const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
  if (!Ctor) return { promise: Promise.reject<string>('indisponivel'), abort: () => {} };
  const rec = new Ctor();
  rec.lang = speechLang(l);
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let done = false;
  const promise = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      done = true;
      resolve(e.results[0]?.[0]?.transcript ?? '');
    };
    rec.onerror = (e) => {
      done = true;
      const map: Record<string, ListenError> = {
        'not-allowed': 'negado',
        'service-not-allowed': 'negado',
        'no-speech': 'sem-fala',
        network: 'rede',
        'audio-capture': 'indisponivel',
      };
      reject(map[e.error] ?? 'outro');
    };
    rec.onend = () => {
      if (!done) reject('sem-fala');
    };
  });
  rec.start();
  return { promise, abort: () => rec.abort() };
}

export const listenErrorText: Record<ListenError, string> = {
  negado: 'Permissão de microfone negada. Você pode continuar digitando a resposta.',
  'sem-fala': 'Não ouvi nada. Tente de novo, mais perto do microfone.',
  rede: 'O reconhecimento de fala precisa de internet. Responda digitando.',
  indisponivel: 'Reconhecimento de fala indisponível neste navegador. Responda digitando.',
  outro: 'Não foi possível reconhecer. Responda digitando.',
};

export function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const a = () => setOn(true);
    const b = () => setOn(false);
    window.addEventListener('online', a);
    window.addEventListener('offline', b);
    return () => {
      window.removeEventListener('online', a);
      window.removeEventListener('offline', b);
    };
  }, []);
  return on;
}
