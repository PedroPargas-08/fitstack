import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, EmptyState, Input, Modal, NumberInput, Segmented, Select, Textarea, isoDate, uid } from '@ui';
import { addVideo, completeDailyVideo, langLabel, pickDailyVideo, recordAttempt, replaceDailyVideo, youtubeId } from '../domain/logic';
import type { Lang, Nivel, Word } from '../domain/types';
import { useOnline } from '../speech';
import { useStore } from '../store';

const QUESTIONS = ['Qual é o assunto principal do vídeo?', 'Escreva uma frase ou expressão que você entendeu.', 'O que você aprendeu ou quer rever?'];
const searchTerms: Record<Lang, string[]> = {
  en: ['english listening practice beginner', 'english daily conversation slow', 'english short story A1'],
  ru: ['russian listening beginner slow', 'русский язык для начинающих диалог', 'russian comprehensible input A1'],
};

export function DailyVideoView({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const online = useOnline();
  const today = isoDate();
  const [adding, setAdding] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const daily = data.dailyVideos.find((d) => d.lang === l && d.data === today && d.status !== 'substituido');
  const catalog = data.videos.filter((v) => v.lang === l);
  useEffect(() => {
    if (!daily && catalog.length) act((d) => pickDailyVideo(d, l, today).data);
  }, [daily, catalog.length, act, l, today]);
  const video = daily && data.videos.find((v) => v.id === daily.videoId);

  return (
    <div className="stack">
      {!online && <Alert icon="wifiOff">Sem internet: o vídeo não carrega agora. Suas respostas podem ser feitas depois.</Alert>}
      {catalog.length === 0 ? (
        <EmptyState
          icon="video"
          title={`Catálogo de ${langLabel(l).toLowerCase()} vazio`}
          description="O vídeo do dia é sorteado do seu catálogo. Busque vídeos curtos no YouTube e cole o link aqui. A recomendação automática pela API do YouTube chega na próxima etapa."
          action={<Button icon="plus" onClick={() => setAdding(true)}>Adicionar vídeo</Button>}
        />
      ) : !video ? (
        <Card><p className="t-muted">Escolhendo o vídeo de hoje…</p></Card>
      ) : (
        <Card title={video.titulo} action={<Badge>{video.nivel}</Badge>}>
          <div className="stack">
            <Player url={video.url} title={video.titulo} />
            <p className="t-caption">
              {video.tema}
              {video.duracaoMin ? ` · ${video.duracaoMin} min` : ''} · player oficial do YouTube, sem download
            </p>
            {daily.status === 'feito' ? (
              <Alert tone="primary" icon="check">Vídeo de hoje concluído · compreensão {daily.compreensao}%.</Alert>
            ) : (
              <Activity l={l} />
            )}
            {daily.status !== 'feito' && (
              <Button variant="ghost" icon="refresh" onClick={() => setReplacing(true)}>
                Vídeo indisponível? Substituir
              </Button>
            )}
          </div>
        </Card>
      )}
      <Card title="Sugestões de busca">
        <p className="t-caption">Abre a busca do YouTube. Escolha vídeos curtos (até 10 min) do seu nível.</p>
        <div className="row wrap" style={{ marginTop: 8 }}>
          {searchTerms[l].map((q) => (
            <a key={q} className="chip" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" lang={l}>
              {q}
            </a>
          ))}
        </div>
        <Button variant="secondary" icon="plus" block style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
          Adicionar ao catálogo ({catalog.length})
        </Button>
      </Card>
      <AddVideoModal l={l} open={adding} onClose={() => setAdding(false)} />
      <ReplaceModal l={l} open={replacing} onClose={() => setReplacing(false)} />
    </div>
  );
}

function Player({ url, title }: { url: string; title: string }) {
  const id = youtubeId(url);
  if (!id)
    return (
      <a className="btn btn-secondary btn-block" href={url} target="_blank" rel="noopener noreferrer">
        Abrir vídeo
      </a>
    );
  return (
    <div style={{ position: 'relative', paddingTop: '56.25%', borderRadius: 'var(--radius-card)', overflow: 'hidden', background: '#000' }}>
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}`}
        title={title}
        loading="lazy"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
      />
    </div>
  );
}

function Activity({ l }: { l: Lang }) {
  const { data, act } = useStore();
  const [answers, setAnswers] = useState(['', '', '']);
  const [comp, setComp] = useState<'25' | '50' | '75' | '100'>('50');
  const [words, setWords] = useState<{ lema: string; traducao: string }[]>([]);
  const [nw, setNw] = useState({ lema: '', traducao: '' });
  const submit = () =>
    act((d) => {
      if (answers.some((a) => !a.trim())) throw new Error('Responda as três perguntas');
      let n = completeDailyVideo(d, l, answers.map((a) => a.trim()), Number(comp));
      const daily = n.dailyVideos.find((v) => v.lang === l && v.data === isoDate() && v.status === 'feito')!;
      n = recordAttempt(n, { id: `video-${l}-${daily.data}`, lang: l, itemId: daily.videoId, itemTipo: 'video', modalidade: 'video', acerto: Number(comp) >= 50 });
      for (const w of words) {
        const word: Word = { id: `custom-${uid()}`, lang: l, lema: w.lema, traducao: w.traducao, classe: 'do vídeo', trilha: 'personalizada', nivel: d.enrollments[l].nivel, exemplos: [], versao: 1, personalizada: true };
        n.customWords.push(word);
      }
      return n;
    }, 'Vídeo do dia concluído');
  return (
    <div className="stack">
      {QUESTIONS.map((q, i) => (
        <Textarea key={q} label={q} rows={2} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
      ))}
      <div className="field">
        <span className="field-label">Quanto você entendeu?</span>
        <Segmented label="Compreensão" value={comp} onChange={setComp} options={(['25', '50', '75', '100'] as const).map((v) => ({ value: v, label: `${v}%` }))} />
      </div>
      <div className="stack-sm">
        <span className="field-label">Palavras do vídeo (até 5)</span>
        {words.map((w, i) => (
          <div key={i} className="row-between">
            <span lang={l}>
              {w.lema} — {w.traducao}
            </span>
            <Button variant="ghost" size="sm" icon="x" aria-label={`Remover ${w.lema}`} onClick={() => setWords(words.filter((_, j) => j !== i))} />
          </div>
        ))}
        {words.length < 5 && (
          <div className="grid-2">
            <Input aria-label="Palavra" placeholder="Palavra" lang={l} value={nw.lema} onChange={(e) => setNw({ ...nw, lema: e.target.value })} />
            <Input aria-label="Tradução" placeholder="Tradução" value={nw.traducao} onChange={(e) => setNw({ ...nw, traducao: e.target.value })} />
          </div>
        )}
        {words.length < 5 && (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            disabled={!nw.lema.trim() || !nw.traducao.trim()}
            onClick={() => {
              setWords([...words, { lema: nw.lema.trim(), traducao: nw.traducao.trim() }]);
              setNw({ lema: '', traducao: '' });
            }}
          >
            Adicionar palavra
          </Button>
        )}
      </div>
      <Button block onClick={submit} disabled={!data}>
        Concluir vídeo do dia
      </Button>
    </div>
  );
}

function AddVideoModal({ l, open, onClose }: { l: Lang; open: boolean; onClose: () => void }) {
  const { act } = useStore();
  const [f, setF] = useState({ url: '', titulo: '', nivel: 'A1' as Nivel, duracaoMin: null as number | null, tema: '' });
  const save = () => {
    if (act((d) => addVideo(d, { lang: l, ...f }), 'Vídeo adicionado ao catálogo')) {
      setF({ url: '', titulo: '', nivel: f.nivel, duracaoMin: null, tema: '' });
      onClose();
    }
  };
  return (
    <Modal
      open={open}
      title={`Vídeo · ${langLabel(l)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={save}>Salvar</Button>
        </>
      }
    >
      <Input label="Link (https)" inputMode="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
      <Input label="Título" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} />
      <div className="grid-2">
        <Select label="Nível" value={f.nivel} onChange={(e) => setF({ ...f, nivel: e.target.value as Nivel })} options={['A0', 'A1', 'A2', 'B1'].map((v) => ({ value: v, label: v }))} />
        <NumberInput label="Duração (min)" value={f.duracaoMin} onValue={(v) => setF({ ...f, duracaoMin: v })} />
      </div>
      <Input label="Tema" value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })} placeholder="ex.: rotina, viagem" />
    </Modal>
  );
}

function ReplaceModal({ l, open, onClose }: { l: Lang; open: boolean; onClose: () => void }) {
  const { act } = useStore();
  const [motivo, setMotivo] = useState('');
  return (
    <Modal
      open={open}
      title="Substituir vídeo de hoje"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={() => {
              if (act((d) => replaceDailyVideo(d, l, motivo), 'Vídeo substituído')) {
                setMotivo('');
                onClose();
              }
            }}
          >
            Substituir
          </Button>
        </>
      }
    >
      <Input label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: vídeo removido, não incorpora" />
    </Modal>
  );
}
