import { useMemo, useState } from 'react';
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
  copyText,
  downloadFile,
  downloadPdf,
  fmtDate,
  fmtShort,
  isoDate,
  useToast,
} from '@ui';
import { useStore } from '../store';
import { elapsedMs, finishedSessions, setValue } from '../domain/logic';
import { buildReport } from '../domain/report';
import type { Session } from '../domain/types';

type View = 'sessoes' | 'evolucao' | 'exportar';

export function History() {
  const [view, setView] = useState<View>('sessoes');
  return (
    <div className="stack">
      <h1 className="t-title">Histórico</h1>
      <Segmented
        label="Seção do histórico"
        value={view}
        onChange={setView}
        options={[
          { value: 'sessoes', label: 'Sessões' },
          { value: 'evolucao', label: 'Evolução' },
          { value: 'exportar', label: 'Exportar' },
        ]}
      />
      {view === 'sessoes' && <Sessions />}
      {view === 'evolucao' && <Evolution />}
      {view === 'exportar' && <Export />}
    </div>
  );
}

function Sessions() {
  const { data } = useStore();
  const [open, setOpen] = useState<Session | null>(null);
  const list = finishedSessions(data);
  if (list.length === 0)
    return <EmptyState icon="history" title="Nenhuma sessão ainda" description="Conclua seu primeiro treino para vê-lo aqui." />;
  return (
    <>
      {list.map((s) => {
        const done = s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.status === 'feita').length, 0);
        const total = s.exercises.reduce((n, e) => n + e.sets.length, 0);
        return (
          <Card key={s.id} onClick={() => setOpen(s)}>
            <div className="row-between">
              <div style={{ minWidth: 0 }}>
                <div className="ellipsis">{s.dayNome}</div>
                <div className="t-caption">
                  {fmtDate(s.inicio)} · {Math.round(elapsedMs(s) / 60000)} min · {done}/{total} séries · v{s.planVersao}
                </div>
              </div>
              <Badge tone={s.status === 'concluida' ? 'primary' : 'danger'}>
                {s.status === 'concluida' ? 'Concluída' : s.interrompida ? 'Interrompida' : 'Incompleta'}
              </Badge>
            </div>
          </Card>
        );
      })}
      {open && (
        <Modal open title={`${open.dayNome} — ${fmtDate(open.inicio)}`} onClose={() => setOpen(null)}>
          <p className="t-caption">
            {open.planNome} v{open.planVersao} · Recuperação: {open.recuperacao ?? 'não informada'}
          </p>
          {open.exercises.map((ex, i) => (
            <div key={i} className="card" style={{ padding: 12, background: 'var(--color-background)' }}>
              <strong>
                {ex.nome} <span className="t-caption">({ex.variante})</span>
              </strong>
              <table className="table" style={{ marginTop: 8 }}>
                <thead>
                  <tr>
                    <th>Série</th>
                    <th>{ex.unidade === 'reps' ? 'Reps' : 'Seg.'}</th>
                    <th>kg</th>
                    <th>RIR</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {ex.sets.map((x) => (
                    <tr key={x.id}>
                      <td>
                        {x.ordem}
                        {x.lado ? ` ${x.lado}` : ''}
                      </td>
                      <td>{setValue(x, ex.unidade) ?? '—'}</td>
                      <td>{x.cargaKg ?? '—'}</td>
                      <td>{x.rir ?? '—'}</td>
                      <td>
                        {x.status === 'feita' ? 'feita' : x.status}
                        {x.dor ? ' · dor' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {ex.observacoes && <p className="t-caption" style={{ marginTop: 6 }}>Obs.: {ex.observacoes}</p>}
            </div>
          ))}
          {open.notas && <p className="t-caption">Notas: {open.notas}</p>}
        </Modal>
      )}
    </>
  );
}

function Evolution() {
  const { data } = useStore();
  const sessions = useMemo(() => [...finishedSessions(data)].reverse(), [data]);
  const options = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of sessions)
      for (const e of s.exercises) if (e.sets.some((x) => x.status === 'feita')) m.set(e.exerciseId, `${e.nome} — ${e.variante}`);
    return [...m].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [sessions]);
  const [exId, setExId] = useState(options[0]?.value ?? '');
  if (options.length === 0)
    return <EmptyState icon="chart" title="Sem dados de evolução" description="Os gráficos aparecem após registrar séries." />;
  const id = options.some((o) => o.value === exId) ? exId : options[0].value;
  const entries = sessions
    .map((s) => ({ s, ex: s.exercises.find((e) => e.exerciseId === id) }))
    .filter((x): x is { s: Session; ex: NonNullable<typeof x.ex> } => !!x.ex && x.ex.sets.some((y) => y.status === 'feita'))
    .slice(-12);
  const unidade = entries[0]?.ex.unidade ?? 'reps';
  const unit = unidade === 'reps' ? 'reps' : 's';
  const pts = (f: (vals: number[], ex: (typeof entries)[number]['ex']) => number | null) =>
    entries.map(({ s, ex }) => {
      const done = ex.sets.filter((x) => x.status === 'feita');
      const vals = done.map((x) => setValue(x, unidade) ?? 0);
      return { x: fmtShort(s.inicio), y: f(vals, ex) };
    });
  return (
    <div className="stack">
      <Select label="Exercício e variante" value={id} onChange={(e) => setExId(e.target.value)} options={options} />
      <Card title={unidade === 'reps' ? 'Repetições' : 'Duração'}>
        <Chart
          title={`${unidade === 'reps' ? 'Repetições' : 'Duração'} por sessão`}
          unit={unit}
          series={[
            { label: 'Melhor série', points: pts((v) => Math.max(...v)) },
            { label: 'Total', points: pts((v) => v.reduce((a, b) => a + b, 0)) },
          ]}
        />
      </Card>
      <Card title="Carga externa">
        <Chart
          title="Maior carga externa por sessão"
          unit="kg"
          series={[{ label: 'Carga máxima', points: pts((_, ex) => Math.max(0, ...ex.sets.filter((x) => x.status === 'feita').map((x) => x.cargaKg ?? 0))) }]}
        />
      </Card>
      <Card title="Séries realizadas">
        <Chart title="Séries feitas por sessão" kind="bar" unit="séries" series={[{ label: 'Séries feitas', points: pts((v) => v.length) }]} />
      </Card>
      <p className="t-caption">Gráficos por variante: variantes diferentes nunca são somadas como equivalentes.</p>
    </div>
  );
}

function Export() {
  const { data } = useStore();
  const toast = useToast();
  const today = isoDate();
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const report = useMemo(() => buildReport(data, from, to), [data, from, to]);
  const name = `calistrack_${from}_${to}`;
  const prompt =
    'Sou praticante de calistenia em casa. Analise meu relatório de treino abaixo e sugira ajustes conservadores ' +
    '(sem pular etapas), considerando RIR, dor e sessões incompletas:\n\n';
  return (
    <div className="stack">
      <div className="grid-2">
        <Input label="De" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Até" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      <Button icon="copy" block onClick={async () => {
          const ok = await copyText(prompt + report.markdown);
          toast(ok ? 'Relatório copiado — cole no ChatGPT' : 'Não foi possível copiar', ok ? 'success' : 'error');
        }}>
        Copiar relatório para o ChatGPT
      </Button>
      <div className="grid-2">
        <Button variant="secondary" icon="download" onClick={() => downloadFile(`${name}.md`, report.markdown, 'text/markdown')}>
          Baixar .md
        </Button>
        <Button variant="secondary" icon="download" onClick={() => downloadFile(`${name}.json`, JSON.stringify(report.json, null, 2), 'application/json')}>
          Baixar .json
        </Button>
        <Button variant="secondary" icon="file" onClick={() => downloadPdf(`${name}.pdf`, report.markdown)}>
          Baixar PDF
        </Button>
        <Button variant="secondary" icon="download" onClick={() => downloadFile(`${name}.csv`, sessionsCsv(report.json), 'text/csv')}>
          Baixar .csv
        </Button>
      </div>
      <Card title="Prévia">
        <pre className="pre">{report.markdown}</pre>
      </Card>
      <p className="t-caption">O envio ao ChatGPT é manual: copie e cole na conversa.</p>
    </div>
  );
}

/** Uma linha por série registrada (inclui puladas, identificadas pelo status). */
function sessionsCsv(json: object): string {
  const j = json as { sessoes: { data: string; treino: string; status: string; exercicios: { nome: string; variante: string; unidade: string; series: { ordem: number; lado: string | null; status: string; reps: number | null; segundos: number | null; cargaKg: number | null; rir: number | null; dor: boolean }[] }[] }[] };
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['data', 'treino', 'status_sessao', 'exercicio', 'variante', 'serie', 'lado', 'status_serie', 'reps', 'segundos', 'carga_kg', 'rir', 'dor']];
  for (const s of j.sessoes)
    for (const e of s.exercicios)
      for (const x of e.series) rows.push([s.data, s.treino, s.status, e.nome, e.variante, String(x.ordem), x.lado ?? '', x.status, x.reps === null ? '' : String(x.reps), x.segundos === null ? '' : String(x.segundos), x.cargaKg === null ? '' : String(x.cargaKg), x.rir === null ? '' : String(x.rir), x.dor ? 'sim' : 'não']);
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}
