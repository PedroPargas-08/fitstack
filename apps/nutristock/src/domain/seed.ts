import type { AppData, Food, Recipe } from './types';

const TACO = 'TACO (valores aproximados — confira o rótulo)';

const f = (
  id: string,
  nome: string,
  estado: Food['estado'],
  categoria: string,
  [kcal, proteina, carboidrato, gordura]: [number | null, number | null, number | null, number | null],
  extra: Partial<Pick<Food, 'gramasPorUnidade' | 'densidade'>> = {},
): Food => ({
  id,
  nome,
  estado,
  categoria,
  kcal,
  proteina,
  carboidrato,
  gordura,
  fonte: TACO,
  gramasPorUnidade: extra.gramasPorUnidade ?? null,
  densidade: extra.densidade ?? null,
  precoPorKg: null,
});

/** Valores por 100 g. Referência inicial: TACO; o usuário pode corrigir qualquer valor. */
export const seedFoods: Food[] = [
  f('arroz-cru', 'Arroz branco', 'cru', 'Grãos e massas', [358, 7.2, 78.8, 0.3]),
  f('arroz-cozido', 'Arroz branco', 'cozido', 'Grãos e massas', [128, 2.5, 28.1, 0.2]),
  f('feijao-cru', 'Feijão carioca', 'cru', 'Grãos e massas', [329, 20.0, 61.2, 1.3]),
  f('feijao-cozido', 'Feijão carioca', 'cozido', 'Grãos e massas', [76, 4.8, 13.6, 0.5]),
  f('macarrao', 'Macarrão de trigo', 'cru', 'Grãos e massas', [371, 10.0, 77.9, 1.3]),
  f('aveia', 'Aveia em flocos', 'cru', 'Grãos e massas', [394, 13.9, 66.6, 8.5]),
  f('pao-frances', 'Pão francês', 'pronto', 'Padaria', [300, 8.0, 58.6, 3.1], { gramasPorUnidade: 50 }),
  f('ovo', 'Ovo de galinha', 'cru', 'Proteínas', [143, 13.0, 1.6, 8.9], { gramasPorUnidade: 50 }),
  f('frango-cru', 'Peito de frango sem pele', 'cru', 'Proteínas', [119, 21.5, 0, 3.0]),
  f('frango-grelhado', 'Peito de frango sem pele', 'cozido', 'Proteínas', [159, 32.0, 0, 2.5]),
  f('carne-moida', 'Carne bovina moída (acém)', 'cru', 'Proteínas', [137, 19.4, 0, 5.9]),
  f('sardinha', 'Sardinha em conserva (óleo)', 'pronto', 'Proteínas', [285, 15.9, 0, 24.0]),
  f('atum', 'Atum em conserva (óleo)', 'pronto', 'Proteínas', [166, 26.2, 0, 6.0]),
  f('leite', 'Leite de vaca integral', 'pronto', 'Laticínios', [61, 3.2, 4.6, 3.3], { densidade: 1.03 }),
  f('iogurte', 'Iogurte natural integral', 'pronto', 'Laticínios', [51, 4.1, 1.9, 3.0]),
  f('mussarela', 'Queijo mussarela', 'pronto', 'Laticínios', [330, 22.6, 3.0, 25.2]),
  f('banana', 'Banana prata', 'cru', 'Frutas', [98, 1.3, 26.0, 0.1]),
  f('maca', 'Maçã', 'cru', 'Frutas', [56, 0.3, 15.2, 0]),
  f('batata', 'Batata inglesa', 'cru', 'Legumes e verduras', [64, 1.8, 14.7, 0]),
  f('cenoura', 'Cenoura', 'cru', 'Legumes e verduras', [34, 1.3, 7.7, 0.2]),
  f('tomate', 'Tomate', 'cru', 'Legumes e verduras', [15, 1.1, 3.1, 0.2]),
  f('cebola', 'Cebola', 'cru', 'Legumes e verduras', [39, 1.7, 8.9, 0.1]),
  f('amendoim', 'Amendoim torrado', 'pronto', 'Oleaginosas', [606, 22.5, 18.7, 54.0]),
  f('oleo', 'Óleo de soja', 'pronto', 'Óleos e gorduras', [884, 0, 0, 100], { densidade: 0.92 }),
  f('manteiga', 'Manteiga com sal', 'pronto', 'Óleos e gorduras', [726, 0.4, 0.1, 82.4]),
];

const r = (id: string, nome: string, porcoes: number, tempoMin: number, items: [string, number][], instrucoes: string[]): Recipe => ({
  id,
  nome,
  porcoes,
  tempoMin,
  items: items.map(([foodId, quantidadeG]) => ({ foodId, quantidadeG })),
  instrucoes,
  personalizada: false,
});

export const seedRecipes: Recipe[] = [
  r('arroz-feijao-ovo', 'Arroz, feijão e ovo', 2, 25,
    [['arroz-cru', 120], ['feijao-cozido', 300], ['ovo', 200], ['cebola', 30], ['oleo', 10]],
    ['Refogue metade da cebola no óleo, junte o arroz e 2,5× o volume de água; cozinhe tampado em fogo baixo.',
      'Aqueça o feijão já cozido com o restante da cebola.',
      'Frite ou cozinhe os ovos e sirva tudo junto.']),
  r('omelete-queijo', 'Omelete reforçado com queijo', 1, 10,
    [['ovo', 150], ['mussarela', 30], ['tomate', 50], ['cebola', 20], ['oleo', 5]],
    ['Bata os ovos com sal.', 'Refogue cebola e tomate no óleo, despeje os ovos.', 'Adicione o queijo, dobre e sirva.']),
  r('mingau-aveia-banana', 'Mingau de aveia com banana', 1, 8,
    [['aveia', 50], ['leite', 250], ['banana', 100]],
    ['Aqueça o leite com a aveia mexendo até engrossar.', 'Sirva com a banana fatiada por cima.']),
  r('frango-arroz-cenoura', 'Frango com arroz e cenoura', 2, 35,
    [['frango-cru', 300], ['arroz-cru', 120], ['cenoura', 100], ['cebola', 40], ['oleo', 10]],
    ['Corte o frango em cubos e tempere.', 'Doure o frango no óleo com a cebola.',
      'Junte arroz, cenoura ralada e 2,5× o volume de água; cozinhe tampado até secar.']),
  r('pao-ovo-queijo', 'Pão com ovo e queijo', 1, 10,
    [['pao-frances', 100], ['ovo', 100], ['mussarela', 30], ['manteiga', 5]],
    ['Frite os ovos na manteiga.', 'Monte nos pães com o queijo e aqueça para derreter.']),
  r('vitamina-banana', 'Vitamina de banana, aveia e amendoim', 1, 5,
    [['leite', 300], ['banana', 120], ['aveia', 30], ['amendoim', 30]],
    ['Bata tudo no liquidificador até ficar homogêneo.']),
  r('macarrao-carne', 'Macarrão com carne moída e tomate', 3, 30,
    [['macarrao', 250], ['carne-moida', 300], ['tomate', 200], ['cebola', 60], ['oleo', 10]],
    ['Cozinhe o macarrão em água com sal.', 'Refogue cebola no óleo, doure a carne.',
      'Junte o tomate picado e cozinhe até formar molho; misture ao macarrão.']),
  r('batata-frango', 'Batata com frango desfiado', 2, 40,
    [['batata', 400], ['frango-cru', 250], ['cebola', 40], ['oleo', 10]],
    ['Cozinhe o frango em água, desfie.', 'Cozinhe a batata em cubos.', 'Refogue a cebola, junte frango e batata.']),
  r('sanduiche-sardinha', 'Sanduíche de sardinha com tomate', 1, 5,
    [['pao-frances', 100], ['sardinha', 60], ['tomate', 40]],
    ['Amasse a sardinha, misture o tomate picado e recheie os pães.']),
];

export function seedData(): AppData {
  return {
    schema: 1,
    foods: seedFoods,
    stock: [],
    movements: [],
    recipes: seedRecipes,
    meals: [],
    shopping: [],
    profile: {
      alturaCm: 175,
      pesoKg: 56,
      objetivo: 'Ganho de massa',
      metaKcal: null,
      metaProteinaG: null,
      alergias: [],
    },
  };
}
