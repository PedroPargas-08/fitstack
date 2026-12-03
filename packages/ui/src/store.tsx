import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { useToast } from './components';
import { usePersistentStore } from './util';

export interface AppStore<T> {
  data: T;
  /** Aplica uma transformação pura; erros viram toast e retornam false. */
  act: (fn: (d: T) => T, ok?: string) => boolean;
  replace: (d: T) => void;
}

/** Cria Provider + hook de estado local-first persistido (mesmo comportamento nos dois apps). */
export function createAppStore<T>(key: string, seed: () => T, migrate: (raw: unknown) => T) {
  const Ctx = createContext<AppStore<T> | null>(null);
  function Provider({ children }: { children: ReactNode }) {
    const [data, update] = usePersistentStore<T>(key, seed, migrate);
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
    return <Ctx.Provider value={{ data, act, replace }}>{children}</Ctx.Provider>;
  }
  function useStore() {
    const s = useContext(Ctx);
    if (!s) throw new Error('Provider ausente');
    return s;
  }
  return { Provider, useStore };
}
