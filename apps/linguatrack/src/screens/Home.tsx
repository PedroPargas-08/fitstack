import { Badge, Button, Card, Icon, MetricCard, ProgressBar, isoDate } from '@ui';
import { dueReviews, langLabel, mission, reviewsFor, type TaskId } from '../domain/logic';
import type { Lang } from '../domain/types';
import { LangSwitch, OfflineBanner } from '../shared';
import { useStore } from '../store';
import type { StudyView } from './Study';
import type { Tab } from '../App';

export function Home({ onGo }: { onGo: (t: Tab, v?: StudyView, l?: Lang) => void }) {
  const { data } = useStore();
  const l = data.settings.idioma;
  const today = isoDate();
  const tasks = mission(data, l, today);
  const feitos = tasks.filter((t) => t.feito).length;
  const due = dueReviews(data, l, today).length;
  const minutos = Math.round((data.tempo.find((t) => t.lang === l && t.data === today)?.segundos ?? 0) / 60);
  const meta = data.enrollments[l].meta;
  const dest: Record<TaskId, () => void> = {
    revisar: () => onGo('estudar', { kind: 'revisar' }, l),
    aprender: () => onGo('estudar', { kind: 'aprender' }, l),
    gramatica: () => onGo('estudar', { kind: 'licoes' }, l),
    fala: () => onGo('estudar', { kind: 'dialogos' }, l),
    video: () => onGo('estudar', { kind: 'video' }, l),
    jogo: () => onGo('jogos'),
  };
  return (
    <div className="stack">
      <LangSwitch />
      <OfflineBanner />
      <div className="grid-2">
        <MetricCard label="Revisões vencidas" value={due} icon="refresh" />
        <MetricCard label="Hoje" value={minutos} unit={`/${meta} min`} icon="clock" progress={minutos / meta} />
      </div>
      <Card title={`Missão de hoje · ${langLabel(l)}`} action={<Badge tone={feitos === tasks.length ? 'primary' : undefined}>{feitos}/{tasks.length}</Badge>}>
        <ProgressBar value={feitos / tasks.length} label="Missão diária" />
        <ul className="list" style={{ marginTop: 'var(--space-3)' }}>
          {tasks.map((t) => (
            <li key={t.id} className="list-item">
              <button type="button" className="row-between" style={{ width: '100%', minHeight: 44, background: 'none', border: 0, color: 'inherit', textAlign: 'left', padding: 0, cursor: 'pointer' }} onClick={dest[t.id]}>
                <span className="row">
                  <Icon name={t.feito ? 'check' : 'chevronRight'} size={20} className={t.feito ? 't-primary' : 't-muted'} />
                  <span className="stack-sm">
                    <span>{t.titulo}</span>
                    <span className="t-caption">{t.feito ? 'Concluído' : t.detalhe}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {meta === 15 && <p className="t-caption" style={{ marginTop: 8 }}>Meta de 15 min: revisões vencidas têm prioridade.</p>}
      </Card>
      {reviewsFor(data, l).length === 0 && (
        <Card title="Comece por aqui">
          <p className="t-muted">Você ainda não estudou palavras em {langLabel(l).toLowerCase()}. Defina seu nível no Perfil e aprenda as primeiras palavras.</p>
          <div className="row wrap" style={{ marginTop: 12 }}>
            <Button icon="book" onClick={() => onGo('estudar', { kind: 'aprender' }, l)}>Aprender palavras</Button>
            <Button variant="secondary" onClick={() => onGo('perfil')}>Definir nível</Button>
          </div>
        </Card>
      )}
      <Card title="Vídeo do dia" action={<Icon name="video" />}>
        <p className="t-muted">Um vídeo curto por idioma e dia, com três perguntas de compreensão.</p>
        <Button variant="secondary" block style={{ marginTop: 12 }} onClick={() => onGo('estudar', { kind: 'video' }, l)}>
          Abrir vídeo do dia
        </Button>
      </Card>
    </div>
  );
}
