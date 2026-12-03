import { useState } from 'react';
import { Badge, Button, Card, EmptyState, Icon, Input, Segmented, fmtDate, isoDate } from '@ui';
import { useStore } from '../store';
import { addShopping, daysToExpiry, fmtQty, foodById, foodLabel } from '../domain/logic';
import type { Food, StockItem } from '../domain/types';
import { FoodEditModal, StockItemModal } from './StockModals';

type View = 'geladeira' | 'compras' | 'alimentos';
const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function ExpiryBadge({ item }: { item: StockItem }) {
  const d = daysToExpiry(item, isoDate());
  if (d === null) return null;
  if (d < 0) return <Badge tone="danger">Vencido</Badge>;
  if (d === 0) return <Badge tone="danger">Vence hoje</Badge>;
  if (d <= 3) return <Badge tone="danger">{d} dia{d > 1 ? 's' : ''}</Badge>;
  return <Badge>até {fmtDate(item.validade!).slice(0, 5)}</Badge>;
}

export function Stock({ onAdd }: { onAdd: () => void }) {
  const [view, setView] = useState<View>('geladeira');
  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="t-title">Minha geladeira</h1>
        <Button size="sm" icon="plus" onClick={onAdd}>
          Adicionar
        </Button>
      </div>
      <Segmented
        label="Seção"
        value={view}
        onChange={setView}
        options={[
          { value: 'geladeira', label: 'Estoque' },
          { value: 'compras', label: 'Compras' },
          { value: 'alimentos', label: 'Alimentos' },
        ]}
      />
      {view === 'geladeira' && <Fridge onAdd={onAdd} />}
      {view === 'compras' && <Shopping />}
      {view === 'alimentos' && <Foods />}
    </div>
  );
}

function Fridge({ onAdd }: { onAdd: () => void }) {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<StockItem | null>(null);
  const [sort, setSort] = useState<'validade' | 'nome'>('validade');
  const rows = data.stock
    .map((s) => ({ s, f: foodById(data, s.foodId) }))
    .filter(({ f }) => norm(foodLabel(f)).includes(norm(q)) && (!cat || f?.categoria === cat))
    .sort((a, b) =>
      sort === 'nome' ? foodLabel(a.f).localeCompare(foodLabel(b.f)) : (a.s.validade ?? '9999').localeCompare(b.s.validade ?? '9999'),
    );
  const cats = [...new Set(data.stock.map((s) => foodById(data, s.foodId)?.categoria).filter(Boolean))] as string[];

  if (data.stock.length === 0)
    return (
      <EmptyState
        icon="fridge"
        title="Geladeira vazia"
        description="Cadastre o que você tem em casa para ver receitas possíveis."
        action={
          <Button icon="plus" onClick={onAdd}>
            Adicionar alimento
          </Button>
        }
      />
    );
  return (
    <>
      <Input aria-label="Buscar no estoque" placeholder="Buscar alimento" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row wrap">
        <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat(null)}>
          Todos
        </button>
        {cats.map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="row-between t-caption">
        <span>{rows.length} item(ns)</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSort(sort === 'validade' ? 'nome' : 'validade')}>
          Ordenar: {sort === 'validade' ? 'validade' : 'nome'}
        </button>
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon="search" title="Nada encontrado" />
        ) : (
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {rows.map(({ s, f }) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="list-item"
                  style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => setOpen(s)}
                >
                  <div className="grow">
                    <div className="ellipsis">{foodLabel(f)}</div>
                    <div className="t-caption">
                      {f?.categoria} · {fmtQty(s.quantidade, s.unidade)}
                    </div>
                  </div>
                  <ExpiryBadge item={s} />
                  <Icon name="chevronRight" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {open && <StockItemModal item={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Shopping() {
  const { data, act } = useStore();
  const [nome, setNome] = useState('');
  const [qtd, setQtd] = useState('');
  const pending = data.shopping.filter((s) => !s.comprado);
  const bought = data.shopping.filter((s) => s.comprado);
  const toggle = (id: string) =>
    act((d) => ({ ...d, shopping: d.shopping.map((s) => (s.id === id ? { ...s, comprado: !s.comprado } : s)) }));
  return (
    <>
      <Card>
        <form
          className="stack-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (act((d) => addShopping(d, nome, qtd))) {
              setNome('');
              setQtd('');
            }
          }}
        >
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow">
              <Input label="Item" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: ovos" />
            </div>
            <div style={{ width: 96 }}>
              <Input label="Qtd." value={qtd} onChange={(e) => setQtd(e.target.value)} placeholder="12" />
            </div>
          </div>
          <Button type="submit" variant="secondary" icon="plus" disabled={!nome.trim()}>
            Adicionar à lista
          </Button>
        </form>
      </Card>
      {data.shopping.length === 0 ? (
        <EmptyState icon="cart" title="Lista vazia" description="Adicione itens ou use “Adicionar faltantes” em uma receita." />
      ) : (
        <Card title="Lista de compras">
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {[...pending, ...bought].map((s) => (
              <li key={s.id} className="list-item">
                <label className="check grow" style={{ minWidth: 0 }}>
                  <input type="checkbox" checked={s.comprado} onChange={() => toggle(s.id)} />
                  <span className="ellipsis" style={{ textDecoration: s.comprado ? 'line-through' : undefined, color: s.comprado ? 'var(--color-muted)' : undefined }}>
                    {s.nome}
                  </span>
                </label>
                {s.quantidade && <span className="t-caption">{s.quantidade}</span>}
                <Button
                  variant="ghost"
                  size="sm"
                  icon="x"
                  aria-label={`Remover ${s.nome}`}
                  onClick={() => act((d) => ({ ...d, shopping: d.shopping.filter((x) => x.id !== s.id) }))}
                />
              </li>
            ))}
          </ul>
          {bought.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => act((d) => ({ ...d, shopping: d.shopping.filter((x) => !x.comprado) }), 'Itens comprados removidos')}
            >
              Limpar comprados ({bought.length})
            </Button>
          )}
          <p className="t-caption" style={{ marginTop: 8 }}>
            Comprou? Lembre de adicionar ao estoque com quantidade e validade.
          </p>
        </Card>
      )}
    </>
  );
}

function Foods() {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Food | null | 'new'>(null);
  const list = data.foods.filter((f) => norm(foodLabel(f)).includes(norm(q))).sort((a, b) => foodLabel(a).localeCompare(foodLabel(b)));
  const missing = (f: Food) => [f.kcal, f.proteina, f.carboidrato, f.gordura].some((v) => v === null);
  return (
    <>
      <div className="row">
        <div className="grow">
          <Input aria-label="Buscar alimento" placeholder="Buscar na tabela" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button variant="secondary" icon="plus" onClick={() => setEdit('new')}>
          Novo
        </Button>
      </div>
      <Card>
        <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {list.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="list-item"
                style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => setEdit(f)}
              >
                <div className="grow">
                  <div className="ellipsis">{foodLabel(f)}</div>
                  <div className="t-caption ellipsis">
                    {f.kcal ?? '?'} kcal · {f.proteina ?? '?'} g prot. /100 g
                  </div>
                </div>
                {missing(f) && <Badge tone="danger">Dados faltantes</Badge>}
                <Icon name="chevronRight" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <p className="t-caption">Valores iniciais aproximados da TACO. Confira com o rótulo e edite se necessário.</p>
      {edit && <FoodEditModal food={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}
