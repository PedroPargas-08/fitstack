import { createAppStore } from '@ui';
import { seedData } from './domain/seed';
import { migrate } from './domain/logic';

const store = createAppStore('nutristock:v1', () => seedData(), migrate);
export const StoreProvider = store.Provider;
export const useStore = store.useStore;
