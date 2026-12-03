import { useCallback, useEffect, useRef, useState } from 'react';

/** Identificador único (para sincronização futura e idempotência). */
export const uid = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Data local no formato AAAA-MM-DD. */
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** Data local: timestamps completos (ISO com hora) são convertidos para o fuso do aparelho. */
const localDay = (iso: string) => (iso.length > 10 ? isoDate(new Date(iso)) : iso);
export const fmtDate = (iso: string) => {
  const [y, m, d] = localDay(iso).split('-');
  return `${d}/${m}/${y}`;
};
export const fmtShort = (iso: string) => {
  const [, m, d] = localDay(iso).split('-');
  return `${d}/${m}`;
};
export const fmtNum = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined || Number.isNaN(v)
    ? '—'
    : v.toLocaleString('pt-BR', { maximumFractionDigits: digits });

/** Converte texto de input numérico (aceita vírgula) em número ou null. */
export function parseNum(s: string): number | null {
  if (s.trim() === '') return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Estado persistido em localStorage, gravado de forma síncrona a cada alteração. */
export function usePersistentStore<T>(key: string, init: () => T, migrate?: (raw: unknown) => T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return migrate ? migrate(JSON.parse(raw)) : (JSON.parse(raw) as T);
    } catch {
      /* dados corrompidos ou armazenamento indisponível: começa do zero */
    }
    return init();
  });
  const ref = useRef(state);
  const update = useCallback(
    (fn: (s: T) => T) => {
      const next = fn(ref.current);
      ref.current = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* sem espaço / modo privado */
      }
      setState(next);
    },
    [key],
  );
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key && e.newValue) {
        ref.current = JSON.parse(e.newValue);
        setState(ref.current);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);
  return [state, update] as const;
}

export function downloadFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function pickFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? await f.text() : null);
    };
    input.click();
  });
}

/** Registra o service worker (funcionamento offline) apenas no build de produção. */
export function registerSW() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

/** Força re-render periódico (cronômetros). */
export function useNow(intervalMs = 1000, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, active]);
  return now;
}
