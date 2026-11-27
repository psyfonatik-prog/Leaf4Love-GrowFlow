import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createDefaultState,
  mergeInkbirdPoints,
  normalizeStoredInkbirdPoints,
} from '../data/growData';
import type { AppState, CloudConfig, GrowLogEntry, InkbirdPoint } from '../types';

const STORAGE_KEY = 'growflow_pro_state_v1';
const CLOUD_CONFIG_KEY = 'growflow_cloud_config_v1';

function normalizeStoredLogs(rawLogs: unknown): GrowLogEntry[] {
  if (!Array.isArray(rawLogs)) return [];
  return rawLogs
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((l, idx) => ({
      id: typeof l.id === 'string' && l.id ? l.id : `log-imported-${idx}`,
      plantId: typeof l.plantId === 'string' ? l.plantId : '',
      datetime: typeof l.datetime === 'string' ? l.datetime : '',
      action: typeof l.action === 'string' ? l.action : 'Log',
      stage: (typeof l.stage === 'string' ? l.stage : 'veg') as GrowLogEntry['stage'],
      liters: typeof l.liters === 'number' && !Number.isNaN(l.liters) ? l.liters : 0,
      waterSource: (typeof l.waterSource === 'string'
        ? l.waterSource
        : 'nordborg') as GrowLogEntry['waterSource'],
      roPct: typeof l.roPct === 'number' && !Number.isNaN(l.roPct) ? l.roPct : 65.5,
      epsomMl: typeof l.epsomMl === 'number' && !Number.isNaN(l.epsomMl) ? l.epsomMl : 0,
      nutrients: Array.isArray(l.nutrients) ? l.nutrients : [],
      ph: l.ph != null ? String(l.ph) : '',
      ec: l.ec != null ? String(l.ec) : '',
      waterTemp: l.waterTemp != null ? String(l.waterTemp) : '',
      temp: l.temp != null ? String(l.temp) : '',
      rh: l.rh != null ? String(l.rh) : '',
      photo: typeof l.photo === 'string' ? l.photo : null,
      notes: typeof l.notes === 'string' ? l.notes : '',
    }));
}

function readInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const fallback = createDefaultState();
    return {
      rooms: Array.isArray(parsed.rooms) && parsed.rooms.length > 0 ? parsed.rooms : fallback.rooms,
      plants: Array.isArray(parsed.plants) ? parsed.plants : fallback.plants,
      logs: normalizeStoredLogs(parsed.logs),
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      dailyVisualChecks:
        parsed.dailyVisualChecks && typeof parsed.dailyVisualChecks === 'object'
          ? parsed.dailyVisualChecks
          : {},
      inkbirdPoints: normalizeStoredInkbirdPoints(parsed.inkbirdPoints),
    };
  } catch {
    return createDefaultState();
  }
}

function readCloudConfig(): CloudConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (!raw) return { url: '', key: '', autoSync: false };
    const parsed = JSON.parse(raw) as Partial<CloudConfig>;
    return {
      url: typeof parsed.url === 'string' ? parsed.url : '',
      key: typeof parsed.key === 'string' ? parsed.key : '',
      autoSync: Boolean(parsed.autoSync),
    };
  } catch {
    return { url: '', key: '', autoSync: false };
  }
}

export function normalizeWorkerUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function useGrowStore() {
  const [state, setState] = useState<AppState>(readInitialState);
  const [cloudConfig, setCloudConfigState] = useState<CloudConfig>(readCloudConfig);
  const [syncStatus, setSyncStatus] = useState<{ connected: boolean; label: string }>({
    connected: false,
    label: 'Lokal',
  });
  const [syncMessage, setSyncMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const autoPushTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const persistLocal = useCallback((next: AppState) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota fallback: strip oldest photos if localStorage is full on mobile
      try {
        const trimmedLogs = next.logs.map((l, idx) => (idx > 8 ? { ...l, photo: null } : l));
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, logs: trimmedLogs }));
      } catch {
        // Ignore silent quota error
      }
    }
  }, []);

  const pushToCloud = useCallback(
    async (manual = false, stateOverride?: AppState, configOverride?: CloudConfig) => {
      const cfg = configOverride ?? cloudConfig;
      const targetState = stateOverride ?? state;
      const url = normalizeWorkerUrl(cfg.url);
      if (!url || !cfg.key.trim()) {
        if (manual) showToast('Udfyld Worker URL og Sync-nøgle først.');
        return false;
      }

      try {
        const payload = JSON.stringify({ ...targetState, updatedAt: Date.now() });
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Sync-Key': cfg.key.trim(),
          },
          body: payload,
        });
        if (res.ok) {
          setSyncStatus({ connected: true, label: 'Synced' });
          if (manual) {
            const kb = Math.max(1, Math.round(payload.length / 1024));
            setSyncMessage({
              text: `Gemt i Cloudflare KV (${kb} KB) · ${targetState.plants.length} planter, ${targetState.logs.length} logs, ${targetState.inkbirdPoints.length} Inkbird-målinger.`,
              isError: false,
            });
            showToast('Synkroniseret til Cloudflare KV');
          }
          return true;
        }
        const errText = await res.text();
        if (manual) {
          setSyncMessage({
            text: `Fejl ved upload (HTTP ${res.status}): ${errText.slice(0, 140)}`,
            isError: true,
          });
          showToast('Kunne ikke gemme til Cloudflare');
        }
        return false;
      } catch {
        if (manual) {
          setSyncMessage({
            text: 'Netværksfejl ved forbindelse til Cloudflare Worker. Tjek URL og CORS.',
            isError: true,
          });
          showToast('Netværksfejl mod Cloudflare');
        }
        return false;
      }
    },
    [cloudConfig, state, showToast]
  );

  const updateState = useCallback(
    (updater: (prev: AppState) => AppState, skipAutoPush = false) => {
      setState((prev) => {
        const next = updater(prev);
        persistLocal(next);
        if (!skipAutoPush && cloudConfig.autoSync && cloudConfig.url && cloudConfig.key) {
          if (autoPushTimer.current) window.clearTimeout(autoPushTimer.current);
          autoPushTimer.current = window.setTimeout(() => {
            void pushToCloud(false, next, cloudConfig);
          }, 1800);
        }
        return next;
      });
    },
    [persistLocal, cloudConfig, pushToCloud]
  );

  const saveCloudConfig = useCallback(
    (nextCfg: CloudConfig) => {
      setCloudConfigState(nextCfg);
      try {
        localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(nextCfg));
      } catch {
        // Ignore
      }
      showToast('Cloud-indstillinger gemt');
    },
    [showToast]
  );

  const pullFromCloud = useCallback(
    async (manual = true, configOverride?: CloudConfig) => {
      const cfg = configOverride ?? cloudConfig;
      const url = normalizeWorkerUrl(cfg.url);
      if (!url || !cfg.key.trim()) {
        if (manual) showToast('Udfyld Worker URL og Sync-nøgle først.');
        return false;
      }
      try {
        const res = await fetch(url, {
          method: 'GET',
          headers: { 'X-Sync-Key': cfg.key.trim() },
        });
        if (!res.ok) {
          if (manual) {
            setSyncMessage({ text: `Kunne ikke hente data (HTTP ${res.status}).`, isError: true });
            showToast('Fejl ved hentning fra Cloudflare');
          }
          return false;
        }
        const data = (await res.json()) as Partial<AppState>;
        if (!data || (!Array.isArray(data.plants) && !Array.isArray(data.logs))) {
          if (manual) {
            setSyncMessage({
              text: 'Forbindelse OK, men ingen gemte data fundet på denne Sync-nøgle endnu.',
              isError: false,
            });
          }
          setSyncStatus({ connected: true, label: 'Klar' });
          return true;
        }
        updateState(
          (prev) => ({
            rooms: Array.isArray(data.rooms) && data.rooms.length ? data.rooms : prev.rooms,
            plants: Array.isArray(data.plants) ? data.plants : prev.plants,
            logs: Array.isArray(data.logs) ? normalizeStoredLogs(data.logs) : prev.logs,
            tasks: Array.isArray(data.tasks) ? data.tasks : prev.tasks,
            dailyVisualChecks:
              data.dailyVisualChecks && typeof data.dailyVisualChecks === 'object'
                ? data.dailyVisualChecks
                : prev.dailyVisualChecks,
            inkbirdPoints: Array.isArray(data.inkbirdPoints)
              ? normalizeStoredInkbirdPoints(data.inkbirdPoints)
              : prev.inkbirdPoints,
          }),
          true
        );
        setSyncStatus({ connected: true, label: 'Synced' });
        if (manual) {
          setSyncMessage({
            text: `Hentet fra Cloudflare KV · ${data.plants?.length ?? 0} planter og ${data.logs?.length ?? 0} logs.`,
            isError: false,
          });
          showToast('Data hentet fra Cloudflare KV');
        }
        return true;
      } catch {
        if (manual) {
          setSyncMessage({
            text: 'Netværksfejl ved hentning fra Cloudflare Worker.',
            isError: true,
          });
          showToast('Kunne ikke forbinde til Cloudflare');
        }
        return false;
      }
    },
    [cloudConfig, updateState, showToast]
  );

  const importBackupJson = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppState>;
        if (!parsed || typeof parsed !== 'object') throw new Error('Ugyldigt format');
        updateState((prev) => ({
          rooms: Array.isArray(parsed.rooms) && parsed.rooms.length ? parsed.rooms : prev.rooms,
          plants: Array.isArray(parsed.plants) ? parsed.plants : prev.plants,
          logs: Array.isArray(parsed.logs) ? normalizeStoredLogs(parsed.logs) : prev.logs,
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : prev.tasks,
          dailyVisualChecks:
            parsed.dailyVisualChecks && typeof parsed.dailyVisualChecks === 'object'
              ? parsed.dailyVisualChecks
              : prev.dailyVisualChecks,
          inkbirdPoints: Array.isArray(parsed.inkbirdPoints)
            ? normalizeStoredInkbirdPoints(parsed.inkbirdPoints)
            : prev.inkbirdPoints,
        }));
        showToast('Backup importeret');
        return true;
      } catch {
        showToast('Ugyldig JSON backup-fil');
        return false;
      }
    },
    [updateState, showToast]
  );

  const addInkbirdPoints = useCallback(
    (incoming: InkbirdPoint[]) => {
      updateState((prev) => ({
        ...prev,
        inkbirdPoints: mergeInkbirdPoints(prev.inkbirdPoints, incoming),
      }));
    },
    [updateState]
  );

  useEffect(() => {
    if (cloudConfig.url && cloudConfig.key) {
      setSyncStatus({ connected: true, label: 'Cloud klar' });
    }
  }, [cloudConfig.url, cloudConfig.key]);

  return {
    state,
    updateState,
    cloudConfig,
    saveCloudConfig,
    syncStatus,
    syncMessage,
    pushToCloud,
    pullFromCloud,
    importBackupJson,
    addInkbirdPoints,
    toast,
    showToast,
  };
}
