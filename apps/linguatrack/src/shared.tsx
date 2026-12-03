import { Alert, Button, Segmented } from '@ui';
import { LANGS, showTranslit } from './domain/logic';
import type { Lang, Word } from './domain/types';
import { speak, ttsSupported, useOnline, useVoices } from './speech';
import { useStore } from './store';

export function useLang(): [Lang, (l: Lang) => void] {
  const { data, act } = useStore();
  return [
    data.settings.idioma,
    (l) =>
      act((d) => {
        const n = structuredClone(d);
        n.settings.idioma = l;
        return n;
      }),
  ];
}

export function LangSwitch() {
  const [l, setL] = useLang();
  return <Segmented label="Idioma" options={LANGS.map((x) => ({ value: x.value, label: x.label }))} value={l} onChange={setL} />;
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <Alert icon="wifiOff">
      Você está offline. Revisões, lições e jogos continuam funcionando; vídeos e reconhecimento de fala precisam de internet.
    </Alert>
  );
}

export function SpeakButton({ text, lang, label = 'Ouvir' }: { text: string; lang: Lang; label?: string }) {
  const { data } = useStore();
  const { loading, voice } = useVoices(lang);
  if (!ttsSupported()) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="volume"
      loading={loading}
      aria-label={`${label}: ${text}`}
      onClick={() => speak(text, lang, data.settings.vozVelocidade, voice)}
    >
      {label}
    </Button>
  );
}

/** Lema com transliteração opcional (some gradualmente no modo automático). */
export function WordHead({ w, big }: { w: Word; big?: boolean }) {
  const { data } = useStore();
  return (
    <div className="stack-sm">
      <div className={big ? 't-title' : 't-subtitle'} lang={w.lang}>
        {w.lema}
      </div>
      {showTranslit(data, w) && <div className="t-caption">{w.translit}</div>}
    </div>
  );
}

export const notaLabel = { 1: 'Errei', 2: 'Difícil', 3: 'Bom', 4: 'Fácil' } as const;
