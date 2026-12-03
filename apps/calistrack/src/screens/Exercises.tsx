import { useState } from 'react';
import { Badge, Button, Card, EmptyState, Icon, Input, Modal, Select, Textarea, uid } from '@ui';
import { useStore } from '../store';
import { clone } from '../domain/logic';
import type { Exercise } from '../domain/types';

export function Exercises() {
  const { data, act } = useStore();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<Exercise | null>(null);
  const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const list = data.exercises.filter((e) => norm(`${e.nome} ${e.variante} ${e.grupo}`).includes(norm(q)));
  const groups = [...new Set(list.map((e) => e.grupo))].sort();
  const inUse = (id: string) => data.plans.some((p) => p.status === 'ativo' && p.days.some((d) => d.prescriptions.some((x) => x.exerciseId === id)));

  return (
    <div className="stack">
      <div className="row-between">
        <h1 className="t-title">Exercícios</h1>
        <Button
          size="sm"
          icon="plus"
          onClick={() => setEdit({ id: '', nome: '', grupo: 'Empurrar', variante: '', unidade: 'reps', unilateral: false, instrucoes: '' })}
        >
          Novo
        </Button>
      </div>
      <div style={{ position: 'relative' }}>
        <Input aria-label="Buscar exercício" placeholder="Buscar exercício ou variante" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {groups.length === 0 && <EmptyState icon="search" title="Nada encontrado" description="Tente outro termo." />}
      {groups.map((g) => (
        <Card key={g} title={g}>
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {list
              .filter((e) => e.grupo === g)
              .map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className="list-item"
                    style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--color-border)', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => setEdit(clone(e))}
                  >
                    <div className="grow">
                      <div className="ellipsis">{e.nome}</div>
                      <div className="t-caption ellipsis">{e.variante}</div>
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      {e.unilateral && <Badge>Unilateral</Badge>}
                      <Badge>{e.unidade === 'reps' ? 'reps' : 'tempo'}</Badge>
                      <Icon name="chevronRight" size={18} />
                    </div>
                  </button>
                </li>
              ))}
          </ul>
        </Card>
      ))}
      <p className="t-caption">Cada variante é um exercício separado — o histórico nunca mistura variantes diferentes.</p>

      {edit && (
        <ExerciseModal
          ex={edit}
          canDelete={!!edit.id && !inUse(edit.id) && !data.sessions.some((s) => s.exercises.some((x) => x.exerciseId === edit.id))}
          onClose={() => setEdit(null)}
          onSave={(e) => {
            const ok = act((d) => {
              if (!e.nome.trim() || !e.variante.trim()) throw new Error('Informe nome e variante');
              const next = clone(d);
              if (e.id) next.exercises = next.exercises.map((x) => (x.id === e.id ? e : x));
              else next.exercises.push({ ...e, id: uid() });
              return next;
            }, 'Exercício salvo');
            if (ok) setEdit(null);
          }}
          onDelete={() => {
            if (act((d) => ({ ...d, exercises: d.exercises.filter((x) => x.id !== edit.id) }), 'Exercício removido')) setEdit(null);
          }}
        />
      )}
    </div>
  );
}

function ExerciseModal({
  ex,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: {
  ex: Exercise;
  canDelete: boolean;
  onClose: () => void;
  onSave: (e: Exercise) => void;
  onDelete: () => void;
}) {
  const [e, setE] = useState(ex);
  const up = (p: Partial<Exercise>) => setE((x) => ({ ...x, ...p }));
  return (
    <Modal
      open
      title={ex.id ? 'Editar exercício' : 'Novo exercício'}
      onClose={onClose}
      footer={
        <>
          {canDelete && (
            <Button variant="ghost" icon="trash" onClick={onDelete}>
              Excluir
            </Button>
          )}
          <Button icon="check" onClick={() => onSave(e)}>
            Salvar
          </Button>
        </>
      }
    >
      <Input label="Nome" value={e.nome} onChange={(x) => up({ nome: x.target.value })} />
      <Input label="Variante" value={e.variante} onChange={(x) => up({ variante: x.target.value })} hint="Ex.: inclinada, padrão, com mochila" />
      <div className="grid-2">
        <Select
          label="Grupo"
          value={e.grupo}
          onChange={(x) => up({ grupo: x.target.value })}
          options={['Empurrar', 'Puxar', 'Pernas', 'Posterior', 'Ombros', 'Core', 'Outro'].map((g) => ({ value: g, label: g }))}
        />
        <Select
          label="Unidade"
          value={e.unidade}
          onChange={(x) => up({ unidade: x.target.value as Exercise['unidade'] })}
          options={[
            { value: 'reps', label: 'Repetições' },
            { value: 'segundos', label: 'Segundos' },
          ]}
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={e.unilateral} onChange={(x) => up({ unilateral: x.target.checked })} />
        Unilateral (registrar por lado)
      </label>
      <Textarea label="Instruções" value={e.instrucoes} onChange={(x) => up({ instrucoes: x.target.value })} />
      {ex.id && <p className="t-caption">Editar não altera sessões já registradas (elas guardam uma cópia).</p>}
    </Modal>
  );
}
