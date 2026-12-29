import { useCallback, useEffect, useState } from 'react';
import type {
  CompanyProfile,
  CurrencyCode,
  EximWorkspaceState,
  HsCodeEntry,
  Partner,
  QuotationDraft,
  SavedCalculation,
  Shipment,
} from '../types/exim';
import { createSeedState } from '../data/seedData';
import { loadWorkspaceState, saveWorkspaceState } from '../lib/storage';
import { getTodayIso } from '../lib/format';

export function useEximStore() {
  const [state, setState] = useState<EximWorkspaceState>(() => loadWorkspaceState());

  useEffect(() => {
    saveWorkspaceState(state);
  }, [state]);

  const upsertShipment = useCallback((shipment: Shipment) => {
    const stamped = { ...shipment, updatedAt: getTodayIso() };
    setState((prev) => {
      const exists = prev.shipments.some((s) => s.id === stamped.id);
      return {
        ...prev,
        shipments: exists
          ? prev.shipments.map((s) => (s.id === stamped.id ? stamped : s))
          : [stamped, ...prev.shipments],
      };
    });
  }, []);

  const deleteShipment = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shipments: prev.shipments.filter((s) => s.id !== id),
    }));
  }, []);

  const toggleChecklistItem = useCallback((shipmentId: string, itemId: string) => {
    setState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id !== shipmentId
          ? s
          : {
              ...s,
              updatedAt: getTodayIso(),
              checklist: s.checklist.map((item) =>
                item.id === itemId ? { ...item, checked: !item.checked } : item
              ),
            }
      ),
    }));
  }, []);

  const addChecklistItem = useCallback((shipmentId: string, label: string, required: boolean) => {
    setState((prev) => ({
      ...prev,
      shipments: prev.shipments.map((s) =>
        s.id !== shipmentId
          ? s
          : {
              ...s,
              updatedAt: getTodayIso(),
              checklist: [
                ...s.checklist,
                {
                  id: `chk-${Date.now().toString(36)}`,
                  label,
                  category: 'WAJIB',
                  required,
                  checked: false,
                },
              ],
            }
      ),
    }));
  }, []);

  const upsertPartner = useCallback((partner: Partner) => {
    setState((prev) => {
      const exists = prev.partners.some((p) => p.id === partner.id);
      return {
        ...prev,
        partners: exists
          ? prev.partners.map((p) => (p.id === partner.id ? partner : p))
          : [partner, ...prev.partners],
      };
    });
  }, []);

  const deletePartner = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      partners: prev.partners.filter((p) => p.id !== id),
    }));
  }, []);

  const upsertHsCode = useCallback((entry: HsCodeEntry) => {
    setState((prev) => {
      const exists = prev.hsCodes.some((h) => h.id === entry.id);
      return {
        ...prev,
        hsCodes: exists
          ? prev.hsCodes.map((h) => (h.id === entry.id ? entry : h))
          : [entry, ...prev.hsCodes],
      };
    });
  }, []);

  const deleteHsCode = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      hsCodes: prev.hsCodes.filter((h) => h.id !== id),
    }));
  }, []);

  const updateNdpbmRates = useCallback((rates: Record<CurrencyCode, number>) => {
    setState((prev) => ({ ...prev, ndpbmRates: rates }));
  }, []);

  const addSavedCalculation = useCallback((calc: SavedCalculation) => {
    setState((prev) => ({
      ...prev,
      savedCalculations: [calc, ...prev.savedCalculations].slice(0, 15),
    }));
  }, []);

  const deleteSavedCalculation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedCalculations: prev.savedCalculations.filter((c) => c.id !== id),
    }));
  }, []);

  const updateCompany = useCallback((company: CompanyProfile) => {
    setState((prev) => ({ ...prev, company }));
  }, []);

  const updateQuotation = useCallback((quotation: QuotationDraft) => {
    setState((prev) => ({ ...prev, quotation }));
  }, []);

  const importFullState = useCallback((next: EximWorkspaceState) => {
    setState(next);
  }, []);

  const resetToSeed = useCallback(() => {
    setState(createSeedState());
  }, []);

  return {
    state,
    upsertShipment,
    deleteShipment,
    toggleChecklistItem,
    addChecklistItem,
    upsertPartner,
    deletePartner,
    upsertHsCode,
    deleteHsCode,
    updateNdpbmRates,
    addSavedCalculation,
    deleteSavedCalculation,
    updateCompany,
    updateQuotation,
    importFullState,
    resetToSeed,
  };
}
