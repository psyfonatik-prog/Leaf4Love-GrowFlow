import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Plus,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { CLOUDFLARE_WORKER_CODE, getTodayKey } from '../data/growData';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { AppState, CalendarTask, CloudConfig, MoreSubTab } from '../types';
import { PWAInstallButton } from './PWAInstallPrompt';

interface MoreViewProps {
  state: AppState;
  subTab: MoreSubTab;
  onSubTabChange: (t: MoreSubTab) => void;
  onAddTasks: (tasks: CalendarTask[]) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  cloudConfig: CloudConfig;
  onSaveCloudConfig: (cfg: CloudConfig) => void;
  onPushCloud: () => void;
  onPullCloud: () => void;
  syncMessage: { text: string; isError: boolean } | null;
  onImportJson: (text: string) => void;
  onToast: (msg: string) => void;
}

const MONTH_NAMES_DA = [
  'Januar',
  'Februar',
  'Marts',
  'April',
  'Maj',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'December',
];

const WEEKDAYS_DA = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];

export const MoreView: React.FC<MoreViewProps> = ({
  state,
  subTab,
  onSubTabChange,
  onAddTasks,
  onToggleTask,
  onDeleteTask,
  cloudConfig,
  onSaveCloudConfig,
  onPushCloud,
  onPullCloud,
  syncMessage,
  onImportJson,
  onToast,
}) => {
  const today = getTodayKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPlantId, setTaskPlantId] = useState<string>('');

  // Cloud form draft
  const [workerUrl, setWorkerUrl] = useState(cloudConfig.url);
  const [syncKey, setSyncKey] = useState(cloudConfig.key);
  const [autoSync, setAutoSync] = useState(cloudConfig.autoSync);

  // Android TWA / Capacitor packaging state
  const [androidPackageId, setAndroidPackageId] = useState('dk.leaf4love.growflow');
  const [sha256Fingerprint, setSha256Fingerprint] = useState('');
  const { isInstalled } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://leafe4love-growlog.pages.dev';

  // Calendar grid computation (Monday-first Danish week)
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ dateKey: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const m = String(viewMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      cells.push({ dateKey: `${viewYear}-${m}-${dayStr}`, day: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, CalendarTask[]>();
    for (const t of state.tasks) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return map;
  }, [state.tasks]);

  const selectedDateTasks = useMemo(
    () => state.tasks.filter((t) => t.date === selectedDate),
    [state.tasks, selectedDate]
  );

  const upcomingTasks = useMemo(
    () =>
      [...state.tasks]
        .filter((t) => !t.done)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 12),
    [state.tasks]
  );

  const changeMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    if (taskPlantId === '__ALL__' && state.plants.length > 0) {
      const now = Date.now();
      onAddTasks(
        state.plants.map((p, idx) => ({
          id: `task-${now}-${idx}`,
          date: selectedDate,
          title: taskTitle.trim(),
          plantId: p.id,
          done: false,
        }))
      );
    } else {
      onAddTasks([
        {
          id: `task-${Date.now()}`,
          date: selectedDate,
          title: taskTitle.trim(),
          plantId: taskPlantId,
          done: false,
        },
      ]);
    }
    setTaskTitle('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leaf4love-growflow-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('JSON backup downloadet');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJson(text);
    e.target.value = '';
  };

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(msg);
    } catch {
      onToast('Kunne ikke kopiere automatisk');
    }
  };

  const capacitorConfigJson = useMemo(
    () =>
      JSON.stringify(
        {
          appId: androidPackageId || 'dk.leaf4love.growflow',
          appName: 'Leaf4love GrowFlow',
          webDir: 'dist',
          server: {
            url: currentOrigin,
            cleartext: false,
          },
          android: {
            backgroundColor: '#081410',
            allowMixedContent: false,
          },
        },
        null,
        2
      ),
    [androidPackageId, currentOrigin]
  );

  const assetLinksJson = useMemo(
    () =>
      JSON.stringify(
        [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: {
              namespace: 'android_app',
              package_name: androidPackageId || 'dk.leaf4love.growflow',
              sha256_cert_fingerprints: [
                sha256Fingerprint.trim() ||
                  '00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00',
              ],
            },
          },
        ],
        null,
        2
      ),
    [androidPackageId, sha256Fingerprint]
  );

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloadede ${filename}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Kalender, Cloud & Android App</h2>
          <p className="text-xs text-[#8da399]">
            Planlæg opgaver, synkronisér til Cloudflare KV eller installér som Android-app
          </p>
        </div>

        <div className="grid grid-cols-3 p-1 rounded-xl bg-[#101916] border border-white/[0.08] shrink-0">
          {(
            [
              { id: 'calendar', label: 'Kalender' },
              { id: 'sync', label: 'Cloud & Backup' },
              { id: 'android', label: 'Android App' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSubTabChange(item.id)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                subTab === item.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-[#9fb3aa] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB 1: CALENDAR */}
      {subTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calendar Grid */}
          <div className="lg:col-span-6 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Forrige måned"
                onClick={() => changeMonth(-1)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#9fb3aa] hover:text-white hover:bg-white/5"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="text-center">
                <h3 className="text-base font-bold text-white">
                  {MONTH_NAMES_DA[viewMonth]} {viewYear}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setViewYear(now.getFullYear());
                    setViewMonth(now.getMonth());
                    setSelectedDate(today);
                  }}
                  className="text-xs text-emerald-400 hover:underline"
                >
                  Gå til i dag
                </button>
              </div>
              <button
                type="button"
                aria-label="Næste måned"
                onClick={() => changeMonth(1)}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#9fb3aa] hover:text-white hover:bg-white/5"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#8da399]">
              {WEEKDAYS_DA.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey) return <div key={idx} />;
                const dayTasks = tasksByDate.get(cell.dateKey) ?? [];
                const isSelected = cell.dateKey === selectedDate;
                const isToday = cell.dateKey === today;
                const hasPending = dayTasks.some((t) => !t.done);

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateKey!)}
                    className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center text-xs font-mono-num transition-colors ${
                      isSelected
                        ? 'bg-emerald-600 text-white font-bold'
                        : isToday
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                          : 'bg-[#0a120f] text-[#c7d6cf] hover:bg-white/5'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {dayTasks.length > 0 && (
                      <span
                        className={`text-[10px] leading-none mt-0.5 ${
                          isSelected
                            ? 'text-emerald-100'
                            : hasPending
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }`}
                      >
                        {dayTasks.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tasks Panel */}
          <div className="lg:col-span-6 space-y-4">
            <form
              onSubmit={handleAddTask}
              className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-white">
                Ny opgave d. <span className="font-mono-num text-emerald-300">{selectedDate}</span>
              </h3>
              <input
                required
                placeholder="F.eks. Skift DWC-reservoir, mål runoff pH, defoliation..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white placeholder:text-[#5c7268]"
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  aria-label="Vælg plante til opgave"
                  value={taskPlantId}
                  onChange={(e) => setTaskPlantId(e.target.value)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
                >
                  <option value="">Generel opgave</option>
                  {state.plants.length > 1 && (
                    <option value="__ALL__">Alle planter ({state.plants.length})</option>
                  )}
                  {state.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tilføj</span>
                </button>
              </div>
            </form>

            {/* Selected Date Tasks */}
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Opgaver d. {selectedDate} ({selectedDateTasks.length})
              </h3>
              {selectedDateTasks.length === 0 ? (
                <p className="text-xs text-[#8da399]">Ingen planlagte opgaver på denne dato.</p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {selectedDateTasks.map((task) => {
                    const plant = state.plants.find((p) => p.id === task.plantId);
                    return (
                      <div key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onToggleTask(task.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                        >
                          <div
                            className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                              task.done
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : 'border-white/20 bg-[#0a120f]'
                            }`}
                          >
                            {task.done && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div className="min-w-0">
                            <div
                              className={`text-sm font-medium ${
                                task.done ? 'line-through text-[#6d857a]' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </div>
                            {plant && <div className="text-xs text-emerald-400">{plant.name}</div>}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label="Slet opgave"
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#6d857a] hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {upcomingTasks.length > 0 && (
              <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-white">Kommende åbne opgaver</h3>
                <div className="space-y-2">
                  {upcomingTasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedDate(t.date)}
                      className="w-full text-left flex items-center justify-between gap-3 py-1.5 text-xs hover:text-emerald-300 transition-colors"
                    >
                      <span className="text-[#d2dfd9] truncate">{t.title}</span>
                      <span className="font-mono-num text-[#8da399] shrink-0">{t.date}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CLOUD & BACKUP */}
      {subTab === 'sync' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cloudflare KV Sync */}
          <div className="lg:col-span-7 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-white">Cloudflare Worker KV Sync</h3>
                <p className="text-xs text-[#8da399]">
                  100% kompatibel med din eksisterende Leaf4love GrowFlow Worker (GROWLOG_KV)
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="cf-url" className="text-xs font-medium text-[#9fb3aa]">
                  Cloudflare Worker URL
                </label>
                <input
                  id="cf-url"
                  type="url"
                  placeholder="https://growlog-sync.ditnavn.workers.dev"
                  value={workerUrl}
                  onChange={(e) => setWorkerUrl(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cf-key" className="text-xs font-medium text-[#9fb3aa]">
                  Sync-nøgle (X-Sync-Key)
                </label>
                <input
                  id="cf-key"
                  type="password"
                  placeholder="Din personlige sync-nøgle"
                  value={syncKey}
                  onChange={(e) => setSyncKey(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num"
                />
              </div>
              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[#c7d6cf]">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="w-5 h-5 accent-emerald-500 rounded"
                />
                <span>Automatisk push ved ændringer</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onSaveCloudConfig({ url: workerUrl, key: syncKey, autoSync })}
                className="touch-press min-h-[44px] px-4 rounded-xl bg-[#0a120f] border border-white/15 text-sm font-medium text-white hover:border-emerald-500/40"
              >
                Gem opsætning
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveCloudConfig({ url: workerUrl, key: syncKey, autoSync });
                  onPushCloud();
                }}
                className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
              >
                Upload til Cloud
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveCloudConfig({ url: workerUrl, key: syncKey, autoSync });
                  onPullCloud();
                }}
                className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-sm font-semibold"
              >
                Hent fra Cloud
              </button>
            </div>

            {syncMessage && (
              <div
                className={`rounded-xl p-3 text-xs leading-relaxed border ${
                  syncMessage.isError
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {syncMessage.text}
              </div>
            )}
          </div>

          {/* Local JSON Backup & Worker Template */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <h3 className="text-base font-bold text-white">Lokal JSON Backup</h3>
              <p className="text-xs text-[#8da399] leading-relaxed">
                Eksportér eller importér en fuld sikkerhedskopi fra din oprindelige GrowFlow
                hjemmeside eller flyt data direkte til en ny Android-enhed.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Eksportér JSON</span>
                </button>
                <label className="touch-press min-h-[44px] px-4 rounded-xl bg-[#0a120f] border border-white/15 text-xs sm:text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>Importér JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Cloudflare Worker Kode</h3>
                <button
                  type="button"
                  onClick={() => copyText(CLOUDFLARE_WORKER_CODE, 'Worker-kode kopieret')}
                  className="min-h-[36px] px-3 rounded-lg bg-[#0a120f] border border-white/10 text-xs text-emerald-300 inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Kopiér</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono-num text-[#9fb3aa] bg-[#0a120f] rounded-xl p-3 overflow-x-auto max-h-48 border border-white/[0.06]">
                {CLOUDFLARE_WORKER_CODE}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ANDROID APP HUB */}
      {subTab === 'android' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Direct Android PWA Install */}
          <div className="lg:col-span-5 rounded-2xl bg-[#101916] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.png"
                alt="Leaf4love GrowFlow Android ikon"
                className="w-16 h-16 rounded-full object-contain shrink-0"
              />
              <div>
                <h3 className="text-base font-bold text-white">Leaf4love GrowFlow til Android</h3>
                <p className="text-xs text-[#8da399]">
                  {isInstalled
                    ? 'Installeret som selvstændig Android-app'
                    : 'Installér direkte fra Chrome — ingen sideload påkrævet'}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8da399]">Visningstilstand</span>
                <span className="font-mono-num text-emerald-300">
                  {isInstalled ? 'Standalone App' : 'Browser (Klar til install)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8da399]">Netværksstatus</span>
                <span className="font-mono-num text-white">
                  {isOnline ? 'Online · Offline-cache aktiv' : 'Offline-tilstand'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8da399]">Adaptivt Android-ikon</span>
                <span className="font-mono-num text-white">192px · 512px · Maskable</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href="/leaf4love-growflow-logo-2048.jpg"
                download="Leaf4love-GrowFlow-Logo-2048.jpg"
                className="touch-press min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Download JPG (2048×2048)</span>
              </a>
              <a
                href="/logo.png"
                download="Leaf4love-GrowFlow-Logo-Transparent.png"
                className="touch-press min-h-[44px] px-3.5 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-[#d2dfd9] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Download PNG (rund)</span>
              </a>
            </div>

            {!isInstalled && (
              <div className="pt-1">
                <PWAInstallButton />
              </div>
            )}

            <ol className="text-xs text-[#b7c9c1] space-y-1.5 leading-relaxed pt-2 border-t border-white/[0.06]">
              <li>1. Åbn app-linket i Chrome på din Android-telefon.</li>
              <li>2. Tryk på <strong className="text-white">Installér Android App</strong> ovenfor.</li>
              <li>3. GrowFlow tilføjes din startskærm med fuld skærm, kamera-QR, genveje og offline-drift i vækstteltet.</li>
            </ol>
          </div>

          {/* APK / Play Store Packaging Configs */}
          <div className="lg:col-span-7 rounded-2xl bg-[#101916] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-white">Byg signeret Android APK / AAB (Capacitor & TWA)</h3>
                <p className="text-xs text-[#8da399]">
                  Brug konfigurationerne herunder med Bubblewrap (TWA) eller Capacitor til Google Play
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pkg-id" className="text-xs text-[#9fb3aa]">
                  Android Application ID
                </label>
                <input
                  id="pkg-id"
                  value={androidPackageId}
                  onChange={(e) => setAndroidPackageId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-xs font-mono-num text-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sha-fp" className="text-xs text-[#9fb3aa]">
                  Keystore SHA-256 (valgfrit til TWA)
                </label>
                <input
                  id="sha-fp"
                  placeholder="AA:BB:CC:..."
                  value={sha256Fingerprint}
                  onChange={(e) => setSha256Fingerprint(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-xs font-mono-num text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">capacitor.config.json</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(capacitorConfigJson, 'capacitor.config.json kopieret')}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#0a120f] border border-white/10 text-xs text-emerald-300"
                  >
                    Kopiér
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile('capacitor.config.json', capacitorConfigJson)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-xs text-white font-medium"
                  >
                    Download
                  </button>
                </div>
              </div>
              <pre className="text-[11px] font-mono-num text-[#9fb3aa] bg-[#0a120f] rounded-xl p-3 overflow-x-auto border border-white/[0.06]">
                {capacitorConfigJson}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">.well-known/assetlinks.json</span>
                <button
                  type="button"
                  onClick={() => downloadFile('assetlinks.json', assetLinksJson)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0a120f] border border-white/10 text-xs text-emerald-300"
                >
                  Download
                </button>
              </div>
              <pre className="text-[11px] font-mono-num text-[#9fb3aa] bg-[#0a120f] rounded-xl p-3 overflow-x-auto border border-white/[0.06]">
                {assetLinksJson}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
