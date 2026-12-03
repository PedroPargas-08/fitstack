import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Chart,
  EmptyState,
  Input,
  Modal,
  Segmented,
  Select,
  addDays,
  downloadFile,
  downloadPdf,
  fmtDate,
  fmtNum,
  fmtShort,
  isoDate,
  parseNum,
  uid,
} from '@ui';
import { useStore } from '../store';
import { dayTotals, deleteMeal, exportCsv, exportJson, exportMarkdown, logFood, mealsBetween } from '../domain/logic';
import { foodOptions } from './StockModals';

export function History() {
  const [view, setView] = useState<'diario' | 'exportar'>('diario');
  return (
    <div className="stack">
      <h1 className="t-title">Histórico</h1>
      <Segmented
        label="Seção"
        value={view}
        onChange={setView}
        options={[
          { value: 'diario', label: 'Diário alimentar' },
          { value: 'exportar', label: 'Exportar' },
        ]}
      />
      {view === 'diario' ? <Diary /> : <Export />}
    </div>
  );
}

function Diary() {
  const { data, act } = useStore();
  const [day, setDay] = useState(isoDate());
  const [logging, setLogging] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const tot = dayTotals(data, day);
  const meals = mealsBetween(data, day, day);
  const meta = data.profile.metaProteinaG;
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const series = [{ label: 'Proteína', points: week.map((d) => ({ x: fmtShort(d), y: dayTotals(data, d).proteina })) }];
  if (meta) series.push({ label: 'Meta', points: week.map((d) => ({ x: fmtShort(d), y: meta })), dashed: true } as (typeof series)[number]);

  return (
    <>
      <div className="row-between">
        <Button variant="secondary" icon="chevronLeft" aria-label="Dia anterior" onClick={() => setDay(addDays(day, -1))} />
        <strong>{day === isoDate() ? 'Hoje' : fmtDate(day)}</strong>
        <Button variant="secondary" icon="chevronRight" aria-label="Próximo dia" disabled={day >= isoDate()} onClick={() => setDay(addDays(day, 1))} />
      </div>
      <Card>
        <div className="grid-2" style={{ rowGap: 8 }}>
          <div>
            <div className="t-caption">Proteína</div>
            <div className="t-subtitle">
              {fmtNum(tot.proteina)} g{meta ? <span className="t-caption"> / {meta}</span> : null}
            </div>
          </div>
          <div>
            <div className="t-caption">Energia</div>
            <div className="t-subtitle">{fmtNum(tot.kcal, 0)} kcal</div>
          </div>
          <div className="t-caption">Carboidrato {fmtNum(tot.carboidrato)} g</div>
          <div className="t-caption">Gordura {fmtNum(tot.gordura)} g</div>
        </div>
        {tot.incompleto && <p className="t-caption t-danger" style={{ marginTop: 8 }}>Alguma refeição tem dados nutricionais faltantes.</p>}
      </Card>

      <Button variant="secondary" icon="plus" onClick={() => setLogging(true)}>
        Registrar alimento avulso
      </Button>

      <Card title="Refeições">
        {meals.length === 0 ? (
          <EmptyState icon="utensils" title="Nada registrado" description="Registre pela tela de Receitas ou um alimento avulso." />
        ) : (
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {meals.map((m) => (
              <li key={m.id} className="list-item">
                <span className="t-caption">{m.hora}</span>
                <div className="grow">
                  <div className="ellipsis">{m.nome}</div>
                  <div className="t-caption">
                    {m.tipo === 'receita' ? `${fmtNum(m.porcoes)} porção(ões)` : `${fmtNum(m.gramas, 0)} g`} · {fmtNum(m.nutri.proteina)} g prot. ·{' '}
                    {fmtNum(m.nutri.kcal, 0)} kcal
                  </div>
                  {m.faltantes.length > 0 && <Badge tone="danger">dados faltantes</Badge>}
                </div>
                <Button variant="ghost" size="sm" icon="trash" aria-label={`Excluir ${m.nome}`} onClick={() => setConfirmDel(m.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Proteína — últimos 7 dias">
        <Chart title="Proteína por dia" unit="g" kind="line" series={series} />
      </Card>

      {logging && <LogFoodModal day={day} onClose={() => setLogging(false)} />}
      <Modal
        open={!!confirmDel}
        title="Excluir registro?"
        onClose={() => setConfirmDel(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDel(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => act((d) => deleteMeal(d, confirmDel!), 'Registro excluído') && setConfirmDel(null)}>
              Excluir
            </Button>
          </>
        }
      >
        <p className="t-caption">O registro sai do diário. O estoque já descontado não é devolvido — ajuste-o manualmente se precisar.</p>
      </Modal>
    </>
  );
}

function LogFoodModal({ day, onClose }: { day: string; onClose: () => void }) {
  const { data, act } = useStore();
  const opts = foodOptions(data.foods);
  const [idemKey] = useState(uid);
  const [foodId, setFoodId] = useState(opts[0]?.value ?? '');
  const [g, setG] = useState('');
  const [descontar, setDescontar] = useState(true);
  const grams = parseNum(g);
  return (
    <Modal
      open
      title="Registrar alimento"
      onClose={onClose}
      footer={
        <Button
          icon="check"
          disabled={!grams || grams <= 0}
          onClick={() => act((d) => logFood(d, { foodId, gramas: grams!, idemKey, descontar, data: day }), 'Registrado no diário') && onClose()}
        >
          Registrar
        </Button>
      }
    >
      <Select label="Alimento" value={foodId} options={opts} onChange={(e) => setFoodId(e.target.value)} />
      <Input label="Quantidade (g)" inputMode="decimal" value={g} onChange={(e) => setG(e.target.value)} />
      <label className="check">
        <input type="checkbox" checked={descontar} onChange={(e) => setDescontar(e.target.checked)} />
        Descontar do estoque
      </label>
    </Modal>
  );
}

function Export() {
  const { data } = useStore();
  const today = isoDate();
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const n = mealsBetween(data, from, to).length;
  const name = `nutristock_diario_${from}_${to}`;
  return (
    <div className="stack">
      <div className="grid-2">
        <Input label="De" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Até" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      <p className="t-caption">{n} registro(s) no período.</p>
      <Button icon="download" disabled={n === 0} onClick={() => downloadFile(`${name}.csv`, exportCsv(data, from, to), 'text/csv')}>
        Baixar CSV (planilha)
      </Button>
      <Button variant="secondary" icon="download" disabled={n === 0} onClick={() => downloadFile(`${name}.json`, JSON.stringify(exportJson(data, from, to), null, 2), 'application/json')}>
        Baixar JSON
      </Button>
      <Button variant="secondary" icon="file" disabled={n === 0} onClick={() => downloadPdf(`${name}.pdf`, exportMarkdown(data, from, to))}>
        Baixar PDF
      </Button>
    </div>
  );
}
