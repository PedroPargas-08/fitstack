import { get, set } from 'idb-keyval';
import { parseOffProduct, validBarcode, type OffCandidate } from './domain/off';

const CACHE_DIAS = 30;
const LIMITE_MIN = 10; // abaixo do limite público de 15 leituras/min por IP
const recent: number[] = [];

export type LookupResult = { kind: 'found'; candidate: OffCandidate; cache: boolean } | { kind: 'not-found' } | { kind: 'error'; message: string };

/** Consulta com cache local de 30 dias e limite interno por minuto. */
export async function lookupBarcode(code: string): Promise<LookupResult> {
  if (!validBarcode(code)) return { kind: 'error', message: 'Código inválido. Confira os números.' };
  const key = `nutristock:off:${code}`;
  try {
    const hit = (await get(key)) as { em: number; json: unknown } | undefined;
    if (hit && Date.now() - hit.em < CACHE_DIAS * 86400000) {
      const c = parseOffProduct(hit.json, code);
      return c ? { kind: 'found', candidate: c, cache: true } : { kind: 'not-found' };
    }
  } catch {
    /* sem IndexedDB: segue sem cache */
  }
  if (!navigator.onLine) return { kind: 'error', message: 'Sem internet. Cadastre manualmente ou tente depois.' };
  const now = Date.now();
  while (recent.length && now - recent[0] > 60000) recent.shift();
  if (recent.length >= LIMITE_MIN) return { kind: 'error', message: 'Muitas consultas seguidas. Aguarde um minuto.' };
  recent.push(now);
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_pt,brands,nutriments,product_quantity,product_quantity_unit`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.status === 404) {
      await set(key, { em: now, json: { status: 0 } }).catch(() => {});
      return { kind: 'not-found' };
    }
    if (!res.ok) return { kind: 'error', message: `Open Food Facts indisponível (${res.status}). Cadastre manualmente.` };
    const json = await res.json();
    await set(key, { em: now, json }).catch(() => {});
    const c = parseOffProduct(json, code);
    return c ? { kind: 'found', candidate: c, cache: false } : { kind: 'not-found' };
  } catch {
    return { kind: 'error', message: 'Falha de rede ao consultar o produto. Cadastre manualmente.' };
  }
}
