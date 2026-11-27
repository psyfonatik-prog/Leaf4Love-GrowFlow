import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Edit3,
  Plus,
  QrCode,
  Scale,
  Sprout,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getMediumLabel,
  getPlantAgeText,
  getTodayKey,
  MEDIUM_REFERENCE_PROFILES,
  parseFirstNumericValue,
} from '../data/growData';
import type { AppState, MediumKey, Plant, PlantHarvest } from '../types';

interface PlantsViewProps {
  state: AppState;
  selectedPlantId: string | null;
  onSelectPlant: (id: string | null) => void;
  onSavePlant: (plant: Plant) => void;
  onDeletePlant: (id: string) => void;
  onMovePlantRoom: (plantId: string, roomId: string) => void;
  onSaveHarvest: (plantId: string, harvest: PlantHarvest) => void;
  onOpenQrSingle: (plant: Plant) => void;
  onOpenQrAll: () => void;
}

export const PlantsView: React.FC<PlantsViewProps> = ({
  state,
  selectedPlantId,
  onSelectPlant,
  onSavePlant,
  onDeletePlant,
  onMovePlantRoom,
  onSaveHarvest,
  onOpenQrSingle,
  onOpenQrAll,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [strain, setStrain] = useState('');
  const [startDate, setStartDate] = useState(getTodayKey());
  const [pot, setPot] = useState('20L DWC Spand');
  const [medium, setMedium] = useState<MediumKey>('dwc');
  const [roomId, setRoomId] = useState(state.rooms[0]?.id ?? '');
  const [notes, setNotes] = useState('');

  // Harvest form local state when detail is open
  const selectedPlant = useMemo(
    () => state.plants.find((p) => p.id === selectedPlantId) ?? null,
    [state.plants, selectedPlantId]
  );

  const [harvestDate, setHarvestDate] = useState(getTodayKey());
  const [wetGrams, setWetGrams] = useState('');
  const [dryGrams, setDryGrams] = useState('');
  const [cureRh, setCureRh] = useState('62');
  const [harvestNotes, setHarvestNotes] = useState('');

  const openPlantDetail = (p: Plant) => {
    onSelectPlant(p.id);
    setHarvestDate(p.harvest?.date || getTodayKey());
    setWetGrams(p.harvest?.wetGrams != null ? String(p.harvest.wetGrams) : '');
    setDryGrams(p.harvest?.dryGrams != null ? String(p.harvest.dryGrams) : '');
    setCureRh(p.harvest?.cureRh != null ? String(p.harvest.cureRh) : '62');
    setHarvestNotes(p.harvest?.notes || '');
  };

  const startEdit = (p: Plant) => {
    setEditingId(p.id);
    setName(p.name);
    setStrain(p.strain);
    setStartDate(p.startDate);
    setPot(p.pot);
    setMedium(p.medium);
    setRoomId(p.roomId);
    setNotes(p.notes);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setStrain('');
    setStartDate(getTodayKey());
    setPot('20L DWC Spand');
    setMedium('dwc');
    setRoomId(state.rooms[0]?.id ?? '');
    setNotes('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const existing = editingId ? state.plants.find((p) => p.id === editingId) : null;
    onSavePlant({
      id: editingId ?? `plant-${Date.now()}`,
      name: name.trim(),
      strain: strain.trim() || 'Ukendt sort',
      startDate: startDate || getTodayKey(),
      pot: pot.trim() || '15L Potte',
      medium,
      roomId,
      notes: notes.trim(),
      harvest: existing?.harvest ?? null,
    });
    resetForm();
  };

  const selectedPlantLogs = useMemo(() => {
    if (!selectedPlant) return [];
    return state.logs.filter((l) => l.plantId === selectedPlant.id);
  }, [state.logs, selectedPlant]);

  const chemChartData = useMemo(() => {
    return [...selectedPlantLogs]
      .reverse()
      .map((l) => ({
        date: l.datetime.slice(5, 10),
        ph: parseFirstNumericValue(l.ph),
        ec: parseFirstNumericValue(l.ec),
      }))
      .filter((d) => d.ph !== null || d.ec !== null);
  }, [selectedPlantLogs]);

  const handleHarvestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlant) return;
    onSaveHarvest(selectedPlant.id, {
      date: harvestDate || getTodayKey(),
      wetGrams: wetGrams ? parseFloat(wetGrams) : null,
      dryGrams: dryGrams ? parseFloat(dryGrams) : null,
      cureRh: cureRh ? parseFloat(cureRh) : null,
      notes: harvestNotes.trim(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Planter ({state.plants.length})</h2>
          <p className="text-xs text-[#8da399]">
            Administrér sorter, medier, telte, QR-planteskilte og høstdata
          </p>
        </div>
        {state.plants.length > 0 && (
          <button
            type="button"
            onClick={onOpenQrAll}
            className="touch-press min-h-[44px] px-4 rounded-xl bg-[#101916] border border-white/10 hover:border-emerald-500/40 text-xs sm:text-sm font-medium text-emerald-200 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>Alle QR-skilte</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Plant Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              {editingId ? 'Redigér plante' : 'Tilføj ny plante'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#8da399] hover:text-white"
              >
                Annuller
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="p-name" className="text-xs font-medium text-[#9fb3aa]">
                Navn / ID
              </label>
              <input
                id="p-name"
                required
                placeholder="#2 Northern Lights"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-strain" className="text-xs font-medium text-[#9fb3aa]">
                Sort / Breeder
              </label>
              <input
                id="p-strain"
                placeholder="FastBuds / Barney's Farm"
                value={strain}
                onChange={(e) => setStrain(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="p-date" className="text-xs font-medium text-[#9fb3aa]">
                Spiredato
              </label>
              <input
                id="p-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-pot" className="text-xs font-medium text-[#9fb3aa]">
                Potte / System
              </label>
              <input
                id="p-pot"
                placeholder="20L DWC / 15L Stofpotte"
                value={pot}
                onChange={(e) => setPot(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="p-medium" className="text-xs font-medium text-[#9fb3aa]">
                Dyrkningsmedie
              </label>
              <select
                id="p-medium"
                value={medium}
                onChange={(e) => setMedium(e.target.value as MediumKey)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(MEDIUM_REFERENCE_PROFILES) as MediumKey[]).map((m) => (
                  <option key={m} value={m}>
                    {MEDIUM_REFERENCE_PROFILES[m].shortLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="p-room" className="text-xs font-medium text-[#9fb3aa]">
                Growroom / Telt
              </label>
              <select
                id="p-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">Intet telt valgt</option>
                {state.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="p-notes" className="text-xs font-medium text-[#9fb3aa]">
              Noter
            </label>
            <textarea
              id="p-notes"
              rows={2}
              placeholder="Gødningsplan, træning, frøtype..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-[#0a120f] border border-white/10 px-3 py-2 text-sm text-white placeholder:text-[#5c7268] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="touch-press w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Gem ændringer' : 'Opret plante'}</span>
          </button>
        </form>

        {/* Plant Cards List */}
        <div className="lg:col-span-7 space-y-3">
          {state.plants.length === 0 ? (
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-8 text-center">
              <Sprout className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-white">Ingen planter oprettet endnu</p>
              <p className="text-xs text-[#8da399] mt-1">
                Opret din første plante i formularen for at tracke vækst, pH/EC og QR-skilte.
              </p>
            </div>
          ) : (
            state.plants.map((plant) => {
              const room = state.rooms.find((r) => r.id === plant.roomId);
              const plantLogs = state.logs.filter((l) => l.plantId === plant.id);
              const latestLog = plantLogs[0];

              return (
                <article
                  key={plant.id}
                  className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => openPlantDetail(plant)}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-base font-bold text-white group-hover:text-emerald-300 transition-colors truncate">
                          {plant.name}
                        </h3>
                        <ChevronRight className="w-4 h-4 text-[#6d857a] group-hover:text-emerald-300 shrink-0" />
                      </div>
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#8da399] mt-0.5">
                        <span>{plant.strain}</span>
                        <span>·</span>
                        <span>{getMediumLabel(plant.medium)}</span>
                        <span>·</span>
                        <span>{plant.pot}</span>
                      </div>
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-emerald-400/90 mt-1 font-mono-num">
                        <span>{getPlantAgeText(plant.startDate)}</span>
                        <span>·</span>
                        <span>{plantLogs.length} logs</span>
                        {plant.harvest?.dryGrams != null && (
                          <>
                            <span>·</span>
                            <span className="text-amber-300">
                              Høstet: {plant.harvest.dryGrams} g tør
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenQrSingle(plant)}
                        aria-label={`QR-skilt til ${plant.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9fb3aa] hover:text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(plant)}
                        aria-label={`Redigér ${plant.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9fb3aa] hover:text-white hover:bg-white/5"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlant(plant.id)}
                        aria-label={`Slet ${plant.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6d857a] hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Room Transfer & Latest Telemetry */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/[0.06]">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#8da399]">Telt:</span>
                      <select
                        aria-label={`Skift telt for ${plant.name}`}
                        value={plant.roomId}
                        onChange={(e) => onMovePlantRoom(plant.id, e.target.value)}
                        className="min-h-[36px] rounded-lg bg-[#0a120f] border border-white/10 px-2.5 text-xs text-white"
                      >
                        <option value="">Ikke tildelt</option>
                        {state.rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      {room && (
                        <span className="text-[#6d857a] hidden sm:inline">({room.size})</span>
                      )}
                    </div>

                    {latestLog && (latestLog.ph || latestLog.ec) && (
                      <div className="text-xs font-mono-num text-[#b7c9c1] flex items-center gap-3">
                        {latestLog.ph && <span>Seneste pH {latestLog.ph}</span>}
                        {latestLog.ec && <span>EC {latestLog.ec}</span>}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Plant Detail Bottom Sheet / Dialog */}
      {selectedPlant && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => onSelectPlant(null)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-5 sm:p-6 pb-safe space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white truncate">{selectedPlant.name}</h3>
                <p className="text-xs text-[#8da399] mt-0.5">
                  {selectedPlant.strain} · {getMediumLabel(selectedPlant.medium)} ·{' '}
                  {getPlantAgeText(selectedPlant.startDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPlant(null)}
                aria-label="Luk plantedetaljer"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedPlant.notes && (
              <p className="text-sm text-[#c7d6cf] bg-[#0a120f] rounded-xl p-3.5 border border-white/[0.06]">
                {selectedPlant.notes}
              </p>
            )}

            {/* pH / EC Trend Chart */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#9fb3aa]">pH & EC Udvikling</h4>
              {chemChartData.length < 2 ? (
                <p className="text-xs text-[#6d857a] bg-[#0a120f] rounded-xl p-4 border border-white/[0.06]">
                  Log mindst 2 målinger med pH eller EC for denne plante for at se grafen.
                </p>
              ) : (
                <div className="h-52 w-full bg-[#0a120f] rounded-xl p-3 border border-white/[0.06]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chemChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="date" stroke="#6d857a" fontSize={11} />
                      <YAxis yAxisId="ph" domain={[5, 7.5]} stroke="#34d399" fontSize={11} />
                      <YAxis
                        yAxisId="ec"
                        orientation="right"
                        domain={[0, 3]}
                        stroke="#38bdf8"
                        fontSize={11}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#101916',
                          borderColor: 'rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        yAxisId="ph"
                        type="monotone"
                        dataKey="ph"
                        name="pH"
                        stroke="#34d399"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        yAxisId="ec"
                        type="monotone"
                        dataKey="ec"
                        name="EC (mS/cm)"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Harvest & Drying Section */}
            <form
              onSubmit={handleHarvestSubmit}
              className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Scale className="w-4 h-4 text-emerald-400" />
                <span>Høst & Tørring</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8da399]">Høstdato</label>
                  <input
                    type="date"
                    value={harvestDate}
                    onChange={(e) => setHarvestDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg bg-[#101916] border border-white/10 px-2.5 text-xs text-white font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8da399]">Våd vægt (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={wetGrams}
                    onChange={(e) => setWetGrams(e.target.value)}
                    placeholder="340"
                    className="w-full min-h-[40px] rounded-lg bg-[#101916] border border-white/10 px-2.5 text-xs text-white font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8da399]">Tør vægt (g)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={dryGrams}
                    onChange={(e) => setDryGrams(e.target.value)}
                    placeholder="85"
                    className="w-full min-h-[40px] rounded-lg bg-[#101916] border border-white/10 px-2.5 text-xs text-white font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8da399]">Curing RH %</label>
                  <input
                    type="number"
                    value={cureRh}
                    onChange={(e) => setCureRh(e.target.value)}
                    placeholder="62"
                    className="w-full min-h-[40px] rounded-lg bg-[#101916] border border-white/10 px-2.5 text-xs text-white font-mono-num"
                  />
                </div>
              </div>
              <input
                type="text"
                value={harvestNotes}
                onChange={(e) => setHarvestNotes(e.target.value)}
                placeholder="Noter om trikomer, tørringstid, smag/duft..."
                className="w-full min-h-[40px] rounded-lg bg-[#101916] border border-white/10 px-3 text-xs text-white placeholder:text-[#5c7268]"
              />
              <button
                type="submit"
                className="touch-press min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                Gem høstdata
              </button>
            </form>

            {/* Recent Logs for Plant */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#9fb3aa]">
                Seneste logs ({selectedPlantLogs.length})
              </h4>
              {selectedPlantLogs.length === 0 ? (
                <p className="text-xs text-[#6d857a]">Ingen logs registreret på denne plante endnu.</p>
              ) : (
                <div className="space-y-2">
                  {selectedPlantLogs.slice(0, 6).map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-white">{l.action}</span>
                        <span className="font-mono-num text-[#8da399]">
                          {l.datetime.replace('T', ' ')}
                        </span>
                      </div>
                      <div className="font-mono-num text-[#9fb3aa]">
                        {l.liters > 0 ? `${l.liters} L · ` : ''}
                        {l.ph ? `pH ${l.ph} · ` : ''}
                        {l.ec ? `EC ${l.ec} · ` : ''}
                        {l.notes || 'Ingen noter'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
