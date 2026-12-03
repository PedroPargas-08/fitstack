import { Alert, Badge, Button, Card, Chart, EmptyState, MetricCard, addDays, fmtDate, isoDate } from '@ui';
import { useStore } from '../store';
import {
  activePlan,
  elapsedMs,
  exerciseById,
  finishedSessions,
  metaLabel,
  sessionsInWeek,
  startSession,
  todaysWorkout,
  weekStart,
} from '../domain/logic';
import type { Tab } from '../App';

const DOW = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function Home({ onStart, onNavigate }: { onStart: () => void; onNavigate: (t: Tab) => void }) {
  const { data, act } = useStore();
  const today = todaysWorkout(data);
  const plan = activePlan(data);
  const week = sessionsInWeek(data);
  const weekDone = week.filter((s) => s.status === 'concluida').length;
  const meta = data.settings.diasTreino.length || 3;
  const all = finishedSessions(data);
  const last = all[0];
  const totalDone = all.filter((s) => s.status === 'concluida').length;
  const start = weekStart();
  const todayIso = isoDate();

  const weeks = Array.from({ length: 6 }, (_, i) => {
    const ws = addDays(start, -7 * (5 - i));
    const we = addDays(ws, 7);
    const n = all.filter((s) => {
      const d = isoDate(new Date(s.inicio));
      return s.status === 'concluida' && d >= ws && d < we;
    }).length;
    return { x: fmtDate(ws).slice(0, 5), y: n };
  });

  const begin = () => {
    if (!today) return;
    const ok = act((d) => startSession(d, today.plan.id, today.day.id).data);
    if (ok) onStart();
  };

  return (
    <div className="stack">
      <div>
        <h1 className="t-title">Olá!</h1>
        <p className="t-caption">
          {plan?.fase === 'adaptacao' ? 'Fase de adaptação' : 'Rotina Full Body A/B/C'} · plano v{plan?.versao}
        </p>
      </div>

      {data.activeSessionId && (
        <Alert tone="primary" icon="timer">
          <div className="row-between">
            <span>Você tem uma sessão em andamento.</span>
            <Button size="sm" onClick={onStart}>
              Retomar
            </Button>
          </div>
        </Alert>
      )}

      <div className="card" aria-label="Semana atual">
        <div className="row-between" style={{ gap: 4 }}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(start, i);
            const dow = (i + 1) % 7;
            const planned = data.settings.diasTreino.includes(dow);
            const done = week.some((s) => isoDate(new Date(s.inicio)) === d && s.status === 'concluida');
            const partial = week.some((s) => isoDate(new Date(s.inicio)) === d && s.status === 'incompleta');
            return (
              <div key={d} className="stack-sm" style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                <span className="t-caption" style={{ fontWeight: d === todayIso ? 700 : 400, color: d === todayIso ? 'var(--color-text)' : undefined }}>
                  {DOW[dow]}
                </span>
                <span
                  title={done ? 'Concluída' : partial ? 'Incompleta' : planned ? 'Dia de treino' : 'Descanso'}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    background: done ? 'var(--color-primary)' : 'var(--color-surface-2)',
                    color: done ? 'var(--color-on-primary)' : 'var(--color-muted)',
                    border: planned && !done ? '2px solid var(--color-primary)' : '1px solid var(--color-border)',
                  }}
                >
                  {done ? '✓' : partial ? '½' : d.slice(8)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="t-caption" style={{ marginTop: 8 }}>
          Contorno verde = dia de treino · ✓ concluída · ½ incompleta
        </p>
      </div>

      <div className="grid-2">
        <MetricCard label="Nesta semana" icon="calendar" value={`${weekDone}/${meta}`} unit="sessões" progress={weekDone / meta} />
        <MetricCard label="Concluídas" icon="check" value={totalDone} unit="no total" hint={last ? `Última: ${fmtDate(last.inicio)}` : 'Nenhuma ainda'} />
      </div>

      <Card title="Treino do dia" action={today && <Badge tone="primary">{today.day.nome}</Badge>}>
        {today ? (
          <div className="stack">
            <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {today.day.prescriptions.map((p) => {
                const e = exerciseById(data, p.exerciseId);
                if (!e) return null;
                return (
                  <li key={p.id} className="list-item" style={{ minHeight: 44 }}>
                    <div className="grow">
                      <div className="ellipsis">{e.nome}</div>
                      <div className="t-caption ellipsis">{e.variante}</div>
                    </div>
                    <span className="t-caption" style={{ color: 'var(--color-text)' }}>
                      {metaLabel(p, e.unidade, e.unilateral)}
                    </span>
                  </li>
                );
              })}
            </ul>
            {data.activeSessionId ? (
              <Button block icon="play" onClick={onStart}>
                Retomar sessão
              </Button>
            ) : (
              <Button block icon="play" onClick={begin}>
                Iniciar treino
              </Button>
            )}
            <Button variant="secondary" block onClick={() => onNavigate('treinos')}>
              Escolher outro treino
            </Button>
          </div>
        ) : (
          <EmptyState icon="dumbbell" title="Nenhum plano ativo" />
        )}
      </Card>

      {last && (
        <Card title="Última sessão">
          <div className="row-between">
            <div>
              <div>{last.dayNome}</div>
              <div className="t-caption">
                {fmtDate(last.inicio)} · {Math.round(elapsedMs(last) / 60000)} min
              </div>
            </div>
            <Badge tone={last.status === 'concluida' ? 'primary' : 'danger'}>
              {last.status === 'concluida' ? 'Concluída' : 'Incompleta'}
            </Badge>
          </div>
        </Card>
      )}

      <Card title="Evolução" action={<Button variant="ghost" size="sm" onClick={() => onNavigate('evolucao')}>Ver evolução</Button>}>
        <Chart title="Sessões concluídas por semana" kind="bar" unit="sessões" series={[{ label: 'Concluídas por semana', points: weeks }]} />
      </Card>

      <Alert tone="danger">
        Dor aguda ou tontura: interrompa a sessão. Não avance de fase só pela data — exija recuperação e técnica adequadas.
      </Alert>
    </div>
  );
}
