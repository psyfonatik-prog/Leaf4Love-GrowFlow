import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
import {
  calcRecommendedEpsomMlPerL,
  MEDIUM_REFERENCE_PROFILES,
  NUTRIENT_LINE_LABELS,
  NUTRIENT_RECIPES,
  STAGE_LABELS,
} from '../data/growData';
import type { MediumKey, NutrientItem, NutrientLineKey, StageKey } from '../types';

export const NutrientsView: React.FC = () => {
  const [medium, setMedium] = useState<MediumKey>('dwc');
  const [line, setLine] = useState<NutrientLineKey>('plagron_cocos');
  const [stage, setStage] = useState<StageKey>('veg');
  const [liters, setLiters] = useState(20);
  const [roPct, setRoPct] = useState(65.5);
  const [epsomMlPerL, setEpsomMlPerL] = useState(5.0);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [customItems, setCustomItems] = useState<NutrientItem[]>([]);

  const baseRecipe = useMemo(() => NUTRIENT_RECIPES[line]?.[stage] ?? [], [line, stage]);
  const profile = MEDIUM_REFERENCE_PROFILES[medium];
  const stageTarget = profile.stages[stage];

  const roLiters = +(liters * (roPct / 100)).toFixed(2);
  const tapLiters = +(liters - roLiters).toFixed(2);
  const totalEpsomMl = +(liters * epsomMlPerL).toFixed(1);

  const handleRoSlider = (val: number) => {
    setRoPct(val);
    setEpsomMlPerL(calcRecommendedEpsomMlPerL(val));
  };

  const resetOverrides = () => {
    setOverrides({});
    setCustomItems([]);
    setRoPct(65.5);
    setEpsomMlPerL(5.0);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Gødning, RO-vand & Epsomsalt</h2>
          <p className="text-xs text-[#8da399]">
            Præcis dosering til tank eller vandkande med Nordborg RO-balance
          </p>
        </div>
        <button
          type="button"
          onClick={resetOverrides}
          className="touch-press min-h-[40px] px-3.5 rounded-xl bg-[#101916] border border-white/10 text-xs font-medium text-[#b7c9c1] hover:text-white inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Nulstil standard</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
          {/* Medium & Line */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="nut-medium" className="text-xs font-medium text-[#9fb3aa]">
                Medie
              </label>
              <select
                id="nut-medium"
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
              <label htmlFor="nut-stage" className="text-xs font-medium text-[#9fb3aa]">
                Vækstfase
              </label>
              <select
                id="nut-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as StageKey)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {(Object.keys(STAGE_LABELS) as StageKey[]).map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="nut-line" className="text-xs font-medium text-[#9fb3aa]">
              Gødningsserie
            </label>
            <select
              id="nut-line"
              value={line}
              onChange={(e) => {
                setLine(e.target.value as NutrientLineKey);
                setOverrides({});
              }}
              className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {(Object.keys(NUTRIENT_LINE_LABELS) as NutrientLineKey[]).map((k) => (
                <option key={k} value={k}>
                  {NUTRIENT_LINE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          {/* Tank Volume */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <label htmlFor="nut-liters" className="font-medium text-[#9fb3aa]">
                Tank / Vandmængde
              </label>
              <span className="font-mono-num font-bold text-white">{liters} L</span>
            </div>
            <input
              id="nut-liters"
              type="range"
              min="1"
              max="100"
              step="1"
              value={liters}
              onChange={(e) => setLiters(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 h-2"
            />
            <div className="flex gap-2">
              {[5, 10, 15, 20, 40].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLiters(preset)}
                  className={`flex-1 min-h-[36px] rounded-lg text-xs font-mono-num border transition-colors ${
                    liters === preset
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200 font-semibold'
                      : 'bg-[#0a120f] border-white/10 text-[#9fb3aa]'
                  }`}
                >
                  {preset}L
                </button>
              ))}
            </div>
          </div>

          {/* RO Blend */}
          <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-3.5 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#9fb3aa]">RO / Postevand</span>
              <span className="font-mono-num text-emerald-300 font-semibold">
                {roPct.toFixed(1)}% RO / {(100 - roPct).toFixed(1)}% Postevand
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="0.5"
              value={roPct}
              onChange={(e) => handleRoSlider(parseFloat(e.target.value))}
              className="w-full accent-emerald-500 h-2"
            />
            <div className="grid grid-cols-2 gap-3 text-xs font-mono-num">
              <div className="rounded-lg bg-[#101916] p-2.5 border border-white/[0.06]">
                <div className="text-[#8da399]">RO-vand</div>
                <div className="text-base font-bold text-white mt-0.5">{roLiters} L</div>
              </div>
              <div className="rounded-lg bg-[#101916] p-2.5 border border-white/[0.06]">
                <div className="text-[#8da399]">Postevand</div>
                <div className="text-base font-bold text-white mt-0.5">{tapLiters} L</div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#9fb3aa]">Epsomsalt stamopløsning (100 g/L)</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {epsomMlPerL.toFixed(1)} ml/L · {totalEpsomMl} ml total
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={epsomMlPerL}
                onChange={(e) => setEpsomMlPerL(parseFloat(e.target.value))}
                className="w-full accent-emerald-500 h-2"
              />
            </div>
          </div>
        </div>

        {/* Mixing Recipe & Target Matrix */}
        <div className="lg:col-span-7 space-y-5">
          {/* Targets Summary */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Mål-pH · {stageTarget.label}</div>
              <div className="text-2xl font-bold font-mono-num text-emerald-300 mt-1">
                {stageTarget.ph}
              </div>
            </div>
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Mål-EC · {stageTarget.label}</div>
              <div className="text-2xl font-bold font-mono-num text-cyan-300 mt-1">
                {stageTarget.ec} <span className="text-xs font-normal text-[#8da399]">mS/cm</span>
              </div>
            </div>
          </div>

          {/* Recipe Breakdown Table */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Blandeskema til {liters} L ({STAGE_LABELS[stage]})
              </h3>
              <button
                type="button"
                onClick={() => setCustomItems((prev) => [...prev, { name: 'CalMag / Additiv', mlPerL: 1.0 }])}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#0a120f] border border-white/10 text-xs font-medium text-emerald-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Additiv</span>
              </button>
            </div>

            {baseRecipe.length === 0 && customItems.length === 0 ? (
              <p className="text-sm text-[#8da399] py-4">
                Flush-fase: Brug kun rent pH-justeret vand (EC 0.2–0.4 mS/cm) uden basegødning.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {/* Epsom first when > 0 */}
                {epsomMlPerL > 0 && (
                  <div className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-white">Epsomsalt stamopløsning (100 g/L)</div>
                      <div className="text-xs text-[#8da399]">Tilsættes før A+B i RO-blanding</div>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <div className="font-bold text-emerald-300">{totalEpsomMl} ml</div>
                      <div className="text-xs text-[#8da399]">{epsomMlPerL.toFixed(1)} ml/L</div>
                    </div>
                  </div>
                )}

                {baseRecipe.map((item) => {
                  const key = `${line}-${stage}-${item.name}`;
                  const mlPerL = overrides[key] ?? item.mlPerL;
                  const total = +(mlPerL * liters).toFixed(1);
                  return (
                    <div key={item.name} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{item.name}</div>
                        <div className="text-xs text-[#8da399]">Standard {item.mlPerL} ml/L</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          aria-label={`${item.name} ml pr liter`}
                          value={mlPerL}
                          onChange={(e) =>
                            setOverrides((prev) => ({
                              ...prev,
                              [key]: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          className="w-20 min-h-[40px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm font-mono-num text-white text-right"
                        />
                        <div className="w-20 text-right font-mono-num">
                          <div className="text-sm font-bold text-white">{total} ml</div>
                          <div className="text-[11px] text-[#8da399]">i {liters} L</div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {customItems.map((item, idx) => (
                  <div key={idx} className="py-3 flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        setCustomItems((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c))
                        )
                      }
                      className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
                    />
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={item.mlPerL}
                      onChange={(e) =>
                        setCustomItems((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, mlPerL: parseFloat(e.target.value) || 0 } : c
                          )
                        )
                      }
                      className="w-20 min-h-[40px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm font-mono-num text-white text-right"
                    />
                    <div className="w-16 text-right text-sm font-mono-num font-bold text-white">
                      {(item.mlPerL * liters).toFixed(1)} ml
                    </div>
                    <button
                      type="button"
                      onClick={() => setCustomItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Fjern additiv"
                      className="min-w-[36px] min-h-[40px] flex items-center justify-center text-[#8da399] hover:text-rose-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Medium Reference Matrix */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white">{profile.title}</h3>
              <p className="text-xs text-[#8da399] mt-0.5">{profile.subtitle}</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(Object.keys(profile.stages) as StageKey[]).map((k) => {
                const st = profile.stages[k];
                const isCurrent = k === stage;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setStage(k)}
                    className={`text-left rounded-xl p-3 border transition-colors ${
                      isCurrent
                        ? 'bg-emerald-500/15 border-emerald-500/45'
                        : 'bg-[#0a120f] border-white/[0.06] hover:border-white/15'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white">{st.label}</div>
                    <div className="text-xs font-mono-num text-emerald-300 mt-1">pH {st.ph}</div>
                    <div className="text-xs font-mono-num text-cyan-300">EC {st.ec}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
