import { useCallback, useState } from 'react';
import { Alert, Button, Input, Modal, Select, parseNum, uid, useToast } from '@ui';
import { lookupBarcode } from '../off';
import { Scanner } from './Scanner';
import { useStore } from '../store';
import { UNIDADES, addStock, clone, consumeStock, editStock, fmtQty, foodById, foodLabel, removeStock } from '../domain/logic';
import type { Food, StockItem, Unidade } from '../domain/types';

export const CATEGORIAS = [
  'Grãos e massas',
  'Proteínas',
  'Laticínios',
  'Frutas',
  'Legumes e verduras',
  'Padaria',
  'Oleaginosas',
  'Óleos e gorduras',
  'Temperos',
  'Outros',
];

export function foodOptions(foods: Food[]) {
  return [...foods].sort((a, b) => foodLabel(a).localeCompare(foodLabel(b))).map((f) => ({ value: f.id, label: foodLabel(f) }));
}

/** Adicionar alimento ao estoque (ação principal do app). */
export function FoodStockModal({ onClose, initialFoodId, scan = false }: { onClose: () => void; initialFoodId?: string; scan?: boolean }) {
  const { data, act } = useStore();
  const toast = useToast();
  const [scanning, setScanning] = useState(scan);
  const [looking, setLooking] = useState(false);
  const [prefill, setPrefill] = useState<{ food: Partial<Food>; aviso: string } | null>(null);
  const onCode = useCallback(
    async (code: string) => {
      setScanning(false);
      const known = data.foods.find((f) => f.codigoBarras === code);
      if (known) {
        setFoodId(known.id);
        toast(`${known.nome} já cadastrado`);
        return;
      }
      setLooking(true);
      const r = await lookupBarcode(code);
      setLooking(false);
      if (r.kind === 'found') {
        const c = r.candidate;
        setPrefill({
          food: { ...c.food, nome: c.marca ? `${c.food.nome} (${c.marca})` : c.food.nome },
          aviso: `Dados do Open Food Facts${r.cache ? ' (cache)' : ''}. Confira com o rótulo antes de salvar.${c.faltantes.length ? ` Sem dado de: ${c.faltantes.join(', ')}.` : ''}`,
        });
        if (c.quantidade) {
          setQtd(String(c.quantidade.valor).replace('.', ','));
          setUnidade(c.quantidade.unidade);
        }
      } else if (r.kind === 'not-found') {
        setPrefill({ food: { codigoBarras: code, estado: 'pronto', fonte: 'Rótulo (informado pelo usuário)' }, aviso: 'Produto não encontrado no Open Food Facts. Cadastre com os dados do rótulo.' });
      } else toast(r.message, 'error');
    },
    [data.foods, toast],
  );
  const [foodId, setFoodId] = useState(initialFoodId ?? '');
  const [qtd, setQtd] = useState('');
  const [unknown, setUnknown] = useState(false);
  const [unidade, setUnidade] = useState<Unidade>('g');
  const [validade, setValidade] = useState('');
  const [newFood, setNewFood] = useState(false);
  const food = foodById(data, foodId);
  const q = parseNum(qtd);
  const invalid = !unknown && (q === null || q < 0);
  const convNote =
    food && unidade === 'un' && !food.gramasPorUnidade
      ? 'Sem peso por unidade cadastrado: receitas vão considerar este item como “quantidade a confirmar”.'
      : food && (unidade === 'ml' || unidade === 'L') && !food.densidade
        ? 'Sem densidade cadastrada: volume não será convertido em gramas.'
        : null;

  if (scanning) return <Scanner onCode={onCode} onClose={() => setScanning(false)} />;
  if (newFood || prefill)
    return (
      <FoodEditModal
        food={null}
        initial={prefill?.food}
        aviso={prefill?.aviso}
        onClose={() => {
          setNewFood(false);
          setPrefill(null);
        }}
        onSaved={(id) => {
          setFoodId(id);
          setNewFood(false);
          setPrefill(null);
        }}
      />
    );

  return (
    <Modal
      open
      title="Adicionar alimento"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            icon="check"
            disabled={!food || invalid}
            onClick={() => {
              if (
                act(
                  (d) => addStock(d, { foodId, quantidade: unknown ? null : q, unidade, validade: validade || null }),
                  `${foodLabel(food)} adicionado`,
                )
              )
                onClose();
            }}
          >
            Adicionar
          </Button>
        </>
      }
    >
      <Select
        label="Alimento"
        value={foodId}
        onChange={(e) => setFoodId(e.target.value)}
        options={[{ value: '', label: 'Selecione…' }, ...foodOptions(data.foods)]}
      />
      <div className="grid-2">
        <Button variant="secondary" size="sm" icon="barcode" loading={looking} onClick={() => setScanning(true)}>
          Código de barras
        </Button>
        <Button variant="ghost" size="sm" icon="plus" onClick={() => setNewFood(true)}>
          Cadastro manual
        </Button>
      </div>
      <div className="grid-2">
        <Input
          label="Quantidade"
          inputMode="decimal"
          value={unknown ? '' : qtd}
          disabled={unknown}
          placeholder={unknown ? 'desconhecida' : 'ex.: 500'}
          error={!unknown && qtd !== '' && invalid ? 'Valor inválido' : undefined}
          onChange={(e) => setQtd(e.target.value)}
        />
        <Select label="Unidade" value={unidade} onChange={(e) => setUnidade(e.target.value as Unidade)} options={UNIDADES} />
      </div>
      <label className="check">
        <input type="checkbox" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} />
        Não sei a quantidade
      </label>
      <Input label="Validade (opcional)" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
      {convNote && <Alert>{convNote}</Alert>}
    </Modal>
  );
}

/** Editar / consumir / remover um item do estoque. */
export function StockItemModal({ item, onClose }: { item: StockItem; onClose: () => void }) {
  const { data, act } = useStore();
  const food = foodById(data, item.foodId);
  const [qtd, setQtd] = useState(item.quantidade === null ? '' : String(item.quantidade));
  const [unknown, setUnknown] = useState(item.quantidade === null);
  const [unidade, setUnidade] = useState<Unidade>(item.unidade);
  const [validade, setValidade] = useState(item.validade ?? '');
  const [consumo, setConsumo] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const q = parseNum(qtd);
  const c = parseNum(consumo);
  return (
    <Modal open title={foodLabel(food)} onClose={onClose}>
      <p className="t-caption">Atual: {fmtQty(item.quantidade, item.unidade)}</p>
      <div className="card stack-sm" style={{ padding: 12, background: 'var(--color-background)' }}>
        <strong>Consumir</strong>
        <div className="row">
          <div className="grow">
            <Input
              aria-label={`Quantidade a consumir em ${item.unidade}`}
              inputMode="decimal"
              placeholder={`quanto (${item.unidade})`}
              value={consumo}
              disabled={item.quantidade === null}
              onChange={(e) => setConsumo(e.target.value)}
            />
          </div>
          <Button
            disabled={c === null || c <= 0 || item.quantidade === null}
            onClick={() => {
              if (act((d) => consumeStock(d, item.id, c!), 'Consumo registrado')) onClose();
            }}
          >
            Consumir
          </Button>
        </div>
        {item.quantidade === null && <p className="t-caption">Informe a quantidade abaixo para poder descontar.</p>}
      </div>
      <div className="card stack-sm" style={{ padding: 12, background: 'var(--color-background)' }}>
        <strong>Editar</strong>
        <div className="grid-2">
          <Input label="Quantidade" inputMode="decimal" value={unknown ? '' : qtd} disabled={unknown} onChange={(e) => setQtd(e.target.value)} />
          <Select label="Unidade" value={unidade} onChange={(e) => setUnidade(e.target.value as Unidade)} options={UNIDADES} />
        </div>
        <label className="check">
          <input type="checkbox" checked={unknown} onChange={(e) => setUnknown(e.target.checked)} />
          Quantidade desconhecida
        </label>
        <Input label="Validade" type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
        <Button
          variant="secondary"
          icon="check"
          disabled={!unknown && (q === null || q < 0)}
          onClick={() => {
            if (act((d) => editStock(d, item.id, { quantidade: unknown ? null : q, unidade, validade: validade || null }), 'Item atualizado')) onClose();
          }}
        >
          Salvar alterações
        </Button>
      </div>
      {confirmDel ? (
        <Alert tone="danger">
          <div className="stack-sm">
            <span>Remover {foodLabel(food)} do estoque?</span>
            <div className="row">
              <Button variant="secondary" size="sm" onClick={() => setConfirmDel(false)}>
                Cancelar
              </Button>
              <Button variant="danger" size="sm" onClick={() => act((d) => removeStock(d, item.id), 'Item removido') && onClose()}>
                Remover
              </Button>
            </div>
          </div>
        </Alert>
      ) : (
        <Button variant="ghost" icon="trash" onClick={() => setConfirmDel(true)}>
          Remover do estoque
        </Button>
      )}
    </Modal>
  );
}

/** Cadastro/edição de alimento na tabela nutricional. */
export function FoodEditModal({
  food,
  onClose,
  onSaved,
  initial,
  aviso,
}: {
  food: Food | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
  initial?: Partial<Food>;
  aviso?: string;
}) {
  const { data, act } = useStore();
  const [f, setF] = useState<Food>(
    food ?? {
      id: '',
      nome: '',
      estado: 'cru',
      categoria: 'Outros',
      kcal: null,
      proteina: null,
      carboidrato: null,
      gordura: null,
      fonte: 'Informado pelo usuário',
      gramasPorUnidade: null,
      densidade: null,
      precoPorKg: null,
      ...initial,
    },
  );
  const [raw, setRaw] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    for (const k of ['kcal', 'proteina', 'carboidrato', 'gordura', 'gramasPorUnidade', 'densidade', 'precoPorKg'] as const)
      o[k] = f[k] === null ? '' : String(f[k]).replace('.', ',');
    return o;
  });
  const numField = (k: keyof typeof raw, label: string, hint?: string) => (
    <Input
      label={label}
      hint={hint}
      inputMode="decimal"
      value={raw[k]}
      placeholder="sem dado"
      onChange={(e) => {
        setRaw((r) => ({ ...r, [k]: e.target.value }));
        setF((x) => ({ ...x, [k]: parseNum(e.target.value) }));
      }}
    />
  );
  const inUse =
    !!food &&
    (data.stock.some((s) => s.foodId === food.id) || data.recipes.some((r) => r.items.some((i) => i.foodId === food.id)));
  return (
    <Modal
      open
      title={food ? 'Editar alimento' : 'Novo alimento'}
      onClose={onClose}
      footer={
        <>
          {food && !inUse && (
            <Button
              variant="ghost"
              icon="trash"
              onClick={() => act((d) => ({ ...d, foods: d.foods.filter((x) => x.id !== food.id) }), 'Alimento excluído') && onClose()}
            >
              Excluir
            </Button>
          )}
          <Button
            icon="check"
            onClick={() => {
              const id = f.id || uid();
              const ok = act((d) => {
                if (!f.nome.trim()) throw new Error('Informe o nome');
                for (const k of ['kcal', 'proteina', 'carboidrato', 'gordura', 'gramasPorUnidade', 'densidade', 'precoPorKg'] as const)
                  if (f[k] !== null && f[k]! < 0) throw new Error('Valores não podem ser negativos');
                const n = clone(d);
                const rec = { ...f, id, fonte: food && JSON.stringify(food) !== JSON.stringify(f) && food.fonte.startsWith('TACO') ? 'TACO (editado pelo usuário)' : f.fonte };
                if (food) n.foods = n.foods.map((x) => (x.id === food.id ? rec : x));
                else n.foods.push(rec);
                return n;
              }, 'Alimento salvo');
              if (ok) (onSaved ? onSaved(id) : onClose());
            }}
          >
            Salvar
          </Button>
        </>
      }
    >
      {aviso && <Alert icon="info">{aviso}</Alert>}
      {f.codigoBarras && <p className="t-caption">Código de barras: {f.codigoBarras}</p>}
      <Input label="Nome" value={f.nome} onChange={(e) => setF((x) => ({ ...x, nome: e.target.value }))} />
      <div className="grid-2">
        <Select
          label="Estado"
          value={f.estado}
          onChange={(e) => setF((x) => ({ ...x, estado: e.target.value as Food['estado'] }))}
          options={[
            { value: 'cru', label: 'Cru' },
            { value: 'cozido', label: 'Cozido' },
            { value: 'pronto', label: 'Pronto/industrializado' },
          ]}
        />
        <Select label="Categoria" value={f.categoria} onChange={(e) => setF((x) => ({ ...x, categoria: e.target.value }))} options={CATEGORIAS.map((c) => ({ value: c, label: c }))} />
      </div>
      <p className="t-subtitle" style={{ fontSize: 16 }}>Por 100 g</p>
      <div className="grid-2">
        {numField('kcal', 'Energia (kcal)')}
        {numField('proteina', 'Proteína (g)')}
        {numField('carboidrato', 'Carboidrato (g)')}
        {numField('gordura', 'Gordura (g)')}
      </div>
      <p className="t-caption">Deixe em branco se não souber — o app marca como dado faltante em vez de inventar.</p>
      <div className="grid-2">
        {numField('gramasPorUnidade', 'Peso por unidade (g)', 'p/ usar “un”')}
        {numField('densidade', 'Densidade (g/ml)', 'p/ usar ml/L')}
      </div>
      {numField('precoPorKg', 'Preço (R$/kg)', 'Opcional — habilita custo estimado das receitas')}
      <Input label="Fonte dos dados" value={f.fonte} onChange={(e) => setF((x) => ({ ...x, fonte: e.target.value }))} />
    </Modal>
  );
}
