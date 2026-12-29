import type { EximWorkspaceState } from '../types/exim';
import { createSeedState } from '../data/seedData';

export const STORAGE_KEY = 'pabean_hub_workspace_v1';

export function loadWorkspaceState(): EximWorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<EximWorkspaceState>;
    const seed = createSeedState();
    if (!parsed || !Array.isArray(parsed.shipments)) {
      return seed;
    }
    return {
      version: 1,
      shipments: parsed.shipments,
      partners: Array.isArray(parsed.partners) ? parsed.partners : seed.partners,
      hsCodes: Array.isArray(parsed.hsCodes) ? parsed.hsCodes : seed.hsCodes,
      ndpbmRates: parsed.ndpbmRates ? { ...seed.ndpbmRates, ...parsed.ndpbmRates } : seed.ndpbmRates,
      savedCalculations: Array.isArray(parsed.savedCalculations)
        ? parsed.savedCalculations
        : seed.savedCalculations,
      company: parsed.company ? { ...seed.company, ...parsed.company } : seed.company,
      quotation: parsed.quotation ? { ...seed.quotation, ...parsed.quotation } : seed.quotation,
    };
  } catch {
    return createSeedState();
  }
}

export function saveWorkspaceState(state: EximWorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage quota errors
  }
}

export function estimateStorageBytes(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? '';
    return new Blob([raw]).size;
  } catch {
    return 0;
  }
}
