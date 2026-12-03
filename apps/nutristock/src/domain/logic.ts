import { daysBetween, isoDate, uid } from '@ui';
import type { AppData, Food, MealLog, Nutri, Recipe, RecipeItem, StockItem, Unidade } from './types';

export const clone = <T,>(v: T): T => structuredClone(v);
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export const foodById = (data: AppData, id: string) => data.foods.find((f) => f.id === id);
export const foodLabel = (f: Food | undefined) => (f ? `${f.nome}${f.estado !== 'pronto' ? ` (${f.estado})` : ''}` : 'Alimento removido');

export const UNIDADES: { value: Unidade; label: string }[] = [
  { value: 'g', label: 'g' },
  { value: 'kg', label: 'kg' },
  { value: 'ml', label: 'ml' },
  { value: 'L', label: 'L' },
  { value: 'un', label: 'unidade(s)' },
];

/* ---------------- Unidades ---------------- */

/** Converte para gramas. Volume só com densidade conhecida; unidade só com peso por unidade. */
export function toGrams(q: number, u: Unidade, food: Food): number | null {
  switch (u) {
    case 'g':
      return q;
    case 'kg':
      return q * 1000;
    case 'un':
      return food.gramasPorUnidade ? q * food.gramasPorUnidade : null;
    case 'ml':
      return food.densidade ? q * food.densidade : null;
    case 'L':
      return food.densidade ? q * 1000 * food.densidade : null;
  }
}

export function fromGrams(g: number, u: Unidade, food: Food): number | null {
  const one = toGrams(1, u, food);
  return one ? g / one : null;
}

/** Normaliza unidades compatíveis (g↔kg, ml↔L). */
export function sameDimension(a: Unidade, b: Unidade) {
  const dim = (u: Unidade) => (u === 'g' || u === 'kg' ? 'm' : u === 'ml' || u === 'L' ? 'v' : 'u');
  return dim(a) === dim(b);
}

export function fmtQty(q: number | null, u: Unidade) {
  if (q === null) return 'quantidade desconhecida';
  const v = q.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return u === 'un' ? `${v} un` : `${v} ${u}`;
}

/* ---------------- Validade ---------------- */

export function daysToExpiry(item: StockItem, today = isoDate()): number | null {
  return item.validade ? daysBetween(today, item.validade) : null;
}
export const isExpired = (item: StockItem, today = isoDate()) => {
  const d = daysToExpiry(item, today);
  return d !== null && d < 0;
};

/* ---------------- Estoque ---------------- */

export function validateQty(q: number | null) {
  if (q !== null && (!Number.isFinite(q) || q < 0)) throw new Error('Quantidade não pode ser negativa');
}

export function addStock(
  data: AppData,
  input: { foodId: string; quantidade: number | null; unidade: Unidade; validade: string | null },
  now = new Date(),
): AppData {
  if (!foodById(data, input.foodId)) throw new Error('Selecione um alimento');
  validateQty(input.quantidade);
  const next = clone(data);
  const item: StockItem = { id: uid(), ...input, criadoEm: now.toISOString() };
  next.stock.push(item);
  if (input.quantidade !== null)
    next.movements.push({ id: uid(), stockId: item.id, foodId: item.foodId, delta: input.quantidade, unidade: item.unidade, data: now.toISOString(), motivo: 'entrada' });
  return next;
}

export function editStock(data: AppData, id: string, patch: Partial<Omit<StockItem, 'id' | 'criadoEm'>>, now = new Date()): AppData {
  const next = clone(data);
  const item = next.stock.find((s) => s.id === id);
  if (!item) throw new Error('Item não encontrado');
  if ('quantidade' in patch) validateQty(patch.quantidade ?? null);
  const before = item.quantidade;
  Object.assign(item, patch);
  if (before !== item.quantidade && before !== null && item.quantidade !== null)
    next.movements.push({ id: uid(), stockId: id, foodId: item.foodId, delta: round(item.quantidade - before), unidade: item.unidade, data: now.toISOString(), motivo: 'ajuste' });
  return next;
}

export function removeStock(data: AppData, id: string, now = new Date()): AppData {
  const next = clone(data);
  const item = next.stock.find((s) => s.id === id);
  if (!item) return data;
  next.stock = next.stock.filter((s) => s.id !== id);
  if (item.quantidade)
    next.movements.push({ id: uid(), stockId: id, foodId: item.foodId, delta: -item.quantidade, unidade: item.unidade, data: now.toISOString(), motivo: 'removido' });
  return next;
}

/** Consumo avulso de um item do estoque (na unidade do próprio item). */
export function consumeStock(data: AppData, id: string, amount: number, now = new Date()): AppData {
  const next = clone(data);
  const item = next.stock.find((s) => s.id === id);
  if (!item) throw new Error('Item não encontrado');
  if (!(amount > 0)) throw new Error('Informe uma quantidade maior que zero');
  if (item.quantidade === null) throw new Error('Quantidade desconhecida: edite o item para informar quanto há antes de descontar');
  if (amount > item.quantidade + 1e-9) throw new Error(`Saldo insuficiente: há ${fmtQty(item.quantidade, item.unidade)}`);
  item.quantidade = round(item.quantidade - amount);
  next.movements.push({ id: uid(), stockId: id, foodId: item.foodId, delta: -amount, unidade: item.unidade, data: now.toISOString(), motivo: 'consumo' });
  if (item.quantidade <= 0) next.stock = next.stock.filter((s) => s.id !== id);
  return next;
}

/* ---------------- Disponibilidade e receitas ---------------- */

export type ItemStatus = 'ok' | 'desconhecido' | 'insuficiente' | 'faltante';

export interface Availability {
  status: ItemStatus;
  haveG: number;
  hasUnknown: boolean;
  expiredOnly: boolean;
  soonestExpiry: number | null;
}

/** Itens utilizáveis do alimento: não vencidos, ordenados por validade (primeiro a vencer, primeiro a sair). */
function usable(data: AppData, foodId: string, today: string) {
  return data.stock
    .filter((s) => s.foodId === foodId && !isExpired(s, today))
    .sort((a, b) => (a.validade ?? '9999') .localeCompare(b.validade ?? '9999'));
}

export function availability(data: AppData, foodId: string, needG: number, today = isoDate()): Availability {
  const food = foodById(data, foodId);
  const all = data.stock.filter((s) => s.foodId === foodId);
  const items = usable(data, foodId, today);
  let haveG = 0;
  let hasUnknown = false;
  for (const s of items) {
    const g = s.quantidade === null || !food ? null : toGrams(s.quantidade, s.unidade, food);
    if (g === null) hasUnknown = true;
    else haveG += g;
  }
  const exp = items.map((s) => daysToExpiry(s, today)).filter((d): d is number => d !== null);
  const status: ItemStatus = haveG + 1e-9 >= needG ? 'ok' : hasUnknown ? 'desconhecido' : haveG > 0 ? 'insuficiente' : 'faltante';
  return {
    status,
    haveG,
    hasUnknown,
    expiredOnly: all.length > 0 && items.length === 0,
    soonestExpiry: exp.length ? Math.min(...exp) : null,
  };
}

export interface NutritionResult {
  porPorcao: Nutri;
  faltantes: string[];
}

/** nutriente = gramas × valor por 100 g / 100, dividido pelo número de porções. */
export function nutrition(data: AppData, items: RecipeItem[], porcoes: number): NutritionResult {
  const tot: Nutri = { kcal: 0, proteina: 0, carboidrato: 0, gordura: 0 };
  const faltantes = new Set<string>();
  for (const it of items) {
    const f = foodById(data, it.foodId);
    if (!f) {
      faltantes.add('Alimento removido');
      continue;
    }
    for (const k of ['kcal', 'proteina', 'carboidrato', 'gordura'] as const) {
      const v = f[k];
      if (v === null) faltantes.add(foodLabel(f));
      else tot[k] += (it.quantidadeG * v) / 100;
    }
  }
  const p = Math.max(porcoes, 1e-9);
  return {
    porPorcao: {
      kcal: round(tot.kcal / p, 0),
      proteina: round(tot.proteina / p, 1),
      carboidrato: round(tot.carboidrato / p, 1),
      gordura: round(tot.gordura / p, 1),
    },
    faltantes: [...faltantes],
  };
}

export function allergensIn(data: AppData, foodIds: string[]): string[] {
  const out = new Set<string>();
  for (const a of data.profile.alergias) {
    const na = norm(a);
    if (!na) continue;
    for (const id of foodIds) {
      const f = foodById(data, id);
      if (f && (norm(f.nome).includes(na) || norm(f.categoria).includes(na))) out.add(`${a} (${foodLabel(f)})`);
    }
  }
  return [...out];
}

export interface RecipeMatch {
  recipe: Recipe;
  items: { foodId: string; needG: number; food: Food | undefined; av: Availability }[];
  executable: boolean;
  missing: number;
  soonestExpiry: number | null;
  nutri: NutritionResult;
  custoPorPorcao: number | null;
  alergenos: string[];
  usesExpired: boolean;
}

export function matchRecipe(data: AppData, recipe: Recipe, today = isoDate()): RecipeMatch {
  const items = recipe.items.map((it) => ({
    foodId: it.foodId,
    needG: it.quantidadeG,
    food: foodById(data, it.foodId),
    av: availability(data, it.foodId, it.quantidadeG, today),
  }));
  const missing = items.filter((i) => i.av.status === 'faltante' || i.av.status === 'insuficiente').length;
  const exp = items.map((i) => i.av.soonestExpiry).filter((d): d is number => d !== null);
  let custo: number | null = 0;
  for (const i of items) {
    if (!i.food || i.food.precoPorKg === null) {
      custo = null;
      break;
    }
    custo += (i.needG / 1000) * i.food.precoPorKg;
  }
  return {
    recipe,
    items,
    executable: missing === 0,
    missing,
    soonestExpiry: exp.length ? Math.min(...exp) : null,
    nutri: nutrition(data, recipe.items, recipe.porcoes),
    custoPorPorcao: custo === null ? null : round(custo / recipe.porcoes),
    alergenos: allergensIn(data, recipe.items.map((i) => i.foodId)),
    usesExpired: items.some((i) => i.av.expiredOnly),
  };
}

/** Ranking: executáveis → validade mais próxima → proteína por porção → menos faltantes. */
export function rankRecipes(data: AppData, today = isoDate()): RecipeMatch[] {
  return data.recipes
    .map((r) => matchRecipe(data, r, today))
    .sort((a, b) => {
      if (a.executable !== b.executable) return a.executable ? -1 : 1;
      const ea = a.soonestExpiry ?? 9999;
      const eb = b.soonestExpiry ?? 9999;
      if (ea !== eb) return ea - eb;
      if (a.nutri.porPorcao.proteina !== b.nutri.porPorcao.proteina) return b.nutri.porPorcao.proteina - a.nutri.porPorcao.proteina;
      return a.missing - b.missing;
    });
}

/* ---------------- Baixa de estoque (atômica) ---------------- */

interface Deduction {
  stockId: string;
  delta: number;
}

/** Planeja o desconto FEFO. Lança erro se não houver saldo (nada é alterado). */
function planDeduction(data: AppData, foodId: string, needG: number, today: string): { deductions: Deduction[]; assumedFromUnknown: boolean } {
  const food = foodById(data, foodId);
  if (!food) throw new Error('Alimento não encontrado');
  let remaining = needG;
  const deductions: Deduction[] = [];
  let hasUnknown = false;
  for (const s of usable(data, foodId, today)) {
    if (remaining <= 1e-9) break;
    const g = s.quantidade === null ? null : toGrams(s.quantidade, s.unidade, food);
    if (g === null) {
      hasUnknown = true;
      continue;
    }
    const takeG = Math.min(g, remaining);
    const delta = fromGrams(takeG, s.unidade, food)!;
    if (delta > 0) deductions.push({ stockId: s.id, delta: round(delta, 3) });
    remaining -= takeG;
  }
  if (remaining > 1e-6 && !hasUnknown) {
    const have = round(needG - remaining, 0);
    throw new Error(`Saldo insuficiente de ${foodLabel(food)}: precisa ${round(needG, 0)} g, há ${have} g utilizáveis`);
  }
  return { deductions, assumedFromUnknown: remaining > 1e-6 };
}

export class DuplicateError extends Error {}

export function registerMeal(
  data: AppData,
  input: { recipeId: string; porcoes: number; idemKey: string; descontar: boolean; data?: string; hora?: string },
  now = new Date(),
): AppData {
  if (data.meals.some((m) => m.idemKey === input.idemKey)) throw new DuplicateError('Esta refeição já foi registrada.');
  const recipe = data.recipes.find((r) => r.id === input.recipeId);
  if (!recipe) throw new Error('Receita não encontrada');
  if (!(input.porcoes > 0)) throw new Error('Porções devem ser maiores que zero');
  const factor = input.porcoes / recipe.porcoes;
  const items = recipe.items.map((i) => ({ foodId: i.foodId, quantidadeG: i.quantidadeG * factor }));
  return commitMeal(data, {
    tipo: 'receita',
    refId: recipe.id,
    nome: recipe.nome,
    porcoes: input.porcoes,
    gramas: null,
    items,
    idemKey: input.idemKey,
    descontar: input.descontar,
    data: input.data,
    hora: input.hora,
    now,
  });
}

export function logFood(
  data: AppData,
  input: { foodId: string; gramas: number; idemKey: string; descontar: boolean; data?: string; hora?: string },
  now = new Date(),
): AppData {
  if (data.meals.some((m) => m.idemKey === input.idemKey)) throw new DuplicateError('Este registro já foi feito.');
  const food = foodById(data, input.foodId);
  if (!food) throw new Error('Selecione um alimento');
  if (!(input.gramas > 0)) throw new Error('Informe a quantidade em gramas');
  return commitMeal(data, {
    tipo: 'alimento',
    refId: food.id,
    nome: foodLabel(food),
    porcoes: 1,
    gramas: input.gramas,
    items: [{ foodId: food.id, quantidadeG: input.gramas }],
    idemKey: input.idemKey,
    descontar: input.descontar,
    data: input.data,
    hora: input.hora,
    now,
  });
}

function commitMeal(
  data: AppData,
  m: {
    tipo: MealLog['tipo'];
    refId: string;
    nome: string;
    porcoes: number;
    gramas: number | null;
    items: RecipeItem[];
    idemKey: string;
    descontar: boolean;
    data?: string;
    hora?: string;
    now: Date;
  },
): AppData {
  const today = isoDate(m.now);
  // 1) Planejar tudo antes de alterar (transação atômica).
  const plans = m.descontar ? m.items.map((i) => planDeduction(data, i.foodId, i.quantidadeG, today)) : [];
  // 2) Aplicar.
  const next = clone(data);
  for (const p of plans)
    for (const d of p.deductions) {
      const s = next.stock.find((x) => x.id === d.stockId)!;
      s.quantidade = round((s.quantidade ?? 0) - d.delta, 3);
      next.movements.push({ id: uid(), stockId: s.id, foodId: s.foodId, delta: -d.delta, unidade: s.unidade, data: m.now.toISOString(), motivo: `refeição: ${m.nome}` });
    }
  next.stock = next.stock.filter((s) => s.quantidade === null || s.quantidade > 1e-6);
  const n = nutrition(data, m.items, 1);
  next.meals.push({
    id: uid(),
    data: m.data ?? today,
    hora: m.hora ?? m.now.toTimeString().slice(0, 5),
    tipo: m.tipo,
    refId: m.refId,
    nome: m.nome,
    porcoes: m.porcoes,
    gramas: m.gramas,
    nutri: n.porPorcao,
    faltantes: n.faltantes,
    descontouEstoque: m.descontar,
    idemKey: m.idemKey,
  });
  return next;
}

export function deleteMeal(data: AppData, id: string): AppData {
  return { ...data, meals: data.meals.filter((m) => m.id !== id) };
}

/* ---------------- Diário ---------------- */

export function dayTotals(data: AppData, day: string): Nutri & { refeicoes: number; incompleto: boolean } {
  const meals = data.meals.filter((m) => m.data === day);
  return {
    kcal: round(meals.reduce((a, m) => a + m.nutri.kcal, 0), 0),
    proteina: round(meals.reduce((a, m) => a + m.nutri.proteina, 0), 1),
    carboidrato: round(meals.reduce((a, m) => a + m.nutri.carboidrato, 0), 1),
    gordura: round(meals.reduce((a, m) => a + m.nutri.gordura, 0), 1),
    refeicoes: meals.length,
    incompleto: meals.some((m) => m.faltantes.length > 0),
  };
}

export function mealsBetween(data: AppData, from: string, to: string) {
  return data.meals.filter((m) => m.data >= from && m.data <= to).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
}

export function exportCsv(data: AppData, from: string, to: string): string {
  const head = ['data', 'hora', 'tipo', 'nome', 'porcoes', 'gramas', 'kcal', 'proteina_g', 'carboidrato_g', 'gordura_g', 'dados_faltantes', 'descontou_estoque'];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = mealsBetween(data, from, to).map((m) =>
    [m.data, m.hora, m.tipo, m.nome, m.porcoes, m.gramas, m.nutri.kcal, m.nutri.proteina, m.nutri.carboidrato, m.nutri.gordura, m.faltantes.join(' / '), m.descontouEstoque ? 'sim' : 'nao']
      .map(esc)
      .join(','),
  );
  return [head.join(','), ...rows].join('\n');
}

export function exportMarkdown(data: AppData, from: string, to: string): string {
  const meals = mealsBetween(data, from, to);
  const days = [...new Set(meals.map((m) => m.data))];
  const out = [`# NutriStock — diário alimentar`, `Período: ${from} a ${to}`, ''];
  for (const d of days) {
    const t = dayTotals(data, d);
    out.push(`## ${d}`, `Total: ${t.kcal} kcal · proteína ${t.proteina} g · carboidrato ${t.carboidrato} g · gordura ${t.gordura} g${t.incompleto ? ' (dados incompletos)' : ''}`);
    for (const m of meals.filter((x) => x.data === d))
      out.push(`- ${m.hora} ${m.nome} (${m.porcoes} porção(ões)${m.gramas ? `, ${m.gramas} g` : ''}): ${m.nutri.kcal} kcal, ${m.nutri.proteina} g proteína${m.faltantes.length ? ` — sem dados: ${m.faltantes.join(', ')}` : ''}`);
    out.push('');
  }
  out.push('Valores estimados a partir de tabelas de referência; não substituem avaliação profissional.');
  return out.join('\n');
}

export function exportJson(data: AppData, from: string, to: string) {
  const meals = mealsBetween(data, from, to);
  const days = [...new Set(meals.map((m) => m.data))];
  return {
    app: 'NutriStock',
    periodo: { de: from, ate: to },
    perfil: { ...data.profile },
    totaisPorDia: days.map((d) => ({ data: d, ...dayTotals(data, d) })),
    refeicoes: meals,
    aviso: 'Valores estimados a partir de tabelas de referência; não substituem avaliação profissional.',
  };
}

/* ---------------- Lista de compras ---------------- */

export function addShopping(data: AppData, nome: string, quantidade = '', foodId: string | null = null): AppData {
  if (!nome.trim()) throw new Error('Informe o item');
  if (foodId && data.shopping.some((s) => s.foodId === foodId && !s.comprado)) return data;
  return { ...data, shopping: [...data.shopping, { id: uid(), nome: nome.trim(), foodId, quantidade, comprado: false }] };
}

export function addMissingToShopping(data: AppData, match: RecipeMatch): AppData {
  let next = data;
  for (const i of match.items)
    if (i.av.status === 'faltante' || i.av.status === 'insuficiente')
      next = addShopping(next, foodLabel(i.food), `${Math.ceil(i.needG - i.av.haveG)} g`, i.foodId);
  return next;
}

export function migrate(raw: unknown): AppData {
  const d = raw as AppData;
  if (!d || d.schema !== 1 || !Array.isArray(d.stock)) throw new Error('Arquivo inválido');
  return d;
}
