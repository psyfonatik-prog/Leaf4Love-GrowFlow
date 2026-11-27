import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  calcLeafVpd,
  calcRecommendedEpsomMlPerL,
  getMediumLabel,
  getNowLocalInput,
  getStageLabel,
  getTodayKey,
  GROWING_TIPS,
  LOG_ACTIONS,
  NUTRIENT_LINE_LABELS,
  NUTRIENT_RECIPES,
  STAGE_LABELS,
} from '../data/growData';
import type {
  AppState,
  GrowLogEntry,
  NutrientItem,
  NutrientLineKey,
  StageKey,
  WaterSourceKey,
} from '../types';

interface GrowlogViewProps {
  state: AppState;
  onAddLogs: (entries: GrowLogEntry[]) => void;
  onDeleteLog: (id: string) => void;
  onOpenVisualCheck: () => void;
  onSelectPlant: (plantId: string) => void;
}

async function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Kunne ikke læse billedet'));
    reader.readAsDataURL(file);
  });
}

export const GrowlogView: React.FC<GrowlogViewProps> = ({
  state,
  onAddLogs,
  onDeleteLog,
  onOpenVisualCheck,
  onSelectPlant,
}) => {
  const todayKey = getTodayKey();
  const todayCheck = state.dailyVisualChecks[todayKey];

  // Form state
  const [selectedPlantIds, setSelectedPlantIds] = useState<string[]>(() =>
    state.plants.length > 0 ? [state.plants[0].id] : []
  );
  const [datetime, setDatetime] = useState(getNowLocalInput);
  const [action, setAction] = useState(LOG_ACTIONS[0]);
  const [stage, setStage] = useState<StageKey>('veg');
  const [nutrientLine, setNutrientLine] = useState<NutrientLineKey>('plagron_cocos');
  const [liters, setLiters] = useState('10');
  const [waterSource, setWaterSource] = useState<WaterSourceKey>('nordborg');
  const [roPct, setRoPct] = useState(65.5);
  const [epsomMlPerL, setEpsomMlPerL] = useState(5.0);
  const [nutrients, setNutrients] = useState<NutrientItem[]>([
    { name: 'Plagron Cocos A', mlPerL: 1.8 },
    { name: 'Plagron Cocos B', mlPerL: 1.8 },
  ]);
  const [ph, setPh] = useState('');
  const [ec, setEc] = useState('');
  const [waterTemp, setWaterTemp] = useState('');
  const [temp, setTemp] = useState('');
  const [rh, setRh] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  // Feed filters
  const [filterPlantId, setFilterPlantId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [tipIndex, setTipIndex] = useState(0);

  const litersNum = Math.max(0, parseFloat(liters) || 0);
  const totalEpsomMl = +(litersNum * epsomMlPerL).toFixed(1);

  const liveVpd = useMemo(() => {
    const t = parseFloat(temp.replace(',', '.'));
    const h = parseFloat(rh.replace(',', '.'));
    if (Number.isNaN(t) || Number.isNaN(h) || h <= 0 || h > 100) return null;
    return calcLeafVpd(t, h, -1.5);
  }, [temp, rh]);

  const handleWaterSourceChange = (src: WaterSourceKey) => {
    setWaterSource(src);
    if (src === 'nordborg') {
      setRoPct(65.5);
      setEpsomMlPerL(5.0);
    } else if (src === 'ro') {
      setRoPct(100);
      setEpsomMlPerL(calcRecommendedEpsomMlPerL(100));
    } else {
      setRoPct(0);
      setEpsomMlPerL(0);
    }
  };

  const handleRoPctChange = (val: number) => {
    setRoPct(val);
    setEpsomMlPerL(calcRecommendedEpsomMlPerL(val));
  };

  const handleAutofillNutrients = () => {
    const recipe = NUTRIENT_RECIPES[nutrientLine]?.[stage] ?? [];
    setNutrients(recipe.map((r) => ({ ...r })));
  };

  const togglePlantSelection = (id: string) => {
    setSelectedPlantIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const selectAllPlants = () => {
    if (selectedPlantIds.length === state.plants.length) {
      setSelectedPlantIds(state.plants.length ? [state.plants[0].id] : []);
    } else {
      setSelectedPlantIds(state.plants.map((p) => p.id));
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressPhotoFile(file);
      setPhoto(compressed);
    } catch {
      // Ignore photo error
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targets =
      selectedPlantIds.length > 0
        ? selectedPlantIds
        : state.plants.length > 0
          ? [state.plants[0].id]
          : [];
    if (targets.length === 0) return;

    const nowMs = Date.now();
    const cleanedNutrients = nutrients.filter((n) => n.name.trim() && n.mlPerL > 0);
    const entries: GrowLogEntry[] = targets.map((pid, idx) => ({
      id: `log-${nowMs}-${idx}`,
      plantId: pid,
      datetime: datetime || getNowLocalInput(),
      action,
      stage,
      liters: litersNum,
      waterSource,
      roPct,
      epsomMl: totalEpsomMl,
      nutrients: cleanedNutrients,
      ph: ph.trim(),
      ec: ec.trim(),
      waterTemp: waterTemp.trim(),
      temp: temp.trim(),
      rh: rh.trim(),
      photo,
      notes: notes.trim(),
    }));

    onAddLogs(entries);
    setDatetime(getNowLocalInput());
    setNotes('');
    setPhoto(null);
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.logs.filter((entry) => {
      if (filterPlantId !== 'all' && entry.plantId !== filterPlantId) return false;
      if (!q) return true;
      const plantName = state.plants.find((p) => p.id === entry.plantId)?.name ?? '';
      return (
        plantName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q) ||
        entry.nutrients.some((n) => n.name.toLowerCase().includes(q))
      );
    });
  }, [state.logs, state.plants, filterPlantId, searchQuery]);

  const currentTip = GROWING_TIPS[tipIndex];

  return (
    <div className="space-y-6">
      {/* Daily Visual Check Strip */}
      <section className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
              todayCheck?.done
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
            }`}
          >
            {todayCheck?.done ? <CheckCircle2 className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Visuelt Plante- & Klimatjek
              </h2>
              <span
                className={`text-xs font-medium ${
                  todayCheck?.done ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {todayCheck?.done ? `Klaret kl. ${todayCheck.time}` : 'Mangler i dag'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#8da399] mt-0.5 leading-relaxed">
              {todayCheck?.done && todayCheck.note
                ? todayCheck.note
                : 'Tjek blade, fugt, pH/EC, rødder/iltsten og teltklima for i dag.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenVisualCheck}
          className="touch-press min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0"
        >
          {todayCheck?.done ? 'Opdatér tjek' : 'Marker klaret'}
        </button>
      </section>

      {/* Main Responsive 2-Column Layout on Desktop, Stacked on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Quick Log Entry Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Ny Growlog</h2>
              <p className="text-xs text-[#8da399]">Registrér vanding, gødning, klima og foto</p>
            </div>
            {state.plants.length > 1 && (
              <button
                type="button"
                onClick={selectAllPlants}
                className="min-h-[36px] px-2.5 text-xs font-medium text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
              >
                {selectedPlantIds.length === state.plants.length ? 'Vælg én' : 'Vælg alle'}
              </button>
            )}
          </div>

          {/* Plant Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#9fb3aa]">
              Planter ({selectedPlantIds.length} valgt)
            </label>
            {state.plants.length === 0 ? (
              <p className="text-xs text-amber-300">
                Tilføj mindst én plante under fanen Planter først.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {state.plants.map((p) => {
                  const active = selectedPlantIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlantSelection(p.id)}
                      className={`touch-press min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-100'
                          : 'bg-[#0a120f] border-white/10 text-[#9fb3aa] hover:border-white/20'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action + Datetime */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="log-action" className="text-xs font-medium text-[#9fb3aa]">
                Handling
              </label>
              <select
                id="log-action"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {LOG_ACTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="log-datetime" className="text-xs font-medium text-[#9fb3aa]">
                Dato & tid
              </label>
              <input
                id="log-datetime"
                type="datetime-local"
                value={datetime}
                onChange={(e) => setDatetime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Stage + Liters */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="log-stage" className="text-xs font-medium text-[#9fb3aa]">
                Vækstfase
              </label>
              <select
                id="log-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as StageKey)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(STAGE_LABELS) as StageKey[]).map((k) => (
                  <option key={k} value={k}>
                    {STAGE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="log-liters" className="text-xs font-medium text-[#9fb3aa]">
                Vandmængde (L)
              </label>
              <input
                id="log-liters"
                type="number"
                step="0.5"
                min="0"
                value={liters}
                onChange={(e) => setLiters(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Water Source + RO / Epsom */}
          <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="log-water-src" className="text-xs font-medium text-[#9fb3aa]">
                Vandkilde & RO-blanding
              </label>
              <span className="text-xs font-mono-num text-emerald-300">
                Epsom: {epsomMlPerL.toFixed(1)} ml/L ({totalEpsomMl} ml)
              </span>
            </div>
            <select
              id="log-water-src"
              value={waterSource}
              onChange={(e) => handleWaterSourceChange(e.target.value as WaterSourceKey)}
              className="w-full min-h-[44px] rounded-xl bg-[#101916] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="nordborg">Nordborg Postevand + RO (65,5% RO)</option>
              <option value="ro">100% RO-vand</option>
              <option value="tap">100% Postevand</option>
            </select>

            {waterSource !== 'tap' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono-num text-[#8da399]">
                  <span>RO: {roPct.toFixed(1)}% ({((litersNum * roPct) / 100).toFixed(1)} L)</span>
                  <span>
                    Postevand: {(100 - roPct).toFixed(1)}% (
                    {(litersNum - (litersNum * roPct) / 100).toFixed(1)} L)
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={roPct}
                  onChange={(e) => handleRoPctChange(parseFloat(e.target.value))}
                  className="w-full accent-emerald-500 h-2"
                />
              </div>
            )}
          </div>

          {/* Nutrients */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="text-xs font-medium text-[#9fb3aa]">Gødning (ml/L)</label>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Gødningsserie"
                  value={nutrientLine}
                  onChange={(e) => setNutrientLine(e.target.value as NutrientLineKey)}
                  className="min-h-[36px] rounded-lg bg-[#0a120f] border border-white/10 px-2 text-xs text-[#c7d6cf]"
                >
                  {(Object.keys(NUTRIENT_LINE_LABELS) as NutrientLineKey[]).map((k) => (
                    <option key={k} value={k}>
                      {k === 'plagron_cocos'
                        ? 'Plagron Cocos'
                        : k === 'biobizz'
                          ? 'BioBizz'
                          : 'Plagron Terra'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAutofillNutrients}
                  className="touch-press min-h-[36px] px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Autofyld</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {nutrients.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Gødningsnavn"
                    value={item.name}
                    onChange={(e) =>
                      setNutrients((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                      )
                    }
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="ml/L"
                    value={item.mlPerL}
                    onChange={(e) =>
                      setNutrients((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, mlPerL: parseFloat(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="w-20 min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
                  />
                  <span className="w-16 text-right text-xs font-mono-num text-[#8da399] shrink-0">
                    {(item.mlPerL * litersNum).toFixed(1)} ml
                  </span>
                  <button
                    type="button"
                    aria-label="Fjern række"
                    onClick={() => setNutrients((prev) => prev.filter((_, i) => i !== idx))}
                    className="min-w-[40px] min-h-[44px] flex items-center justify-center text-[#8da399] hover:text-rose-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setNutrients((prev) => [...prev, { name: '', mlPerL: 1.0 }])}
                className="min-h-[40px] px-3 rounded-xl border border-dashed border-white/15 text-xs font-medium text-[#9fb3aa] hover:text-white hover:border-white/30 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tilføj gødning / additiv</span>
              </button>
            </div>
          </div>

          {/* Measurements Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {[
              { label: 'pH', val: ph, set: setPh, pholder: '5.8' },
              { label: 'EC', val: ec, set: setEc, pholder: '1.4' },
              { label: 'Vand °C', val: waterTemp, set: setWaterTemp, pholder: '19.5' },
              { label: 'Luft °C', val: temp, set: setTemp, pholder: '24.5' },
              { label: 'RH %', val: rh, set: setRh, pholder: '60' },
            ].map((field) => (
              <div key={field.label} className="space-y-1">
                <label className="text-[11px] font-medium text-[#9fb3aa]">{field.label}</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={field.pholder}
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-500"
                />
              </div>
            ))}
          </div>

          {liveVpd !== null && (
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200">
              <span>Beregnet Blad-VPD (-1,5 °C offset)</span>
              <span className="font-mono-num font-semibold">{liveVpd.toFixed(2)} kPa</span>
            </div>
          )}

          {/* Notes & Camera Photo */}
          <div className="space-y-2">
            <label htmlFor="log-notes" className="text-xs font-medium text-[#9fb3aa]">
              Noter & observationer
            </label>
            <textarea
              id="log-notes"
              rows={2}
              placeholder="F.eks. pH justeret ned med pH-, rødder ser sunde ud..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-[#0a120f] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-[#5c7268] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <label className="touch-press min-h-[44px] px-3.5 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-xs font-medium text-[#c7d6cf] inline-flex items-center gap-2 cursor-pointer">
              <Camera className="w-4 h-4 text-emerald-400" />
              <span>{photo ? 'Skift foto' : 'Tag / vedhæft foto'}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            {photo && (
              <div className="relative">
                <img
                  src={photo}
                  alt="Vedhæftet plantefoto"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-white/15"
                />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label="Fjern foto"
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={state.plants.length === 0}
            className="touch-press w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold transition-colors"
          >
            Gem i Growlog
          </button>
        </form>

        {/* Right: Feed + Tips */}
        <div className="lg:col-span-7 space-y-5">
          {/* Growing Tip Banner */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-emerald-400 font-medium">
                Dyrkningstip · {currentTip.tag}
              </div>
              <p className="text-sm text-[#d2dfd9] mt-1 leading-relaxed">{currentTip.text}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label="Forrige tip"
                onClick={() =>
                  setTipIndex((i) => (i - 1 + GROWING_TIPS.length) % GROWING_TIPS.length)
                }
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white hover:bg-white/5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Næste tip"
                onClick={() => setTipIndex((i) => (i + 1) % GROWING_TIPS.length)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white hover:bg-white/5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6d857a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Søg i noter, gødning eller handling..."
                className="w-full min-h-[44px] rounded-xl bg-[#101916] border border-white/[0.08] pl-10 pr-3 text-sm text-white placeholder:text-[#6d857a] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <select
              aria-label="Filtrér efter plante"
              value={filterPlantId}
              onChange={(e) => setFilterPlantId(e.target.value)}
              className="min-h-[44px] rounded-xl bg-[#101916] border border-white/[0.08] px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Alle planter ({state.plants.length})</option>
              {state.plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Log Feed List */}
          <div className="space-y-3">
            {filteredLogs.length === 0 ? (
              <div className="rounded-2xl bg-[#101916] border border-white/[0.06] p-8 text-center">
                <p className="text-sm font-medium text-white">Ingen growlogs fundet endnu</p>
                <p className="text-xs text-[#8da399] mt-1">
                  Opret din første log i formularen eller skift filteret.
                </p>
              </div>
            ) : (
              filteredLogs.map((log) => {
                const plant = state.plants.find((p) => p.id === log.plantId);
                const tNum = parseFloat(log.temp.replace(',', '.'));
                const hNum = parseFloat(log.rh.replace(',', '.'));
                const logVpd =
                  !Number.isNaN(tNum) && !Number.isNaN(hNum) && hNum > 0
                    ? calcLeafVpd(tNum, hNum, -1.5).toFixed(2)
                    : null;

                return (
                  <article
                    key={log.id}
                    className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                          <h3 className="text-sm font-bold text-white">{log.action}</h3>
                          <span className="text-xs text-[#8da399]">·</span>
                          <button
                            type="button"
                            onClick={() => plant && onSelectPlant(plant.id)}
                            className="text-xs font-semibold text-emerald-400 hover:underline truncate"
                          >
                            {plant ? plant.name : 'Slettet plante'}
                          </button>
                        </div>
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#8da399] mt-0.5">
                          <span className="font-mono-num">{log.datetime.replace('T', ' ')}</span>
                          <span>·</span>
                          <span>{getStageLabel(log.stage)}</span>
                          {plant && (
                            <>
                              <span>·</span>
                              <span>{getMediumLabel(plant.medium)}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        aria-label="Slet log"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6d857a] hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Key Metrics Row (clean tabular typography, no pill clutter) */}
                    {(log.liters > 0 || log.ph || log.ec || log.temp || log.rh || log.waterTemp) && (
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-1 border-t border-white/[0.06] text-xs">
                        {log.liters > 0 && (
                          <div>
                            <span className="text-[#8da399]">Vand </span>
                            <span className="font-mono-num font-semibold text-white">
                              {log.liters} L
                            </span>
                            {log.waterSource !== 'tap' && (
                              <span className="font-mono-num text-[#8da399]">
                                {' '}
                                ({log.roPct}% RO)
                              </span>
                            )}
                          </div>
                        )}
                        {log.epsomMl > 0 && (
                          <div>
                            <span className="text-[#8da399]">Epsom </span>
                            <span className="font-mono-num font-semibold text-emerald-300">
                              {log.epsomMl} ml
                            </span>
                          </div>
                        )}
                        {log.ph && (
                          <div>
                            <span className="text-[#8da399]">pH </span>
                            <span className="font-mono-num font-semibold text-white">{log.ph}</span>
                          </div>
                        )}
                        {log.ec && (
                          <div>
                            <span className="text-[#8da399]">EC </span>
                            <span className="font-mono-num font-semibold text-white">
                              {log.ec} mS
                            </span>
                          </div>
                        )}
                        {log.waterTemp && (
                          <div>
                            <span className="text-[#8da399]">Vandtemp </span>
                            <span className="font-mono-num font-semibold text-cyan-300">
                              {log.waterTemp} °C
                            </span>
                          </div>
                        )}
                        {(log.temp || log.rh) && (
                          <div>
                            <span className="text-[#8da399]">Klima </span>
                            <span className="font-mono-num font-semibold text-white">
                              {log.temp || '–'}°C / {log.rh || '–'}%
                            </span>
                            {logVpd && (
                              <span className="font-mono-num text-emerald-300">
                                {' '}
                                · {logVpd} kPa
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Nutrients List */}
                    {log.nutrients.length > 0 && (
                      <div className="text-xs text-[#b7c9c1] leading-relaxed">
                        <span className="text-[#8da399]">Gødning: </span>
                        {log.nutrients
                          .map(
                            (n) =>
                              `${n.name} (${n.mlPerL} ml/L${
                                log.liters > 0 ? ` · ${(n.mlPerL * log.liters).toFixed(1)} ml` : ''
                              })`
                          )
                          .join(' · ')}
                      </div>
                    )}

                    {log.notes && (
                      <p className="text-sm text-[#d2dfd9] leading-relaxed whitespace-pre-wrap">
                        {log.notes}
                      </p>
                    )}

                    {log.photo && (
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(log.photo)}
                        className="block rounded-xl overflow-hidden border border-white/10 max-w-xs"
                      >
                        <img
                          src={log.photo}
                          alt={`Foto fra ${log.action}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-44 object-cover"
                        />
                      </button>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Luk foto"
            className="fixed top-4 right-4 min-w-[44px] min-h-[44px] rounded-full bg-white/10 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxPhoto}
            alt="Plantefoto i fuld størrelse"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
