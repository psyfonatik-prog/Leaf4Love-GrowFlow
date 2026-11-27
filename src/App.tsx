import { useEffect, useState } from 'react';
import {
  BookOpen,
  FlaskConical,
  LayoutGrid,
  QrCode,
  Sprout,
  Stethoscope,
  Thermometer,
} from 'lucide-react';
import { ClimateView } from './components/ClimateView';
import { GrowlogView } from './components/GrowlogView';
import {
  PlantDoctorSheet,
  QrScannerSheet,
  QrTagsSheet,
  VisualCheckSheet,
} from './components/Modals';
import { MoreView } from './components/MoreView';
import { NutrientsView } from './components/NutrientsView';
import { PlantsView } from './components/PlantsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { getNowLocalInput, getTodayKey } from './data/growData';
import { useGrowStore } from './hooks/useGrowStore';
import type {
  CalendarTask,
  ClimateSubTab,
  GrowLogEntry,
  GrowRoom,
  MoreSubTab,
  Plant,
  PlantHarvest,
  TabId,
} from './types';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof BookOpen }> = [
  { id: 'log', label: 'Growlog', icon: BookOpen },
  { id: 'plants', label: 'Planter', icon: Sprout },
  { id: 'nutrients', label: 'Gødning', icon: FlaskConical },
  { id: 'climate', label: 'Klima', icon: Thermometer },
  { id: 'more', label: 'Mere', icon: LayoutGrid },
];

export default function App() {
  const {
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
  } = useGrowStore();

  const [activeTab, setActiveTab] = useState<TabId>('log');
  const [climateSubTab, setClimateSubTab] = useState<ClimateSubTab>('vpd');
  const [moreSubTab, setMoreSubTab] = useState<MoreSubTab>('calendar');
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);

  // Modal sheets
  const [visualCheckOpen, setVisualCheckOpen] = useState(false);
  const [plantDoctorOpen, setPlantDoctorOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [qrTagsPlants, setQrTagsPlants] = useState<Plant[] | null>(null);

  // Handle Android shortcut ?tab=... and QR deep-link ?plant=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab') as TabId | null;
    if (tabParam && NAV_ITEMS.some((i) => i.id === tabParam)) {
      setActiveTab(tabParam);
    }
    const plantParam = params.get('plant');
    if (plantParam) {
      setActiveTab('plants');
      setSelectedPlantId(plantParam);
    }
  }, []);

  const handleConfirmVisualCheck = (note: string, saveToLog: boolean) => {
    const today = getTodayKey();
    const nowTime = new Date().toTimeString().slice(0, 5);
    const nowMs = Date.now();
    const nowDt = getNowLocalInput();

    updateState((prev) => {
      const nextLogs =
        saveToLog && prev.plants.length > 0
          ? [
              ...prev.plants.map((p, idx) => ({
                id: `log-${nowMs}-${idx}`,
                plantId: p.id,
                datetime: nowDt,
                action: 'Visuelt tjek & Klima',
                stage: 'veg' as const,
                liters: 0,
                waterSource: 'nordborg' as const,
                roPct: 65.5,
                epsomMl: 0,
                nutrients: [],
                ph: '',
                ec: '',
                waterTemp: '',
                temp: '',
                rh: '',
                photo: null,
                notes: `[Dagligt Visuelt Tjek] ${note}`,
              })),
              ...prev.logs,
            ]
          : prev.logs;

      return {
        ...prev,
        dailyVisualChecks: {
          ...prev.dailyVisualChecks,
          [today]: { done: true, time: nowTime, note },
        },
        logs: nextLogs,
      };
    });

    setVisualCheckOpen(false);
    showToast('Visuelt plante- & klimatjek gemt');
  };

  const handleAddLogs = (entries: GrowLogEntry[]) => {
    updateState((prev) => ({ ...prev, logs: [...entries, ...prev.logs] }));
    showToast(entries.length > 1 ? `Log gemt for ${entries.length} planter` : 'Growlog gemt');
  };

  const handleDeleteLog = (id: string) => {
    updateState((prev) => ({ ...prev, logs: prev.logs.filter((l) => l.id !== id) }));
    showToast('Log slettet');
  };

  const handleSavePlant = (plant: Plant) => {
    updateState((prev) => {
      const exists = prev.plants.some((p) => p.id === plant.id);
      return {
        ...prev,
        plants: exists
          ? prev.plants.map((p) => (p.id === plant.id ? plant : p))
          : [...prev.plants, plant],
      };
    });
    showToast('Plante gemt');
  };

  const handleDeletePlant = (id: string) => {
    updateState((prev) => ({
      ...prev,
      plants: prev.plants.filter((p) => p.id !== id),
    }));
    if (selectedPlantId === id) setSelectedPlantId(null);
    showToast('Plante slettet');
  };

  const handleMovePlantRoom = (plantId: string, roomId: string) => {
    updateState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === plantId ? { ...p, roomId } : p)),
    }));
    showToast('Plante flyttet til nyt telt');
  };

  const handleSaveHarvest = (plantId: string, harvest: PlantHarvest) => {
    updateState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === plantId ? { ...p, harvest } : p)),
    }));
    showToast('Høstdata gemt');
  };

  const handleSaveRoom = (room: GrowRoom) => {
    updateState((prev) => {
      const exists = prev.rooms.some((r) => r.id === room.id);
      return {
        ...prev,
        rooms: exists
          ? prev.rooms.map((r) => (r.id === room.id ? room : r))
          : [...prev.rooms, room],
      };
    });
    showToast('Growroom gemt');
  };

  const handleDeleteRoom = (id: string) => {
    updateState((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== id),
      plants: prev.plants.map((p) => (p.roomId === id ? { ...p, roomId: '' } : p)),
    }));
    showToast('Growroom slettet');
  };

  const handleAddTasks = (tasks: CalendarTask[]) => {
    updateState((prev) => ({ ...prev, tasks: [...tasks, ...prev.tasks] }));
    showToast(tasks.length > 1 ? `Tilføjede ${tasks.length} opgaver` : 'Opgave tilføjet');
  };

  const handleToggleTask = (id: string) => {
    updateState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleDeleteTask = (id: string) => {
    updateState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
    showToast('Opgave slettet');
  };

  const todayCheck = state.dailyVisualChecks[getTodayKey()];

  return (
    <div className="min-h-screen flex flex-col bg-[#080d0b] text-[#e8f0ec]">
      {/* Compact Sticky Top Bar: 3-Zone Desktop Contract + 52px Android App Bar on Mobile */}
      <header className="sticky top-0 z-30 h-[54px] lg:h-16 bg-[#080d0b]/92 backdrop-blur-md border-b border-white/[0.07] pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <img
              src="/logo.png"
              alt="Leaf4love GrowFlow"
              className="w-9 h-9 rounded-full object-contain shrink-0"
            />
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
              Leaf4love GrowFlow
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation (5 concise links) */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Hovednavigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    active
                      ? 'text-emerald-300 border-emerald-400'
                      : 'text-[#9fb3aa] border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPlantDoctorOpen(true)}
              className="touch-press min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Stethoscope className="w-4 h-4 shrink-0" />
              <span>Plantedoktor</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24 lg:pb-10 space-y-5">
        {/* Compact Workspace Utility Strip (QR Scanner, Cloud Status, Android Install) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-1 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 text-xs text-[#8da399]">
            <span>Precision Driven. Plant Powered</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('more');
                setMoreSubTab('sync');
              }}
              className="text-emerald-300 hover:underline font-medium"
            >
              {syncStatus.label}
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setQrScannerOpen(true)}
              className="touch-press min-h-[40px] px-3 rounded-xl bg-[#101916] border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-[#d2dfd9] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 text-emerald-400" />
              <span>Scan QR</span>
            </button>
            <PWAInstallButton compact />
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'log' && (
          <GrowlogView
            state={state}
            onAddLogs={handleAddLogs}
            onDeleteLog={handleDeleteLog}
            onOpenVisualCheck={() => setVisualCheckOpen(true)}
            onSelectPlant={(pid) => {
              setSelectedPlantId(pid);
              setActiveTab('plants');
            }}
          />
        )}

        {activeTab === 'plants' && (
          <PlantsView
            state={state}
            selectedPlantId={selectedPlantId}
            onSelectPlant={setSelectedPlantId}
            onSavePlant={handleSavePlant}
            onDeletePlant={handleDeletePlant}
            onMovePlantRoom={handleMovePlantRoom}
            onSaveHarvest={handleSaveHarvest}
            onOpenQrSingle={(plant) => setQrTagsPlants([plant])}
            onOpenQrAll={() => setQrTagsPlants(state.plants)}
          />
        )}

        {activeTab === 'nutrients' && <NutrientsView />}

        {activeTab === 'climate' && (
          <ClimateView
            state={state}
            subTab={climateSubTab}
            onSubTabChange={setClimateSubTab}
            onSaveRoom={handleSaveRoom}
            onDeleteRoom={handleDeleteRoom}
            onImportInkbird={addInkbirdPoints}
            onClearInkbird={() => {
              updateState((prev) => ({ ...prev, inkbirdPoints: [] }));
              showToast('Sensor-data ryddet');
            }}
            onAddLogs={handleAddLogs}
            onToast={showToast}
          />
        )}

        {activeTab === 'more' && (
          <MoreView
            state={state}
            subTab={moreSubTab}
            onSubTabChange={setMoreSubTab}
            onAddTasks={handleAddTasks}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            cloudConfig={cloudConfig}
            onSaveCloudConfig={saveCloudConfig}
            onPushCloud={() => void pushToCloud(true)}
            onPullCloud={() => void pullFromCloud(true)}
            syncMessage={syncMessage}
            onImportJson={importBackupJson}
            onToast={showToast}
          />
        )}
      </main>

      {/* Fixed Android Bottom Navigation Bar (Mobile / Tablet only, 60px height) */}
      <nav
        aria-label="Mobilnavigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0c1411]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`touch-press min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-emerald-400' : 'text-[#7e968b]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Native-Style Bottom Sheets & Modals */}
      <VisualCheckSheet
        open={visualCheckOpen}
        initialNote={todayCheck?.note || ''}
        plantCount={state.plants.length}
        onClose={() => setVisualCheckOpen(false)}
        onConfirm={handleConfirmVisualCheck}
      />

      <PlantDoctorSheet
        open={plantDoctorOpen}
        state={state}
        onClose={() => setPlantDoctorOpen(false)}
      />

      <QrScannerSheet
        open={qrScannerOpen}
        plants={state.plants}
        onClose={() => setQrScannerOpen(false)}
        onScannedPlant={(pid) => {
          setSelectedPlantId(pid);
          setActiveTab('plants');
          showToast('Plante fundet via QR-kode');
        }}
      />

      <QrTagsSheet
        open={Boolean(qrTagsPlants)}
        plants={qrTagsPlants ?? []}
        onClose={() => setQrTagsPlants(null)}
      />

      <OfflineIndicator />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 z-50 rounded-xl bg-[#14241e] border border-emerald-500/40 px-4 py-2.5 text-xs font-semibold text-emerald-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
