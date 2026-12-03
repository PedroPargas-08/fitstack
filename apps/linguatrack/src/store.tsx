import { createAppStore } from '@ui';
import { migrate, seedData } from './domain/logic';

/** IndexedDB: permite revisar offline com todo o histórico local. */
const store = createAppStore('linguatrack:v2', seedData, migrate, { storage: 'idb' });
export const StoreProvider = store.Provider;
export const useStore = store.useStore;
