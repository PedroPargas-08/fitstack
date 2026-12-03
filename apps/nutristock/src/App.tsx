import { useEffect, useState } from 'react';
import { AppShell, Button, type NavItem } from '@ui';
import { Home } from './screens/Home';
import { Stock } from './screens/Stock';
import { Recipes } from './screens/Recipes';
import { History } from './screens/History';
import { Profile } from './screens/Profile';
import { FoodStockModal } from './screens/StockModals';

export type Tab = 'inicio' | 'estoque' | 'receitas' | 'historico' | 'perfil';

const nav: NavItem<Tab>[] = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'estoque', label: 'Estoque', icon: 'fridge' },
  { id: 'receitas', label: 'Receitas', icon: 'utensils' },
  { id: 'historico', label: 'Histórico', icon: 'history' },
  { id: 'perfil', label: 'Perfil', icon: 'user' },
];
const tabs = nav.map((n) => n.id);
const readHash = (): Tab => {
  const h = location.hash.replace('#/', '') as Tab;
  return tabs.includes(h) ? h : 'inicio';
};

export function App() {
  const [tab, setTab] = useState<Tab>(readHash);
  const [adding, setAdding] = useState<false | 'manual' | 'scan'>(false);
  useEffect(() => {
    const on = () => setTab(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (t: Tab) => {
    if (t !== tab) location.hash = `#/${t}`;
    window.scrollTo(0, 0);
  };
  return (
    <AppShell
      kind="nutristock"
      name="NutriStock"
      nav={nav}
      current={tab}
      onNavigate={go}
      headerRight={<Button variant="ghost" icon="user" aria-label="Perfil" onClick={() => go('perfil')} />}
    >
      {tab === 'inicio' && <Home onNavigate={go} onAdd={() => setAdding('manual')} onScan={() => setAdding('scan')} />}
      {tab === 'estoque' && <Stock onAdd={() => setAdding('manual')} />}
      {tab === 'receitas' && <Recipes />}
      {tab === 'historico' && <History />}
      {tab === 'perfil' && <Profile />}
      {adding && <FoodStockModal scan={adding === 'scan'} onClose={() => setAdding(false)} />}
    </AppShell>
  );
}
