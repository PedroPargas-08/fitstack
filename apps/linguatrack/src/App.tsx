import { useEffect, useRef, useState } from 'react';
import { AppShell, Button, type NavItem } from '@ui';
import { addStudyTime } from './domain/logic';
import type { Lang } from './domain/types';
import { Home } from './screens/Home';
import { Study, type StudyView } from './screens/Study';
import { Games } from './screens/Games';
import { Progress } from './screens/Progress';
import { Profile } from './screens/Profile';
import { useStore } from './store';

export type Tab = 'inicio' | 'estudar' | 'jogos' | 'progresso' | 'perfil';

const nav: NavItem<Tab>[] = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'estudar', label: 'Estudar', icon: 'book' },
  { id: 'jogos', label: 'Jogos', icon: 'gamepad' },
  { id: 'progresso', label: 'Progresso', icon: 'chart' },
  { id: 'perfil', label: 'Perfil', icon: 'user' },
];
const tabs = nav.map((n) => n.id);
const readHash = (): Tab => {
  const h = location.hash.replace('#/', '') as Tab;
  return tabs.includes(h) ? h : 'inicio';
};

/** Conta tempo de estudo ativo (aba visível), por idioma, em blocos de 30 s. */
function useStudyTimer() {
  const { data, act } = useStore();
  const lang = useRef(data.settings.idioma);
  lang.current = data.settings.idioma;
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') act((d) => addStudyTime(d, lang.current, 30));
    }, 30000);
    return () => clearInterval(id);
  }, [act]);
}

export function App() {
  const [tab, setTab] = useState<Tab>(readHash);
  // Estado da tela Estudar guardado por idioma: alternar idioma não perde a sessão.
  const [views, setViews] = useState<Record<Lang, StudyView>>({ en: { kind: 'menu' }, ru: { kind: 'menu' } });
  useStudyTimer();
  useEffect(() => {
    const on = () => setTab(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (t: Tab, view?: StudyView, lang?: Lang) => {
    if (view && lang) setViews((v) => ({ ...v, [lang]: view }));
    if (t !== tab) location.hash = `#/${t}`;
    window.scrollTo(0, 0);
  };
  return (
    <AppShell
      kind="linguatrack"
      name="LinguaTrack"
      nav={nav}
      current={tab}
      onNavigate={(t) => go(t)}
      headerRight={<Button variant="ghost" icon="user" aria-label="Perfil" onClick={() => go('perfil')} />}
    >
      {tab === 'inicio' && <Home onGo={go} />}
      {tab === 'estudar' && <Study views={views} setView={(l, v) => setViews((s) => ({ ...s, [l]: v }))} />}
      {tab === 'jogos' && <Games />}
      {tab === 'progresso' && <Progress />}
      {tab === 'perfil' && <Profile />}
    </AppShell>
  );
}
