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
  CurrencyCode,
  EximWorkspaceState,
  HsCodeEntry,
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

export interface ShipmentWriteResult {
  id: string | null;
  error?: string;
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

function clampNum(value: number | undefined, minVal: number, maxVal: number): number {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.min(maxVal, Math.max(minVal, safe));
}

function clampInt(value: number | undefined, minVal: number, maxVal: number): number {
  return Math.round(clampNum(value, minVal, maxVal));
}

function safeIsoDate(value: string | undefined, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return fallback;
}

function sanitizeProjectPayload(
  shipment: Shipment,
  id: string,
  ownerId: string,
  projectCode: string,
  projectName: string,
  createdAt: string,
  updatedAt: string
): Shipment {
  const closedAt = shipment.status === 'DONE' ? safeIsoDate(shipment.closedAt, updatedAt) : '';
  return {
    ...shipment,
    id,
    ownerId,
    projectCode: projectCode.slice(0, 40),
    projectName: projectName.slice(0, 200),
    importerName: shipment.importerName.trim().slice(0, 200),
    targetClosingDate: safeIsoDate(shipment.targetClosingDate, ''),
    closedAt,
    noAju: (shipment.noAju ?? '').trim().slice(0, 64),
    nopen: (shipment.nopen ?? '').trim().slice(0, 40),
    nopenDate: safeIsoDate(shipment.nopenDate, ''),
    blAwb: (shipment.blAwb ?? '').trim().slice(0, 80),
    blDate: safeIsoDate(shipment.blDate, ''),
    containerNo: (shipment.containerNo ?? '').trim().toUpperCase().slice(0, 40),
    vesselFlight: (shipment.vesselFlight ?? '').trim().slice(0, 120),
    counterpartyName: (shipment.counterpartyName ?? '').trim().slice(0, 200),
    country: (shipment.country ?? '').trim().slice(0, 80),
    pol: (shipment.pol ?? '').trim().slice(0, 120),
    pod: (shipment.pod ?? '').trim().slice(0, 120),
    commodity: (shipment.commodity ?? '').trim().slice(0, 300),
    hsCode: (shipment.hsCode ?? '').trim().slice(0, 30),
    packages: clampInt(shipment.packages, 0, 100000000),
    grossWeightKg: clampNum(shipment.grossWeightKg, 0, 1000000000),
    cbm: clampNum(shipment.cbm, 0, 10000000),
    cifValue: clampNum(shipment.cifValue, 0, 1000000000000),
    estimatedDutyIdr: clampNum(shipment.estimatedDutyIdr, 0, 100000000000000),
    billingCode: (shipment.billingCode ?? '').trim().slice(0, 40),
    billingPaid: Boolean(shipment.billingPaid),
    eta: safeIsoDate(shipment.eta, ''),
    dischargeDate: safeIsoDate(shipment.dischargeDate, ''),
    freeTimeDays: clampInt(shipment.freeTimeDays, 0, 3650),
    sppbNpeDate: safeIsoDate(shipment.sppbNpeDate, ''),
    pic: (shipment.pic ?? '').trim().slice(0, 100),
    notes: (shipment.notes ?? '').trim().slice(0, 2000),
    checklist: Array.isArray(shipment.checklist) ? shipment.checklist.slice(0, 100) : [],
    createdAt: safeIsoDate(createdAt, updatedAt),
    updatedAt: safeIsoDate(updatedAt, getTodayIso()),
  };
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
      return 'Akses data ditolak (permission-denied). Silakan keluar lalu masuk kembali, atau pastikan aturan database sudah diperbarui.';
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

function sortProjects(list: Shipment[]): Shipment[] {
  return [...list].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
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
  const [hsCodes, setHsCodes] = useState<HsCodeEntry[]>([]);
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>([]);
  const [ndpbmRates, setNdpbmRates] = useState<Record<CurrencyCode, number>>(seedState.ndpbmRates);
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
        setHsCodes([]);
        setSavedCalculations([]);
        setNdpbmRates(seedState.ndpbmRates);
        setCloudLoaded(false);
        return;
      }

      const uid = currentUser.uid;
      let loadedFlags = { projects: false, hs: false, calcs: false, settings: false };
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
            const list = sortProjects(snap.docs.map((d) => ({ ...(d.data() as Shipment), id: d.id })));
            setProjects(list);
            setSyncError((prev) => (prev?.startsWith('Sinkronisasi projects gagal:') ? null : prev));
            markLoaded('projects');
          },
          (err) => handleListenerErr(err, OperationType.LIST, 'projects')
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
              };
              if (data.ndpbmRates) setNdpbmRates({ ...seedState.ndpbmRates, ...data.ndpbmRates });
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
        onNotify?.('Gunakan tautan "Open in Browser to Sign In" untuk menyelesaikan login Google.');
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
      const nextHsCodes: HsCodeEntry[] = [];
      const nextCalcs: SavedCalculation[] = [];

      fresh.shipments.forEach((s) => {
        const id = scopedId(uid, s.id);
        const prev = existingProjectsById.get(id);
        const docData = sanitizeProjectPayload(
          s,
          id,
          uid,
          s.projectCode,
          s.projectName,
          prev?.createdAt || s.createdAt,
          s.updatedAt
        );
        nextProjects.push(docData);
        batch.set(doc(db, 'projects', id), stripUndefined({ ...docData }));
      });
      fresh.hsCodes.forEach((h) => {
        const id = scopedId(uid, h.id);
        const docData: HsCodeEntry = { ...h, id, ownerId: uid };
        nextHsCodes.push(docData);
        batch.set(doc(db, 'hsCodes', id), stripUndefined({ ...docData }));
      });
      fresh.savedCalculations.forEach((c) => {
        const id = scopedId(uid, c.id);
        const prev = existingCalcsById.get(id);
        const docData: SavedCalculation = { ...c, id, ownerId: uid, createdAt: prev?.createdAt || c.createdAt };
        nextCalcs.push(docData);
        batch.set(doc(db, 'calculations', id), stripUndefined({ ...docData }));
      });
      batch.set(
        doc(db, 'workspaceSettings', uid),
        stripUndefined({
          ownerId: uid,
          ndpbmRates: fresh.ndpbmRates,
        }),
        { merge: true }
      );
      await batch.commit();
      setProjects((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        nextProjects.forEach((p) => byId.set(p.id, p));
        return sortProjects(Array.from(byId.values()));
      });
      setHsCodes((prev) => {
        const byId = new Map(prev.map((h) => [h.id, h]));
        nextHsCodes.forEach((h) => byId.set(h.id, h));
        return Array.from(byId.values()).sort((a, b) => a.code.localeCompare(b.code));
      });
      setSavedCalculations((prev) => {
        const byId = new Map(prev.map((c) => [c.id, c]));
        nextCalcs.forEach((c) => byId.set(c.id, c));
        return Array.from(byId.values())
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
          .slice(0, 15);
      });
      setNdpbmRates(fresh.ndpbmRates);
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
    async (shipment: Shipment): Promise<ShipmentWriteResult> => {
      const uid = await ensureSignedIn();
      if (!uid) {
        return { id: null, error: 'Silakan masuk dengan akun Google untuk menyimpan project.' };
      }
      const today = getTodayIso();
      const existing = projects.find((p) => p.id === shipment.id);
      const id = existing ? existing.id : scopedId(uid, shipment.id || generateId('shp'));
      const projectCode =
        shipment.projectCode.trim() ||
        `PRJ-${today.slice(0, 4)}-${String(projects.length + 101).padStart(3, '0')}`;
      const projectName = shipment.projectName.trim() || shipment.commodity.trim();

      if (!projectName || !shipment.importerName.trim()) {
        return { id: null, error: 'Nama Project dan Importir / Klien wajib diisi.' };
      }

      const payload = sanitizeProjectPayload(
        shipment,
        id,
        uid,
        projectCode,
        projectName,
        existing ? existing.createdAt || today : shipment.createdAt || today,
        today
      );
      try {
        await setDoc(doc(db, 'projects', id), stripUndefined({ ...payload }));
        setProjects((prev) => sortProjects([payload, ...prev.filter((p) => p.id !== id)]));
        setSyncError(null);
        return { id };
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `projects/${id}`);
        setSyncError(msg);
        onNotify?.(msg);
        return { id: null, error: msg };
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
        setSyncError(msg);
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
      const updatedProject = sanitizeProjectPayload(
        { ...target, checklist: updatedChecklist },
        shipmentId,
        uid,
        target.projectCode,
        target.projectName || target.commodity,
        target.createdAt,
        getTodayIso()
      );
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        setSyncError(msg);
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
        { id: generateId('chk'), label: label.trim(), category, required, checked: false },
      ];
      const updatedProject = sanitizeProjectPayload(
        { ...target, checklist: updatedChecklist },
        shipmentId,
        uid,
        target.projectCode,
        target.projectName || target.commodity,
        target.createdAt,
        getTodayIso()
      );
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        setSyncError(msg);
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
      const updatedProject = sanitizeProjectPayload(
        { ...target, checklist: updatedChecklist },
        shipmentId,
        uid,
        target.projectCode,
        target.projectName || target.commodity,
        target.createdAt,
        getTodayIso()
      );
      try {
        await setDoc(doc(db, 'projects', shipmentId), stripUndefined({ ...updatedProject }));
        setProjects((prev) => prev.map((p) => (p.id === shipmentId ? updatedProject : p)));
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.UPDATE, `projects/${shipmentId}`);
        setSyncError(msg);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, projects, onNotify]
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

  const updateNdpbmRates = useCallback(
    async (rates: Record<CurrencyCode, number>): Promise<boolean> => {
      const uid = await ensureSignedIn();
      if (!uid) return false;
      const sanitizedRates: Record<CurrencyCode, number> = {
        USD: clampNum(rates.USD, 0, 10000000),
        EUR: clampNum(rates.EUR, 0, 10000000),
        CNY: clampNum(rates.CNY, 0, 10000000),
        JPY: clampNum(rates.JPY, 0, 10000000),
        SGD: clampNum(rates.SGD, 0, 10000000),
        KRW: clampNum(rates.KRW, 0, 10000000),
        IDR: clampNum(rates.IDR ?? 1, 0, 10000000),
      };
      try {
        await setDoc(
          doc(db, 'workspaceSettings', uid),
          stripUndefined({ ownerId: uid, ndpbmRates: sanitizedRates }),
          { merge: true }
        );
        setNdpbmRates(sanitizedRates);
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, `workspaceSettings/${uid}`);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, onNotify]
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
        createdAt: existing ? existing.createdAt || today : safeIsoDate(calc.createdAt, today),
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
        const existingHsById = new Set(hsCodes.map((h) => h.id));

        const nextProjects: Shipment[] = [];
        const nextHsCodes: HsCodeEntry[] = [];

        (next.shipments ?? []).forEach((s, idx) => {
          const raw = s.id || generateId('shp');
          const prev = existingProjectsById.get(raw);
          const id = prev ? prev.id : scopedId(uid, raw);
          const existingScoped = prev ?? existingProjectsById.get(id);
          const docData = sanitizeProjectPayload(
            s,
            id,
            uid,
            s.projectCode || `PRJ-${today.slice(0, 4)}-${String(idx + 101).padStart(3, '0')}`,
            s.projectName || s.commodity || s.importerName || 'Project',
            existingScoped?.createdAt || s.createdAt || today,
            s.updatedAt || today
          );
          nextProjects.push(docData);
          batch.set(doc(db, 'projects', id), stripUndefined({ ...docData }));
        });
        (next.hsCodes ?? []).forEach((h) => {
          const raw = h.id || generateId('hs');
          const id = existingHsById.has(raw) ? raw : scopedId(uid, raw);
          const docData: HsCodeEntry = { ...h, id, ownerId: uid };
          nextHsCodes.push(docData);
          batch.set(doc(db, 'hsCodes', id), stripUndefined({ ...docData }));
        });
        const nextRates = next.ndpbmRates ?? seedState.ndpbmRates;
        batch.set(
          doc(db, 'workspaceSettings', uid),
          stripUndefined({
            ownerId: uid,
            ndpbmRates: nextRates,
          }),
          { merge: true }
        );
        await batch.commit();
        if (nextProjects.length > 0) {
          setProjects((prev) => {
            const byId = new Map(prev.map((p) => [p.id, p]));
            nextProjects.forEach((p) => byId.set(p.id, p));
            return sortProjects(Array.from(byId.values()));
          });
        }
        if (nextHsCodes.length > 0) {
          setHsCodes((prev) => {
            const byId = new Map(prev.map((h) => [h.id, h]));
            nextHsCodes.forEach((h) => byId.set(h.id, h));
            return Array.from(byId.values()).sort((a, b) => a.code.localeCompare(b.code));
          });
        }
        if (next.ndpbmRates) {
          setNdpbmRates({ ...seedState.ndpbmRates, ...next.ndpbmRates });
        }
        setSyncError(null);
        return true;
      } catch (err) {
        const msg = logFirestoreError(err, OperationType.WRITE, 'batch-import');
        setSyncError(msg);
        onNotify?.(msg);
        return false;
      }
    },
    [ensureSignedIn, seedState, cloudLoaded, onNotify, projects, hsCodes]
  );

  // Logged-out visitors see read-only showcase data; logged-in users see live Firestore state
  const state: EximWorkspaceState = user
    ? {
        version: 1,
        shipments: projects,
        hsCodes: hsCodes.length > 0 ? hsCodes : seedState.hsCodes,
        ndpbmRates,
        savedCalculations,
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
    upsertHsCode,
    deleteHsCode,
    updateNdpbmRates,
    addSavedCalculation,
    deleteSavedCalculation,
    importFullState,
    resetToSeed: seedDemoIntoAccount,
  };
}
