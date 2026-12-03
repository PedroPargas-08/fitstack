import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Chart,
  EmptyState,
  Input,
  Modal,
  NumberInput,
  downloadFile,
  fmtDate,
  fmtNum,
  fmtShort,
  isoDate,
  parseNum,
  pickFile,
  uid,
  useToast,
} from '@ui';
import { useStore } from '../store';
import { clone, migrate } from '../domain/logic';
import { seedData } from '../domain/seed';
import type { Measurement } from '../domain/types';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function Profile() {
  const { data, act, replace } = useStore();
  const toast = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const s = data.settings;
  const dias = s.diasTreino;
  const consecutive = dias.some((d) => dias.includes((d + 1) % 7));
  const meas = [...data.measurements].sort((a, b) => (a.data < b.data ? -1 : 1));

  return (
    <div className="stack">
      <h1 className="t-title">Perfil</h1>

      <Card title="Dados">
        <div className="stack-sm">
          <NumberInput
            label="Altura (cm)"
            inputMode="numeric"
            value={s.alturaCm}
            onValue={(n) => act((d) => ({ ...d, settings: { ...d.settings, alturaCm: n !== null && n > 0 ? n : null } }))}
          />
          <Input
            label="Objetivo"
            value={s.objetivo}
            onChange={(e) => act((d) => ({ ...d, settings: { ...d.settings, objetivo: e.target.value } }))}
          />
        </div>
      </Card>

      <Card title="Dias de treino">
        <div className="row wrap" role="group" aria-label="Dias de treino">
          {DIAS.map((n, i) => (
            <button
              key={n}
              type="button"
              className="chip"
              aria-pressed={dias.includes(i)}
              onClick={() =>
                act((d) => ({
                  ...d,
                  settings: {
                    ...d.settings,
                    diasTreino: dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i].sort(),
                  },
                }))
              }
            >
              {n}
            </button>
          ))}
        </div>
        <p className="t-caption" style={{ marginTop: 8 }}>
          {dias.length} dia(s) por semana. {consecutive ? 'Prefira dias não consecutivos para recuperar melhor.' : 'Dias não consecutivos — ótimo para recuperação.'}
        </p>
      </Card>

      <Card
        title="Peso e medidas"
        action={
          <Button size="sm" icon="plus" onClick={() => setAddOpen(true)}>
            Registrar
          </Button>
        }
      >
        {meas.length === 0 ? (
          <EmptyState icon="scale" title="Sem medidas" description="Opcional: registre peso e medidas para acompanhar." />
        ) : (
          <div className="stack">
            <Chart title="Peso corporal" unit="kg" series={[{ label: 'Peso', points: meas.slice(-12).map((m) => ({ x: fmtShort(m.data), y: m.pesoKg })) }]} />
            <table className="table">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Peso</th>
                  <th>Cintura</th>
                  <th>Braço</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...meas].reverse().map((m) => (
                  <tr key={m.id}>
                    <td>{fmtDate(m.data)}</td>
                    <td>{fmtNum(m.pesoKg)} kg</td>
                    <td>{m.cinturaCm !== null ? `${fmtNum(m.cinturaCm)} cm` : '—'}</td>
                    <td>{m.bracoCm !== null ? `${fmtNum(m.bracoCm)} cm` : '—'}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        icon="trash"
                        aria-label={`Excluir medida de ${fmtDate(m.data)}`}
                        onClick={() => act((d) => ({ ...d, measurements: d.measurements.filter((x) => x.id !== m.id) }), 'Medida excluída')}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Backup dos dados">
        <div className="stack-sm">
          <p className="t-caption">
            Seus dados ficam só neste celular. Faça backup de vez em quando — e antes de limpar dados do navegador.
          </p>
          <Button
            variant="secondary"
            icon="download"
            onClick={() => downloadFile(`calistrack_backup_${isoDate()}.json`, JSON.stringify(data, null, 2), 'application/json')}
          >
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
        CalisTrack registra e organiza seus treinos; não substitui orientação de profissional de educação física ou médico.
      </Alert>

      <MeasurementModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onSave={(m) => {
          if (act((d) => { const n = clone(d); n.measurements.push(m); return n; }, 'Medida registrada')) setAddOpen(false);
        }}
      />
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
        <Alert tone="danger">Sessões, medidas e versões de plano serão apagadas deste celular. Isso não pode ser desfeito sem um backup.</Alert>
      </Modal>
    </div>
  );
}

function MeasurementModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (m: Measurement) => void }) {
  const [data, setData] = useState(isoDate());
  const [peso, setPeso] = useState('');
  const [cintura, setCintura] = useState('');
  const [braco, setBraco] = useState('');
  const invalid = [peso, cintura, braco].some((v) => v !== '' && (parseNum(v) === null || parseNum(v)! <= 0));
  return (
    <Modal
      open={open}
      title="Registrar medidas"
      onClose={onClose}
      footer={
        <Button
          icon="check"
          disabled={invalid || (peso === '' && cintura === '' && braco === '')}
          onClick={() =>
            onSave({ id: uid(), data, pesoKg: parseNum(peso), cinturaCm: parseNum(cintura), bracoCm: parseNum(braco), notas: '' })
          }
        >
          Salvar
        </Button>
      }
    >
      <Input label="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
      <Input label="Peso (kg)" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} />
      <div className="grid-2">
        <Input label="Cintura (cm)" inputMode="decimal" value={cintura} onChange={(e) => setCintura(e.target.value)} />
        <Input label="Braço (cm)" inputMode="decimal" value={braco} onChange={(e) => setBraco(e.target.value)} />
      </div>
      {invalid && <p className="field-error">Use apenas números positivos.</p>}
    </Modal>
  );
}
