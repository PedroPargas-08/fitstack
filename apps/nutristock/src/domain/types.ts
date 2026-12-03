export type Unidade = 'g' | 'kg' | 'ml' | 'L' | 'un';
export type Estado = 'cru' | 'cozido' | 'pronto';

export interface Food {
  id: string;
  nome: string;
  estado: Estado;
  categoria: string;
  /** Valores por 100 g; null = dado faltante (nunca inventado). */
  kcal: number | null;
  proteina: number | null;
  carboidrato: number | null;
  gordura: number | null;
  fonte: string;
  /** Necessário para converter "un" em gramas. */
  gramasPorUnidade: number | null;
  /** g/ml — necessário para converter volume em massa. */
  densidade: number | null;
  /** Informado pelo usuário; sem ele não há estimativa de custo. */
  precoPorKg: number | null;
  /** EAN/UPC, quando cadastrado por código de barras. */
  codigoBarras?: string | null;
}

export interface StockItem {
  id: string;
  foodId: string;
  /** null = quantidade desconhecida (permanece desconhecida). */
  quantidade: number | null;
  unidade: Unidade;
  validade: string | null;
  criadoEm: string;
}

export interface StockMovement {
  id: string;
  stockId: string;
  foodId: string;
  delta: number;
  unidade: Unidade;
  data: string;
  motivo: string;
}

export interface RecipeItem {
  foodId: string;
  quantidadeG: number;
}

export interface Recipe {
  id: string;
  nome: string;
  porcoes: number;
  tempoMin: number;
  instrucoes: string[];
  items: RecipeItem[];
  personalizada: boolean;
}

export interface Nutri {
  kcal: number;
  proteina: number;
  carboidrato: number;
  gordura: number;
}

export interface MealLog {
  id: string;
  data: string;
  hora: string;
  tipo: 'receita' | 'alimento';
  refId: string;
  nome: string;
  porcoes: number;
  gramas: number | null;
  nutri: Nutri;
  /** Alimentos sem algum dado nutricional (valores podem estar subestimados). */
  faltantes: string[];
  descontouEstoque: boolean;
  idemKey: string;
}

export interface ShoppingItem {
  id: string;
  nome: string;
  foodId: string | null;
  quantidade: string;
  comprado: boolean;
}

export interface Profile {
  alturaCm: number | null;
  pesoKg: number | null;
  objetivo: string;
  metaKcal: number | null;
  metaProteinaG: number | null;
  alergias: string[];
}

export interface AppData {
  schema: 1;
  foods: Food[];
  stock: StockItem[];
  movements: StockMovement[];
  recipes: Recipe[];
  meals: MealLog[];
  shopping: ShoppingItem[];
  profile: Profile;
}
