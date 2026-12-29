import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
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
import { auth, db, googleProvider, OperationType, type OperationTypeValue } from '../firebase';
import { generateId, getTodayIso } from '../lib/format';

export interface AuthUiState {
  user: User | null;
  authReady: boolean;
  needsBrowserFallback: boolean;
  standaloneUrl: string;
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
]);

function normalizeStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

function stripUndefinedValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedValue(item));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefinedValue(v);
      }
    });
    return out;
  }
  return value;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  return stripUndefinedValue(obj) as Record<string, unknown>;
}

function scopedId(uid: string, rawId: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  const cleanRaw = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  const prefix = `${cleanUid}-`;
  if (cleanRaw.startsWith(prefix)) {
    return cleanRaw;
  }
  return `${prefix}${cleanRaw || Date.now().toString(36)}`;
}

function extractErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
    const msg = 'message' in err ? String((err as { message?: unknown }).message) : '';
    if (code === 'permission-denied') {
      return 'Akses data ditolak (permission-denied). Silakan coba keluar lalu masuk kembali.';
    }
    if (code === 'unavailable' || code === 'network-request-failed') {
      return 'Koneksi ke server sedang bermasalah. Periksa jaringan Anda lalu coba lagi.';
    }
    if (code) {
      return `Gagal memproses data (${code}). ${msg}`.trim();
    }
    if (msg) return msg;
  }
  return String(err);
}

function logFirestoreError(error: unknown, operationType: OperationTypeValue, path: string | null): string {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return extractErrorMessage(error);
}

export function useEximStore(onNotify?: (msg: string) => void) {
  const [seedState] = useState<EximWorkspaceState>(() => createSeedState());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsBrowserFallback, setNeedsBrowserFallback] = useState(
    () => window.self !== window.top
  );

  // Authenticated Firestore state (no localStorage fallback!)
  const [projects, setProjects] = useState<Shipment[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [hsCodes, setHsCodes] = useState<HsCodeEntry[]>([]);
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>([]);
  const [ndpbmRates, setNdpbmRates] = useState<Record<CurrencyCode, number>>(seedState.ndpbmRates);
  const [company, setCompany] = useState<CompanyProfile>(seedState.company);
  const [quotation, setQuotation] = useState<QuotationDraft>(seedState.quotation);
  const [cloudLoaded, setCloudLoaded] = useState(false);

  // Redirect 127.0.0.1 to localhost per Firebase Auth redirect guard
  useEffect(() => {
    if (window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
    }
  }, []);

  useEffect(() => {
    let unsubs: Unsubscribe[] = [];
    const clearSubs = () => {
      unsubs.forEach((fn) => fn());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      clearSubs();
      setUser(currentUser);
      setAuthReady(true);
      setSyncError(null);

      if (!currentUser) {
        setProjects([]);
        setPartners([]);
        setHsCodes([]);
        setSavedCalculations([]);
        setNdpbmRates(seedState.ndpbmRates);
        setCompany(seedState.company);
        setQuotation(seedState.quotation);
        setCloudLoaded(false);
        return;
      }

      const uid = currentUser.uid;
      let loadedFlags = { projects: false, partners: false, hs: false, calcs: false, settings: false };
      const markLoaded = (k: keyof typeof loadedFlags) => {
        loadedFlags = { ...loadedFlags, [k]: true };
        if (Object.values(loadedFlags).every(Boolean)) {
          setCloudLoaded(true);
        }
      };
      const handleListenerErr = (err: unknown, op: OperationTypeValue, path: string) => {
        const message = logFirestoreError(err, op, path);
        setSyncError(`Sinkronisasi ${path} gagal: ${message}`);
        onNotify?.(message);
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'projects'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Shipment), id: d.id }));
            list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
            setProjects(list);
            setSyncError(null);
            markLoaded('projects');
          },
          (err) => handleListenerErr(err, OperationType.LIST, 'projects')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'partners'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Partner), id: d.id }));
            list.sort((a, b) => a.name.localeCompare(b.name));
            setPartners(list);
            markLoaded('partners');
          },
          (err) => handleListenerErr(err, OperationType.LIST, 'partners')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'hsCodes'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as HsCodeEntry), id: d.id }));
            list.sort((a, b) => a.code.localeCompare(b.code));
            setHsCodes(list);
            markLoaded('hs');
          },
          (err) => handleListenerErr(err, OperationType.LIST, 'hsCodes')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'calculations'), where('ownerId', '==', uid)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as SavedCalculation), id: d.id }));
            list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setSavedCalculations(list.slice(0, 15));
            markLoaded('calcs');
          },
          (err) => handleListenerErr(err, OperationType.LIST, 'calculations')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'workspaceSettings', uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as {
                ndpbmRates?: Record<CurrencyCode, number>;
                company?: CompanyProfile;
                quotation?: QuotationDraft;
              };
              if (data.ndpbmRates) setNdpbmRates({ ...seedState.ndpbmRates, ...data.ndpbmRates });
              if (data.company) setCompany({ ...seedState.company, ...data.company });
              if (data.quotation) setQuotation({ ...seedState.quotation, ...data.quotation });
            }
            markLoaded('settings');
          },
          (err) => handleListenerErr(err, OperationType.GET, `workspaceSettings/${uid}`)
        )
      );
    });

    return () => {
      clearSubs();
      unsubAuth();
    };
  }, [seedState, onNotify]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
      return null;
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setNeedsBrowserFallback(false);
      onNotify?.(`Berhasil masuk sebagai ${cred.user.displayName || cred.user.email}.`);
      return cred.user;
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (POPUP_FALLBACK_CODES.has(code)) {
        setNeedsBrowserFallback(true);
        onNotify?.('Gunakan tautan "Buka di Browser" untuk menyelesaikan login Google.');
      } else {
        onNotify?.('Gagal masuk dengan Google. Coba lagi.');
      }
      return null;
    }
  }, [onNotify]);

  const signOutUser = useCallback(async () => {
    await firebaseSignOut(auth);
    onNotify?.('Berhasil keluar dari akun.');
  }, [onNotify]);

  // Deferred sign-in helper: every mutation requires authenticated uid
  const ensureSignedIn = useCallback(async (): Promise<string | null> => {
    if (auth.currentUser) return auth.currentUser.uid;
    const signedIn = await signInWithGoogle();
    return signedIn?.uid ?? null;
  }, [signInWithGoogle]);

  const seedDemoIntoAccount = useCallback(async (): Promise<boolean> => {
    const wasAlreadySignedIn = Boolean(auth.currentUser);
    const uid = await ensureSignedIn();
    if (!uid) return false;
    if (wasAlreadySignedIn && !cloudLoaded) {
      onNotify?.('Data akun masih dimuat. Silakan coba lagi sebentar lagi.');
      return false;
    }
    try {
      const fresh = createSeedState();
      const batch = writeBatch(db);
      const existingProjectsById = new Map(projects.map((p) => [p.id, p]));
      const existingCalcsById = new Map(savedCalculations.map((c) => [c.id, c]));

      const nextProjects: Shipment[] = [];
      fresh.shipments.forEach((s) => {
        const id = scopedId(uid, s.id);
        const prev = existingProjectsById.get(id);
        const docData: Shipment = { ...s, id, ownerId: uid, createdAt: prev?.createdAt || s.createdAt };
        nextProjects.push(docData);
        batch.set(doc(db, 'projects', id), stripUndefined({ ...docData }));
      });
      fresh.partners.forEach((p) => {
        const id = scopedId(uid, p.id);
        batch.set(doc(db, 'partners', id), stripUndefined({ ...p, id, ownerId: uid }));
      });
      fresh.hsCodes.forEach((h) => {
        const id = scopedId(uid, h.id);
        batch.set(doc(db, 'hsCodes', id), stripUndefined({ ...h, id, ownerId: uid }));
      });
      fresh.savedCalculations.forEach((c) => {
        const id = scopedId(uid, c.id);
        const prev = existingCalcsById.get(id);
        batch.set(
          doc(db, 'calculations', id),
          stripUndefined({ ...c, id, ownerId: uid, createdAt: prev?.createdAt || c.createdAt })
        );
      });
      batch.set(
        doc(db, 'workspaceSettings', uid),
        stripUndefined({
          ownerId: uid,
          ndpbmRates: fresh.ndpbmRates,
          company: fresh.company,
          quotation: {
            ...fresh.quotation,
            validDays: Math.max(1, Math.min(365, Math.round(fresh.quotation.validDays || 14))),
          },
        })
      );
      await batch.commit();
      setProjects((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        nextProjects.forEach((p) => byId.set(p.id, p));
        return Array.from(byId.values()).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      });
      setSyncError(null);
      onNotify?.('Data contoh berhasil dimuat ke akun Anda.');
      return true;
    } catch (err) {
      const msg = logFirestoreError(err, OperationType.WRITE, 'batch-seed');
      setSyncError(msg);
      onNotify?.(msg);
      return false;
    }
  }, [ensureSignedIn, onNotify, cloudLoaded, projects, savedCalculations]);

  const upsertShipment = useCallback(
    async (shipment: Shipment): Promise<string | null> => {
      const uid = await ensureSignedIn();
      if (!uid) return null;
      const today = getTodayIso();
      const existing = projects.find((p) => p.id === shipment.id);
      const id = existing ? existing.id : scopedId(uid, shipment.id || generateId('shp'));
      const projectCode =
        shipment.projectCode.trim() ||
        `PRJ-${today.slice(0, 4)}-${String(projects.length + 101).padStart(3, '0')}`;
      const projectName = shipment.projectName.trim() || shipment.commodity;
      const closedAt = shipment.status === 'DONE' ? shipment.closedAt || today : '';

      const payload: Shipment = {
        ...shipment,
        id,
        ownerId: uid,
        projectCode,
        projectName,
        closedAt,
        packages: Math.min(100000000, Math.max(0, Math.round(shipment.packages || 0))),
        freeTimeDays: Math.min(3650, Math.max(0, Math.round(shipment.freeTimeDays || 0))),
        containerNo: shipment.containerNo.trim().toUpperCase(),
        createdAt: existing ? existing.createdAt || today : shipment.createdAt || today,
        updatedAt: today,
      };
      try {
        await setDoc(doc(db, 'projects', id), stripUndefined({ ...payload }));
        setProjects((prev) => {
          const rest = prev.filter((p) => p.id !== id);
          return [payload, ...rest].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        });
        setSyncError(null);
        return id;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `projects/${id}`);
        setSyncError(msg);
        onNotify?.(msg);
        return null;
      }
    },
    [ensureSignedIn, projects, onNotify]
  );

  const deleteShipment = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      if (!projects.some((p) => p.id === id)) return false;
      try {
        await deleteDoc(doc(db, 'projects', id));
        setProjects((prev) => prev.filter((p) => p.id !== id));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.DELETE, `projects/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, projects, onNotify]
  );

  const toggleChecklistItem = useCallback(
    async (shipmentId: string, itemId: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const target = projects.find((s) => s.id === shipmentId);
      if (!target) return false;
      const updatedChecklist = target.checklist.map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item
      );
      const updatedProject: Shipment = {
        ...target,
        ownerId: uid,
        checklist: updatedChecklist,
        updatedAt: getTodayIso(),
      };
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, projects, onNotify]
  );

  const addChecklistItem = useCallback(
    async (
      shipmentId: string,
      label: string,
      required: boolean,
      category: 'WAJIB' | 'KEPABEANAN' | 'SKA_FTA' | 'LARTAS' | 'LOGISTIK' = 'WAJIB'
    ): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const target = projects.find((s) => s.id === shipmentId);
      if (!target) return false;
      if (target.checklist.length >= 100) {
        onNotify?.('Batas maksimum 100 item checklist per project sudah tercapai.');
        return false;
      }
      const updatedChecklist = [
        ...target.checklist,
        { id: generateId('chk'), label, category, required, checked: false },
      ];
      const updatedProject: Shipment = {
        ...target,
        ownerId: uid,
        checklist: updatedChecklist,
        updatedAt: getTodayIso(),
      };
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, projects, onNotify]
  );

  const deleteChecklistItem = useCallback(
    async (shipmentId: string, itemId: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const target = projects.find((s) => s.id === shipmentId);
      if (!target) return false;
      const updatedChecklist = target.checklist.filter((c) => c.id !== itemId);
      const updatedProject: Shipment = {
        ...target,
        ownerId: uid,
        checklist: updatedChecklist,
        updatedAt: getTodayIso(),
      };
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, projects, onNotify]
  );

  const upsertPartner = useCallback(
    async (partner: Partner): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const existing = partners.find((p) => p.id === partner.id);
      const id = existing ? existing.id : scopedId(uid, partner.id || generateId('prt'));
      const payload: Partner = { ...partner, id, ownerId: uid };
      try {
        await setDoc(doc(db, 'partners', id), stripUndefined({ ...payload }));
        setPartners((prev) => {
          const rest = prev.filter((p) => p.id !== id);
          return [...rest, payload].sort((a, b) => a.name.localeCompare(b.name));
        });
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `partners/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, partners, onNotify]
  );

  const deletePartner = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      if (!partners.some((p) => p.id === id)) return false;
      try {
        await deleteDoc(doc(db, 'partners', id));
        setPartners((prev) => prev.filter((p) => p.id !== id));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.DELETE, `partners/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, partners, onNotify]
  );

  const upsertHsCode = useCallback(
    async (entry: HsCodeEntry): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const existing = hsCodes.find((h) => h.id === entry.id);
      const id = existing ? existing.id : scopedId(uid, entry.id || generateId('hs'));
      const payload: HsCodeEntry = { ...entry, id, ownerId: uid };
      try {
        await setDoc(doc(db, 'hsCodes', id), stripUndefined({ ...payload }));
        setHsCodes((prev) => {
          const rest = prev.filter((h) => h.id !== id);
          return [...rest, payload].sort((a, b) => a.code.localeCompare(b.code));
        });
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `hsCodes/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, hsCodes, onNotify]
  );

  const deleteHsCode = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      if (!hsCodes.some((h) => h.id === id)) {
        onNotify?.('Data referensi contoh bawaan tidak dihapus. Tambahkan HS Code kustom Anda.');
        return false;
      }
      try {
        await deleteDoc(doc(db, 'hsCodes', id));
        setHsCodes((prev) => prev.filter((h) => h.id !== id));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.DELETE, `hsCodes/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, hsCodes, onNotify]
  );

  const saveSettings = useCallback(
    async (patch: {
      ndpbmRates?: Record<CurrencyCode, number>;
      company?: CompanyProfile;
      quotation?: QuotationDraft;
    }): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const nextQuotation = patch.quotation ?? quotation;
      const merged = stripUndefined({
        ownerId: uid,
        ndpbmRates: patch.ndpbmRates ?? ndpbmRates,
        company: patch.company ?? company,
        quotation: {
          ...nextQuotation,
          validDays: Math.max(1, Math.min(365, Math.round(nextQuotation.validDays || 14))),
        },
      });
      try {
        await setDoc(doc(db, 'workspaceSettings', uid), merged);
        if (patch.ndpbmRates) setNdpbmRates(patch.ndpbmRates);
        if (patch.company) setCompany(patch.company);
        if (patch.quotation) setQuotation(patch.quotation);
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `workspaceSettings/${uid}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, ndpbmRates, company, quotation, onNotify]
  );

  const updateNdpbmRates = useCallback(
    async (rates: Record<CurrencyCode, number>) => {
      await saveSettings({ ndpbmRates: rates });
    },
    [saveSettings]
  );

  const updateCompany = useCallback(
    async (nextCompany: CompanyProfile) => {
      await saveSettings({ company: nextCompany });
    },
    [saveSettings]
  );

  const updateQuotation = useCallback(
    async (nextQuotation: QuotationDraft) => {
      await saveSettings({ quotation: nextQuotation });
    },
    [saveSettings]
  );

  const addSavedCalculation = useCallback(
    async (calc: SavedCalculation): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const existing = savedCalculations.find((c) => c.id === calc.id);
      const id = existing ? existing.id : scopedId(uid, calc.id || generateId('calc'));
      const today = getTodayIso();
      const payload: SavedCalculation = {
        ...calc,
        id,
        ownerId: uid,
        createdAt: existing ? existing.createdAt || today : calc.createdAt || today,
      };
      try {
        await setDoc(doc(db, 'calculations', id), stripUndefined({ ...payload }));
        setSavedCalculations((prev) => {
          const rest = prev.filter((c) => c.id !== id);
          return [payload, ...rest].slice(0, 15);
        });
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `calculations/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, savedCalculations, onNotify]
  );

  const deleteSavedCalculation = useCallback(
    async (id: string): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      if (!savedCalculations.some((c) => c.id === id)) return false;
      try {
        await deleteDoc(doc(db, 'calculations', id));
        setSavedCalculations((prev) => prev.filter((c) => c.id !== id));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.DELETE, `calculations/${id}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, savedCalculations, onNotify]
  );

  const importFullState = useCallback(
    async (next: EximWorkspaceState): Promise<boolean> => {
      const wasAlreadySignedIn = Boolean(auth.currentUser);
      const uid = await ensureSignedIn();
      if (!uid) return false;
      if (wasAlreadySignedIn && !cloudLoaded) {
        onNotify?.('Data akun masih dimuat. Silakan coba impor lagi sebentar lagi.');
        return false;
      }
      try {
        const batch = writeBatch(db);
        const today = getTodayIso();
        const existingProjectsById = new Map(projects.map((p) => [p.id, p]));
        const existingPartnersById = new Set(partners.map((p) => p.id));
        const existingHsById = new Set(hsCodes.map((h) => h.id));

        (next.shipments ?? []).forEach((s, idx) => {
          const raw = s.id || generateId('shp');
          const prev = existingProjectsById.get(raw);
          const id = prev ? prev.id : scopedId(uid, raw);
          const existingScoped = prev ?? existingProjectsById.get(id);
          batch.set(
            doc(db, 'projects', id),
            stripUndefined({
              ...s,
              id,
              ownerId: uid,
              projectCode: s.projectCode || `PRJ-${today.slice(0, 4)}-${String(idx + 101).padStart(3, '0')}`,
              projectName: s.projectName || s.commodity || s.importerName || 'Project',
              targetClosingDate: s.targetClosingDate ?? '',
              closedAt: s.closedAt ?? '',
              packages: Math.min(100000000, Math.max(0, Math.round(s.packages || 0))),
              freeTimeDays: Math.min(3650, Math.max(0, Math.round(s.freeTimeDays || 0))),
              createdAt: existingScoped?.createdAt || s.createdAt || today,
              updatedAt: s.updatedAt || today,
            })
          );
        });
        (next.partners ?? []).forEach((p) => {
          const raw = p.id || generateId('prt');
          const id = existingPartnersById.has(raw) ? raw : scopedId(uid, raw);
          batch.set(doc(db, 'partners', id), stripUndefined({ ...p, id, ownerId: uid }));
        });
        (next.hsCodes ?? []).forEach((h) => {
          const raw = h.id || generateId('hs');
          const id = existingHsById.has(raw) ? raw : scopedId(uid, raw);
          batch.set(doc(db, 'hsCodes', id), stripUndefined({ ...h, id, ownerId: uid }));
        });
        const nextQuotation = next.quotation ?? seedState.quotation;
        batch.set(
          doc(db, 'workspaceSettings', uid),
          stripUndefined({
            ownerId: uid,
            ndpbmRates: next.ndpbmRates ?? seedState.ndpbmRates,
            company: next.company ?? seedState.company,
            quotation: {
              ...nextQuotation,
              validDays: Math.max(1, Math.min(365, Math.round(nextQuotation.validDays || 14))),
            },
          })
        );
        await batch.commit();
        setSyncError(null);
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, 'batch-import');
        setSyncError(msg);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, seedState, cloudLoaded, onNotify, projects, partners, hsCodes]
  );

  // Logged-out visitors see read-only showcase data; logged-in users see live Firestore state
  const state: EximWorkspaceState = user
    ? {
        version: 1,
        shipments: projects,
        partners,
        hsCodes: hsCodes.length > 0 ? hsCodes : seedState.hsCodes,
        ndpbmRates,
        savedCalculations,
        company,
        quotation,
      }
    : seedState;

  const authUi: AuthUiState = {
    user,
    authReady,
    needsBrowserFallback,
    standaloneUrl: normalizeStandaloneUrl(),
  };

  return {
    state,
    authUi,
    cloudLoaded,
    syncError,
    isEmptyAccount: !!user && cloudLoaded && projects.length === 0,
    signInWithGoogle,
    signOutUser,
    seedDemoIntoAccount,
    upsertShipment,
    deleteShipment,
    toggleChecklistItem,
    addChecklistItem,
    deleteChecklistItem,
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
    resetToSeed: seedDemoIntoAccount,
  };
}
