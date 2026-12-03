import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppLogo,
  Badge,
  Button,
  Card,
  Icon,
  Modal,
  NumberInput,
  ProgressBar,
  Segmented,
  Textarea,
  fmtDate,
  useNow,
} from '@ui';
import { useStore } from '../store';
import {
  completeSet,
  discardSession,
  elapsedMs,
  finishSession,
  ladoLabel,
  lastExecution,
  metaLabel,
  pauseSession,
  reopenSet,
  resumeSession,
  setValue,
  skipSet,
  updateObservacoes,
  updateSession,
  updateSet,
} from '../domain/logic';
import type { Recuperacao, SessionExercise, SetLog } from '../domain/types';

const mmss = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
};

export function SessionScreen({ onExit }: { onExit: () => void }) {
  const { data, act } = useStore();
  const session = data.sessions.find((s) => s.id === data.activeSessionId)!;
  const now = useNow(500);
  const [finishOpen, setFinishOpen] = useState(false);
  const [stopOpen, setStopOpen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const idx = Math.min(session.currentIdx, session.exercises.length - 1);
  const ex = session.exercises[idx];
  const paused = !!session.pausadaEm;
  const restLeft = session.restEndsAt ? session.restEndsAt - now : 0;
  const vibrated = useRef<number | null>(null);

  useEffect(() => {
    if (session.restEndsAt && restLeft <= 0 && vibrated.current !== session.restEndsAt) {
      vibrated.current = session.restEndsAt;
      navigator.vibrate?.([300, 150, 300]);
      act((d) => updateSession(d, session.id, { restEndsAt: null }));
    }
  }, [restLeft, session.restEndsAt, session.id, act]);

  useEffect(() => {
    // Mantém a tela ligada durante o treino quando suportado.
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  const totalSets = session.exercises.reduce((n, e) => n + e.sets.length, 0);
  const doneSets = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.status !== 'pendente').length, 0);
  const goIdx = (i: number) => {
    act((d) => updateSession(d, session.id, { currentIdx: i }));
    setShowInfo(false);
    window.scrollTo(0, 0);
  };
  const last = lastExecution(data, ex.exerciseId, session.id);
  const exDone = ex.sets.every((s) => s.status !== 'pendente');

  return (
    <div className="shell">
      <header className="shell-header">
        <div className="brand">
          <AppLogo kind="calistrack" size={28} />
          <div style={{ minWidth: 0 }}>
            <div className="ellipsis" style={{ fontSize: 16 }}>{session.dayNome}</div>
            <div className="t-caption" aria-live="off">
              {paused ? 'Pausada' : 'Tempo'} {mmss(elapsedMs(session, now))}
            </div>
          </div>
        </div>
        <div className="row">
          <Button
            variant="secondary"
            size="sm"
            icon={paused ? 'play' : 'pause'}
            onClick={() => act((d) => (paused ? resumeSession(d, session.id) : pauseSession(d, session.id)))}
          >
            {paused ? 'Retomar' : 'Pausar'}
          </Button>
          <Button variant="ghost" icon="chevronLeft" aria-label="Voltar ao início (a sessão continua salva)" onClick={onExit} />
        </div>
      </header>

      <main className="shell-main" style={{ paddingBottom: 'calc(140px + env(safe-area-inset-bottom))' }}>
        <div className="stack">
          <div className="stack-sm">
            <div className="row-between t-caption">
              <span>
                Exercício {idx + 1} de {session.exercises.length}
              </span>
              <span>
                {doneSets}/{totalSets} séries
              </span>
            </div>
            <ProgressBar value={doneSets / totalSets} label="Progresso da sessão" />
          </div>

          <div className="row" style={{ overflowX: 'auto', paddingBottom: 4 }} role="tablist" aria-label="Exercícios da sessão">
            {session.exercises.map((e, i) => {
              const complete = e.sets.every((s) => s.status !== 'pendente');
              return (
                <button
                  key={i}
                  role="tab"
                  aria-selected={i === idx}
                  className="chip"
                  aria-pressed={i === idx}
                  onClick={() => goIdx(i)}
                  style={{ flexShrink: 0 }}
                >
                  {complete && <Icon name="check" size={14} />} {i + 1}. {e.nome}
                </button>
              );
            })}
          </div>

          {paused && (
            <Alert tone="primary" icon="pause">
              Sessão pausada. Seus registros estão salvos — você pode fechar o app e retomar depois.
            </Alert>
          )}

          <Card>
            <div className="stack">
              <div>
                <h1 className="t-title">{ex.nome}</h1>
                <div className="row wrap" style={{ marginTop: 4 }}>
                  <Badge>{ex.variante}</Badge>
                  <Badge tone="primary">Meta {metaLabel(ex.meta, ex.unidade, ex.unilateral)}</Badge>
                  <Badge>
                    <Icon name="timer" size={12} /> {ex.meta.descansoS}s
                  </Badge>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start', paddingLeft: 0 }}
                aria-expanded={showInfo}
                onClick={() => setShowInfo((v) => !v)}
              >
                <Icon name="info" size={18} /> {showInfo ? 'Ocultar instruções' : 'Ver instruções'}
              </button>
              {showInfo && <p className="t-caption" style={{ color: 'var(--color-text)' }}>{ex.instrucoes}</p>}
              <div className="t-caption">
                {last ? (
                  <>
                    Última vez ({fmtDate(last.session.inicio)}):{' '}
                    <strong style={{ color: 'var(--color-text)' }}>
                      {last.exercise.sets
                        .filter((s) => s.status === 'feita')
                        .map((s) => `${setValue(s, last.exercise.unidade)}${s.cargaKg ? `@${s.cargaKg}kg` : ''}${s.lado ? ` ${ladoLabel(s.lado)}` : ''}`)
                        .join(', ')}
                      {ex.unidade === 'segundos' ? ' s' : ' reps'}
                    </strong>
                    {last.exercise.meta.max !== ex.meta.max || last.exercise.meta.series !== ex.meta.series ? ' (meta diferente)' : ''}
                  </>
                ) : (
                  'Primeira vez com esta variante.'
                )}
              </div>
            </div>
          </Card>

          <div className="stack-sm">
            {ex.sets.map((set) => (
              <SetRow key={set.id} set={set} ex={ex} disabled={paused} sessionId={session.id} exIdx={idx} />
            ))}
          </div>

          <Textarea
            label="Observações do exercício"
            placeholder="Ex.: apoio na mesa, mochila com 5 kg…"
            value={ex.observacoes}
            onChange={(e) => act((d) => updateObservacoes(d, session.id, idx, e.target.value))}
          />

          <div className="grid-2">
            <Button variant="secondary" icon="chevronLeft" disabled={idx === 0} onClick={() => goIdx(idx - 1)}>
              Anterior
            </Button>
            {idx < session.exercises.length - 1 ? (
              <Button variant={exDone ? 'primary' : 'secondary'} onClick={() => goIdx(idx + 1)}>
                Próximo <Icon name="chevronRight" size={20} />
              </Button>
            ) : (
              <Button icon="flag" onClick={() => setFinishOpen(true)}>
                Finalizar
              </Button>
            )}
          </div>

          <div className="divider" />
          <Button variant="secondary" block icon="flag" onClick={() => setFinishOpen(true)}>
            Finalizar sessão
          </Button>
          <Button variant="danger" block icon="alert" onClick={() => setStopOpen(true)}>
            Interromper (dor aguda / tontura)
          </Button>
          {doneSets === 0 && (
            <Button
              variant="ghost"
              block
              onClick={() => {
                if (act((d) => discardSession(d, session.id), 'Sessão descartada')) onExit();
              }}
            >
              Descartar sessão (iniciada por engano)
            </Button>
          )}
        </div>
      </main>

      {session.restEndsAt && restLeft > 0 && (
        <div
          role="timer"
          aria-label="Descanso"
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 40,
            padding: '12px 16px calc(12px + env(safe-area-inset-bottom))',
            background: 'var(--color-surface)',
            borderTop: '2px solid var(--color-primary)',
          }}
        >
          <div className="row-between" style={{ maxWidth: 720, margin: '0 auto' }}>
            <div>
              <div className="t-caption">Descanso</div>
              <div className="t-title t-primary" style={{ fontVariantNumeric: 'tabular-nums' }}>{mmss(restLeft)}</div>
            </div>
            <div className="row">
              <Button variant="secondary" size="sm" onClick={() => act((d) => updateSession(d, session.id, { restEndsAt: (session.restEndsAt ?? Date.now()) + 15000 }))}>
                +15s
              </Button>
              <Button size="sm" icon="skip" onClick={() => act((d) => updateSession(d, session.id, { restEndsAt: null }))}>
                Pular
              </Button>
            </div>
          </div>
        </div>
      )}

      <FinishModal
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        pending={totalSets - doneSets}
        onConfirm={(rec, notas) => {
          if (act((d) => finishSession(d, session.id, { recuperacao: rec, notas }), 'Sessão salva no histórico')) onExit();
        }}
      />
      <Modal
        open={stopOpen}
        title="Interromper sessão"
        onClose={() => setStopOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStopOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (
                  act(
                    (d) => finishSession(d, session.id, { recuperacao: null, notas: 'Interrompida por dor aguda ou tontura.', interrompida: true }),
                    'Sessão interrompida e salva como incompleta',
                  )
                )
                  onExit();
              }}
            >
              Interromper agora
            </Button>
          </>
        }
      >
        <Alert tone="danger">
          Pare o exercício, sente-se e respire. Se a dor ou a tontura persistirem, procure atendimento médico. As séries feitas até agora ficam
          salvas; a sessão fica marcada como incompleta e não conta para progressão.
        </Alert>
      </Modal>
    </div>
  );
}

function SetRow({ set, ex, disabled, sessionId, exIdx }: { set: SetLog; ex: SessionExercise; disabled: boolean; sessionId: string; exIdx: number }) {
  const { act } = useStore();
  const field = ex.unidade === 'reps' ? 'reps' : 'segundos';
  const value = set[field];
  const patch = (p: Partial<SetLog>) => act((d) => updateSet(d, sessionId, exIdx, set.id, p));
  const done = set.status === 'feita';
  const skipped = set.status === 'pulada';
  const locked = done || skipped || disabled;
  const target = ex.meta.min === ex.meta.max ? `${ex.meta.min}` : `${ex.meta.min}–${ex.meta.max}`;
  return (
    <div
      className="card"
      style={{
        padding: 12,
        borderColor: done ? 'var(--color-primary)' : undefined,
        opacity: skipped ? 0.6 : 1,
      }}
    >
      <div className="row-between" style={{ marginBottom: 8 }}>
        <strong>
          Série {Math.ceil(set.ordem / (ex.unilateral ? 2 : 1))}
          {set.lado && <span className="t-caption"> · lado {set.lado === 'dir' ? 'direito' : 'esquerdo'}</span>}
        </strong>
        {done && <Badge tone="primary"><Icon name="check" size={12} /> Feita</Badge>}
        {skipped && <Badge tone="danger">Pulada</Badge>}
      </div>
      <div className="grid-3">
        <NumberInput
          label={ex.unidade === 'reps' ? 'Reps' : 'Segundos'}
          inputMode="numeric"
          placeholder={target}
          value={value}
          disabled={locked}
          onValue={(n) => patch({ [field]: n })}
        />
        <NumberInput label="Carga kg" placeholder="0" value={set.cargaKg} disabled={locked} onValue={(n) => patch({ cargaKg: n })} />
        <label className="field">
          <span className="field-label">RIR</span>
          <select
            className="select"
            value={set.rir ?? ''}
            disabled={locked}
            onChange={(e) => patch({ rir: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">—</option>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
                {n === 5 ? '+' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!done && !skipped && (
        <div className="row wrap" style={{ marginTop: 8, gap: 4 }}>
          <button type="button" className="chip" aria-pressed={set.tecnica === 'ajustar'} disabled={disabled} onClick={() => patch({ tecnica: set.tecnica === 'ajustar' ? 'boa' : 'ajustar' })}>
            Técnica a ajustar
          </button>
          <button type="button" className="chip" aria-pressed={set.dor} disabled={disabled} onClick={() => patch({ dor: !set.dor })}>
            Senti dor
          </button>
        </div>
      )}
      {(done || skipped) && (set.dor || set.tecnica === 'ajustar') && (
        <div className="t-caption" style={{ marginTop: 6 }}>
          {set.dor && <span className="t-danger">Dor registrada. </span>}
          {set.tecnica === 'ajustar' && 'Técnica a ajustar.'}
        </div>
      )}
      <div className="row" style={{ marginTop: 8 }}>
        {done || skipped ? (
          <Button variant="ghost" size="sm" icon="edit" disabled={disabled} onClick={() => act((d) => reopenSet(d, sessionId, exIdx, set.id))}>
            Corrigir
          </Button>
        ) : (
          <>
            <Button
              className="grow"
              icon="check"
              disabled={disabled}
              onClick={() => act((d) => completeSet(d, sessionId, exIdx, set.id, Date.now()))}
            >
              Concluir série
            </Button>
            <Button variant="secondary" icon="skip" disabled={disabled} onClick={() => act((d) => skipSet(d, sessionId, exIdx, set.id))}>
              Pular
            </Button>
          </>
        )}
      </div>
      {set.dor && !done && (
        <p className="t-caption t-danger" style={{ marginTop: 6 }}>
          Dor aguda? Pare e use “Interromper”.
        </p>
      )}
    </div>
  );
}

function FinishModal({
  open,
  onClose,
  pending,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  pending: number;
  onConfirm: (r: Recuperacao | null, notas: string) => void;
}) {
  const [rec, setRec] = useState<Recuperacao>('boa');
  const [notas, setNotas] = useState('');
  return (
    <Modal
      open={open}
      title="Finalizar sessão"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button icon="check" onClick={() => onConfirm(rec, notas)}>
            Salvar sessão
          </Button>
        </>
      }
    >
      {pending > 0 && (
        <Alert tone="danger">
          {pending} série(s) não registradas serão marcadas como <strong>puladas</strong> e a sessão ficará <strong>incompleta</strong>.
        </Alert>
      )}
      <div className="field">
        <span className="field-label">Como está sua recuperação/disposição hoje?</span>
        <Segmented
          label="Recuperação"
          value={rec}
          onChange={setRec}
          options={[
            { value: 'boa', label: 'Boa' },
            { value: 'regular', label: 'Regular' },
            { value: 'ruim', label: 'Ruim' },
          ]}
        />
      </div>
      <Textarea label="Notas da sessão (opcional)" value={notas} onChange={(e) => setNotas(e.target.value)} />
    </Modal>
  );
}
