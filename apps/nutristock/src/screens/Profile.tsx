import { useState } from 'react';
import { Alert, Badge, Button, Card, Input, Modal, NumberInput, downloadFile, isoDate, pickFile, useToast } from '@ui';
import { useStore } from '../store';
import { migrate } from '../domain/logic';
import { seedData } from '../domain/seed';
import type { Profile as P } from '../domain/types';

export function Profile() {
  const { data, act, replace } = useStore();
  const toast = useToast();
  const [alergia, setAlergia] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const p = data.profile;
  const set = (patch: Partial<P>) => act((d) => ({ ...d, profile: { ...d.profile, ...patch } }));

  return (
    <div className="stack">
      <h1 className="t-title">Perfil</h1>
      <Card title="Dados">
        <div className="stack-sm">
          <div className="grid-2">
            <NumberInput label="Altura (cm)" inputMode="numeric" value={p.alturaCm} onValue={(n) => set({ alturaCm: n !== null && n >= 0 ? n : null })} />
            <NumberInput label="Peso (kg)" inputMode="decimal" value={p.pesoKg} onValue={(n) => set({ pesoKg: n !== null && n >= 0 ? n : null })} />
          </div>
          <Input label="Objetivo" value={p.objetivo} onChange={(e) => set({ objetivo: e.target.value })} />
        </div>
      </Card>

      <Card title="Metas diárias">
        <div className="stack-sm">
          <div className="grid-2">
            <NumberInput label="Proteína (g)" inputMode="numeric" value={p.metaProteinaG} placeholder="não definida" onValue={(n) => set({ metaProteinaG: n !== null && n >= 0 ? n : null })} />
            <NumberInput label="Energia (kcal)" inputMode="numeric" value={p.metaKcal} placeholder="não definida" onValue={(n) => set({ metaKcal: n !== null && n >= 0 ? n : null })} />
          </div>
          <p className="t-caption">
            O app não calcula metas automaticamente. Defina com orientação profissional; elas servem só para acompanhar o diário.
          </p>
        </div>
      </Card>

      <Card title="Alergias e restrições">
        <form
          className="row"
          style={{ alignItems: 'flex-end' }}
          onSubmit={(e) => {
            e.preventDefault();
            const a = alergia.trim();
            if (a && !p.alergias.includes(a)) set({ alergias: [...p.alergias, a] });
            setAlergia('');
          }}
        >
          <div className="grow">
            <Input label="Adicionar" placeholder="Ex.: amendoim, leite" value={alergia} onChange={(e) => setAlergia(e.target.value)} />
          </div>
          <Button type="submit" variant="secondary" icon="plus" aria-label="Adicionar alergia" disabled={!alergia.trim()} />
        </form>
        <div className="row wrap" style={{ marginTop: 8 }}>
          {p.alergias.length === 0 && <span className="t-caption">Nenhuma cadastrada.</span>}
          {p.alergias.map((a) => (
            <button key={a} type="button" className="chip" aria-label={`Remover ${a}`} onClick={() => set({ alergias: p.alergias.filter((x) => x !== a) })}>
              {a} ✕
            </button>
          ))}
        </div>
        <p className="t-caption" style={{ marginTop: 8 }}>
          Receitas com esses termos mostram alerta. O app não garante ausência de traços ou contaminação.
        </p>
      </Card>

      <Card title="Backup dos dados">
        <div className="stack-sm">
          <p className="t-caption">Seus dados ficam só neste celular. Faça backup de vez em quando.</p>
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`nutristock_backup_${isoDate()}.json`, JSON.stringify(data, null, 2), 'application/json')}>
            Exportar backup
          </Button>
          <Button
            variant="secondary"
            icon="upload"
            onClick={async () => {
              const txt = await pickFile('application/json,.json');
              if (!txt) return;
              try {
                replace(migrate(JSON.parse(txt)));
                toast('Backup restaurado');
              } catch {
                toast('Arquivo de backup inválido', 'error');
              }
            }}
          >
            Restaurar backup
          </Button>
          <Button variant="ghost" icon="trash" onClick={() => setResetOpen(true)}>
            Apagar todos os dados
          </Button>
        </div>
      </Card>

      <Alert>
        NutriStock organiza estoque e estimativas; recomendações não substituem avaliação de nutricionista. <Badge>v1.1</Badge>
      </Alert>

      <Modal
        open={resetOpen}
        title="Apagar todos os dados?"
        onClose={() => setResetOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                replace(seedData());
                setResetOpen(false);
                toast('Dados apagados');
              }}
            >
              Apagar tudo
            </Button>
          </>
        }
      >
        <Alert tone="danger">Estoque, diário, receitas próprias e lista de compras serão apagados deste celular. Sem backup, não há como desfazer.</Alert>
      </Modal>
    </div>
  );
}
