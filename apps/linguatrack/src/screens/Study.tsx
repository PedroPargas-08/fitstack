import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Icon, Input, Modal, Select, isoDate, uid } from '@ui';
import {
  allWords,
  dueReviews,
  langLabel,
  learnWord,
  mission,
  previewIntervals,
  recordAttempt,
  reviewsFor,
  tracks,
  unseenWords,
  wordById,
  wordStatus,
} from '../domain/logic';
import type { Lang, Nivel, Nota, Word } from '../domain/types';
import { LangSwitch, OfflineBanner, SpeakButton, WordHead, notaLabel, useLang } from '../shared';
import { useStore } from '../store';
import { Lessons } from './Lessons';
import { Dialogs, Speaking } from './Speaking';
import { DailyVideoView } from './Video';

export type StudyView =
  | { kind: 'menu' }
  | { kind: 'revisar' }
  | { kind: 'aprender' }
  | { kind: 'licoes' }
  | { kind: 'fala' }
  | { kind: 'dialogos' }
  | { kind: 'video' }
  | { kind: 'vocabulario' };

export function Study({ views, setView }: { views: Record<Lang, StudyView>; setView: (l: Lang, v: StudyView) => void }) {
  const [l] = useLang();
  const view = views[l];
  const back = () => setView(l, { kind: 'menu' });
  return (
    <div className="stack">
      <LangSwitch />
      <OfflineBanner />
      {view.kind !== 'menu' && (
        <Button variant="ghost" icon="chevronLeft" onClick={back} style={{ alignSelf: 'flex-start' }}>
          Estudar
        </Button>
      )}
      {view.kind === 'menu' && <Menu l={l} open={(v) => setView(l, v)} />}
      {view.kind === 'revisar' && <Review key={l} l={l} />}
      {view.kind === 'aprender' && <Learn key={l} l={l} />}
      {view.kind === 'licoes' && <Lessons key={l} l={l} />}
      {view.kind === 'fala' && <Speaking key={l} l={l} />}
      {view.kind === 'dialogos' && <Dialogs key={l} l={l} />}
      {view.kind === 'video' && <DailyVideoView key={l} l={l} />}
      {view.kind === 'vocabulario' && <Vocabulary key={l} l={l} />}
    </div>
  );
}

function Menu({ l, open }: { l: Lang; open: (v: StudyView) => void }) {
  const { data } = useStore();
  const due = dueReviews(data, l).length;
  const novas = unseenWords(data, l).length;
  const items: { v: StudyView; icon: Parameters<typeof Icon>[0]['name']; title: string; desc: string; badge?: string }[] = [
    { v: { kind: 'revisar' }, icon: 'refresh', title: 'Revisar', desc: 'Palavras vencidas (FSRS)', badge: due ? String(due) : undefined },
    { v: { kind: 'aprender' }, icon: 'plus', title: 'Aprender palavras', desc: `${novas} novas disponíveis` },
    { v: { kind: 'licoes' }, icon: 'book', title: 'Gramática e frases', desc: `Trilhas de ${langLabel(l).toLowerCase()}` },
    { v: { kind: 'fala' }, icon: 'mic', title: 'Pronúncia e fala', desc: 'Repita frases em voz alta ou por escrito' },
    { v: { kind: 'dialogos' }, icon: 'message', title: 'Conversação', desc: 'Diálogos do dia a dia' },
    { v: { kind: 'video' }, icon: 'video', title: 'Vídeo do dia', desc: 'Escuta com perguntas' },
    { v: { kind: 'vocabulario' }, icon: 'search', title: 'Vocabulário', desc: 'Todas as palavras e suas próprias' },
  ];
  return (
    <div className="stack-sm">
      {items.map((it) => (
        <Card key={it.v.kind} onClick={() => open(it.v)}>
          <div className="row-between">
            <span className="row">
              <Icon name={it.icon} />
              <span className="stack-sm">
                <span className="t-subtitle">{it.title}</span>
                <span className="t-caption">{it.desc}</span>
              </span>
            </span>
            {it.badge ? <Badge tone="primary">{it.badge}</Badge> : <Icon name="chevronRight" className="t-muted" />}
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ---------------- Revisão (flashcards com nota FSRS) ---------------- */

function Review({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const queue = dueReviews(data, l);
  const r = queue[0];
  const w = r && wordById(data, r.wordId);
  if (!r || !w)
    return (
      <EmptyState
        icon="check"
        title={done ? `Revisão concluída: ${done} palavra(s)` : 'Nada para revisar agora'}
        description="As próximas revisões aparecem quando vencerem. Aprenda palavras novas ou jogue com as já vistas."
      />
    );
  const now = new Date();
  const prev = previewIntervals(r, now, data.settings.retencao);
  const grade = (nota: Nota) => {
    act((d) => recordAttempt(d, { id: uid(), lang: l, itemId: w.id, itemTipo: 'palavra', modalidade: 'revisao', acerto: nota >= 2, nota }));
    setShown(false);
    setDone((n) => n + 1);
  };
  return (
    <Card title={`Revisão · ${queue.length} restante(s)`}>
      <div className="stack" style={{ textAlign: 'center', alignItems: 'center' }}>
        <WordHead w={w} big />
        <SpeakButton text={w.lema} lang={l} />
        {!shown ? (
          <>
            <p className="t-caption">Lembre o significado antes de mostrar a resposta.</p>
            <Button block onClick={() => setShown(true)}>
              Mostrar resposta
            </Button>
          </>
        ) : (
          <>
            <div className="t-subtitle t-primary">{w.traducao}</div>
            {w.exemplos[0] && (
              <p className="t-muted">
                <span lang={l}>{w.exemplos[0].texto}</span>
                <br />
                {w.exemplos[0].traducao}
              </p>
            )}
            <p className="t-caption">Como foi lembrar?</p>
            <div className="grid-2" style={{ width: '100%' }}>
              {([1, 2, 3, 4] as Nota[]).map((n) => (
                <Button key={n} variant={n === 1 ? 'danger' : n === 3 ? 'primary' : 'secondary'} onClick={() => grade(n)}>
                  {notaLabel[n]} · {prev[n]}
                </Button>
              ))}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

/* ---------------- Aprender palavras novas ---------------- */

function Learn({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const [trilha, setTrilha] = useState('todas');
  const today = isoDate();
  const nivel = data.enrollments[l].nivel;
  const ordem: Nivel[] = ['A0', 'A1', 'A2', 'B1'];
  const pool = unseenWords(data, l)
    .filter((w) => trilha === 'todas' || w.trilha === trilha)
    .sort((a, b) => Math.abs(ordem.indexOf(a.nivel) - ordem.indexOf(nivel)) - Math.abs(ordem.indexOf(b.nivel) - ordem.indexOf(nivel)));
  const w = pool[0];
  const hoje = reviewsFor(data, l).filter((r) => r.vistaEm === today).length;
  const alvo = data.enrollments[l].meta === 45 ? 10 : 5;
  const opts = [{ value: 'todas', label: 'Todas as trilhas' }, ...tracks(l).filter((t) => t.disponivel).map((t) => ({ value: t.id, label: t.nome }))];
  return (
    <div className="stack">
      <Select label="Trilha" options={opts} value={trilha} onChange={(e) => setTrilha(e.target.value)} />
      <p className="t-caption">
        Hoje: {hoje}/{alvo} palavras novas. Ver uma palavra não é dominar: ela volta na revisão amanhã.
      </p>
      {!w ? (
        <EmptyState icon="check" title="Sem palavras novas nesta trilha" description="Escolha outra trilha ou adicione palavras próprias em Vocabulário." />
      ) : (
        <Card>
          <div className="stack">
            <div className="row-between">
              <WordHead w={w} big />
              <Badge>{w.nivel}</Badge>
            </div>
            <SpeakButton text={w.lema} lang={l} />
            <div className="t-subtitle t-primary">{w.traducao}</div>
            <div className="t-caption">
              {w.classe}
              {w.variante ? ` · ${w.variante}` : ''}
            </div>
            {w.formas && <div className="t-caption">Formas: <span lang={l}>{w.formas}</span></div>}
            {w.exemplos.map((ex) => (
              <div key={ex.texto} className="stack-sm">
                <div className="row-between">
                  <span lang={l}>{ex.texto}</span>
                  <SpeakButton text={ex.texto} lang={l} label="Frase" />
                </div>
                <span className="t-caption">{ex.traducao}</span>
              </div>
            ))}
            <div className="grid-2">
              <Button variant="secondary" onClick={() => act((d) => learnWord(d, w.id, true), 'Marcada: será verificada hoje')}>
                Já conheço
              </Button>
              <Button icon="plus" onClick={() => act((d) => learnWord(d, w.id, false), 'Palavra adicionada à revisão')}>
                Aprender
              </Button>
            </div>
          </div>
        </Card>
      )}
      {mission(data, l, today).find((t) => t.id === 'aprender')?.feito && <p className="t-caption t-primary">Meta de palavras novas de hoje concluída.</p>}
    </div>
  );
}

/* ---------------- Vocabulário ---------------- */

const statusLabel = { nova: 'Nova', aprendendo: 'Aprendendo', revisando: 'Revisando', dominada: 'Dominada' } as const;

function Vocabulary({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const words = useMemo(() => {
    const t = q.trim().toLowerCase();
    return allWords(data, l).filter((w) => !t || w.lema.replace(/́/g, '').toLowerCase().includes(t) || w.traducao.toLowerCase().includes(t));
  }, [data, l, q]);
  return (
    <div className="stack">
      <div className="row">
        <div className="grow">
          <Input label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Palavra ou tradução" />
        </div>
        <Button icon="plus" aria-label="Adicionar palavra" onClick={() => setAdding(true)} style={{ alignSelf: 'flex-end' }} />
      </div>
      {words.length === 0 ? (
        <EmptyState icon="search" title="Nenhuma palavra encontrada" />
      ) : (
        <ul className="list">
          {words.map((w) => {
            const st = wordStatus(data.reviews.find((r) => r.wordId === w.id));
            return (
              <li key={w.id} className="list-item row-between">
                <span className="stack-sm">
                  <span lang={l}>{w.lema}</span>
                  <span className="t-caption">{w.traducao}</span>
                </span>
                <span className="row">
                  <Badge tone={st === 'dominada' ? 'primary' : undefined}>{statusLabel[st]}</Badge>
                  {w.personalizada && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon="trash"
                      aria-label={`Excluir ${w.lema}`}
                      onClick={() =>
                        act((d) => {
                          const n = structuredClone(d);
                          n.customWords = n.customWords.filter((x) => x.id !== w.id);
                          n.reviews = n.reviews.filter((x) => x.wordId !== w.id);
                          return n;
                        }, 'Palavra excluída')
                      }
                    />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <AddWordModal l={l} open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function AddWordModal({ l, open, onClose }: { l: Lang; open: boolean; onClose: () => void }) {
  const { act } = useStore();
  const [f, setF] = useState({ lema: '', traducao: '', exemplo: '', exemploPt: '', translit: '' });
  const save = () => {
    const ok = act((d) => {
      if (!f.lema.trim() || !f.traducao.trim()) throw new Error('Informe a palavra e a tradução');
      const n = structuredClone(d);
      const w: Word = {
        id: `custom-${uid()}`,
        lang: l,
        lema: f.lema.trim(),
        traducao: f.traducao.trim(),
        classe: 'personalizada',
        trilha: 'personalizada',
        nivel: d.enrollments[l].nivel,
        exemplos: f.exemplo.trim() ? [{ texto: f.exemplo.trim(), traducao: f.exemploPt.trim() }] : [],
        translit: l === 'ru' && f.translit.trim() ? f.translit.trim() : undefined,
        versao: 1,
        personalizada: true,
      };
      n.customWords.push(w);
      return n;
    }, 'Palavra adicionada');
    if (ok) {
      setF({ lema: '', traducao: '', exemplo: '', exemploPt: '', translit: '' });
      onClose();
    }
  };
  return (
    <Modal
      open={open}
      title={`Nova palavra · ${langLabel(l)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={save}>Salvar</Button>
        </>
      }
    >
      <Input label="Palavra" lang={l} value={f.lema} onChange={(e) => setF({ ...f, lema: e.target.value })} />
      {l === 'ru' && <Input label="Transliteração (opcional)" value={f.translit} onChange={(e) => setF({ ...f, translit: e.target.value })} />}
      <Input label="Tradução" value={f.traducao} onChange={(e) => setF({ ...f, traducao: e.target.value })} />
      <Input label="Exemplo (opcional)" lang={l} value={f.exemplo} onChange={(e) => setF({ ...f, exemplo: e.target.value })} />
      <Input label="Tradução do exemplo" value={f.exemploPt} onChange={(e) => setF({ ...f, exemploPt: e.target.value })} />
    </Modal>
  );
}
