import { describe, expect, it } from 'vitest';
import { seedData } from './seed';
import {
  addMissingToShopping,
  addStock,
  availability,
  consumeStock,
  DuplicateError,
  editStock,
  exportCsv,
  foodById,
  logFood,
  matchRecipe,
  nutrition,
  rankRecipes,
  registerMeal,
  removeStock,
  toGrams,
} from './logic';
import type { AppData, Unidade } from './types';

const NOW = new Date('2026-12-02T12:00:00');
const TODAY = '2026-12-02';
const add = (d: AppData, foodId: string, quantidade: number | null, unidade: Unidade, validade: string | null = null) =>
  addStock(d, { foodId, quantidade, unidade, validade }, NOW);
const recipe = (d: AppData, id: string) => d.recipes.find((r) => r.id === id)!;

describe('unidades', () => {
  it('normaliza unidades compatíveis e não converte volume sem densidade', () => {
    const d = seedData();
    const leite = foodById(d, 'leite')!;
    const tomate = foodById(d, 'tomate')!;
    expect(toGrams(2, 'kg', tomate)).toBe(2000);
    expect(toGrams(1, 'L', leite)).toBeCloseTo(1030);
    expect(toGrams(500, 'ml', tomate)).toBeNull();
    expect(toGrams(3, 'un', tomate)).toBeNull();
    expect(toGrams(3, 'un', foodById(d, 'ovo')!)).toBe(150);
  });
});

describe('estoque', () => {
  it('adiciona, edita e remove com movimentações', () => {
    let d = add(seedData(), 'arroz-cru', 1, 'kg');
    const id = d.stock[0].id;
    d = editStock(d, id, { quantidade: 0.8 }, NOW);
    expect(d.stock[0].quantidade).toBe(0.8);
    d = removeStock(d, id, NOW);
    expect(d.stock).toHaveLength(0);
    expect(d.movements.map((m) => m.motivo)).toEqual(['entrada', 'ajuste', 'removido']);
  });

  it('mantém quantidade desconhecida como desconhecida', () => {
    const d = add(seedData(), 'tomate', null, 'un');
    expect(d.stock[0].quantidade).toBeNull();
    expect(() => consumeStock(d, d.stock[0].id, 1)).toThrow(/desconhecida/);
  });

  it('impede saldo negativo e valores negativos', () => {
    const d = add(seedData(), 'ovo', 2, 'un');
    expect(() => consumeStock(d, d.stock[0].id, 3)).toThrow(/insuficiente/);
    expect(() => add(seedData(), 'ovo', -1, 'un')).toThrow(/negativa/);
  });
});

describe('receitas', () => {
  it('calcula nutrientes = g × valor/100 ÷ porções', () => {
    const d = seedData();
    const n = nutrition(d, [{ foodId: 'ovo', quantidadeG: 200 }], 2);
    expect(n.porPorcao.proteina).toBe(13);
    expect(n.porPorcao.kcal).toBe(143);
  });

  it('marca dados nutricionais faltantes sem inventar', () => {
    const d = seedData();
    d.foods.find((f) => f.id === 'tomate')!.proteina = null;
    const n = nutrition(d, [{ foodId: 'tomate', quantidadeG: 100 }], 1);
    expect(n.faltantes).toEqual(['Tomate (cru)']);
    expect(n.porPorcao.proteina).toBe(0);
  });

  it('identifica receita executável e itens faltantes', () => {
    let d = seedData();
    d = add(d, 'aveia', 500, 'g');
    d = add(d, 'leite', 1, 'L');
    let m = matchRecipe(d, recipe(d, 'mingau-aveia-banana'), TODAY);
    expect(m.executable).toBe(false);
    expect(m.items.find((i) => i.foodId === 'banana')!.av.status).toBe('faltante');
    d = add(d, 'banana', 500, 'g');
    m = matchRecipe(d, recipe(d, 'mingau-aveia-banana'), TODAY);
    expect(m.executable).toBe(true);
  });

  it('ignora itens vencidos na disponibilidade', () => {
    const d = add(seedData(), 'banana', 500, 'g', '2026-11-30');
    const av = availability(d, 'banana', 100, TODAY);
    expect(av.status).toBe('faltante');
    expect(av.expiredOnly).toBe(true);
  });

  it('quantidade desconhecida conta como "talvez", não como faltante', () => {
    const d = add(seedData(), 'banana', 3, 'un'); // banana sem peso por unidade
    expect(availability(d, 'banana', 100, TODAY).status).toBe('desconhecido');
  });

  it('ranking prioriza executáveis e depois validade próxima', () => {
    let d = seedData();
    for (const [f, q] of [['pao-frances', 4], ['sardinha', 120], ['tomate', 300]] as const) d = add(d, f, q, f === 'pao-frances' ? 'un' : 'g', '2026-12-04');
    const ranked = rankRecipes(d, TODAY);
    expect(ranked[0].recipe.id).toBe('sanduiche-sardinha');
    expect(ranked[0].executable).toBe(true);
  });

  it('não estima custo sem preço informado', () => {
    const d = seedData();
    expect(matchRecipe(d, recipe(d, 'sanduiche-sardinha')).custoPorPorcao).toBeNull();
    for (const f of d.foods) f.precoPorKg = 10;
    expect(matchRecipe(d, recipe(d, 'sanduiche-sardinha')).custoPorPorcao).toBe(2);
  });

  it('alerta alergias cadastradas', () => {
    const d = seedData();
    d.profile.alergias = ['amendoim'];
    expect(matchRecipe(d, recipe(d, 'vitamina-banana')).alergenos[0]).toMatch(/amendoim/i);
  });
});

describe('refeições', () => {
  const stocked = () => {
    let d = seedData();
    d = add(d, 'ovo', 12, 'un', '2026-12-20');
    d = add(d, 'ovo', 2, 'un', '2026-12-05');
    d = add(d, 'mussarela', 200, 'g');
    d = add(d, 'tomate', 300, 'g');
    d = add(d, 'cebola', 0.5, 'kg');
    d = add(d, 'oleo', 900, 'ml');
    return d;
  };

  it('visualizar receita não desconta estoque', () => {
    const d = stocked();
    const before = JSON.stringify(d.stock);
    matchRecipe(d, recipe(d, 'omelete-queijo'), TODAY);
    rankRecipes(d, TODAY);
    expect(JSON.stringify(d.stock)).toBe(before);
  });

  it('registra refeição descontando primeiro o que vence antes (FEFO)', () => {
    let d = stocked();
    d = registerMeal(d, { recipeId: 'omelete-queijo', porcoes: 1, idemKey: 'k1', descontar: true }, NOW);
    const ovos = d.stock.filter((s) => s.foodId === 'ovo');
    expect(ovos).toHaveLength(1); // lote que vencia em 05/12 (2 un) foi zerado e removido
    expect(ovos[0].quantidade).toBe(11);
    expect(d.stock.find((s) => s.foodId === 'oleo')!.quantidade).toBeCloseTo(900 - 5 / 0.92, 2);
    expect(d.meals[0].nutri.proteina).toBeGreaterThan(0);
  });

  it('não duplica consumo com a mesma chave de idempotência', () => {
    let d = stocked();
    d = registerMeal(d, { recipeId: 'omelete-queijo', porcoes: 1, idemKey: 'k1', descontar: true }, NOW);
    expect(() => registerMeal(d, { recipeId: 'omelete-queijo', porcoes: 1, idemKey: 'k1', descontar: true }, NOW)).toThrow(DuplicateError);
    expect(d.meals).toHaveLength(1);
  });

  it('saldo insuficiente aborta tudo (atômico)', () => {
    let d = seedData();
    d = add(d, 'ovo', 1, 'un');
    d = add(d, 'mussarela', 200, 'g');
    const before = JSON.stringify(d);
    expect(() => registerMeal(d, { recipeId: 'omelete-queijo', porcoes: 1, idemKey: 'k2', descontar: true }, NOW)).toThrow(/insuficiente/);
    expect(JSON.stringify(d)).toBe(before);
  });

  it('permite registrar sem descontar', () => {
    const d = registerMeal(seedData(), { recipeId: 'omelete-queijo', porcoes: 1, idemKey: 'k3', descontar: false }, NOW);
    expect(d.meals[0].descontouEstoque).toBe(false);
  });

  it('porções proporcionais da receita', () => {
    let d = seedData();
    d = registerMeal(d, { recipeId: 'arroz-feijao-ovo', porcoes: 1, idemKey: 'a', descontar: false }, NOW);
    d = registerMeal(d, { recipeId: 'arroz-feijao-ovo', porcoes: 2, idemKey: 'b', descontar: false }, NOW);
    expect(d.meals[1].nutri.proteina).toBeCloseTo(d.meals[0].nutri.proteina * 2, 0);
  });

  it('registro de alimento avulso e exportação CSV', () => {
    let d = add(seedData(), 'banana', 300, 'g');
    d = logFood(d, { foodId: 'banana', gramas: 120, idemKey: 'f1', descontar: true, data: TODAY }, NOW);
    expect(d.stock[0].quantidade).toBe(180);
    const csv = exportCsv(d, TODAY, TODAY);
    expect(csv.split('\n')).toHaveLength(2);
    expect(csv).toContain('Banana prata (cru)');
  });
});

describe('lista de compras', () => {
  it('adiciona faltantes da receita sem duplicar', () => {
    let d = seedData();
    const m = matchRecipe(d, recipe(d, 'sanduiche-sardinha'), TODAY);
    d = addMissingToShopping(d, m);
    d = addMissingToShopping(d, m);
    expect(d.shopping).toHaveLength(3);
  });
});
