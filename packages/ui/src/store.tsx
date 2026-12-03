import { get as idbGet, set as idbSet } from 'idb-keyval';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Skeleton, useToast } from './components';
import { usePersistentStore } from './util';

export interface AppStore<T> {
  data: T;
  /** Aplica uma transformação pura; erros viram toast e retornam false. */
  act: (fn: (d: T) => T, ok?: string) => boolean;
  replace: (d: T) => void;
}

type Updater<T> = (fn: (s: T) => T) => void;

/**
 * Estado persistido no IndexedDB (revisão offline do LinguaTrack). Escritas em fila, na ordem.
 * Sem IndexedDB (modo privado antigo), cai para localStorage.
 */
function useIdbStore<T>(key: string, init: () => T, migrate: (raw: unknown) => T): [T | null, Updater<T>] {
  const [state, setState] = useState<T | null>(null);
  const ref = useRef<T | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    let alive = true;
    (async () => {
      let value: T;
      try {
        const raw = await idbGet(key);
        value = raw ? migrate(raw) : init();
      } catch {
        try {
          const ls = localStorage.getItem(key);
          value = ls ? migrate(JSON.parse(ls)) : init();
        } catch {
          value = init();
        }
      }
      if (alive) {
        ref.current = value;
        setState(value);
      }
    })();
    return () => {
      alive = false;
    };
  }, [key, init, migrate]);
  const update = useCallback<Updater<T>>(
    (fn) => {
      if (ref.current === null) throw new Error('Dados ainda carregando');
      const next = fn(ref.current);
      ref.current = next;
      setState(next);
      chain.current = chain.current
        .then(() => idbSet(key, next))
        .catch(() => {
          try {
            localStorage.setItem(key, JSON.stringify(next));
          } catch {
            /* sem espaço */
          }
        });
    },
    [key],
  );
  return [state, update];
}

/** Cria Provider + hook de estado local-first persistido (mesmo comportamento nos apps). */
export function createAppStore<T>(key: string, seed: () => T, migrate: (raw: unknown) => T, opts: { storage?: 'local' | 'idb' } = {}) {
  const Ctx = createContext<AppStore<T> | null>(null);
  const useBackend: (k: string, i: () => T, m: (r: unknown) => T) => [T | null, Updater<T>] =
    opts.storage === 'idb' ? useIdbStore : (k, i, m) => usePersistentStore<T>(k, i, m) as unknown as [T, Updater<T>];
  function Provider({ children }: { children: ReactNode }) {
    const [data, update] = useBackend(key, seed, migrate);
    const toast = useToast();
    const act = useCallback(
      (fn: (d: T) => T, ok?: string) => {
        try {
          update(fn);
          if (ok) toast(ok);
          return true;
        } catch (e) {
          toast((e as Error).message, 'error');
          return false;
        }
      },
      [update, toast],
    );
    const replace = useCallback((d: T) => update(() => d), [update]);
    if (data === null)
      return (
        <div style={{ padding: 16, display: 'grid', gap: 12 }} aria-busy="true" aria-label="Carregando dados">
          <Skeleton height={56} />
          <Skeleton height={120} />
          <Skeleton height={120} />
        </div>
      );
    return <Ctx.Provider value={{ data, act, replace }}>{children}</Ctx.Provider>;
  }
  function useStore() {
    const s = useContext(Ctx);
    if (!s) throw new Error('Provider ausente');
    return s;
  }
  return { Provider, useStore };
}
