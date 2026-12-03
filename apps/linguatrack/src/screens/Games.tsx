import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, EmptyState, Icon, Input, fmtShort, uid } from '@ui';
import { gameWords, matchesWord, normalize, recordAttempt, recordGame, sentenceTokens, shuffle } from '../domain/logic';
import { cyrillic } from '../domain/content-ru';
import type { Attempt, Lang, Word } from '../domain/types';
import { LangSwitch, SpeakButton, useLang } from '../shared';
import { speak, ttsSupported, useVoices } from '../speech';
import { useStore } from '../store';

type GameId = 'memoria' | 'ditado' | 'frase' | 'traducao' | 'cirilico';
const GAMES: { id: GameId; nome: string; desc: string; ru?: boolean }[] = [
  { id: 'memoria', nome: 'Memória', desc: 'Associe palavra e significado' },
  { id: 'ditado', nome: 'Ditado', desc: 'Ouça e escreva' },
  { id: 'frase', nome: 'Frase quebrada', desc: 'Ordene as palavras' },
  { id: 'traducao', nome: 'Tradução rápida', desc: 'Escreva a palavra sem alternativas' },
  { id: 'cirilico', nome: 'Cirílico', desc: 'Letra, som e palavra', ru: true },
];
const ROUND = 6;

export function Games() {
  const [l] = useLang();
  const { data } = useStore();
  const [game, setGame] = useState<Partial<Record<Lang, GameId>>>({});
  const g = game[l];
  const words = gameWords(data, l, 100);
  const last = data.games.filter((x) => x.lang === l).slice(-5).reverse();
  const close = () => setGame({ ...game, [l]: undefined });
  if (g)
    return (
      <div className="stack">
        <LangSwitch />
        <Button variant="ghost" icon="chevronLeft" onClick={close} style={{ alignSelf: 'flex-start' }}>
          Jogos
        </Button>
        <GameRun key={`${l}-${g}`} l={l} id={g} onExit={close} />
      </div>
    );
  return (
    <div className="stack">
      <LangSwitch />
      <p className="t-caption">Os jogos usam só palavras que você já estudou, priorizando as vencidas e as que você mais erra. Pontuação por precisão, sem cronômetro.</p>
      {GAMES.filter((x) => !x.ru || l === 'ru').map((x) => {
        const blocked = x.id !== 'cirilico' && words.length < 4;
        return (
          <Card key={x.id} onClick={blocked ? undefined : () => setGame({ ...game, [l]: x.id })}>
            <div className="row-between">
              <span className="stack-sm">
                <span className="t-subtitle">{x.nome}</span>
                <span className="t-caption">{blocked ? `Estude pelo menos 4 palavras (${words.length}/4)` : x.desc}</span>
              </span>
              <Icon name={blocked ? 'lock' : 'chevronRight'} className="t-muted" />
            </div>
          </Card>
        );
      })}
      {last.length > 0 && (
        <Card title="Últimos resultados">
          <ul className="list">
            {last.map((r) => (
              <li key={r.id} className="list-item row-between">
                <span>{GAMES.find((x) => x.id === r.jogo)?.nome ?? r.jogo}</span>
                <span className="t-caption">
                  {fmtShort(r.data)} · {r.acertos}/{r.total}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

interface Item {
  key: string;
  itemId: string;
  itemTipo: Attempt['itemTipo'];
}

function GameRun({ l, id, onExit }: { l: Lang; id: GameId; onExit: () => void }) {
  const { data, act } = useStore();
  const words = useMemo(() => gameWords(data, l, ROUND), [l]); // eslint-disable-line react-hooks/exhaustive-deps
  const [results, setResults] = useState<{ item: Item; ok: boolean; label: string }[] | null>(null);
  const finish = (rs: { item: Item; ok: boolean; label: string; resposta?: string; esperado?: string }[]) => {
    act((d) => {
      let n = d;
      for (const r of rs)
        n = recordAttempt(n, { id: uid(), lang: l, itemId: r.item.itemId, itemTipo: r.item.itemTipo, modalidade: id, acerto: r.ok, resposta: r.resposta, esperado: r.esperado });
      return recordGame(n, l, id, rs.filter((r) => r.ok).length, rs.length);
    });
    setResults(rs);
  };
  if (results) {
    const ok = results.filter((r) => r.ok).length;
    const wrong = results.filter((r) => !r.ok);
    return (
      <Card title={`Resultado: ${ok}/${results.length}`}>
        <div className="stack">
          <p className="t-muted">Precisão de {Math.round((ok / results.length) * 100)}%.</p>
          {wrong.length > 0 && (
            <Alert icon="refresh">
              Para revisar: <span lang={l}>{[...new Set(wrong.map((w) => w.label))].join(', ')}</span>
            </Alert>
          )}
          <Button block onClick={onExit}>Voltar aos jogos</Button>
        </div>
      </Card>
    );
  }
  if (id === 'memoria') return <Memory l={l} words={words.slice(0, 5)} onDone={finish} />;
  if (id === 'ditado') return <TypeQuiz l={l} words={words} mode="ditado" onDone={finish} />;
  if (id === 'traducao') return <TypeQuiz l={l} words={words} mode="traducao" onDone={finish} />;
  if (id === 'frase') return <Sentences l={l} words={words} onDone={finish} />;
  return <Cyrillic onDone={finish} />;
}

type Done = (rs: { item: Item; ok: boolean; label: string; resposta?: string; esperado?: string }[]) => void;
const wItem = (w: Word): Item => ({ key: w.id, itemId: w.id, itemTipo: 'palavra' });

function Memory({ l, words, onDone }: { l: Lang; words: Word[]; onDone: Done }) {
  const right = useMemo(() => shuffle(words), [words]);
  const [sel, setSel] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [errs, setErrs] = useState<Record<string, number>>({});
  const [wrongFlash, setWrongFlash] = useState(false);
  useEffect(() => {
    if (matched.length === words.length && words.length) onDone(words.map((w) => ({ item: wItem(w), ok: !errs[w.id], label: w.lema })));
  }, [matched]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (wid: string) => {
    if (!sel) return;
    if (wid === sel) {
      setMatched([...matched, wid]);
    } else {
      setErrs({ ...errs, [sel]: (errs[sel] ?? 0) + 1 });
      setWrongFlash(true);
      setTimeout(() => setWrongFlash(false), 700);
    }
    setSel(null);
  };
  return (
    <Card title="Memória">
      <p className="t-caption" aria-live="polite">{wrongFlash ? 'Não combina. Tente de novo.' : 'Toque numa palavra e depois no significado.'}</p>
      <div className="grid-2" style={{ marginTop: 12 }}>
        <div className="stack-sm">
          {words.map((w) => (
            <Button key={w.id} variant={sel === w.id ? 'primary' : 'secondary'} disabled={matched.includes(w.id)} aria-pressed={sel === w.id} onClick={() => setSel(w.id)}>
              <span lang={l}>{w.lema}</span>
            </Button>
          ))}
        </div>
        <div className="stack-sm">
          {right.map((w) => (
            <Button key={w.id} variant="secondary" disabled={matched.includes(w.id) || !sel} onClick={() => pick(w.id)}>
              {w.traducao}
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

function TypeQuiz({ l, words, mode, onDone }: { l: Lang; words: Word[]; mode: 'ditado' | 'traducao'; onDone: Done }) {
  const { data } = useStore();
  const { voice, loading } = useVoices(l);
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [fb, setFb] = useState<null | boolean>(null);
  const [rs, setRs] = useState<Parameters<Done>[0]>([]);
  const w = words[i];
  useEffect(() => {
    if (mode === 'ditado' && w && !loading) speak(w.lema, l, data.settings.vozVelocidade, voice);
  }, [i, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  if (mode === 'ditado' && !ttsSupported())
    return <EmptyState icon="volume" title="Voz indisponível" description="Este navegador não tem síntese de voz. Use a Tradução rápida." />;
  const check = () => {
    const ok = matchesWord(text, w);
    setFb(ok);
    setRs([...rs, { item: wItem(w), ok, label: w.lema, resposta: text, esperado: w.lema }]);
  };
  const next = () => {
    if (i + 1 >= words.length) return onDone(rs);
    setI(i + 1);
    setText('');
    setFb(null);
  };
  return (
    <Card title={`${mode === 'ditado' ? 'Ditado' : 'Tradução rápida'} · ${i + 1}/${words.length}`}>
      <div className="stack">
        {mode === 'ditado' ? (
          <Button variant="secondary" icon="volume" loading={loading} onClick={() => speak(w.lema, l, data.settings.vozVelocidade, voice)}>
            Ouvir de novo
          </Button>
        ) : (
          <p className="t-subtitle">Como se diz “{w.traducao}”?</p>
        )}
        <Input
          label={mode === 'ditado' ? 'Escreva o que ouviu' : `Em ${l === 'en' ? 'inglês' : 'russo'}`}
          lang={l}
          value={text}
          disabled={fb !== null}
          autoCapitalize="none"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && text.trim() && fb === null && check()}
        />
        {fb === null ? (
          <Button disabled={!text.trim()} onClick={check}>Verificar</Button>
        ) : (
          <>
            <Alert tone={fb ? 'primary' : 'danger'} icon={fb ? 'check' : 'x'}>
              {fb ? 'Correto: ' : 'Resposta: '}
              <span lang={l}>{w.lema}</span> — {w.traducao}
              {l === 'ru' && ' (acento tônico e ё não contam como erro)'}
            </Alert>
            <Button onClick={next}>{i + 1 >= words.length ? 'Ver resultado' : 'Próxima'}</Button>
          </>
        )}
      </div>
    </Card>
  );
}

function Sentences({ l, words, onDone }: { l: Lang; words: Word[]; onDone: Done }) {
  const items = useMemo(
    () =>
      words
        .flatMap((w) => w.exemplos.map((e) => ({ w, e })))
        .filter((x, i, a) => a.findIndex((y) => y.e.texto === x.e.texto) === i)
        .slice(0, 5)
        .map((x) => ({ ...x, tokens: shuffle(sentenceTokens(x.e.texto)) })),
    [words],
  );
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [fb, setFb] = useState<null | boolean>(null);
  const [rs, setRs] = useState<Parameters<Done>[0]>([]);
  if (!items.length) return <EmptyState icon="book" title="Sem frases de exemplo" description="As palavras estudadas ainda não têm frases." />;
  const it = items[i];
  const ans = picked.map((k) => it.tokens[k]).join(' ');
  return (
    <Card title={`Frase quebrada · ${i + 1}/${items.length}`}>
      <div className="stack">
        <p className="t-muted">{it.e.traducao}</p>
        <div className="card" style={{ minHeight: 56, background: 'var(--color-bg)' }} lang={l} aria-live="polite">
          {ans || <span className="t-caption">Toque nas palavras na ordem</span>}
        </div>
        <div className="row wrap">
          {it.tokens.map((t, k) => (
            <button key={k} type="button" className="chip" disabled={picked.includes(k) || fb !== null} onClick={() => setPicked([...picked, k])} lang={l}>
              {t}
            </button>
          ))}
        </div>
        {fb === null ? (
          <div className="grid-2">
            <Button variant="secondary" onClick={() => setPicked([])}>Limpar</Button>
            <Button
              disabled={picked.length !== it.tokens.length}
              onClick={() => {
                const ok = normalize(ans, l) === normalize(it.e.texto, l);
                setFb(ok);
                setRs([...rs, { item: { key: it.e.texto, itemId: it.e.texto, itemTipo: 'frase' }, ok, label: it.e.texto, resposta: ans, esperado: it.e.texto }]);
              }}
            >
              Verificar
            </Button>
          </div>
        ) : (
          <>
            <Alert tone={fb ? 'primary' : 'danger'} icon={fb ? 'check' : 'x'}>
              <span lang={l}>{it.e.texto}</span>
            </Alert>
            <SpeakButton text={it.e.texto} lang={l} />
            <Button
              onClick={() => {
                if (i + 1 >= items.length) return onDone(rs);
                setI(i + 1);
                setPicked([]);
                setFb(null);
              }}
            >
              {i + 1 >= items.length ? 'Ver resultado' : 'Próxima'}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

function Cyrillic({ onDone }: { onDone: Done }) {
  const rounds = useMemo(
    () =>
      shuffle(cyrillic)
        .slice(0, ROUND)
        .map((c) => {
          const others = shuffle(cyrillic.filter((x) => x.som !== c.som)).filter((x, k, a) => a.findIndex((y) => y.som === x.som) === k);
          return { c, opts: shuffle([c, ...others.slice(0, 3)]) };
        }),
    [],
  );
  const [i, setI] = useState(0);
  const [fb, setFb] = useState<null | string>(null);
  const [rs, setRs] = useState<Parameters<Done>[0]>([]);
  const r = rounds[i];
  return (
    <Card title={`Cirílico · ${i + 1}/${rounds.length}`}>
      <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <div style={{ fontSize: 56, fontWeight: 600 }} lang="ru">
          {r.c.letra}
        </div>
        <p className="t-caption">Qual é o som desta letra?</p>
        <div className="grid-2" style={{ width: '100%' }}>
          {r.opts.map((o) => (
            <Button
              key={o.letra}
              variant={fb && o.som === r.c.som ? 'primary' : 'secondary'}
              disabled={fb !== null}
              onClick={() => {
                const ok = o.som === r.c.som;
                setFb(o.som);
                setRs([...rs, { item: { key: r.c.letra, itemId: r.c.letra, itemTipo: 'letra' }, ok, label: r.c.letra, resposta: o.som, esperado: r.c.som }]);
              }}
            >
              {o.som}
            </Button>
          ))}
        </div>
        {fb !== null && (
          <>
            <Alert tone={fb === r.c.som ? 'primary' : 'danger'} icon={fb === r.c.som ? 'check' : 'x'}>
              {r.c.letra} = {r.c.som} · <span lang="ru">{r.c.exemplo}</span> ({r.c.traducao})
            </Alert>
            <SpeakButton text={r.c.exemplo} lang="ru" />
            <Button
              block
              onClick={() => {
                if (i + 1 >= rounds.length) return onDone(rs);
                setI(i + 1);
                setFb(null);
              }}
            >
              {i + 1 >= rounds.length ? 'Ver resultado' : 'Próxima'}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
