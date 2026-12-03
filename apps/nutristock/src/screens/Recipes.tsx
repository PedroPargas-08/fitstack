import { useState } from 'react';
import { Alert, Badge, Button, Card, EmptyState, Icon, Input, Modal, Select, Textarea, fmtNum, parseNum, uid, useToast } from '@ui';
import { useStore } from '../store';
import {
  addMissingToShopping,
  clone,
  foodById,
  foodLabel,
  matchRecipe,
  rankRecipes,
  registerMeal,
  type ItemStatus,
  type RecipeMatch,
} from '../domain/logic';
import type { Recipe } from '../domain/types';
import { foodOptions } from './StockModals';

type Filter = 'agora' | 'poucos' | 'rapido' | 'proteina' | 'custo';
const filterLabels: Record<Filter, string> = {
  agora: 'Disponíveis agora',
  poucos: 'Faltam até 2',
  rapido: 'Até 20 min',
  proteina: '≥ 25 g proteína',
  custo: 'Com custo estimado',
};

export function Recipes() {
  const { data } = useStore();
  const [filters, setFilters] = useState<Filter[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const all = rankRecipes(data);
  const list = all.filter(
    (m) =>
      (!filters.includes('agora') || m.executable) &&
      (!filters.includes('poucos') || m.missing <= 2) &&
      (!filters.includes('rapido') || m.recipe.tempoMin <= 20) &&
      (!filters.includes('proteina') || m.nutri.porPorcao.proteina >= 25) &&
      (!filters.includes('custo') || m.custoPorPorcao !== null),
  );
  const toggle = (f: Filter) => setFilters((s) => (s.includes(f) ? s.filter((x) => x !== f) : [...s, f]));
  const current = open ? all.find((m) => m.recipe.id === open) : null;

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="t-title">Receitas</h1>
        <Button size="sm" variant="secondary" icon="plus" onClick={() => setCreating(true)}>
          Nova
        </Button>
      </div>
      <div className="row wrap" role="group" aria-label="Filtros">
        {(Object.keys(filterLabels) as Filter[]).map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={filters.includes(f)} onClick={() => toggle(f)}>
            {filterLabels[f]}
          </button>
        ))}
      </div>
      <p className="t-caption">Ordenadas por: dá para fazer agora → ingredientes perto de vencer → mais proteína → menos faltantes.</p>
      {list.length === 0 && <EmptyState icon="utensils" title="Nenhuma receita com esses filtros" description="Remova algum filtro ou cadastre mais alimentos." />}
      {list.map((m) => (
        <RecipeCard key={m.recipe.id} m={m} onOpen={() => setOpen(m.recipe.id)} />
      ))}
      {current && <RecipeDetail m={current} onClose={() => setOpen(null)} />}
      {creating && <RecipeEditor onClose={() => setCreating(false)} />}
    </div>
  );
}

function RecipeCard({ m, onOpen }: { m: RecipeMatch; onOpen: () => void }) {
  const unknown = m.items.some((i) => i.av.status === 'desconhecido');
  return (
    <Card onClick={onOpen}>
      <div className="stack-sm">
        <div className="row-between">
          <strong className="ellipsis">{m.recipe.nome}</strong>
          {m.executable ? (
            <Badge tone="primary">{unknown ? 'Provável' : 'Pode fazer'}</Badge>
          ) : (
            <Badge tone="danger">Faltam {m.missing}</Badge>
          )}
        </div>
        <div className="row wrap t-caption">
          <span>
            <Icon name="clock" size={14} /> {m.recipe.tempoMin} min
          </span>
          <span>· {m.recipe.porcoes} porç.</span>
          <span>
            · <strong style={{ color: 'var(--color-text)' }}>{fmtNum(m.nutri.porPorcao.proteina)} g</strong> prot./porção
          </span>
          <span>· {fmtNum(m.nutri.porPorcao.kcal, 0)} kcal</span>
          {m.custoPorPorcao !== null && <span>· R$ {m.custoPorPorcao.toFixed(2).replace('.', ',')}</span>}
        </div>
        {m.soonestExpiry !== null && m.soonestExpiry <= 3 && (
          <span className="t-caption t-primary">Usa ingrediente que vence em {m.soonestExpiry} dia(s)</span>
        )}
        {m.alergenos.length > 0 && <span className="t-caption t-danger">Contém alérgeno cadastrado</span>}
      </div>
    </Card>
  );
}

const statusInfo: Record<ItemStatus, { label: string; tone?: 'primary' | 'danger' }> = {
  ok: { label: 'Tem', tone: 'primary' },
  desconhecido: { label: 'Confirmar qtd.' },
  insuficiente: { label: 'Pouco', tone: 'danger' },
  faltante: { label: 'Falta', tone: 'danger' },
};

function RecipeDetail({ m, onClose }: { m: RecipeMatch; onClose: () => void }) {
  const { data, act } = useStore();
  const [logging, setLogging] = useState(false);
  const r = m.recipe;
  const fontes = [...new Set(m.items.map((i) => i.food?.fonte).filter(Boolean))];
  if (logging) return <LogMealModal recipe={r} onClose={() => setLogging(false)} onDone={onClose} />;
  return (
    <Modal open title={r.nome} onClose={onClose}>
      <div className="row wrap t-caption">
        <Badge>{r.tempoMin} min</Badge>
        <Badge>{r.porcoes} porções</Badge>
        {m.executable ? <Badge tone="primary">Pode fazer</Badge> : <Badge tone="danger">Faltam {m.missing}</Badge>}
      </div>
      {m.alergenos.length > 0 && <Alert tone="danger">Atenção — alergia cadastrada: {m.alergenos.join(', ')}.</Alert>}
      {m.usesExpired && (
        <Alert tone="danger">Há ingrediente desta receita apenas com validade vencida no estoque. Itens vencidos não são considerados disponíveis.</Alert>
      )}
      <div>
        <p className="t-subtitle" style={{ fontSize: 16, marginBottom: 4 }}>Ingredientes</p>
        <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {m.items.map((i) => (
            <li key={i.foodId} className="list-item" style={{ minHeight: 44 }}>
              <div className="grow">
                <div className="ellipsis">{foodLabel(i.food)}</div>
                <div className="t-caption">
                  {fmtNum(i.needG, 0)} g{i.av.haveG > 0 ? ` · tem ${fmtNum(i.av.haveG, 0)} g` : ''}
                </div>
              </div>
              <Badge tone={statusInfo[i.av.status].tone}>{statusInfo[i.av.status].label}</Badge>
            </li>
          ))}
        </ul>
      </div>
      <div className="card" style={{ padding: 12, background: 'var(--color-background)' }}>
        <p className="t-caption" style={{ marginBottom: 6 }}>Estimativa por porção</p>
        <div className="grid-2" style={{ rowGap: 4 }}>
          <span>
            <strong>{fmtNum(m.nutri.porPorcao.proteina)} g</strong> proteína
          </span>
          <span>
            <strong>{fmtNum(m.nutri.porPorcao.kcal, 0)}</strong> kcal
          </span>
          <span>{fmtNum(m.nutri.porPorcao.carboidrato)} g carboidrato</span>
          <span>{fmtNum(m.nutri.porPorcao.gordura)} g gordura</span>
        </div>
        {m.nutri.faltantes.length > 0 && <p className="t-caption t-danger" style={{ marginTop: 6 }}>Dados faltantes: {m.nutri.faltantes.join(', ')} — valores podem estar subestimados.</p>}
        <p className="t-caption" style={{ marginTop: 6 }}>
          Origem: {fontes.join('; ')}. Custo: {m.custoPorPorcao !== null ? `R$ ${m.custoPorPorcao.toFixed(2).replace('.', ',')}/porção` : 'informe preço/kg dos alimentos para estimar'}.
        </p>
      </div>
      <div>
        <p className="t-subtitle" style={{ fontSize: 16, marginBottom: 4 }}>Modo de preparo</p>
        <ol style={{ margin: 0, paddingLeft: 20 }} className="stack-sm">
          {r.instrucoes.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </div>
      <Button icon="check" block onClick={() => setLogging(true)}>
        Registrar refeição
      </Button>
      {!m.executable && (
        <Button variant="secondary" icon="cart" block onClick={() => act((d) => addMissingToShopping(d, matchRecipe(d, r)), 'Faltantes adicionados à lista de compras')}>
          Adicionar faltantes à lista
        </Button>
      )}
      {r.personalizada && (
        <Button
          variant="ghost"
          icon="trash"
          onClick={() => act((d) => ({ ...d, recipes: d.recipes.filter((x) => x.id !== r.id) }), 'Receita excluída') && onClose()}
        >
          Excluir receita
        </Button>
      )}
      <p className="t-caption">Visualizar a receita não altera o estoque. {data.profile.alergias.length === 0 ? 'Cadastre alergias no Perfil para receber alertas.' : ''}</p>
    </Modal>
  );
}

function LogMealModal({ recipe, onClose, onDone }: { recipe: Recipe; onClose: () => void; onDone: () => void }) {
  const { data, act } = useStore();
  const toast = useToast();
  const [idemKey] = useState(uid);
  const [porcoes, setPorcoes] = useState('1');
  const [descontar, setDescontar] = useState(true);
  const [saving, setSaving] = useState(false);
  const p = parseNum(porcoes);
  const factor = p && p > 0 ? p / recipe.porcoes : 0;
  return (
    <Modal
      open
      title="Confirmar refeição"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button
            icon="check"
            loading={saving}
            disabled={!p || p <= 0}
            onClick={() => {
              setSaving(true);
              const ok = act((d) => registerMeal(d, { recipeId: recipe.id, porcoes: p!, idemKey, descontar }));
              setSaving(false);
              if (ok) {
                toast(descontar ? 'Refeição registrada e estoque atualizado' : 'Refeição registrada');
                onDone();
              }
            }}
          >
            Confirmar
          </Button>
        </>
      }
    >
      <p>
        <strong>{recipe.nome}</strong> <span className="t-caption">(receita rende {recipe.porcoes})</span>
      </p>
      <Input label="Porções consumidas" inputMode="decimal" value={porcoes} onChange={(e) => setPorcoes(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={descontar} onChange={(e) => setDescontar(e.target.checked)} />
        Descontar ingredientes do estoque
      </label>
      {descontar && factor > 0 && (
        <div className="card" style={{ padding: 12, background: 'var(--color-background)' }}>
          <p className="t-caption" style={{ marginBottom: 4 }}>Será descontado (primeiro o que vence antes):</p>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="t-caption">
            {recipe.items.map((i) => (
              <li key={i.foodId} style={{ color: 'var(--color-text)' }}>
                {foodLabel(foodById(data, i.foodId))}: {fmtNum(i.quantidadeG * factor, 0)} g
              </li>
            ))}
          </ul>
          <p className="t-caption" style={{ marginTop: 6 }}>
            Se faltar saldo, nada é descontado. Itens com quantidade desconhecida não são alterados.
          </p>
        </div>
      )}
    </Modal>
  );
}

function RecipeEditor({ onClose }: { onClose: () => void }) {
  const { data, act } = useStore();
  const opts = foodOptions(data.foods);
  const [nome, setNome] = useState('');
  const [porcoes, setPorcoes] = useState('1');
  const [tempo, setTempo] = useState('15');
  const [items, setItems] = useState<{ foodId: string; g: string }[]>([{ foodId: opts[0]?.value ?? '', g: '' }]);
  const [instr, setInstr] = useState('');
  return (
    <Modal
      open
      title="Nova receita"
      onClose={onClose}
      footer={
        <Button
          icon="check"
          onClick={() => {
            const ok = act((d) => {
              const p = parseNum(porcoes);
              const t = parseNum(tempo);
              if (!nome.trim()) throw new Error('Informe o nome');
              if (!p || p <= 0) throw new Error('Porções devem ser maiores que zero');
              const its = items.map((i) => ({ foodId: i.foodId, quantidadeG: parseNum(i.g) ?? 0 }));
              if (its.length === 0 || its.some((i) => !foodById(d, i.foodId) || i.quantidadeG <= 0))
                throw new Error('Cada ingrediente precisa de alimento e gramas > 0');
              const n = clone(d);
              n.recipes.push({
                id: uid(),
                nome: nome.trim(),
                porcoes: p,
                tempoMin: t ?? 0,
                items: its,
                instrucoes: instr.split('\n').map((s) => s.trim()).filter(Boolean),
                personalizada: true,
              });
              return n;
            }, 'Receita criada');
            if (ok) onClose();
          }}
        >
          Salvar receita
        </Button>
      }
    >
      <Input label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} />
      <div className="grid-2">
        <Input label="Porções" inputMode="numeric" value={porcoes} onChange={(e) => setPorcoes(e.target.value)} />
        <Input label="Tempo (min)" inputMode="numeric" value={tempo} onChange={(e) => setTempo(e.target.value)} />
      </div>
      <p className="t-subtitle" style={{ fontSize: 16 }}>Ingredientes (em gramas)</p>
      {items.map((it, i) => (
        <div key={i} className="row" style={{ alignItems: 'flex-end' }}>
          <div className="grow">
            <Select
              aria-label={`Ingrediente ${i + 1}`}
              value={it.foodId}
              options={opts}
              onChange={(e) => setItems((s) => s.map((x, j) => (j === i ? { ...x, foodId: e.target.value } : x)))}
            />
          </div>
          <div style={{ width: 84 }}>
            <Input aria-label="Gramas" inputMode="decimal" placeholder="g" value={it.g} onChange={(e) => setItems((s) => s.map((x, j) => (j === i ? { ...x, g: e.target.value } : x)))} />
          </div>
          <Button variant="ghost" icon="x" aria-label="Remover ingrediente" onClick={() => setItems((s) => s.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button variant="secondary" size="sm" icon="plus" onClick={() => setItems((s) => [...s, { foodId: opts[0]?.value ?? '', g: '' }])}>
        Ingrediente
      </Button>
      <Textarea label="Modo de preparo (um passo por linha)" value={instr} onChange={(e) => setInstr(e.target.value)} />
    </Modal>
  );
}
