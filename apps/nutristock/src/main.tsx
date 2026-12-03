import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastProvider, registerSW } from '@ui';
import { StoreProvider } from './store';
import { App } from './App';

registerSW();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <StoreProvider>
        <App />
      </StoreProvider>
    </ToastProvider>
  </StrictMode>,
);
