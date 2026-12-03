import { useMemo, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, EmptyState, Input, uid } from '@ui';
import { allWords, compareSpeech, dialogs, normalize, recordAttempt, reviewsFor, similarity, wordById } from '../domain/logic';
import type { Dialog, Lang } from '../domain/types';
import { SpeakButton } from '../shared';
import { listen, listenErrorText, recognitionSupported, type ListenError } from '../speech';
import { useStore } from '../store';

/** Resposta por voz (com consentimento) ou por texto — o texto sempre funciona. */
function AnswerInput({ l, onSubmit, disabled }: { l: Lang; onSubmit: (text: string, via: 'voz' | 'texto') => void; disabled?: boolean }) {
  const { data, act } = useStore();
  const [text, setText] = useState('');
  const [via, setVia] = useState<'voz' | 'texto'>('texto');
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState<ListenError | null>(null);
  const abort = useRef<() => void>(() => {});
  const supported = recognitionSupported();
  const consent = data.settings.micConsent;
  const start = async () => {
    setErr(null);
    setListening(true);
    const h = listen(l);
    abort.current = h.abort;
    try {
      const t = await h.promise;
      setText(t);
      setVia('voz');
    } catch (e) {
      setErr(e as ListenError);
    } finally {
      setListening(false);
    }
  };
  return (
    <div className="stack-sm">
      {supported && !consent && (
        <Alert icon="mic">
          Para responder falando, o Chrome usa o microfone e envia o áudio ao serviço de reconhecimento do Google. O LinguaTrack não grava nem guarda áudio.
          <div style={{ marginTop: 8 }}>
            <Button
              size="sm"
              onClick={() =>
                act((d) => {
                  const n = structuredClone(d);
                  n.settings.micConsent = true;
                  return n;
                })
              }
            >
              Permitir microfone
            </Button>
          </div>
        </Alert>
      )}
      {err && <Alert tone="danger" icon={err === 'negado' ? 'mic' : 'alert'}>{listenErrorText[err]}</Alert>}
      <Input
        label="Sua resposta"
        lang={l}
        value={text}
        disabled={disabled}
        autoCapitalize="none"
        autoComplete="off"
        onChange={(e) => {
          setText(e.target.value);
          setVia('texto');
        }}
      />
      <div className="grid-2">
        {supported && consent && err !== 'negado' ? (
          listening ? (
            <Button variant="secondary" icon="x" onClick={() => abort.current()}>
              Parar
            </Button>
          ) : (
            <Button variant="secondary" icon="mic" disabled={disabled} onClick={start}>
              Falar
            </Button>
          )
        ) : (
          <span />
        )}
        <Button disabled={disabled || !text.trim()} onClick={() => onSubmit(text, via)}>
          Verificar
        </Button>
      </div>
      {listening && <p className="t-caption" aria-live="polite">Ouvindo…</p>}
    </div>
  );
}

/* ---------------- Pronúncia e fala ---------------- */

export function Speaking({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const phrases = useMemo(() => {
    const seen = reviewsFor(data, l)
      .map((r) => wordById(data, r.wordId))
      .flatMap((w) => w?.exemplos ?? []);
    const base = seen.length ? seen : allWords(data, l).slice(0, 10).flatMap((w) => w.exemplos);
    return base.filter((e, i, a) => a.findIndex((x) => x.texto === e.texto) === i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [l]);
  const [i, setI] = useState(0);
  const [res, setRes] = useState<null | ReturnType<typeof compareSpeech> & { ouvido: string }>(null);
  const p = phrases[i % Math.max(1, phrases.length)];
  if (!p) return <EmptyState icon="mic" title="Sem frases disponíveis" description="Aprenda algumas palavras primeiro." />;
  return (
    <Card title="Repita a frase">
      <div className="stack">
        <div className="t-subtitle" lang={l}>{p.texto}</div>
        <div className="t-caption">{p.traducao}</div>
        <SpeakButton text={p.texto} lang={l} />
        <AnswerInput
          key={i}
          l={l}
          disabled={!!res}
          onSubmit={(text) => {
            const r = compareSpeech(p.texto, text, l);
            act((d) => recordAttempt(d, { id: uid(), lang: l, itemId: p.texto, itemTipo: 'frase', modalidade: 'fala', acerto: r.acerto, resposta: text, esperado: p.texto }));
            setRes({ ...r, ouvido: text });
          }}
        />
        {res && (
          <>
            <Alert tone={res.acerto ? 'primary' : 'danger'} icon={res.acerto ? 'check' : 'info'}>
              Semelhança com a frase esperada: {Math.round(res.similaridade * 100)}%.
              {res.faltando.length > 0 && <div>Palavras não reconhecidas: <span lang={l}>{res.faltando.join(', ')}</span></div>}
            </Alert>
            <p className="t-caption">
              Compara o texto transcrito com o esperado. Não é avaliação fonética: sotaque e entonação não são medidos.
            </p>
            <Button
              block
              onClick={() => {
                setRes(null);
                setI((n) => n + 1);
              }}
            >
              Próxima frase
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------------- Conversação (diálogos com roteiro fixo) ---------------- */

export function Dialogs({ l }: { l: Lang }) {
  const [open, setOpen] = useState<Dialog | null>(null);
  if (open) return <DialogRun l={l} d={open} onExit={() => setOpen(null)} />;
  return (
    <div className="stack">
      <Alert>
        Diálogos guiados com roteiro fixo, sem IA. O tutor com IA (Gemini) chega na próxima etapa, com estes roteiros como alternativa quando a cota gratuita acabar.
      </Alert>
      {dialogs(l).map((d) => (
        <Card key={d.id} onClick={() => setOpen(d)}>
          <div className="row-between">
            <span className="stack-sm">
              <span className="t-subtitle">{d.titulo}</span>
              <span className="t-caption">
                {d.cenario} · {d.passos.length} falas
              </span>
            </span>
            <Badge>{d.nivel}</Badge>
          </div>
        </Card>
      ))}
    </div>
  );
}

function DialogRun({ l, d, onExit }: { l: Lang; d: Dialog; onExit: () => void }) {
  const { act } = useStore();
  const [step, setStep] = useState(0);
  const [fb, setFb] = useState<null | { ok: boolean; resposta: string }>(null);
  const [ok, setOk] = useState(0);
  if (step >= d.passos.length)
    return (
      <EmptyState
        icon="check"
        title={`Diálogo concluído: ${ok}/${d.passos.length}`}
        action={
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setStep(0);
                setOk(0);
              }}
            >
              Repetir cenário
            </Button>
            <Button onClick={onExit}>Outros diálogos</Button>
          </div>
        }
      />
    );
  const s = d.passos[step];
  const check = (text: string) => {
    const t = normalize(text, l);
    const good = s.aceitas.some((a) => similarity(a, text, l) >= 0.8) || (s.padroes ?? []).some((p) => new RegExp(p, 'i').test(t));
    act((x) => recordAttempt(x, { id: uid(), lang: l, itemId: `${d.id}#${step}`, itemTipo: 'dialogo', modalidade: 'dialogo', acerto: good, resposta: text, esperado: s.modelo }));
    if (good) setOk((n) => n + 1);
    setFb({ ok: good, resposta: text });
  };
  return (
    <Card title={`${d.titulo} · ${step + 1}/${d.passos.length}`}>
      <div className="stack">
        <div className="card" style={{ background: 'var(--color-bg)' }}>
          <div lang={l}>{s.fala}</div>
          <div className="t-caption">{s.traducao}</div>
          <div style={{ marginTop: 8 }}>
            <SpeakButton text={s.fala} lang={l} />
          </div>
        </div>
        <p>
          <strong>Sua vez:</strong> {s.tarefa}
        </p>
        <AnswerInput key={step} l={l} disabled={!!fb} onSubmit={check} />
        {fb && (
          <>
            <Alert tone={fb.ok ? 'primary' : 'danger'} icon={fb.ok ? 'check' : 'edit'}>
              <div>
                <strong>Frase corrigida:</strong> <span lang={l}>{s.modelo}</span>
              </div>
              <div>{s.explicacao}</div>
              <div>
                <strong>Alternativa natural:</strong> <span lang={l}>{s.alternativa}</span>
              </div>
            </Alert>
            <Button
              block
              onClick={() => {
                setFb(null);
                setStep((n) => n + 1);
              }}
            >
              Continuar
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
