import { useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, EmptyState, Input, uid } from '@ui';
import { lessons, normalize, recordAttempt, sentenceTokens, shuffle, tracks } from '../domain/logic';
import type { Exercise, Lang, Lesson } from '../domain/types';
import { SpeakButton } from '../shared';
import { useStore } from '../store';

export function Lessons({ l }: { l: Lang }) {
  const { data } = useStore();
  const [open, setOpen] = useState<Lesson | null>(null);
  if (open) return <LessonRun l={l} lesson={open} onExit={() => setOpen(null)} />;
  const done = new Set(data.attempts.filter((a) => a.lang === l && a.modalidade === 'licao' && a.acerto).map((a) => a.itemId.split('#')[0]));
  return (
    <div className="stack">
      {tracks(l).map((t) => {
        const ls = lessons(l).filter((x) => x.trilha === t.id);
        if (!ls.length && t.disponivel) return null;
        return (
          <Card key={t.id} title={t.nome}>
            {!t.disponivel || ls.every((x) => !x.disponivel) ? (
              <EmptyState icon="lock" title="Conteúdo indisponível" description="Esta trilha ainda não tem lições validadas. Ela será liberada quando o conteúdo estiver pronto." />
            ) : (
              <ul className="list">
                {ls.map((x) => (
                  <li key={x.id} className="list-item row-between">
                    <span className="stack-sm">
                      <span>{x.titulo}</span>
                      <span className="t-caption">
                        {x.nivel} · {x.exercicios.length} exercícios
                      </span>
                    </span>
                    {x.disponivel ? (
                      <Button size="sm" variant={done.has(x.id) ? 'secondary' : 'primary'} onClick={() => setOpen(x)}>
                        {done.has(x.id) ? 'Refazer' : 'Abrir'}
                      </Button>
                    ) : (
                      <Badge>Indisponível</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function LessonRun({ l, lesson, onExit }: { l: Lang; lesson: Lesson; onExit: () => void }) {
  const [step, setStep] = useState(-1);
  const [score, setScore] = useState(0);
  if (step === -1)
    return (
      <Card title={lesson.titulo}>
        <div className="stack">
          {lesson.explicacao.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Button block onClick={() => setStep(0)}>
            Praticar ({lesson.exercicios.length})
          </Button>
        </div>
      </Card>
    );
  if (step >= lesson.exercicios.length)
    return (
      <EmptyState
        icon="check"
        title={`Lição concluída: ${score}/${lesson.exercicios.length}`}
        description="Os resultados entram no seu histórico de gramática."
        action={<Button onClick={onExit}>Voltar às lições</Button>}
      />
    );
  return (
    <ExerciseView
      key={step}
      l={l}
      ex={lesson.exercicios[step]}
      itemId={`${lesson.id}#${step}`}
      label={`${lesson.titulo} · ${step + 1}/${lesson.exercicios.length}`}
      onNext={(ok) => {
        if (ok) setScore((s) => s + 1);
        setStep((s) => s + 1);
      }}
    />
  );
}

function ExerciseView({ l, ex, itemId, label, onNext }: { l: Lang; ex: Exercise; itemId: string; label: string; onNext: (ok: boolean) => void }) {
  const { act } = useStore();
  const [result, setResult] = useState<null | { ok: boolean; esperado: string; explicacao?: string }>(null);
  const [text, setText] = useState('');
  const tokens = useMemo(() => (ex.tipo === 'ordenar' ? shuffle(sentenceTokens(ex.frase)) : []), [ex]);
  const [picked, setPicked] = useState<number[]>([]);
  const finish = (ok: boolean, resposta: string, esperado: string, explicacao?: string) => {
    act((d) => recordAttempt(d, { id: uid(), lang: l, itemId, itemTipo: 'licao', modalidade: 'licao', acerto: ok, resposta, esperado, data: new Date().toISOString() }));
    setResult({ ok, esperado, explicacao });
  };
  return (
    <Card title={label}>
      <div className="stack">
        {ex.tipo === 'escolha' && (
          <>
            <p>{ex.pergunta}</p>
            <div className="stack-sm">
              {ex.opcoes.map((o, i) => (
                <Button
                  key={o}
                  variant={result ? (i === ex.correta ? 'primary' : 'secondary') : 'secondary'}
                  disabled={!!result}
                  onClick={() => finish(i === ex.correta, o, ex.opcoes[ex.correta], ex.explicacao)}
                >
                  <span lang={l}>{o}</span>
                </Button>
              ))}
            </div>
          </>
        )}
        {ex.tipo === 'ordenar' && (
          <>
            <p>Monte a frase: {ex.traducao}</p>
            <div className="card" style={{ minHeight: 56 }} lang={l} aria-live="polite">
              {picked.map((i) => tokens[i]).join(' ') || <span className="t-caption">Toque nas palavras na ordem certa</span>}
            </div>
            <div className="row wrap">
              {tokens.map((t, i) => (
                <button key={i} type="button" className="chip" disabled={picked.includes(i) || !!result} onClick={() => setPicked([...picked, i])} lang={l}>
                  {t}
                </button>
              ))}
            </div>
            {!result && (
              <div className="grid-2">
                <Button variant="secondary" onClick={() => setPicked([])}>Limpar</Button>
                <Button
                  disabled={picked.length !== tokens.length}
                  onClick={() => {
                    const ans = picked.map((i) => tokens[i]).join(' ');
                    finish(normalize(ans, l) === normalize(ex.frase, l), ans, ex.frase);
                  }}
                >
                  Verificar
                </Button>
              </div>
            )}
          </>
        )}
        {ex.tipo === 'escrever' && (
          <>
            <p>{ex.pergunta}</p>
            <Input label="Sua resposta" lang={l} value={text} disabled={!!result} onChange={(e) => setText(e.target.value)} autoCapitalize="none" autoComplete="off" />
            {!result && (
              <Button disabled={!text.trim()} onClick={() => finish(ex.respostas.some((r) => normalize(r, l) === normalize(text, l)), text, ex.respostas[0], ex.explicacao)}>
                Verificar
              </Button>
            )}
          </>
        )}
        {result && (
          <>
            <Alert tone={result.ok ? 'primary' : 'danger'} icon={result.ok ? 'check' : 'x'}>
              <strong>{result.ok ? 'Correto.' : 'Não foi dessa vez.'}</strong> Resposta: <span lang={l}>{result.esperado}</span>
              {result.explicacao && <div>{result.explicacao}</div>}
            </Alert>
            <SpeakButton text={result.esperado} lang={l} />
            <Button block onClick={() => onNext(result.ok)}>
              Continuar
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

