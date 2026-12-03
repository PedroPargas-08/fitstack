import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Input, Modal } from '@ui';
import { validBarcode } from '../domain/off';

type CamState = 'iniciando' | 'lendo' | 'negada' | 'sem-camera' | 'erro';

/** Leitor de código de barras com ZXing (Apache-2.0). Digitar o código é sempre possível. */
export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<CamState>('iniciando');
  const [typed, setTyped] = useState('');
  useEffect(() => {
    let stop: (() => void) | null = null;
    let done = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setCam('sem-camera');
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        let controls: { stop: () => void } | null = null;
        controls = await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current!, (result) => {
          const text = result?.getText();
          if (text && !done && validBarcode(text)) {
            done = true;
            controls?.stop();
            navigator.vibrate?.(60);
            onCode(text);
          }
        });
        stop = () => controls?.stop();
        if (done) controls.stop();
        else setCam('lendo');
      } catch (e) {
        const name = (e as { name?: string }).name;
        setCam(name === 'NotAllowedError' || name === 'SecurityError' ? 'negada' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'sem-camera' : 'erro');
      }
    })();
    return () => {
      done = true;
      stop?.();
    };
  }, [onCode]);
  const ok = validBarcode(typed.trim());
  return (
    <Modal open title="Ler código de barras" onClose={onClose}>
      {cam === 'negada' && <Alert tone="danger" icon="camera">Permissão de câmera negada. Digite o código abaixo ou libere a câmera nas configurações do Chrome.</Alert>}
      {cam === 'sem-camera' && <Alert icon="camera">Nenhuma câmera disponível. Digite o código abaixo.</Alert>}
      {cam === 'erro' && <Alert tone="danger">Não foi possível abrir a câmera. Digite o código abaixo.</Alert>}
      {(cam === 'iniciando' || cam === 'lendo') && (
        <div style={{ position: 'relative', borderRadius: 'var(--radius-card)', overflow: 'hidden', background: '#000', aspectRatio: '4/3' }}>
          <video ref={video} muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} aria-label="Imagem da câmera" />
          <div aria-hidden="true" style={{ position: 'absolute', left: '10%', right: '10%', top: '45%', height: 2, background: 'var(--color-primary)' }} />
        </div>
      )}
      <p className="t-caption" aria-live="polite">
        {cam === 'iniciando' ? 'Abrindo a câmera…' : cam === 'lendo' ? 'Aponte para o código de barras da embalagem.' : ''} A imagem não é enviada a lugar nenhum.
      </p>
      <Input
        label="Ou digite o código"
        inputMode="numeric"
        value={typed}
        onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
        error={typed.length >= 8 && !ok ? 'Código inválido' : undefined}
      />
      <Button disabled={!ok} onClick={() => onCode(typed.trim())}>
        Consultar
      </Button>
    </Modal>
  );
}
