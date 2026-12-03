import { useState } from 'react';
import { Alert, Button, Card, Modal, Segmented, Select, downloadFile, isoDate, pickFile, useToast } from '@ui';
import { LANGS, migrate, seedData } from '../domain/logic';
import type { Lang, Meta, Nivel, Settings } from '../domain/types';
import { useStore } from '../store';

export function Profile() {
  const { data, act, replace } = useStore();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const setEnroll = (l: Lang, patch: Partial<{ nivel: Nivel; meta: Meta }>) =>
    act((d) => {
      const n = structuredClone(d);
      n.enrollments[l] = { ...n.enrollments[l], ...patch, definido: true };
      return n;
    }, 'Preferência salva');
  const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    act((d) => {
      const n = structuredClone(d);
      n.settings[k] = v;
      return n;
    });
  return (
    <div className="stack">
      {LANGS.map(({ value: l, label }) => (
        <Card key={l} title={label}>
          <div className="stack">
            <Select
              label="Nível (autoavaliação)"
              hint="Não é certificação oficial. Na dúvida, escolha o mais baixo."
              value={data.enrollments[l].nivel}
              onChange={(e) => setEnroll(l, { nivel: e.target.value as Nivel })}
              options={[
                { value: 'A0', label: 'A0 · do zero' },
                { value: 'A1', label: 'A1 · iniciante' },
                { value: 'A2', label: 'A2 · básico' },
                { value: 'B1', label: 'B1 · intermediário' },
              ]}
            />
            <div className="field">
              <span className="field-label">Meta diária</span>
              <Segmented
                label={`Meta diária de ${label}`}
                value={String(data.enrollments[l].meta) as '15' | '30' | '45'}
                onChange={(v) => setEnroll(l, { meta: Number(v) as Meta })}
                options={[{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '45', label: '45 min' }]}
              />
            </div>
          </div>
        </Card>
      ))}
      <Card title="Preferências">
        <div className="stack">
          <div className="field">
            <span className="field-label">Transliteração do russo</span>
            <Segmented
              label="Transliteração"
              value={data.settings.translit}
              onChange={(v) => setSetting('translit', v)}
              options={[{ value: 'auto', label: 'Some aos poucos' }, { value: 'sempre', label: 'Sempre' }, { value: 'nunca', label: 'Nunca' }]}
            />
          </div>
          <div className="field">
            <span className="field-label">Velocidade da voz</span>
            <Segmented
              label="Velocidade da voz"
              value={String(data.settings.vozVelocidade) as '0.7' | '0.9' | '1'}
              onChange={(v) => setSetting('vozVelocidade', Number(v))}
              options={[{ value: '0.7', label: 'Lenta' }, { value: '0.9', label: 'Normal' }, { value: '1', label: 'Rápida' }]}
            />
          </div>
          <div className="field">
            <span className="field-label">Retenção desejada (FSRS)</span>
            <Segmented
              label="Retenção desejada"
              value={String(data.settings.retencao) as '0.85' | '0.9' | '0.95'}
              onChange={(v) => setSetting('retencao', Number(v))}
              options={[{ value: '0.85', label: '85%' }, { value: '0.9', label: '90%' }, { value: '0.95', label: '95%' }]}
            />
            <span className="field-hint">Mais alta = mais revisões por dia.</span>
          </div>
        </div>
      </Card>
      <Card title="Privacidade">
        <div className="stack">
          <p className="t-muted">
            Seus dados ficam só neste celular (IndexedDB). O app não grava áudio. Ao responder falando, o Chrome envia o áudio ao reconhecimento de fala do
            Google. A voz das palavras é gerada pelo próprio celular. Vídeos tocam no player do YouTube (modo de privacidade aprimorada).
          </p>
          <div className="row-between">
            <span>Microfone {data.settings.micConsent ? 'permitido' : 'não permitido'}</span>
            {data.settings.micConsent && (
              <Button variant="secondary" size="sm" onClick={() => setSetting('micConsent', false)}>
                Revogar
              </Button>
            )}
          </div>
          {data.settings.micConsent && (
            <p className="t-caption">Para bloquear de vez, remova também a permissão do site nas configurações do Chrome.</p>
          )}
        </div>
      </Card>
      <Card title="Seus dados">
        <div className="stack-sm">
          <Button variant="secondary" icon="download" onClick={() => downloadFile(`linguatrack_backup_${isoDate()}.json`, JSON.stringify(data, null, 2), 'application/json')}>
            Exportar backup (JSON)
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
                toast('Arquivo inválido', 'error');
              }
            }}
          >
            Restaurar backup
          </Button>
          <Button variant="danger" icon="trash" onClick={() => setConfirm(true)}>
            Apagar todos os dados
          </Button>
        </div>
      </Card>
      <Modal
        open={confirm}
        title="Apagar todos os dados?"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>Cancelar</Button>
            <Button
              variant="danger"
              onClick={() => {
                replace(seedData());
                setConfirm(false);
                toast('Dados apagados');
              }}
            >
              Apagar
            </Button>
          </>
        }
      >
        <Alert tone="danger">Revisões, histórico, catálogo de vídeos e palavras próprias dos dois idiomas serão apagados deste celular. Não dá para desfazer sem um backup.</Alert>
      </Modal>
    </div>
  );
}
