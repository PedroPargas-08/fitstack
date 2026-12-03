import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  NumberInput,
  downloadFile,
  isoDate,
  pickFile,
  useToast,
} from '@ui';
import { useStore } from '../store';
import { deleteAllPhotos } from '../photos';
import { migrate } from '../domain/logic';
import { seedData } from '../domain/seed';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function Profile() {
  const { data, act, replace } = useStore();
  const toast = useToast();
  const [resetOpen, setResetOpen] = useState(false);
  const s = data.settings;
  const dias = s.diasTreino;
  const consecutive = dias.some((d) => dias.includes((d + 1) % 7));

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
          <NumberInput
            label="Peso inicial (kg)"
            value={s.pesoInicialKg}
            onValue={(n) => act((d) => ({ ...d, settings: { ...d.settings, pesoInicialKg: n !== null && n > 0 ? n : null } }))}
          />
          <NumberInput
            label="Treinos por semana"
            inputMode="numeric"
            value={s.frequenciaSemanal}
            onValue={(n) => n !== null && n >= 1 && n <= 7 && act((d) => ({ ...d, settings: { ...d.settings, frequenciaSemanal: Math.round(n) } }))}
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

      <Card title="Backup dos dados">
        <div className="stack-sm">
          <p className="t-caption">
            Seus dados ficam só neste celular. O backup não inclui as fotos corporais. Faça backup de vez em quando — e antes de limpar dados do navegador.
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
                void deleteAllPhotos(data.photos.map((p) => p.id));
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
        <Alert tone="danger">Sessões, fichas semanais, pesagens, medidas, fotos e versões de plano serão apagadas deste celular. Isso não pode ser desfeito sem um backup.</Alert>
      </Modal>
    </div>
  );
}
