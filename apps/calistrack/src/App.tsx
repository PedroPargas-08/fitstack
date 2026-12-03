import { useEffect, useState } from 'react';
import { AppShell, Button, type NavItem } from '@ui';
import { useStore } from './store';
import { Home } from './screens/Home';
import { Workouts } from './screens/Workouts';
import { Exercises } from './screens/Exercises';
import { History } from './screens/History';
import { Profile } from './screens/Profile';
import { SessionScreen } from './screens/Session';

export type Tab = 'inicio' | 'treinos' | 'exercicios' | 'historico' | 'perfil';
type Route = Tab | 'sessao';

const nav: NavItem<Tab>[] = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'treinos', label: 'Treinos', icon: 'dumbbell' },
  { id: 'exercicios', label: 'Exercícios', icon: 'book' },
  { id: 'historico', label: 'Histórico', icon: 'history' },
  { id: 'perfil', label: 'Perfil', icon: 'user' },
];

const routes: Route[] = ['inicio', 'treinos', 'exercicios', 'historico', 'perfil', 'sessao'];
const readHash = (): Route => {
  const h = location.hash.replace('#/', '') as Route;
  return routes.includes(h) ? h : 'inicio';
};

export function App() {
  const { data } = useStore();
  const [route, setRoute] = useState<Route>(readHash);
  useEffect(() => {
    const on = () => setRoute(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (r: Route) => {
    if (r !== route) location.hash = `#/${r}`;
    window.scrollTo(0, 0);
  };

  if (route === 'sessao' && data.activeSessionId) {
    return <SessionScreen onExit={() => go('inicio')} />;
  }
  const tab: Tab = route === 'sessao' ? 'inicio' : route;

  return (
    <AppShell
      kind="calistrack"
      name="CalisTrack"
      nav={nav}
      current={tab}
      onNavigate={go}
      headerRight={
        data.activeSessionId ? (
          <Button size="sm" icon="timer" onClick={() => go('sessao')}>
            Sessão ativa
          </Button>
        ) : (
          <Button variant="ghost" icon="user" aria-label="Perfil" onClick={() => go('perfil')} />
        )
      }
    >
      {tab === 'inicio' && <Home onStart={() => go('sessao')} onNavigate={go} />}
      {tab === 'treinos' && <Workouts onStart={() => go('sessao')} />}
      {tab === 'exercicios' && <Exercises />}
      {tab === 'historico' && <History />}
      {tab === 'perfil' && <Profile />}
    </AppShell>
  );
}
