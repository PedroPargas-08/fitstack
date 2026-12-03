import type { Food } from './types';

/* Open Food Facts (ODbL): consulta por código de barras. Só leitura; nenhum dado pessoal é enviado. */

/** EAN-8, EAN-13, UPC-A (12) e GTIN-14 com dígito verificador válido. */
export function validBarcode(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const num = (v: unknown, max: number): number | null => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 10) / 10 : null;
};

export interface OffCandidate {
  food: Omit<Food, 'id'>;
  marca: string;
  /** Quantidade declarada na embalagem (sugestão; o usuário confirma). */
  quantidade: { valor: number; unidade: 'g' | 'ml' } | null;
  faltantes: string[];
}

/** Converte a resposta da API em candidato. Nada ausente é inventado: vira null e é listado. */
export function parseOffProduct(json: unknown, code: string): OffCandidate | null {
  const j = json as { status?: number; product?: Record<string, unknown> };
  if (!j || j.status !== 1 || !j.product) return null;
  const p = j.product;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const nome = String(p.product_name_pt || p.product_name || '').trim();
  if (!nome) return null;
  const kcal = num(n['energy-kcal_100g'], 900);
  const proteina = num(n.proteins_100g, 100);
  const carboidrato = num(n.carbohydrates_100g, 100);
  const gordura = num(n.fat_100g, 100);
  const faltantes = Object.entries({ kcal, proteína: proteina, carboidrato, gordura })
    .filter(([, v]) => v === null)
    .map(([k]) => k);
  const qv = num(p.product_quantity, 100000);
  const qu = String(p.product_quantity_unit ?? '').toLowerCase();
  return {
    food: {
      nome,
      estado: 'pronto',
      categoria: 'Outros',
      kcal,
      proteina,
      carboidrato,
      gordura,
      fonte: `Open Food Facts (código ${code}) — conferir com o rótulo`,
      gramasPorUnidade: null,
      densidade: null,
      precoPorKg: null,
      codigoBarras: code,
    },
    marca: String(p.brands ?? '').split(',')[0].trim(),
    quantidade: qv !== null && (qu === 'g' || qu === 'ml') ? { valor: qv, unidade: qu } : null,
    faltantes,
  };
}
