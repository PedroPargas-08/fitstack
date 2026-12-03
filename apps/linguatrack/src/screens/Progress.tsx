import { useState } from 'react';
import { Button, Card, Chart, EmptyState, MetricCard, Segmented, addDays, copyText, downloadFile, fmtShort, isoDate, useToast } from '@ui';
import { exportReport, langLabel, modalidadeLabel, progress, reviewsFor } from '../domain/logic';
import { LangSwitch, useLang } from '../shared';
import { useStore } from '../store';

type Periodo = '7' | '30' | '90';

export function Progress() {
  const { data } = useStore();
  const [l] = useLang();
  const toast = useToast();
  const [per, setPer] = useState<Periodo>('7');
  const to = isoDate();
  const from = addDays(to, -(Number(per) - 1));
  const p = progress(data, l, from, to);
  const days = Array.from({ length: Math.min(Number(per), 14) }, (_, i) => addDays(to, -(Math.min(Number(per), 14) - 1 - i)));
  const minSeries = days.map((d) => ({ x: fmtShort(d), y: Math.round((data.tempo.find((t) => t.lang === l && t.data === d)?.segundos ?? 0) / 60) }));
  const accSeries = days.map((d) => {
    const a = data.attempts.filter((x) => x.lang === l && isoDate(new Date(x.data)) === d);
    return { x: fmtShort(d), y: a.length ? Math.round((a.filter((x) => x.acerto).length / a.length) * 100) : null };
  });
  const next7 = Array.from({ length: 7 }, (_, i) => addDays(to, i + 1)).map((d) => ({ x: fmtShort(d), y: reviewsFor(data, l).filter((r) => r.due === d).length }));
  const rep = () => exportReport(data, l, from, to);
  const base = `linguatrack_${l}_${from}_${to}`;
  return (
    <div className="stack">
      <LangSwitch />
      <Segmented label="Período" value={per} onChange={setPer} options={[{ value: '7', label: '7 dias' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} />
      <div className="grid-2">
        <MetricCard label="Tempo ativo" value={p.minutos} unit="min" icon="clock" />
        <MetricCard label="Precisão" value={p.precisao ?? '—'} unit={p.precisao !== null ? '%' : undefined} icon="check" hint={`${p.acertos} acertos · ${p.erros} erros`} />
        <MetricCard label="Palavras vistas" value={p.palavras.vistas} icon="book" hint={`${p.palavras.aprendendo} aprendendo · ${p.palavras.revisando} revisando`} />
        <MetricCard label="Dominadas" value={p.palavras.dominadas} icon="flag" hint="Acertos em dias e modos diferentes" />
      </div>
      {p.total === 0 && p.minutos === 0 ? (
        <EmptyState icon="chart" title={`Sem atividade em ${langLabel(l).toLowerCase()} no período`} description="Estude ou jogue para ver sua evolução." />
      ) : (
        <>
          <Card title="Minutos por dia">
            <Chart title="Minutos de estudo por dia" unit="min" kind="bar" series={[{ label: 'Minutos', points: minSeries }]} />
          </Card>
          <Card title="Acertos por dia">
            <Chart title="Porcentagem de acertos por dia" unit="%" series={[{ label: 'Acertos', points: accSeries }]} />
          </Card>
        </>
      )}
      <Card title="Próximas revisões (7 dias)">
        <Chart title="Revisões previstas por dia" unit="palavras" kind="bar" series={[{ label: 'Revisões', points: next7 }]} />
      </Card>
      {Object.keys(p.porModalidade).length > 0 && (
        <Card title="Acertos por modalidade">
          <ul className="list">
            {Object.entries(p.porModalidade).map(([m, v]) => (
              <li key={m} className="list-item row-between">
                <span>{modalidadeLabel(m)}</span>
                <span className="t-caption">
                  {v.acertos}/{v.total} · {Math.round((v.acertos / v.total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Erros recorrentes">
        {p.errosRecorrentes.length === 0 ? (
          <p className="t-muted">Nenhuma palavra errada duas vezes ou mais no período.</p>
        ) : (
          <ul className="list">
            {p.errosRecorrentes.map((e) => (
              <li key={e.palavra} className="list-item row-between">
                <span lang={l}>{e.palavra}</span>
                <span className="t-caption">
                  {e.traducao} · {e.erros} erros
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Exportar relatório">
        <p className="t-caption">Período, idioma, acertos, erros recorrentes e sugestões de revisão. Sem áudio e sem dados pessoais.</p>
        <div className="grid-2" style={{ marginTop: 12 }}>
          <Button variant="secondary" icon="copy" onClick={async () => toast((await copyText(rep().markdown)) ? 'Relatório copiado' : 'Não foi possível copiar', 'success')}>
            Copiar
          </Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.md`, rep().markdown, 'text/markdown')}>
            Markdown
          </Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.json`, JSON.stringify(rep().json, null, 2), 'application/json')}>
            JSON
          </Button>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`${base}.csv`, rep().csv, 'text/csv')}>
            CSV
          </Button>
        </div>
      </Card>
    </div>
  );
}
