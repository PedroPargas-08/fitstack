import { Alert, Badge, Button, Card, EmptyState, MetricCard, fmtNum, isoDate } from '@ui';
import { useStore } from '../store';
import { dayTotals, daysToExpiry, fmtQty, foodById, foodLabel, isExpired, rankRecipes } from '../domain/logic';
import type { Tab } from '../App';
import { ExpiryBadge } from './Stock';

export function Home({ onNavigate, onAdd, onScan }: { onNavigate: (t: Tab) => void; onAdd: () => void; onScan: () => void }) {
  const { data } = useStore();
  const today = isoDate();
  const tot = dayTotals(data, today);
  const p = data.profile;
  const available = data.stock.filter((s) => !isExpired(s, today));
  const expiring = data.stock
    .filter((s) => {
      const d = daysToExpiry(s, today);
      return d !== null && d <= 3;
    })
    .sort((a, b) => (a.validade ?? '').localeCompare(b.validade ?? ''));
  const suggestions = rankRecipes(data, today).slice(0, 3);
  const meals = data.meals.filter((m) => m.data === today);

  return (
    <div className="stack">
      <div>
        <h1 className="t-title">Olá!</h1>
        <p className="t-caption">Objetivo: {p.objetivo || 'não definido'}</p>
      </div>

      <div className="grid-2">
        <MetricCard
          label="Proteína hoje"
          icon="leaf"
          value={fmtNum(tot.proteina)}
          unit={p.metaProteinaG ? `/ ${p.metaProteinaG} g` : 'g'}
          progress={p.metaProteinaG ? tot.proteina / p.metaProteinaG : undefined}
          hint={p.metaProteinaG ? undefined : 'Defina sua meta no Perfil'}
        />
        <MetricCard
          label="Energia hoje"
          icon="chart"
          value={fmtNum(tot.kcal, 0)}
          unit={p.metaKcal ? `/ ${p.metaKcal} kcal` : 'kcal'}
          progress={p.metaKcal ? tot.kcal / p.metaKcal : undefined}
          hint={tot.incompleto ? 'Há dados faltantes' : `${tot.refeicoes} refeição(ões)`}
        />
      </div>
      <MetricCard label="Alimentos disponíveis" icon="fridge" value={available.length} unit="itens no estoque" />

      <Button block icon="plus" onClick={onAdd}>
        Adicionar alimento
      </Button>
      <Button block variant="secondary" icon="barcode" onClick={onScan}>
        Ler código de barras
      </Button>
      <p className="t-caption" style={{ marginTop: -8 }}>
        Busca o produto no Open Food Facts; você confere com o rótulo antes de salvar. A leitura de rótulo por foto (Gemini) chega na próxima etapa, quando o servidor estiver configurado.
      </p>

      {expiring.length > 0 && (
        <Card title="Perto da validade">
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {expiring.map((s) => (
              <li key={s.id} className="list-item" style={{ minHeight: 44 }}>
                <div className="grow">
                  <div className="ellipsis">{foodLabel(foodById(data, s.foodId))}</div>
                  <div className="t-caption">{fmtQty(s.quantidade, s.unidade)}</div>
                </div>
                <ExpiryBadge item={s} />
              </li>
            ))}
          </ul>
          <p className="t-caption" style={{ marginTop: 8 }}>
            A validade não garante segurança do alimento: verifique cheiro, aspecto e armazenamento.
          </p>
        </Card>
      )}

      <Card
        title="Receitas sugeridas"
        action={
          <Button variant="ghost" size="sm" onClick={() => onNavigate('receitas')}>
            Ver todas
          </Button>
        }
      >
        {data.stock.length === 0 ? (
          <EmptyState icon="utensils" title="Cadastre seu estoque" description="As sugestões usam o que você tem em casa." />
        ) : (
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {suggestions.map((m) => (
              <li key={m.recipe.id} className="list-item">
                <div className="grow">
                  <div className="ellipsis">{m.recipe.nome}</div>
                  <div className="t-caption">
                    {fmtNum(m.nutri.porPorcao.proteina)} g prot./porção · {m.recipe.tempoMin} min
                  </div>
                </div>
                {m.executable ? <Badge tone="primary">Pode fazer</Badge> : <Badge tone="danger">Faltam {m.missing}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="Refeições de hoje"
        action={
          <Button variant="ghost" size="sm" onClick={() => onNavigate('historico')}>
            Diário
          </Button>
        }
      >
        {meals.length === 0 ? (
          <p className="t-caption">Nenhuma refeição registrada hoje.</p>
        ) : (
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {meals.map((m) => (
              <li key={m.id} className="list-item" style={{ minHeight: 44 }}>
                <span className="t-caption">{m.hora}</span>
                <span className="grow ellipsis">{m.nome}</span>
                <span className="t-caption">{fmtNum(m.nutri.proteina)} g</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Alert>Estimativas nutricionais e metas são informativas e não substituem avaliação de nutricionista.</Alert>
    </div>
  );
}
