import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Chart,
  Input,
  MetricCard,
  Modal,
  NumberInput,
  Segmented,
  Select,
  Textarea,
  addDays,
  copyText,
  downloadFile,
  downloadPdf,
  fmtDate,
  fmtNum,
  fmtShort,
  isoDate,
  uid,
  useToast,
} from '@ui';
import { addMeasurement, addPhotoMeta, addWeighIn, compareWeeks, emptyCheckin, saveCheckin, weekLabel, weekSummary, weeklyReport } from '../domain/evolution';
import { weekStart } from '../domain/logic';
import type { PhotoAngle, WeeklyCheckin } from '../domain/types';
import { deletePhoto, photoUrl, savePhoto } from '../photos';
import { useStore } from '../store';

const scale = (label: string, v: number | null, on: (n: number | null) => void) => (
  <div className="field">
    <span className="field-label">{label}</span>
    <Segmented
      label={label}
      value={v === null ? '' : String(v)}
      onChange={(x) => on(x === String(v) ? null : Number(x))}
      options={['1', '2', '3', '4', '5'].map((x) => ({ value: x, label: x }))}
    />
    <span className="field-hint">1 = muito baixo · 5 = ótimo</span>
  </div>
);

export function Evolution() {
  const { data } = useStore();
  const [ws, setWs] = useState(weekStart());
  const current = weekStart();
  const w = weekSummary(data, ws);
  const prev = weekSummary(data, addDays(ws, -7));
  const cmp = compareWeeks(prev, w);
  return (
    <div className="stack">
      <h1 className="t-title">Evolução</h1>
      <div className="row-between">
        <Button variant="ghost" icon="chevronLeft" aria-label="Semana anterior" onClick={() => setWs(addDays(ws, -7))} />
        <div style={{ textAlign: 'center' }}>
          <div className="t-subtitle">{ws === current ? 'Esta semana' : 'Semana'}</div>
          <div className="t-caption">{weekLabel(ws)}</div>
        </div>
        <Button variant="ghost" icon="chevronRight" aria-label="Próxima semana" disabled={ws >= current} onClick={() => setWs(addDays(ws, 7))} />
      </div>
      {w.alerta && (
        <Alert tone="danger">
          Você registrou dor intensa ou tontura. Interrompa os treinos e procure avaliação profissional antes de continuar. Nada será progredido.
        </Alert>
      )}
      <div className="grid-2">
        <MetricCard
          label="Peso médio"
          value={w.pesoMedioKg === null ? '—' : fmtNum(w.pesoMedioKg)}
          unit={w.pesoMedioKg === null ? undefined : 'kg'}
          icon="scale"
          hint={w.pesagens ? `${w.pesagens} pesagem(ns) · ${cmp.pesoKg === null ? 'sem comparação' : `${cmp.pesoKg > 0 ? '+' : ''}${fmtNum(cmp.pesoKg)} kg`}` : 'Sem pesagens'}
        />
        <MetricCard label="Treinos" value={w.concluidas} unit={`/${w.previstas}`} icon="dumbbell" hint={w.incompletas ? `${w.incompletas} incompleto(s)` : 'Concluídos / previstos'} progress={w.previstas ? w.concluidas / w.previstas : undefined} />
        <MetricCard label="Séries" value={w.series} icon="check" hint={`${w.reps} reps · ${w.segundos} s`} />
        <MetricCard label="Energia" value={w.checkin?.energia ?? '—'} unit={w.checkin?.energia ? '/5' : undefined} icon="trending" hint={w.checkin?.sonoHoras ? `Sono ${fmtNum(w.checkin.sonoHoras)} h` : 'Preencha a ficha'} />
      </div>
      <WeighIns ws={ws} />
      <CheckinForm key={ws} ws={ws} saved={w.checkin} />
      {w.exercicios.length > 0 && (
        <Card title="Exercícios da semana">
          <ul className="list">
            {w.exercicios.map((e) => (
              <li key={`${e.nome}${e.variante}`} className="list-item row-between">
                <span className="stack-sm">
                  <span>{e.nome}</span>
                  <span className="t-caption">{e.variante}</span>
                </span>
                <span className="t-caption" style={{ textAlign: 'right' }}>
                  {e.series} séries · {e.total} {e.unidade === 'reps' ? 'reps' : 's'}
                  <br />
                  RIR {e.rirMedio === null ? '—' : fmtNum(e.rirMedio)}
                  {e.cargaMaxKg !== null ? ` · ${fmtNum(e.cargaMaxKg)} kg` : ''}
                  {e.comDor ? ` · dor ${e.comDor}×` : ''}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {w.ausentes.length > 0 && (
        <Alert icon="info">
          <strong>Dados ausentes:</strong> {w.ausentes.join(' ')}
        </Alert>
      )}
      <Measurements />
      <Photos />
      <Trends />
    </div>
  );
}

function WeighIns({ ws }: { ws: string }) {
  const { data, act } = useStore();
  const [dia, setDia] = useState(isoDate() < addDays(ws, 6) ? isoDate() : addDays(ws, 6));
  const [peso, setPeso] = useState<number | null>(null);
  useEffect(() => setDia(isoDate() <= addDays(ws, 6) ? isoDate() : addDays(ws, 6)), [ws]);
  const list = data.weighIns.filter((x) => x.data >= ws && x.data <= addDays(ws, 6)).sort((a, b) => a.data.localeCompare(b.data));
  return (
    <Card title="Pesagens">
      <div className="stack">
        {list.length === 0 ? (
          <p className="t-muted">Nenhuma pesagem nesta semana. A média só usa pesagens registradas.</p>
        ) : (
          <ul className="list">
            {list.map((x) => (
              <li key={x.id} className="list-item row-between">
                <span>{fmtDate(x.data)}</span>
                <span className="row">
                  <strong>{fmtNum(x.pesoKg)} kg</strong>
                  <Button variant="ghost" size="sm" icon="trash" aria-label={`Excluir pesagem de ${fmtDate(x.data)}`} onClick={() => act((d) => ({ ...d, weighIns: d.weighIns.filter((y) => y.id !== x.id) }), 'Pesagem excluída')} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid-2">
          <Input label="Dia" type="date" value={dia} min={ws} max={addDays(ws, 6) < isoDate() ? addDays(ws, 6) : isoDate()} onChange={(e) => setDia(e.target.value)} />
          <NumberInput label="Peso (kg)" value={peso} onValue={setPeso} />
        </div>
        <Button
          icon="plus"
          disabled={peso === null}
          onClick={() => {
            if (act((d) => addWeighIn(d, dia, peso), 'Pesagem registrada')) setPeso(null);
          }}
        >
          Registrar pesagem
        </Button>
      </div>
    </Card>
  );
}

function CheckinForm({ ws, saved }: { ws: string; saved: WeeklyCheckin | null }) {
  const { act } = useStore();
  const [c, setC] = useState<WeeklyCheckin>(saved ?? emptyCheckin(ws));
  const set = <K extends keyof WeeklyCheckin>(k: K, v: WeeklyCheckin[K]) => setC((x) => ({ ...x, [k]: v }));
  return (
    <Card title="Ficha semanal" action={saved ? <span className="t-caption">Salva {fmtShort(saved.atualizadoEm)}</span> : undefined}>
      <div className="stack">
        <div className="grid-2">
          <NumberInput label="Sono médio (h/noite)" value={c.sonoHoras} onValue={(v) => set('sonoHoras', v)} />
          <NumberInput label="Dor (0–10)" inputMode="numeric" value={c.dorNivel} onValue={(v) => set('dorNivel', v)} />
        </div>
        {scale('Qualidade do sono', c.sonoQualidade, (v) => set('sonoQualidade', v))}
        {scale('Energia', c.energia, (v) => set('energia', v))}
        {scale('Recuperação muscular', c.recuperacao, (v) => set('recuperacao', v))}
        <Input label="Local da dor ou desconforto" value={c.dorLocal} onChange={(e) => set('dorLocal', e.target.value)} placeholder="ex.: ombro direito" />
        <Textarea label="Observações sobre a dor" rows={2} value={c.dorObs} onChange={(e) => set('dorObs', e.target.value)} />
        <label className="row" style={{ minHeight: 44 }}>
          <input type="checkbox" checked={c.tontura} onChange={(e) => set('tontura', e.target.checked)} style={{ width: 22, height: 22 }} />
          <span>Tive tontura durante ou após treinos</span>
        </label>
        <Textarea label="Dificuldades" rows={2} value={c.dificuldades} onChange={(e) => set('dificuldades', e.target.value)} />
        <Textarea label="Notas pessoais" rows={3} value={c.notas} onChange={(e) => set('notas', e.target.value)} />
        <Button icon="check" onClick={() => act((d) => saveCheckin(d, c), 'Ficha da semana salva')}>
          Salvar ficha
        </Button>
      </div>
    </Card>
  );
}

function Measurements() {
  const { data, act } = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ data: isoDate(), peitoralCm: null as number | null, cinturaCm: null as number | null, bracoCm: null as number | null, coxaCm: null as number | null });
  const list = [...data.measurements].sort((a, b) => b.data.localeCompare(a.data));
  const cm = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${fmtNum(v)}`);
  return (
    <Card title="Medidas (opcional)" action={<Button size="sm" icon="plus" onClick={() => setOpen(true)}>Registrar</Button>}>
      <p className="t-caption">Sugestão: uma vez por mês, no mesmo horário.</p>
      {list.length > 0 && (
        <div style={{ overflowX: 'auto', marginTop: 8 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Peito</th>
                <th>Cintura</th>
                <th>Braço</th>
                <th>Coxa</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td>{fmtShort(m.data)}</td>
                  <td>{cm(m.peitoralCm)}</td>
                  <td>{cm(m.cinturaCm)}</td>
                  <td>{cm(m.bracoCm)}</td>
                  <td>{cm(m.coxaCm)}</td>
                  <td>
                    <Button variant="ghost" size="sm" icon="trash" aria-label={`Excluir medidas de ${fmtDate(m.data)}`} onClick={() => act((d) => ({ ...d, measurements: d.measurements.filter((x) => x.id !== m.id) }), 'Medidas excluídas')} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="t-caption">Valores em cm.</p>
        </div>
      )}
      <Modal
        open={open}
        title="Medidas corporais"
        onClose={() => setOpen(false)}
        footer={
          <Button icon="check" onClick={() => act((d) => addMeasurement(d, { ...f, notas: '' }), 'Medidas registradas') && setOpen(false)}>
            Salvar
          </Button>
        }
      >
        <Input label="Data" type="date" value={f.data} max={isoDate()} onChange={(e) => setF({ ...f, data: e.target.value })} />
        <div className="grid-2">
          <NumberInput label="Peitoral (cm)" value={f.peitoralCm} onValue={(v) => setF({ ...f, peitoralCm: v })} />
          <NumberInput label="Cintura (cm)" value={f.cinturaCm} onValue={(v) => setF({ ...f, cinturaCm: v })} />
          <NumberInput label="Braço (cm)" value={f.bracoCm} onValue={(v) => setF({ ...f, bracoCm: v })} />
          <NumberInput label="Coxa (cm)" value={f.coxaCm} onValue={(v) => setF({ ...f, coxaCm: v })} />
        </div>
        <p className="t-caption">Preencha só o que quiser.</p>
      </Modal>
    </Card>
  );
}

const ANGLES: { id: PhotoAngle; label: string }[] = [
  { id: 'frente', label: 'Frente' },
  { id: 'costas', label: 'Costas' },
  { id: 'perfil', label: 'Perfil' },
];

function Photos() {
  const { data, act } = useStore();
  const toast = useToast();
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState<PhotoAngle | null>(null);
  const recent = [...data.photos].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 9);
  const ids = recent.map((p) => p.id).join(',');
  useEffect(() => {
    let alive = true;
    const made: string[] = [];
    (async () => {
      const out: Record<string, string | null> = {};
      for (const p of recent) {
        out[p.id] = await photoUrl(p.id);
        if (out[p.id]) made.push(out[p.id]!);
      }
      if (alive) setUrls(out);
    })();
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async (angulo: PhotoAngle, file: File | undefined) => {
    if (!file) return;
    setBusy(angulo);
    try {
      const id = uid();
      await savePhoto(id, file);
      act((d) => addPhotoMeta(d, id, isoDate(), angulo), 'Foto salva só neste celular');
    } catch {
      toast('Não foi possível salvar a foto', 'error');
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card title="Fotos (opcional)">
      <div className="stack">
        <p className="t-caption">
          Ficam só neste celular, sem localização, e nunca entram em relatórios ou backups. Sugestão: uma vez por mês, mesma luz e posição.
        </p>
        <div className="grid-3">
          {ANGLES.map((a) => (
            <label key={a.id} className="btn btn-secondary" aria-busy={busy === a.id || undefined}>
              {busy === a.id ? <span className="spinner" aria-hidden="true" /> : null}
              {a.label}
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => add(a.id, e.target.files?.[0])} />
            </label>
          ))}
        </div>
        {recent.length > 0 && (
          <div className="grid-3">
            {recent.map((p) => (
              <figure key={p.id} style={{ margin: 0 }}>
                {urls[p.id] ? (
                  <img src={urls[p.id]!} alt={`Foto de ${p.angulo} em ${fmtDate(p.data)}`} style={{ width: '100%', aspectRatio: '3/4', objectFit: 'cover', borderRadius: 12 }} />
                ) : (
                  <div className="skeleton" style={{ aspectRatio: '3/4' }} />
                )}
                <figcaption className="row-between t-caption">
                  <span>
                    {p.angulo} · {fmtShort(p.data)}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="trash"
                    aria-label={`Excluir foto de ${p.angulo} de ${fmtDate(p.data)}`}
                    onClick={async () => {
                      await deletePhoto(p.id);
                      act((d) => ({ ...d, photos: d.photos.filter((x) => x.id !== p.id) }), 'Foto excluída');
                    }}
                  />
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function Trends() {
  const { data } = useStore();
  const toast = useToast();
  const [n, setN] = useState<'4' | '8' | '12'>('8');
  const to = addDays(weekStart(), 6);
  const from = addDays(weekStart(), -7 * (Number(n) - 1));
  const rep = weeklyReport(data, from, to);
  const weeks = rep.weeks;
  const [a, setA] = useState(weeks[weeks.length - 2]?.weekStart ?? weeks[0].weekStart);
  const [b, setB] = useState(weeks[weeks.length - 1].weekStart);
  const wa = weekSummary(data, a);
  const wb = weekSummary(data, b);
  const c = compareWeeks(wa, wb);
  const x = (w: { weekStart: string }) => fmtShort(w.weekStart);
  const d = (v: number | null, unit = '') => (v === null ? 'sem dados' : `${v > 0 ? '+' : ''}${fmtNum(v)}${unit}`);
  const base = `calistrack_semanal_${from}_${to}`;
  return (
    <>
      <Card title="Tendências">
        <div className="stack">
          <Segmented label="Período" value={n} onChange={setN} options={[{ value: '4', label: '4 semanas' }, { value: '8', label: '8 semanas' }, { value: '12', label: '12 semanas' }]} />
          <Chart title="Peso médio por semana" unit="kg" series={[{ label: 'Peso médio', points: weeks.map((w) => ({ x: x(w), y: w.pesoMedioKg })) }]} />
          <Chart
            title="Treinos por semana"
            unit="treinos"
            kind="bar"
            series={[
              { label: 'Concluídos', points: weeks.map((w) => ({ x: x(w), y: w.concluidas })) },
              { label: 'Previstos', points: weeks.map((w) => ({ x: x(w), y: w.previstas })), dashed: true },
            ]}
          />
          <Chart
            title="Sono, energia e recuperação"
            unit="escala"
            series={[
              { label: 'Sono (h)', points: weeks.map((w) => ({ x: x(w), y: w.checkin?.sonoHoras ?? null })) },
              { label: 'Energia (1–5)', points: weeks.map((w) => ({ x: x(w), y: w.checkin?.energia ?? null })) },
              { label: 'Recuperação (1–5)', points: weeks.map((w) => ({ x: x(w), y: w.checkin?.recuperacao ?? null })), dashed: true },
            ]}
          />
          <p className="t-caption">Semanas sem dado aparecem vazias, não como zero.</p>
        </div>
      </Card>
      <Card title="Comparar semanas">
        <div className="stack">
          <div className="grid-2">
            <Select label="Semana A" value={a} onChange={(e) => setA(e.target.value)} options={weeks.map((w) => ({ value: w.weekStart, label: fmtShort(w.weekStart) }))} />
            <Select label="Semana B" value={b} onChange={(e) => setB(e.target.value)} options={weeks.map((w) => ({ value: w.weekStart, label: fmtShort(w.weekStart) }))} />
          </div>
          <table className="table">
            <tbody>
              <tr><td>Peso médio</td><td>{d(c.pesoKg, ' kg')}</td></tr>
              <tr><td>Treinos concluídos</td><td>{d(c.concluidas)}</td></tr>
              <tr><td>Séries</td><td>{d(c.series)}</td></tr>
              <tr><td>Sono</td><td>{d(c.sonoHoras, ' h')}</td></tr>
              <tr><td>Energia</td><td>{d(c.energia)}</td></tr>
              <tr><td>Recuperação</td><td>{d(c.recuperacao)}</td></tr>
            </tbody>
          </table>
          <p className="t-caption">Diferença de B em relação a A. Não estima ganho muscular.</p>
        </div>
      </Card>
      <Card title="Exportar relatório semanal">
        <p className="t-caption">{n} semanas · fotos nunca incluídas. Para análise manual no ChatGPT, use Copiar.</p>
        <div className="grid-2" style={{ marginTop: 12 }}>
          <Button variant="secondary" icon="copy" onClick={async () => toast((await copyText(rep.markdown)) ? 'Relatório copiado' : 'Não foi possível copiar')}>Copiar</Button>
          <Button variant="secondary" icon="file" onClick={() => downloadPdf(`${base}.pdf`, rep.markdown)}>PDF</Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.md`, rep.markdown, 'text/markdown')}>Markdown</Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.json`, JSON.stringify(rep.json, null, 2), 'application/json')}>JSON</Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.csv`, rep.csv, 'text/csv')}>CSV</Button>
        </div>
      </Card>
    </>
  );
}
