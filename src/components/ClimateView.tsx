import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Plus,
  Sun,
  Thermometer,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Brush,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  calcLeafVpd,
  calcRoomEffectivePpfd,
  DLI_TARGETS,
  extractSensorCsvMeta,
  getVpdStatus,
  parseFirstNumericValue,
  parseInkbirdCsvText,
  VPD_STAGE_RANGES,
} from '../data/growData';
import type { AppState, ClimateSubTab, GrowLogEntry, GrowRoom, InkbirdPoint } from '../types';
import { AcInfinityParserView } from './AcInfinityParserView';

interface ClimateViewProps {
  state: AppState;
  subTab: ClimateSubTab;
  onSubTabChange: (t: ClimateSubTab) => void;
  onSaveRoom: (room: GrowRoom) => void;
  onDeleteRoom: (id: string) => void;
  onImportInkbird: (points: InkbirdPoint[]) => void;
  onClearInkbird: () => void;
  onAddLogs: (entries: GrowLogEntry[]) => void;
  onToast: (msg: string) => void;
}

const MATRIX_TEMPS = [18, 20, 22, 24, 26, 28, 30];
const MATRIX_RHS = [40, 45, 50, 55, 60, 65, 70, 75, 80];

async function readCsvSmart(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  // Detect UTF-16 LE / BE BOM (common in Inkbird exports)
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buf);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(buf);
  }
  return new TextDecoder('utf-8').decode(buf);
}

export const ClimateView: React.FC<ClimateViewProps> = ({
  state,
  subTab,
  onSubTabChange,
  onSaveRoom,
  onDeleteRoom,
  onImportInkbird,
  onClearInkbird,
  onAddLogs,
  onToast,
}) => {
  // VPD Calculator state
  const [airTemp, setAirTemp] = useState(25.0);
  const [rh, setRh] = useState(60);
  const [leafOffset, setLeafOffset] = useState(-1.5);
  const [vpdStage, setVpdStage] = useState<keyof typeof VPD_STAGE_RANGES>('veg');

  // DLI Calculator state
  const [dliRoomId, setDliRoomId] = useState(state.rooms[0]?.id ?? '');
  const [dliPpfd, setDliPpfd] = useState(() => {
    const r = state.rooms[0];
    return r ? calcRoomEffectivePpfd(r).ppfd || 650 : 650;
  });
  const [dliHours, setDliHours] = useState(18);
  const [dliStage, setDliStage] = useState<keyof typeof DLI_TARGETS>('veg');

  // Room CRUD state
  const [editRoomId, setEditRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomSize, setRoomSize] = useState('120x120x200');
  const [roomLamp, setRoomLamp] = useState('');
  const [roomWatt, setRoomWatt] = useState('480');
  const [roomPct, setRoomPct] = useState('80');
  const [roomHeight, setRoomHeight] = useState('45');
  const [roomPpfd, setRoomPpfd] = useState('');
  const [roomVent, setRoomVent] = useState('');
  const [roomNotes, setRoomNotes] = useState('');

  const currentVpd = useMemo(
    () => calcLeafVpd(airTemp, rh, leafOffset),
    [airTemp, rh, leafOffset]
  );
  const vpdInfo = useMemo(() => getVpdStatus(currentVpd, vpdStage), [currentVpd, vpdStage]);

  const currentDli = useMemo(() => (dliPpfd * dliHours * 3600) / 1000000, [dliPpfd, dliHours]);
  const dliTarget = DLI_TARGETS[dliStage];
  const dliStatus =
    currentDli < dliTarget.min ? 'low' : currentDli > dliTarget.max ? 'high' : 'optimal';

  const applyRoomToDli = (rid: string) => {
    setDliRoomId(rid);
    const r = state.rooms.find((room) => room.id === rid);
    if (r) {
      const eff = calcRoomEffectivePpfd(r);
      if (eff.ppfd > 0) setDliPpfd(eff.ppfd);
    }
  };

  // VPD History Source Filter ('all' | 'log' | 'inkbird')
  const [vpdSource, setVpdSource] = useState<'all' | 'log' | 'inkbird'>('all');

  // Combined VPD History from Growlogs and/or Inkbird CSV
  const vpdHistory = useMemo(() => {
    const combined: Array<{
      sortKey: string;
      ts: string;
      temp: number | null;
      rh: number | null;
      vpd: number | null;
      src: 'log' | 'inkbird';
    }> = [];

    if (vpdSource === 'all' || vpdSource === 'log') {
      for (const l of state.logs) {
        const t = parseFirstNumericValue(l.temp);
        const h = parseFirstNumericValue(l.rh);
        if (t === null || h === null || h <= 0) continue;
        const cleanTs = (l.datetime || '').replace('T', ' ');
        combined.push({
          sortKey: cleanTs,
          ts: `[Log] ${cleanTs.slice(5, 16)}`,
          temp: t,
          rh: h,
          vpd: +calcLeafVpd(t, h, leafOffset).toFixed(2),
          src: 'log',
        });
      }
    }

    if (vpdSource === 'all' || vpdSource === 'inkbird') {
      for (const p of state.inkbirdPoints) {
        if (!p || p.temp === null || p.rh === null) continue;
        const safeTs = typeof p.ts === 'string' ? p.ts : '';
        if (!safeTs) continue;
        combined.push({
          sortKey: safeTs,
          ts: safeTs.slice(5, 16),
          temp: p.temp,
          rh: p.rh,
          vpd:
            typeof p.sensorVpd === 'number'
              ? p.sensorVpd
              : +calcLeafVpd(p.temp, p.rh, leafOffset).toFixed(2),
          src: 'inkbird',
        });
      }
    }

    combined.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    return combined;
  }, [state.logs, state.inkbirdPoints, leafOffset, vpdSource]);

  // Sensor CSV stats (uses AC Infinity sensorVpd directly if present, otherwise computes Leaf-VPD)
  const inkbirdChartPoints = useMemo(
    () =>
      state.inkbirdPoints
        .filter((p) => Boolean(p && typeof p.ts === 'string' && p.ts.length > 0))
        .map((p) => ({
          ...p,
          vpd:
            typeof p.sensorVpd === 'number'
              ? p.sensorVpd
              : p.temp !== null && p.rh !== null
                ? +calcLeafVpd(p.temp, p.rh, leafOffset).toFixed(2)
                : p.vpd,
        })),
    [state.inkbirdPoints, leafOffset]
  );

  const hasDirectSensorVpd = useMemo(
    () => state.inkbirdPoints.some((p) => typeof p.sensorVpd === 'number'),
    [state.inkbirdPoints]
  );

  const inkbirdStats = useMemo(() => {
    const pts = inkbirdChartPoints;
    if (!pts.length) return null;
    const temps = pts.map((p) => p.temp).filter((v): v is number => v !== null);
    const rhs = pts.map((p) => p.rh).filter((v): v is number => v !== null);
    const vpds = pts.map((p) => p.vpd).filter((v): v is number => v !== null);
    const avg = (arr: number[]) =>
      arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    return {
      count: pts.length,
      tempCount: temps.length,
      rhCount: rhs.length,
      vpdCount: vpds.length,
      tempAvg: avg(temps),
      tempMin: temps.length ? Math.min(...temps) : null,
      tempMax: temps.length ? Math.max(...temps) : null,
      rhAvg: avg(rhs),
      rhMin: rhs.length ? Math.min(...rhs) : null,
      rhMax: rhs.length ? Math.max(...rhs) : null,
      vpdAvg: avg(vpds),
      vpdMin: vpds.length ? Math.min(...vpds) : null,
      vpdMax: vpds.length ? Math.max(...vpds) : null,
    };
  }, [inkbirdChartPoints]);

  const handleInkbirdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const collected: InkbirdPoint[] = [];
    let acDeviceName: string | undefined;
    let detectedLeafOffset: number | null = null;
    for (const file of files) {
      const text = await readCsvSmart(file);
      const meta = extractSensorCsvMeta(text);
      if (meta.isAcInfinity) {
        if (meta.deviceName) acDeviceName = meta.deviceName;
        if (typeof meta.leafOffset === 'number') detectedLeafOffset = meta.leafOffset;
      }
      const pts = parseInkbirdCsvText(text);
      collected.push(...pts);
    }
    e.target.value = '';
    if (!collected.length) {
      onToast('Ingen gyldige Inkbird eller AC Infinity-målinger fundet i CSV-filen.');
      return;
    }
    if (detectedLeafOffset !== null) {
      setLeafOffset(detectedLeafOffset);
    }
    onImportInkbird(collected);
    if (acDeviceName || collected.some((p) => typeof p.sensorVpd === 'number')) {
      onToast(
        `Importerede ${collected.length} AC Infinity-målinger${acDeviceName ? ` (${acDeviceName})` : ''} inkl. VPD.`
      );
      return;
    }
    const hasTemp =
      collected.some((p) => p.temp !== null) || state.inkbirdPoints.some((p) => p.temp !== null);
    const hasRh =
      collected.some((p) => p.rh !== null) || state.inkbirdPoints.some((p) => p.rh !== null);
    if (hasTemp && !hasRh) {
      onToast(`Importerede ${collected.length} varme-målinger — upload nu fugt-CSV (%RH) for Blad-VPD.`);
    } else if (!hasTemp && hasRh) {
      onToast(`Importerede ${collected.length} fugt-målinger — upload nu varme-CSV (°C) for Blad-VPD.`);
    } else {
      onToast(`Importerede ${collected.length} målinger — varme & fugt er tidsjusteret til Blad-VPD.`);
    }
  };

  const resetRoomForm = () => {
    setEditRoomId(null);
    setRoomName('');
    setRoomSize('120x120x200');
    setRoomLamp('');
    setRoomWatt('480');
    setRoomPct('80');
    setRoomHeight('45');
    setRoomPpfd('');
    setRoomVent('');
    setRoomNotes('');
  };

  const startEditRoom = (r: GrowRoom) => {
    setEditRoomId(r.id);
    setRoomName(r.name);
    setRoomSize(r.size);
    setRoomLamp(r.lamp);
    setRoomWatt(String(r.lampWatt || ''));
    setRoomPct(String(r.lampPct || ''));
    setRoomHeight(String(r.lampHeight || '45'));
    setRoomPpfd(r.lampPpfd ? String(r.lampPpfd) : '');
    setRoomVent(r.vent);
    setRoomNotes(r.notes);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    onSaveRoom({
      id: editRoomId ?? `room-${Date.now()}`,
      name: roomName.trim(),
      size: roomSize.trim() || '120x120x200',
      lamp: roomLamp.trim() || 'LED Grow Light',
      lampWatt: parseFloat(roomWatt) || 0,
      lampPct: parseFloat(roomPct) || 100,
      lampHeight: parseFloat(roomHeight) || 45,
      lampPpfd: parseFloat(roomPpfd) || 0,
      vent: roomVent.trim(),
      notes: roomNotes.trim(),
    });
    resetRoomForm();
  };

  return (
    <div className="space-y-6">
      {/* Segmented Sub-Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Klima, Inkbird & Growrooms</h2>
          <p className="text-xs text-[#8da399]">
            Blad-VPD, daglig lysmængde (DLI), CSV-grafer og teltstyring
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[#101916] border border-white/[0.08] shrink-0">
          {(
            [
              { id: 'vpd', label: 'VPD & DLI' },
              { id: 'inkbird', label: 'Sensor CSV' },
              { id: 'acinfinity', label: 'AC Infinity' },
              { id: 'rooms', label: 'Growrooms' },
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

      {/* SUB-TAB 1: VPD & DLI */}
      {subTab === 'vpd' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* VPD Calculator */}
            <div className="lg:col-span-6 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-base font-bold text-white">Blad-VPD Beregner</h3>
                </div>
                <select
                  aria-label="VPD vækstfase"
                  value={vpdStage}
                  onChange={(e) => setVpdStage(e.target.value as keyof typeof VPD_STAGE_RANGES)}
                  className="min-h-[38px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-xs text-white"
                >
                  {(Object.keys(VPD_STAGE_RANGES) as Array<keyof typeof VPD_STAGE_RANGES>).map(
                    (k) => (
                      <option key={k} value={k}>
                        {VPD_STAGE_RANGES[k].label}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* Big Readout */}
              <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#8da399]">Aktuel Blad-VPD</div>
                  <div className="text-3xl font-extrabold font-mono-num text-white mt-0.5">
                    {currentVpd.toFixed(2)}{' '}
                    <span className="text-sm font-normal text-[#8da399]">kPa</span>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`text-xs font-bold ${
                      vpdInfo.status === 'optimal'
                        ? 'text-emerald-400'
                        : vpdInfo.status === 'low'
                          ? 'text-sky-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {vpdInfo.label}
                  </div>
                  <div className="text-xs font-mono-num text-[#8da399] mt-0.5">
                    Mål: {VPD_STAGE_RANGES[vpdStage].min.toFixed(1)}–
                    {VPD_STAGE_RANGES[vpdStage].max.toFixed(1)} kPa
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#b7c9c1] leading-relaxed">{vpdInfo.advice}</p>

              {/* Sliders */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#9fb3aa]">Lufttemperatur</span>
                    <span className="font-mono-num font-bold text-white">
                      {airTemp.toFixed(1)} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min="16"
                    max="34"
                    step="0.5"
                    value={airTemp}
                    onChange={(e) => setAirTemp(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 h-2"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#9fb3aa]">Relativ luftfugtighed (RH)</span>
                    <span className="font-mono-num font-bold text-white">{rh}%</span>
                  </div>
                  <input
                    type="range"
                    min="30"
                    max="85"
                    step="1"
                    value={rh}
                    onChange={(e) => setRh(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 h-2"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#9fb3aa]">Bladtemperatur-offset</span>
                    <span className="font-mono-num font-bold text-white">
                      {leafOffset.toFixed(1)} °C (Blad {(airTemp + leafOffset).toFixed(1)} °C)
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-4"
                    max="1"
                    step="0.5"
                    value={leafOffset}
                    onChange={(e) => setLeafOffset(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 h-2"
                  />
                </div>
              </div>
            </div>

            {/* DLI Calculator */}
            <div className="lg:col-span-6 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-400" />
                  <h3 className="text-base font-bold text-white">DLI Lysberegner</h3>
                </div>
                <select
                  aria-label="Hent lys fra Growroom"
                  value={dliRoomId}
                  onChange={(e) => applyRoomToDli(e.target.value)}
                  className="min-h-[38px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-xs text-white"
                >
                  <option value="">Manuel PPFD</option>
                  {state.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-[#8da399]">Daily Light Integral (DLI)</div>
                  <div className="text-3xl font-extrabold font-mono-num text-white mt-0.5">
                    {currentDli.toFixed(1)}{' '}
                    <span className="text-sm font-normal text-[#8da399]">mol/m²/d</span>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`text-xs font-bold ${
                      dliStatus === 'optimal'
                        ? 'text-emerald-400'
                        : dliStatus === 'low'
                          ? 'text-sky-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {dliStatus === 'optimal'
                      ? 'Optimalt DLI-niveau'
                      : dliStatus === 'low'
                        ? 'For lav DLI'
                        : 'For høj DLI'}
                  </div>
                  <div className="text-xs font-mono-num text-[#8da399] mt-0.5">
                    Mål: {dliTarget.min}–{dliTarget.max} mol/m²/d
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#9fb3aa]">PPFD ved baldakin</span>
                    <span className="font-mono-num font-bold text-white">
                      {dliPpfd} µmol/m²/s
                    </span>
                  </div>
                  <input
                    type="range"
                    min="100"
                    max="1400"
                    step="10"
                    value={dliPpfd}
                    onChange={(e) => setDliPpfd(parseFloat(e.target.value))}
                    className="w-full accent-amber-400 h-2"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[#9fb3aa]">Lystimer pr. døgn</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[12, 18, 20, 24].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setDliHours(h)}
                          className={`min-h-[40px] rounded-lg text-xs font-mono-num font-semibold border ${
                            dliHours === h
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                              : 'bg-[#0a120f] border-white/10 text-[#9fb3aa]'
                          }`}
                        >
                          {h}t
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="dli-stage-sel" className="text-xs text-[#9fb3aa]">
                      Mål-fase
                    </label>
                    <select
                      id="dli-stage-sel"
                      value={dliStage}
                      onChange={(e) => setDliStage(e.target.value as keyof typeof DLI_TARGETS)}
                      className="w-full min-h-[40px] rounded-lg bg-[#0a120f] border border-white/10 px-2.5 text-xs text-white"
                    >
                      {(Object.keys(DLI_TARGETS) as Array<keyof typeof DLI_TARGETS>).map((k) => (
                        <option key={k} value={k}>
                          {DLI_TARGETS[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive VPD Matrix Heatmap */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                VPD Matrix ({VPD_STAGE_RANGES[vpdStage].label})
              </h3>
              <span className="text-xs text-[#8da399]">
                Tryk på en celle for at vælge temp/RH · Blad-offset {leafOffset.toFixed(1)} °C
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center font-mono-num text-xs border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-[#8da399] font-medium">°C \ RH</th>
                    {MATRIX_RHS.map((h) => (
                      <th key={h} className="p-2 text-[#9fb3aa] font-medium">
                        {h}%
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MATRIX_TEMPS.map((t) => (
                    <tr key={t} className="border-t border-white/[0.05]">
                      <td className="p-2 text-left font-semibold text-[#c7d6cf]">{t}°</td>
                      {MATRIX_RHS.map((h) => {
                        const v = calcLeafVpd(t, h, leafOffset);
                        const range = VPD_STAGE_RANGES[vpdStage];
                        const isOpt = v >= range.min && v <= range.max;
                        const isLow = v < range.min;
                        const cellBg = isOpt
                          ? 'bg-emerald-500/25 text-emerald-200'
                          : isLow
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-rose-500/15 text-rose-300';
                        return (
                          <td key={h} className="p-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAirTemp(t);
                                setRh(h);
                              }}
                              className={`w-full min-h-[34px] rounded-lg transition-transform active:scale-95 ${cellBg} ${
                                Math.round(airTemp) === t && Math.round(rh / 5) * 5 === h
                                  ? 'ring-2 ring-white'
                                  : ''
                              }`}
                            >
                              {v.toFixed(2)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Combined VPD History (Growlog + Inkbird) */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">VPD-historik (Growlog & Inkbird)</h3>
                <p className="text-xs text-[#8da399]">
                  Viser manuelle målinger fra din Growlog og/eller tidsjusterede Inkbird CSV-data (offset{' '}
                  {leafOffset.toFixed(1)} °C)
                </p>
              </div>
              <select
                aria-label="Datakilde til VPD-historik"
                value={vpdSource}
                onChange={(e) => setVpdSource(e.target.value as 'all' | 'log' | 'inkbird')}
                className="min-h-[38px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-xs text-white"
              >
                <option value="all">Alle data (Growlog + Sensor CSV)</option>
                <option value="log">Kun manuelle Growlogs</option>
                <option value="inkbird">Kun Inkbird / AC Infinity CSV</option>
              </select>
            </div>

            {vpdHistory.length < 1 ? (
              <p className="text-xs text-[#8da399] py-4">
                Ingen klimadata fundet for den valgte kilde endnu. Indtast Luft °C + RH % i Growlog eller
                upload dine Inkbird CSV-filer under Inkbird CSV.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={vpdHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="ts" stroke="#6d857a" fontSize={10} minTickGap={28} />
                    <YAxis yAxisId="left" stroke="#9fb3aa" fontSize={11} />
                    <YAxis
                      yAxisId="vpd"
                      orientation="right"
                      domain={[0, 2.5]}
                      stroke="#34d399"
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
                      yAxisId="left"
                      type="monotone"
                      dataKey="temp"
                      name="Varme (°C)"
                      stroke="#fbbf24"
                      strokeWidth={1.8}
                      dot={vpdHistory.length <= 30 ? { r: 3 } : false}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="rh"
                      name="Fugt (% RH)"
                      stroke="#38bdf8"
                      strokeWidth={1.8}
                      dot={vpdHistory.length <= 30 ? { r: 3 } : false}
                    />
                    <Line
                      yAxisId="vpd"
                      type="monotone"
                      dataKey="vpd"
                      name="Blad-VPD (kPa)"
                      stroke="#34d399"
                      strokeWidth={2.2}
                      dot={vpdHistory.length <= 30 ? { r: 3.5 } : false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: INKBIRD & AC INFINITY CSV */}
      {subTab === 'inkbird' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">
                Inkbird & AC Infinity Cloudcom B1 CSV-import
              </h3>
              <p className="text-xs text-[#8da399] mt-0.5 leading-relaxed">
                Upload samlede filer fra AC Infinity Cloudcom B1 (Temp, RH & VPD) eller separate
                Inkbird varme- og fugt-CSV-filer. Understøtter UTF-8, UTF-16, komma og semikolon.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <label className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4" />
                <span>Upload CSV</span>
                <input
                  type="file"
                  accept=".csv,.txt,text/csv"
                  multiple
                  onChange={handleInkbirdUpload}
                  className="hidden"
                />
              </label>
              {state.inkbirdPoints.length > 0 && (
                <button
                  type="button"
                  onClick={onClearInkbird}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0a120f] border border-white/10 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                >
                  Ryd data
                </button>
              )}
            </div>
          </div>

          {inkbirdStats ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
                  <div className="text-xs text-[#8da399]">Målinger</div>
                  <div className="text-2xl font-bold font-mono-num text-white mt-1">
                    {inkbirdStats.count}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
                  <div className="text-xs text-[#8da399]">Gns. Temperatur</div>
                  <div className="text-2xl font-bold font-mono-num text-amber-300 mt-1">
                    {inkbirdStats.tempAvg !== null ? `${inkbirdStats.tempAvg.toFixed(1)} °C` : '–'}
                  </div>
                  {inkbirdStats.tempMin !== null && inkbirdStats.tempMax !== null && (
                    <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                      Min {inkbirdStats.tempMin.toFixed(1)}° · Max {inkbirdStats.tempMax.toFixed(1)}°
                    </div>
                  )}
                </div>
                <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
                  <div className="text-xs text-[#8da399]">Gns. Luftfugtighed</div>
                  <div className="text-2xl font-bold font-mono-num text-sky-300 mt-1">
                    {inkbirdStats.rhAvg !== null ? `${inkbirdStats.rhAvg.toFixed(1)} %` : '–'}
                  </div>
                  {inkbirdStats.rhMin !== null && inkbirdStats.rhMax !== null && (
                    <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                      Min {inkbirdStats.rhMin.toFixed(0)}% · Max {inkbirdStats.rhMax.toFixed(0)}%
                    </div>
                  )}
                </div>
                <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
                  <div className="text-xs text-[#8da399]">Gns. Blad-VPD</div>
                  <div className="text-2xl font-bold font-mono-num text-emerald-300 mt-1">
                    {inkbirdStats.vpdAvg !== null ? `${inkbirdStats.vpdAvg.toFixed(2)} kPa` : '–'}
                  </div>
                  {inkbirdStats.vpdMin !== null && inkbirdStats.vpdMax !== null ? (
                    <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                      Min {inkbirdStats.vpdMin.toFixed(2)} · Max {inkbirdStats.vpdMax.toFixed(2)}
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-300/90 mt-0.5">
                      {inkbirdStats.tempCount === 0
                        ? 'Upload varme-CSV (°C)'
                        : inkbirdStats.rhCount === 0
                          ? 'Upload fugt-CSV (%RH)'
                          : 'Intet tids-overlap mellem filer'}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Varme (°C) & Luftfugtighed (% RH)
                  </h3>
                  <span className="text-xs text-[#8da399] font-mono-num">
                    {inkbirdStats.tempCount} temp · {inkbirdStats.rhCount} fugt ·{' '}
                    {inkbirdStats.vpdCount} Blad-VPD
                  </span>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={inkbirdChartPoints}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="ts" stroke="#6d857a" fontSize={10} minTickGap={30} />
                      <YAxis yAxisId="left" stroke="#fbbf24" fontSize={11} />
                      <YAxis yAxisId="right" orientation="right" stroke="#38bdf8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#101916',
                          borderColor: 'rgba(255,255,255,0.12)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="temp"
                        name="Temp (°C)"
                        stroke="#fbbf24"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="rh"
                        name="RH (%)"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Brush dataKey="ts" height={24} stroke="#10b981" fill="#0a120f" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {inkbirdStats.vpdCount > 0 && (
                <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      {hasDirectSensorVpd
                        ? 'VPD fra AC Infinity / Sensor CSV (kPa)'
                        : 'Beregnet Blad-VPD fra Inkbird (kPa)'}
                    </h3>
                    <span className="text-xs text-[#8da399] font-mono-num">
                      {hasDirectSensorVpd
                        ? `Direkte VPD fra CSV · Blad-offset ${leafOffset.toFixed(1)} °C`
                        : `Blad-offset ${leafOffset.toFixed(1)} °C · 1-min varme + 15-min fugt alignet`}
                    </span>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={inkbirdChartPoints}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="ts" stroke="#6d857a" fontSize={10} minTickGap={30} />
                        <YAxis domain={[0, 2.5]} stroke="#34d399" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#101916',
                            borderColor: 'rgba(255,255,255,0.12)',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="vpd"
                          name="Blad-VPD (kPa)"
                          stroke="#34d399"
                          strokeWidth={2.2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-[#101916] border border-white/[0.06] p-10 text-center">
              <p className="text-sm font-semibold text-white">Ingen Inkbird-data importeret endnu</p>
              <p className="text-xs text-[#8da399] mt-1 max-w-md mx-auto">
                Eksportér CSV fra Inkbird Pro / IBS-TH2 på din Android og upload filerne her for
                automatisk tidsjusteret Temp-, RH- og Blad-VPD-graf.
              </p>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: AC INFINITY PARSER */}
      {subTab === 'acinfinity' && (
        <AcInfinityParserView
          plants={state.plants}
          onImportToSensorHistory={onImportInkbird}
          onAddLogs={onAddLogs}
          onLeafOffsetDetected={(offset) => setLeafOffset(offset)}
          onToast={onToast}
        />
      )}

      {/* SUB-TAB 4: GROWROOMS */}
      {subTab === 'rooms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveRoom}
            className="lg:col-span-5 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editRoomId ? 'Redigér Growroom' : 'Tilføj Growroom / Telt'}
              </h3>
              {editRoomId && (
                <button
                  type="button"
                  onClick={resetRoomForm}
                  className="text-xs text-[#8da399] hover:text-white"
                >
                  Annuller
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-[#9fb3aa]">Navn</label>
                <input
                  required
                  placeholder="120×120 Blomstertelt"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[#9fb3aa]">Mål (cm)</label>
                <input
                  placeholder="120x120x200"
                  value={roomSize}
                  onChange={(e) => setRoomSize(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white font-mono-num"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9fb3aa]">Lampe</label>
              <input
                placeholder="Mars Hydro FC-E4800"
                value={roomLamp}
                onChange={(e) => setRoomLamp(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-[#9fb3aa]">Watt</label>
                <input
                  type="number"
                  value={roomWatt}
                  onChange={(e) => setRoomWatt(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#9fb3aa]">Dim %</label>
                <input
                  type="number"
                  value={roomPct}
                  onChange={(e) => setRoomPct(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#9fb3aa]">Højde cm</label>
                <input
                  type="number"
                  value={roomHeight}
                  onChange={(e) => setRoomHeight(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-[#9fb3aa]">Målt PPFD</label>
                <input
                  type="number"
                  placeholder="Auto"
                  value={roomPpfd}
                  onChange={(e) => setRoomPpfd(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-sm text-white font-mono-num"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9fb3aa]">Udsugning & Ventilation</label>
              <input
                placeholder="AC Infinity T6 + kulfilter"
                value={roomVent}
                onChange={(e) => setRoomVent(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#9fb3aa]">Noter</label>
              <input
                placeholder="Lysplan 18/6, natvarme osv."
                value={roomNotes}
                onChange={(e) => setRoomNotes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="touch-press w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{editRoomId ? 'Gem ændringer' : 'Opret Growroom'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {state.rooms.map((room) => {
              const eff = calcRoomEffectivePpfd(room);
              const plantsInRoom = state.plants.filter((p) => p.roomId === room.id);
              const activeWatt = Math.round((room.lampWatt || 0) * ((room.lampPct || 0) / 100));

              return (
                <article
                  key={room.id}
                  className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-white">{room.name}</h3>
                      <p className="text-xs text-[#8da399] mt-0.5">
                        {room.size} cm · {room.lamp} · {room.vent || 'Standard ventilation'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditRoom(room)}
                        aria-label={`Redigér ${room.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#9fb3aa] hover:text-white hover:bg-white/5"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoom(room.id)}
                        aria-label={`Slet ${room.name}`}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6d857a] hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/[0.06] font-mono-num text-xs">
                    <div>
                      <span className="text-[#8da399] block">Aktiv effekt</span>
                      <span className="text-white font-bold">
                        {activeWatt} W ({room.lampPct}%)
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8da399] block">
                        {eff.isMeasured ? 'Målt PPFD' : 'Est. PPFD'}
                      </span>
                      <span className="text-emerald-300 font-bold">{eff.ppfd} µmol</span>
                    </div>
                    <div>
                      <span className="text-[#8da399] block">Planter</span>
                      <span className="text-white font-bold">{plantsInRoom.length} stk.</span>
                    </div>
                  </div>

                  {room.notes && <p className="text-xs text-[#b7c9c1]">{room.notes}</p>}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
