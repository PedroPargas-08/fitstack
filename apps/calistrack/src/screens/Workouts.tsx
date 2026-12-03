import { useState } from 'react';
import { Alert, Badge, Button, Card, Icon, Input, Modal, Segmented, Select, fmtDate, parseNum } from '@ui';
import { useStore } from '../store';
import {
  activePlan,
  clone,
  countSessionsForDay,
  exerciseById,
  metaLabel,
  planVersions,
  savePlanVersion,
  setProgram,
  startSession,
} from '../domain/logic';
import { suggestProgression } from '../domain/progression';
import type { Fase, PlanDay, Prescription } from '../domain/types';

export function Workouts({ onStart, onLibrary }: { onStart: () => void; onLibrary: () => void }) {
  const { data, act } = useStore();
  const [view, setView] = useState<Fase>(data.settings.programa);
  const [editing, setEditing] = useState<PlanDay | null>(null);
  const [advance, setAdvance] = useState<{ programa: Fase; semana?: string; label: string } | null>(null);
  const plan = activePlan(data, view)!;
  const isCurrentProgram = data.settings.programa === view;
  const suggestions = suggestProgression(data, plan);
  const days = [...plan.days].sort((a, b) => a.ordem - b.ordem);
  const curWeekIdx = days.findIndex((d) => d.id === data.settings.semanaAdaptacao);

  const begin = (day: PlanDay) => {
    if (act((d) => startSession(d, plan.id, day.id).data)) onStart();
  };

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="t-title">Treinos</h1>
        <Button variant="secondary" size="sm" icon="book" onClick={onLibrary}>
          Exercícios
        </Button>
      </div>
      <Segmented
        label="Programa"
        value={view}
        onChange={setView}
        options={[
          { value: 'adaptacao', label: 'Adaptação' },
          { value: 'fullbody', label: 'Full Body A/B/C' },
        ]}
      />

      <Card>
        <div className="row-between">
          <div>
            <div className="t-subtitle">{plan.nome}</div>
            <div className="t-caption">
              Versão {plan.versao} · {fmtDate(plan.criadoEm)}
            </div>
          </div>
          {isCurrentProgram ? <Badge tone="primary">Fase atual</Badge> : <Badge>Inativo</Badge>}
        </div>
        {view === 'adaptacao' && isCurrentProgram && (
          <div className="stack-sm" style={{ marginTop: 12 }}>
            <p className="t-caption">
              Semana atual: <strong style={{ color: 'var(--color-text)' }}>{days[curWeekIdx]?.nome.replace('Adaptação — ', '')}</strong> ·{' '}
              {countSessionsForDay(data, data.settings.semanaAdaptacao)}/3 sessões concluídas nesta etapa
            </p>
            {curWeekIdx < days.length - 1 ? (
              <Button
                variant="secondary"
                onClick={() => setAdvance({ programa: 'adaptacao', semana: days[curWeekIdx + 1].id, label: days[curWeekIdx + 1].nome })}
              >
                Avançar para {days[curWeekIdx + 1].nome.replace('Adaptação — ', '')}
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAdvance({ programa: 'fullbody', label: 'Full Body A/B/C' })}>
                Iniciar Full Body A/B/C
              </Button>
            )}
          </div>
        )}
        {!isCurrentProgram && (
          <div style={{ marginTop: 12 }}>
            <Button variant="secondary" onClick={() => setAdvance({ programa: view, label: plan.nome })}>
              Tornar este o programa atual
            </Button>
          </div>
        )}
      </Card>

      {suggestions.length > 0 && (
        <Card title="Sugestões de progressão">
          <div className="stack-sm">
            {suggestions.map((s) => (
              <Alert key={s.prescriptionId} tone={s.kind === 'aumentar' ? 'primary' : 'danger'} icon={s.kind === 'aumentar' ? 'chart' : 'alert'}>
                <strong>
                  {s.kind === 'aumentar' ? 'Progredir' : s.kind === 'reduzir' ? 'Reduzir' : 'Atenção'} · {s.exerciseNome}
                </strong>{' '}
                <span className="t-muted">({s.dayNome})</span>
                <br />
                {s.motivo} {s.acao}
              </Alert>
            ))}
            <p className="t-caption">Sugestões nunca alteram o plano sozinhas. Use “Editar” no treino para aplicar, se concordar.</p>
          </div>
        </Card>
      )}

      {days.map((day) => (
        <Card
          key={day.id}
          title={day.nome}
          action={
            <Button variant="ghost" size="sm" icon="edit" onClick={() => setEditing(clone(day))}>
              Editar
            </Button>
          }
        >
          <ul style={{ margin: 0, padding: 0, listStyle: 'none' }} className="list">
            {day.prescriptions.map((p) => {
              const e = exerciseById(data, p.exerciseId);
              return (
                <li key={p.id} className="list-item" style={{ minHeight: 44 }}>
                  <div className="grow">
                    <div className="ellipsis">{e?.nome}</div>
                    <div className="t-caption ellipsis">
                      {e?.variante} · descanso {p.descansoS}s
                    </div>
                  </div>
                  <span className="t-caption" style={{ color: 'var(--color-text)' }}>
                    {e && metaLabel(p, e.unidade, e.unilateral)}
                  </span>
                </li>
              );
            })}
          </ul>
          <div style={{ marginTop: 12 }}>
            <Button block variant="secondary" icon="play" disabled={!!data.activeSessionId} onClick={() => begin(day)}>
              Iniciar este treino
            </Button>
          </div>
        </Card>
      ))}

      <Card title="Versões do plano">
        <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {planVersions(data, view).map((p) => (
            <li key={p.id} className="list-item">
              <Badge tone={p.status === 'ativo' ? 'primary' : undefined}>v{p.versao}</Badge>
              <div className="grow">
                <div className="t-caption" style={{ color: 'var(--color-text)' }}>{p.nota || 'Sem nota'}</div>
                <div className="t-caption">{fmtDate(p.criadoEm)}</div>
              </div>
            </li>
          ))}
        </ul>
        <p className="t-caption" style={{ marginTop: 8 }}>
          Cada edição cria uma nova versão. Sessões antigas mantêm exercício, variante e meta originais.
        </p>
      </Card>

      {editing && (
        <DayEditor
          day={editing}
          onClose={() => setEditing(null)}
          onSave={(day, nota) => {
            const nextDays = plan.days.map((d) => (d.id === day.id ? day : d));
            if (act((d) => savePlanVersion(d, view, nextDays, nota), `Plano salvo como versão ${plan.versao + 1}`)) setEditing(null);
          }}
        />
      )}
      <AdvanceModal
        target={advance}
        onClose={() => setAdvance(null)}
        onConfirm={() => {
          if (!advance) return;
          if (act((d) => setProgram(d, advance.programa, advance.semana), `Agora: ${advance.label}`)) {
            setView(advance.programa);
            setAdvance(null);
          }
        }}
      />
    </div>
  );
}

function AdvanceModal({ target, onClose, onConfirm }: { target: { label: string } | null; onClose: () => void; onConfirm: () => void }) {
  const [rec, setRec] = useState(false);
  const [tec, setTec] = useState(false);
  return (
    <Modal
      open={!!target}
      title={`Avançar: ${target?.label ?? ''}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!rec || !tec} onClick={onConfirm}>
            Confirmar
          </Button>
        </>
      }
    >
      <p className="t-caption">O app não avança pela data. Confirme que você está pronto:</p>
      <label className="check">
        <input type="checkbox" checked={rec} onChange={(e) => setRec(e.target.checked)} />
        Estou me recuperando bem entre as sessões
      </label>
      <label className="check">
        <input type="checkbox" checked={tec} onChange={(e) => setTec(e.target.checked)} />
        Executo os exercícios atuais com técnica adequada
      </label>
    </Modal>
  );
}

function DayEditor({ day, onClose, onSave }: { day: PlanDay; onClose: () => void; onSave: (d: PlanDay, nota: string) => void }) {
  const { data } = useStore();
  const [draft, setDraft] = useState<PlanDay>(day);
  const [nota, setNota] = useState('');
  const options = [...data.exercises]
    .sort((a, b) => a.nome.localeCompare(b.nome))
    .map((e) => ({ value: e.id, label: `${e.nome} — ${e.variante}` }));
  const set = (i: number, p: Partial<Prescription>) =>
    setDraft((d) => ({ ...d, prescriptions: d.prescriptions.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const arr = [...d.prescriptions];
      const j = i + dir;
      if (j < 0 || j >= arr.length) return d;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...d, prescriptions: arr };
    });
  const num = (v: string) => parseNum(v) ?? 0;
  return (
    <Modal
      open
      title={`Editar ${day.nome}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon="check" onClick={() => onSave(draft, nota)}>
            Salvar nova versão
          </Button>
        </>
      }
    >
      {draft.prescriptions.map((p, i) => (
        <div key={p.id} className="card stack-sm" style={{ padding: 12, background: 'var(--color-background)' }}>
          <Select label={`Exercício ${i + 1}`} value={p.exerciseId} options={options} onChange={(e) => set(i, { exerciseId: e.target.value })} />
          <div className="grid-2">
            <Input label="Séries" inputMode="numeric" value={p.series} onChange={(e) => set(i, { series: num(e.target.value) })} />
            <Input label="Descanso (s)" inputMode="numeric" value={p.descansoS} onChange={(e) => set(i, { descansoS: num(e.target.value) })} />
            <Input label="Mínimo" inputMode="numeric" value={p.min} onChange={(e) => set(i, { min: num(e.target.value) })} />
            <Input label="Máximo" inputMode="numeric" value={p.max} onChange={(e) => set(i, { max: num(e.target.value) })} />
          </div>
          <div className="row">
            <Button variant="ghost" size="sm" aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </Button>
            <Button variant="ghost" size="sm" aria-label="Mover para baixo" disabled={i === draft.prescriptions.length - 1} onClick={() => move(i, 1)}>
              ↓
            </Button>
            <span className="grow" />
            <Button
              variant="ghost"
              size="sm"
              icon="trash"
              onClick={() => setDraft((d) => ({ ...d, prescriptions: d.prescriptions.filter((_, j) => j !== i) }))}
            >
              Remover
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="secondary"
        icon="plus"
        onClick={() =>
          setDraft((d) => ({
            ...d,
            prescriptions: [
              ...d.prescriptions,
              { id: `${d.id}:${Date.now()}`, exerciseId: options[0].value, series: 3, min: 8, max: 12, descansoS: 120 },
            ],
          }))
        }
      >
        Adicionar exercício
      </Button>
      <Input label="Motivo da alteração (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: progressão para flexão padrão" />
      <p className="t-caption">
        <Icon name="info" size={14} /> Salvar cria a versão {''}
        seguinte do plano; o histórico não é alterado.
      </p>
    </Modal>
  );
}
