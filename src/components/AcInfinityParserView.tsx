import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Moon,
  Send,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Brush,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  calcLeafVpd,
  exportAcInfinityCleanCsv,
  getNowLocalInput,
  mergeAcInfinityReports,
  parseAcInfinityCsv,
  VPD_STAGE_RANGES,
} from '../data/growData';
import type {
  AcInfinityPoint,
  AcInfinityReport,
  GrowLogEntry,
  InkbirdPoint,
  Plant,
} from '../types';

const AC_STORAGE_KEY = 'growflow_ac_infinity_report_v1';

const PORT_COLORS = ['#a78bfa', '#f472b6', '#2dd4bf', '#fb923c', '#60a5fa', '#facc15'];

const SAMPLE_CLOUDCOM_CSV = `Device ID,Hydroshoot
Export Time,"11/27/2026, 15:42:36"
Sample Frequency,1 MIN
Start Time,"11/27/2026, 00:01:00"
End Time,"11/27/2026, 15:42:59"
Temperature Units,℃
Leaf Temperature Offset,-1

Time,Temperature,Relative Humidity,VPD
"11/27/2026, 11:34:00",20.72,46.40,1.30
"11/27/2026, 11:35:00",26.89,48.40,1.90
"11/27/2026, 11:36:00",26.28,49.50,1.70
"11/27/2026, 11:37:00",26.28,49.50,1.70
"11/27/2026, 11:38:00",25.83,49.70,1.70
"11/27/2026, 11:39:00",25.44,50.40,1.60
"11/27/2026, 11:40:00",25.39,50.00,1.60
"11/27/2026, 11:41:00",26.17,48.60,1.70
"11/27/2026, 11:42:00",27.22,46.60,1.70
"11/27/2026, 11:43:00",27.50,45.80,1.80
"11/27/2026, 11:44:00",26.00,46.20,1.60`;

async function readCsvSmart(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buf);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(buf);
  }
  return new TextDecoder('utf-8').decode(buf);
}

function loadSavedReport(): AcInfinityReport | null {
  try {
    const raw = localStorage.getItem(AC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AcInfinityReport;
    if (!parsed || !Array.isArray(parsed.points) || !parsed.meta) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveReportLocal(report: AcInfinityReport | null) {
  try {
    if (!report) {
      localStorage.removeItem(AC_STORAGE_KEY);
      return;
    }
    const capped: AcInfinityReport =
      report.points.length > 4000
        ? {
            ...report,
            points: report.points.slice(report.points.length - 4000),
          }
        : report;
    localStorage.setItem(AC_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
}

function formatDurationMinutes(totalMin: number): string {
  const mins = Math.round(totalMin);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h} t ${rem} min` : `${h} t`;
}

function isHourInDayWindow(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return true;
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  return hour >= startHour || hour < endHour;
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface AcInfinityParserViewProps {
  plants: Plant[];
  onImportToSensorHistory: (points: InkbirdPoint[]) => void;
  onAddLogs: (entries: GrowLogEntry[]) => void;
  onLeafOffsetDetected: (offset: number) => void;
  onToast: (msg: string) => void;
}

export const AcInfinityParserView: React.FC<AcInfinityParserViewProps> = ({
  plants,
  onImportToSensorHistory,
  onAddLogs,
  onLeafOffsetDetected,
  onToast,
}) => {
  const [report, setReport] = useState<AcInfinityReport | null>(loadSavedReport);
  const [stage, setStage] = useState<keyof typeof VPD_STAGE_RANGES>('flower');
  const [useRecalcVpd, setUseRecalcVpd] = useState(false);
  const [customLeafOffset, setCustomLeafOffset] = useState<number>(() =>
    report ? report.meta.leafOffset : -1.0
  );
  const [lightsOnHour, setLightsOnHour] = useState(6);
  const [lightsOffHour, setLightsOffHour] = useState(24);
  const [groupMode, setGroupMode] = useState<'hour' | 'day'>('hour');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [selectedPlantId, setSelectedPlantId] = useState<string>(plants[0]?.id ?? '');

  useEffect(() => {
    if (!selectedPlantId && plants[0]?.id) {
      setSelectedPlantId(plants[0].id);
    }
  }, [plants, selectedPlantId]);

  const applyParsedReport = (next: AcInfinityReport, mergeWithExisting: boolean) => {
    if (!next.points.length) {
      onToast('Ingen gyldige AC Infinity-målinger fundet. Tjek at CSV indeholder Time, Temperature, RH eller VPD.');
      return;
    }
    const finalReport = mergeWithExisting ? mergeAcInfinityReports(report, next) : next;
    setReport(finalReport);
    setCustomLeafOffset(finalReport.meta.leafOffset);
    onLeafOffsetDetected(finalReport.meta.leafOffset);
    saveReportLocal(finalReport);
    onToast(
      `Parsede ${next.points.length} AC Infinity-målinger${finalReport.meta.deviceId ? ` (${finalReport.meta.deviceId})` : ''}.`
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    let combined: AcInfinityReport | null = null;
    for (const file of files) {
      const text = await readCsvSmart(file);
      const parsed = parseAcInfinityCsv(text, file.name);
      if (parsed.points.length > 0) {
        combined = mergeAcInfinityReports(combined, parsed);
      }
    }
    e.target.value = '';
    if (!combined || !combined.points.length) {
      onToast('Kunne ikke finde gyldige målinger i de valgte AC Infinity CSV-filer.');
      return;
    }
    applyParsedReport(combined, Boolean(report));
  };

  const handleParsePasted = () => {
    if (!pasteText.trim()) {
      onToast('Indsæt AC Infinity CSV-tekst først.');
      return;
    }
    const parsed = parseAcInfinityCsv(pasteText, 'Indsat CSV-tekst');
    if (parsed.points.length > 0) {
      applyParsedReport(parsed, false);
      setPasteOpen(false);
    } else {
      onToast('Ingen gyldige datalinjer fundet i teksten.');
    }
  };

  const handleClear = () => {
    setReport(null);
    saveReportLocal(null);
    onToast('AC Infinity Parser-data ryddet');
  };

  // Effective points with either direct AC Infinity VPD or recalculated Leaf-VPD
  const effectivePoints = useMemo<AcInfinityPoint[]>(() => {
    if (!report) return [];
    return report.points.map((p) => {
      const computedVpd =
        !useRecalcVpd && p.sensorVpd !== null
          ? p.sensorVpd
          : p.temp !== null && p.rh !== null
            ? +calcLeafVpd(p.temp, p.rh, customLeafOffset).toFixed(2)
            : p.vpd;
      return {
        ...p,
        vpd: computedVpd,
      };
    });
  }, [report, useRecalcVpd, customLeafOffset]);

  // Downsampled chart series for smooth mobile rendering when > 600 points
  const chartPoints = useMemo(() => {
    if (effectivePoints.length <= 600) {
      return effectivePoints.map((p) => ({
        ...p,
        shortTs: p.ts.slice(5, 16),
        ...(p.ports || {}),
      }));
    }
    const step = Math.ceil(effectivePoints.length / 600);
    return effectivePoints
      .filter((_, i) => i % step === 0 || i === effectivePoints.length - 1)
      .map((p) => ({
        ...p,
        shortTs: p.ts.slice(5, 16),
        ...(p.ports || {}),
      }));
  }, [effectivePoints]);

  const targetRange = VPD_STAGE_RANGES[stage];

  // Comprehensive analytics: summary, time-in-zone, day vs night
  const analytics = useMemo(() => {
    if (!report || !effectivePoints.length) return null;

    const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const temps = effectivePoints.map((p) => p.temp).filter((v): v is number => v !== null);
    const rhs = effectivePoints.map((p) => p.rh).filter((v): v is number => v !== null);
    const vpds = effectivePoints.map((p) => p.vpd).filter((v): v is number => v !== null);

    let lowCount = 0;
    let optCount = 0;
    let highCount = 0;
    for (const v of vpds) {
      if (v < targetRange.min) lowCount++;
      else if (v > targetRange.max) highCount++;
      else optCount++;
    }
    const vpdTotal = vpds.length || 1;
    const sampleMin = report.meta.sampleMinutes || 1;

    // Day vs Night split
    const dayTemps: number[] = [];
    const dayRhs: number[] = [];
    const dayVpds: number[] = [];
    const nightTemps: number[] = [];
    const nightRhs: number[] = [];
    const nightVpds: number[] = [];

    for (const p of effectivePoints) {
      const hr = new Date(p.epochMs).getHours();
      const isDay = isHourInDayWindow(hr, lightsOnHour, lightsOffHour === 24 ? 24 : lightsOffHour);
      if (isDay) {
        if (p.temp !== null) dayTemps.push(p.temp);
        if (p.rh !== null) dayRhs.push(p.rh);
        if (p.vpd !== null) dayVpds.push(p.vpd);
      } else {
        if (p.temp !== null) nightTemps.push(p.temp);
        if (p.rh !== null) nightRhs.push(p.rh);
        if (p.vpd !== null) nightVpds.push(p.vpd);
      }
    }

    const dayTempAvg = avg(dayTemps);
    const nightTempAvg = avg(nightTemps);
    const tempDelta =
      dayTempAvg !== null && nightTempAvg !== null ? +(dayTempAvg - nightTempAvg).toFixed(1) : null;

    return {
      count: effectivePoints.length,
      durationMin: effectivePoints.length * sampleMin,
      tempAvg: avg(temps),
      tempMin: temps.length ? Math.min(...temps) : null,
      tempMax: temps.length ? Math.max(...temps) : null,
      rhAvg: avg(rhs),
      rhMin: rhs.length ? Math.min(...rhs) : null,
      rhMax: rhs.length ? Math.max(...rhs) : null,
      vpdAvg: avg(vpds),
      vpdMin: vpds.length ? Math.min(...vpds) : null,
      vpdMax: vpds.length ? Math.max(...vpds) : null,
      lowCount,
      optCount,
      highCount,
      lowPct: Math.round((lowCount / vpdTotal) * 100),
      optPct: Math.round((optCount / vpdTotal) * 100),
      highPct: Math.round((highCount / vpdTotal) * 100),
      lowMin: lowCount * sampleMin,
      optMin: optCount * sampleMin,
      highMin: highCount * sampleMin,
      day: {
        count: Math.max(dayTemps.length, dayRhs.length),
        tempAvg: dayTempAvg,
        tempMax: dayTemps.length ? Math.max(...dayTemps) : null,
        rhAvg: avg(dayRhs),
        vpdAvg: avg(dayVpds),
      },
      night: {
        count: Math.max(nightTemps.length, nightRhs.length),
        tempAvg: nightTempAvg,
        tempMin: nightTemps.length ? Math.min(...nightTemps) : null,
        rhAvg: avg(nightRhs),
        rhMax: nightRhs.length ? Math.max(...nightRhs) : null,
        vpdAvg: avg(nightVpds),
      },
      tempDelta,
    };
  }, [report, effectivePoints, targetRange, lightsOnHour, lightsOffHour]);

  // Grouped hourly or daily breakdown table
  const groupedBuckets = useMemo(() => {
    if (!effectivePoints.length) return [];
    const map = new Map<
      string,
      { label: string; temps: number[]; rhs: number[]; vpds: number[]; count: number }
    >();
    for (const p of effectivePoints) {
      const key = groupMode === 'hour' ? `${p.ts.slice(0, 13)}:00` : p.ts.slice(0, 10);
      const label = groupMode === 'hour' ? p.ts.slice(5, 13) + ':00' : p.ts.slice(0, 10);
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { label, temps: [], rhs: [], vpds: [], count: 0 };
        map.set(key, bucket);
      }
      bucket.count++;
      if (p.temp !== null) bucket.temps.push(p.temp);
      if (p.rh !== null) bucket.rhs.push(p.rh);
      if (p.vpd !== null) bucket.vpds.push(p.vpd);
    }
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, b]) => ({
        key,
        label: b.label,
        count: b.count,
        tempAvg: avg(b.temps),
        tempMin: b.temps.length ? Math.min(...b.temps) : null,
        tempMax: b.temps.length ? Math.max(...b.temps) : null,
        rhAvg: avg(b.rhs),
        rhMin: b.rhs.length ? Math.min(...b.rhs) : null,
        rhMax: b.rhs.length ? Math.max(...b.rhs) : null,
        vpdAvg: avg(b.vpds),
        vpdMin: b.vpds.length ? Math.min(...b.vpds) : null,
        vpdMax: b.vpds.length ? Math.max(...b.vpds) : null,
      }));
  }, [effectivePoints, groupMode]);

  const handleSendToSensorHistory = () => {
    if (!effectivePoints.length) return;
    const converted: InkbirdPoint[] = effectivePoints.map((p) => ({
      ts: p.ts,
      epochMs: p.epochMs,
      temp: p.temp,
      rh: p.rh,
      vpd: p.vpd,
      sensorVpd: p.sensorVpd,
    }));
    onImportToSensorHistory(converted);
    onToast(`Overførte ${converted.length} AC Infinity-målinger til Sensor CSV & VPD-historik.`);
  };

  const handleLogAverageToGrowlog = () => {
    if (!analytics || !report) return;
    const pid = selectedPlantId || plants[0]?.id || '';
    if (!pid) {
      onToast('Opret en plante først for at gemme en Growlog.');
      return;
    }
    const stageMap: Record<keyof typeof VPD_STAGE_RANGES, GrowLogEntry['stage']> = {
      seedling: 'seedling',
      veg: 'veg',
      flower: 'mid_flower',
      late_flower: 'late_flower',
    };
    const devLabel = report.meta.deviceId || 'AC Infinity';
    const noteParts = [
      `[AC Infinity Parser · ${devLabel}]`,
      analytics.tempAvg !== null
        ? `Temp gns ${analytics.tempAvg.toFixed(1)}°C (${analytics.tempMin?.toFixed(1)}–${analytics.tempMax?.toFixed(1)}°C)`
        : '',
      analytics.rhAvg !== null
        ? `RH gns ${analytics.rhAvg.toFixed(1)}% (${analytics.rhMin?.toFixed(0)}–${analytics.rhMax?.toFixed(0)}%)`
        : '',
      analytics.vpdAvg !== null
        ? `VPD gns ${analytics.vpdAvg.toFixed(2)} kPa (${analytics.optPct}% i optimal ${targetRange.label}-zone)`
        : '',
    ].filter(Boolean);

    const entry: GrowLogEntry = {
      id: `log-ac-${Date.now()}`,
      plantId: pid,
      datetime: getNowLocalInput(),
      action: 'Visuelt tjek & Klima',
      stage: stageMap[stage],
      liters: 0,
      waterSource: 'nordborg',
      roPct: 65.5,
      epsomMl: 0,
      nutrients: [],
      ph: '',
      ec: '',
      waterTemp: '',
      temp: analytics.tempAvg !== null ? analytics.tempAvg.toFixed(1) : '',
      rh: analytics.rhAvg !== null ? analytics.rhAvg.toFixed(0) : '',
      photo: null,
      notes: noteParts.join(' · '),
    };
    onAddLogs([entry]);
  };

  const handleDownloadCsv = () => {
    if (!report) return;
    const csv = exportAcInfinityCleanCsv({ ...report, points: effectivePoints });
    const safeName = (report.meta.deviceId || 'ac-infinity')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    triggerDownload(csv, `${safeName}-parsed.csv`, 'text/csv;charset=utf-8');
    onToast('Ren dansk CSV downloadet');
  };

  const handleDownloadJson = () => {
    if (!report || !analytics) return;
    const payload = JSON.stringify(
      {
        deviceId: report.meta.deviceId,
        meta: report.meta,
        stage: targetRange.label,
        summary: analytics,
        buckets: groupedBuckets,
      },
      null,
      2
    );
    const safeName = (report.meta.deviceId || 'ac-infinity')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');
    triggerDownload(payload, `${safeName}-analyse.json`, 'application/json');
    onToast('JSON-rapport downloadet');
  };

  return (
    <div className="space-y-5">
      {/* Header & Upload Bar */}
      <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold text-white">AC Infinity Parser</h3>
            </div>
            <p className="text-xs text-[#8da399] mt-0.5 leading-relaxed">
              Parser CSV-eksport fra Cloudcom B1, Controller 69 / Pro / AI+ med metadata,
              VPD tid-i-zone, Dag/Nat-sving, porte og dansk eksport.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="touch-press min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              <span>Upload CSV</span>
              <input
                type="file"
                accept=".csv,.txt,text/csv"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-[#d2dfd9] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ClipboardPaste className="w-4 h-4 text-emerald-400" />
              <span>Indsæt tekst</span>
            </button>
            {report && (
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[44px] px-3 rounded-xl bg-[#0a120f] border border-white/10 text-xs font-medium text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
                aria-label="Ryd AC Infinity data"
              >
                <Trash2 className="w-4 h-4" />
                <span>Ryd</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Direct Paste Box */}
        {pasteOpen && (
          <div className="rounded-xl bg-[#0a120f] border border-white/10 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="ac-paste-input" className="text-xs font-semibold text-[#c7d6cf]">
                Indsæt rå AC Infinity CSV-tekst direkte
              </label>
              <button
                type="button"
                onClick={() => setPasteText(SAMPLE_CLOUDCOM_CSV)}
                className="text-xs font-medium text-emerald-400 hover:underline"
              >
                Indlæs Cloudcom B1 eksempel
              </button>
            </div>
            <textarea
              id="ac-paste-input"
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`Device ID,Hydroshoot\nTemperature Units,℃\nLeaf Temperature Offset,-1\n\nTime,Temperature,Relative Humidity,VPD\n"11/27/2026, 11:34:00",20.72,46.40,1.30`}
              className="w-full rounded-xl bg-[#080d0b] border border-white/10 p-3 text-xs font-mono text-[#d8e6df] placeholder:text-[#556960] focus:outline-none focus:border-emerald-500/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="min-h-[40px] px-3 rounded-lg text-xs text-[#8da399] hover:text-white"
              >
                Luk
              </button>
              <button
                type="button"
                onClick={handleParsePasted}
                className="touch-press min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
              >
                Parse AC Infinity CSV
              </button>
            </div>
          </div>
        )}
      </div>

      {report && analytics ? (
        <>
          {/* Device Metadata Strip */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <div className="text-[11px] text-[#8da399]">Device ID</div>
              <div className="text-sm font-bold text-white truncate mt-0.5">
                {report.meta.deviceId || 'AC Infinity'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8da399]">Interval</div>
              <div className="text-sm font-bold font-mono-num text-white mt-0.5">
                {report.meta.sampleFrequency || '1 MIN'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8da399]">Målinger / Tid</div>
              <div className="text-sm font-bold font-mono-num text-white mt-0.5">
                {analytics.count} ({formatDurationMinutes(analytics.durationMin)})
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8da399]">Blad-offset</div>
              <div className="text-sm font-bold font-mono-num text-emerald-300 mt-0.5">
                {customLeafOffset.toFixed(1)} °C
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8da399]">Temp-enhed</div>
              <div className="text-sm font-bold font-mono-num text-white mt-0.5">
                {report.meta.temperatureUnit === 'F' ? '°F → °C (konverteret)' : '°C'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8da399]">Tidsrum</div>
              <div className="text-xs font-mono-num text-[#c7d6cf] mt-0.5 truncate" title={`${report.meta.startTime} – ${report.meta.endTime}`}>
                {effectivePoints[0]?.ts.slice(5, 16)} → {effectivePoints[effectivePoints.length - 1]?.ts.slice(5, 16)}
              </div>
            </div>
          </div>

          {/* Primary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Gns. Temperatur</div>
              <div className="text-2xl font-bold font-mono-num text-amber-300 mt-1">
                {analytics.tempAvg !== null ? `${analytics.tempAvg.toFixed(1)} °C` : '–'}
              </div>
              {analytics.tempMin !== null && analytics.tempMax !== null && (
                <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                  Min {analytics.tempMin.toFixed(1)}° · Max {analytics.tempMax.toFixed(1)}°
                </div>
              )}
            </div>
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Gns. Luftfugtighed</div>
              <div className="text-2xl font-bold font-mono-num text-sky-300 mt-1">
                {analytics.rhAvg !== null ? `${analytics.rhAvg.toFixed(1)} %` : '–'}
              </div>
              {analytics.rhMin !== null && analytics.rhMax !== null && (
                <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                  Min {analytics.rhMin.toFixed(1)}% · Max {analytics.rhMax.toFixed(1)}%
                </div>
              )}
            </div>
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Gns. VPD</div>
              <div className="text-2xl font-bold font-mono-num text-emerald-300 mt-1">
                {analytics.vpdAvg !== null ? `${analytics.vpdAvg.toFixed(2)} kPa` : '–'}
              </div>
              {analytics.vpdMin !== null && analytics.vpdMax !== null && (
                <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                  Min {analytics.vpdMin.toFixed(2)} · Max {analytics.vpdMax.toFixed(2)}
                </div>
              )}
            </div>
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4">
              <div className="text-xs text-[#8da399]">Tid i optimal VPD</div>
              <div
                className={`text-2xl font-bold font-mono-num mt-1 ${
                  analytics.optPct >= 70
                    ? 'text-emerald-400'
                    : analytics.optPct >= 40
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {analytics.optPct}%
              </div>
              <div className="text-[11px] font-mono-num text-[#8da399] mt-0.5">
                Mål {targetRange.min.toFixed(1)}–{targetRange.max.toFixed(1)} kPa
              </div>
            </div>
          </div>

          {/* VPD Time-in-Zone + Day vs Night Diagnostics */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* VPD Time-in-Zone */}
            <div className="lg:col-span-6 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">VPD Tid-i-zone Analyse</h4>
                  <p className="text-xs text-[#8da399]">
                    Fordeling af målinger mod vækstfasens ideal-VPD
                  </p>
                </div>
                <select
                  aria-label="Vælg vækstfase til VPD-analyse"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as keyof typeof VPD_STAGE_RANGES)}
                  className="min-h-[38px] rounded-xl bg-[#0a120f] border border-white/10 px-2.5 text-xs text-white"
                >
                  {(Object.keys(VPD_STAGE_RANGES) as Array<keyof typeof VPD_STAGE_RANGES>).map(
                    (k) => (
                      <option key={k} value={k}>
                        {VPD_STAGE_RANGES[k].label} ({VPD_STAGE_RANGES[k].min}–{VPD_STAGE_RANGES[k].max})
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* Stacked Progress Bar */}
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded-full overflow-hidden bg-[#0a120f] flex">
                  {analytics.lowPct > 0 && (
                    <div
                      style={{ width: `${analytics.lowPct}%` }}
                      className="bg-sky-400 h-full transition-all"
                      title={`For fugtigt: ${analytics.lowPct}%`}
                    />
                  )}
                  {analytics.optPct > 0 && (
                    <div
                      style={{ width: `${analytics.optPct}%` }}
                      className="bg-emerald-500 h-full transition-all"
                      title={`Optimal: ${analytics.optPct}%`}
                    />
                  )}
                  {analytics.highPct > 0 && (
                    <div
                      style={{ width: `${analytics.highPct}%` }}
                      className="bg-rose-400 h-full transition-all"
                      title={`For tørt: ${analytics.highPct}%`}
                    />
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-2.5">
                    <div className="text-[11px] text-sky-300 font-semibold">For fugtigt (&lt;{targetRange.min})</div>
                    <div className="text-base font-bold font-mono-num text-white mt-0.5">
                      {analytics.lowPct}%
                    </div>
                    <div className="text-[11px] text-[#8da399] font-mono-num">
                      {formatDurationMinutes(analytics.lowMin)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0a120f] border border-emerald-500/25 p-2.5">
                    <div className="text-[11px] text-emerald-300 font-semibold">Optimal</div>
                    <div className="text-base font-bold font-mono-num text-white mt-0.5">
                      {analytics.optPct}%
                    </div>
                    <div className="text-[11px] text-[#8da399] font-mono-num">
                      {formatDurationMinutes(analytics.optMin)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-2.5">
                    <div className="text-[11px] text-rose-300 font-semibold">For tørt (&gt;{targetRange.max})</div>
                    <div className="text-base font-bold font-mono-num text-white mt-0.5">
                      {analytics.highPct}%
                    </div>
                    <div className="text-[11px] text-[#8da399] font-mono-num">
                      {formatDurationMinutes(analytics.highMin)}
                    </div>
                  </div>
                </div>
              </div>

              {/* VPD Calculation Mode & Leaf Offset Override */}
              <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] p-3 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#c7d6cf] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useRecalcVpd}
                    onChange={(e) => setUseRecalcVpd(e.target.checked)}
                    className="rounded accent-emerald-500 w-4 h-4"
                  />
                  <span>Genberegn Blad-VPD med eget offset</span>
                </label>
                {useRecalcVpd && (
                  <div className="flex items-center gap-2 text-xs font-mono-num">
                    <span className="text-[#8da399]">Offset:</span>
                    <input
                      type="number"
                      step="0.5"
                      min="-5"
                      max="2"
                      value={customLeafOffset}
                      onChange={(e) => setCustomLeafOffset(parseFloat(e.target.value) || 0)}
                      className="w-16 min-h-[34px] rounded-lg bg-[#101916] border border-white/10 px-2 text-center text-white"
                    />
                    <span className="text-[#8da399]">°C</span>
                  </div>
                )}
              </div>

              {/* Automated Advice */}
              <p className="text-xs text-[#b7c9c1] leading-relaxed">
                {analytics.highPct >= 40
                  ? `Høj VPD i ${analytics.highPct}% af perioden: Luftfugtigheden er for lav ift. temperaturen til ${targetRange.label}. Overvej at skrue ned for udsugningen eller hæve RH.`
                  : analytics.lowPct >= 35
                    ? `Lav VPD i ${analytics.lowPct}% af perioden: Øget skimmel- og dugpunktsrisiko. Øg luftcirkulation/udsugning eller sænk luftfugtigheden.`
                    : `Stærkt klima! Teltet holder en stabil transpiration for ${targetRange.label} (${targetRange.min.toFixed(1)}–${targetRange.max.toFixed(1)} kPa).`}
              </p>
            </div>

            {/* Day vs Night Climate Split */}
            <div className="lg:col-span-6 rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">Dag vs. Nat Klima</h4>
                  <p className="text-xs text-[#8da399]">
                    Sammenlign lysperiode mod mørkeperiode (ΔT og nat-fugt)
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { label: '18/6', on: 6, off: 24 },
                      { label: '12/12', on: 8, off: 20 },
                      { label: '20/4', on: 4, off: 24 },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setLightsOnHour(preset.on);
                        setLightsOffHour(preset.off);
                      }}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono-num font-semibold border ${
                        lightsOnHour === preset.on && lightsOffHour === preset.off
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                          : 'bg-[#0a120f] border-white/10 text-[#9fb3aa]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#0a120f] border border-white/[0.06] px-3 py-2">
                  <span className="text-[#8da399]">Lys tændt</span>
                  <select
                    aria-label="Lys tændt time"
                    value={lightsOnHour}
                    onChange={(e) => setLightsOnHour(Number(e.target.value))}
                    className="bg-transparent font-mono-num font-bold text-white focus:outline-none"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h} className="bg-[#101916]">
                        {String(h).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#0a120f] border border-white/[0.06] px-3 py-2">
                  <span className="text-[#8da399]">Lys slukket</span>
                  <select
                    aria-label="Lys slukket time"
                    value={lightsOffHour}
                    onChange={(e) => setLightsOffHour(Number(e.target.value))}
                    className="bg-transparent font-mono-num font-bold text-white focus:outline-none"
                  >
                    {Array.from({ length: 24 }, (_, idx) => {
                      const h = idx + 1;
                      return (
                        <option key={h} value={h} className="bg-[#101916]">
                          {h === 24 ? '24:00' : `${String(h).padStart(2, '0')}:00`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0a120f] border border-amber-400/20 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Sun className="w-3.5 h-3.5" />
                    <span>Dag ({analytics.day.count})</span>
                  </div>
                  <div className="space-y-1 text-xs font-mono-num">
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">Temp gns</span>
                      <span className="text-white font-semibold">
                        {analytics.day.tempAvg !== null ? `${analytics.day.tempAvg.toFixed(1)} °C` : '–'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">RH gns</span>
                      <span className="text-sky-300 font-semibold">
                        {analytics.day.rhAvg !== null ? `${analytics.day.rhAvg.toFixed(1)} %` : '–'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">VPD gns</span>
                      <span className="text-emerald-300 font-semibold">
                        {analytics.day.vpdAvg !== null ? `${analytics.day.vpdAvg.toFixed(2)} kPa` : '–'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0a120f] border border-sky-400/20 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Moon className="w-3.5 h-3.5" />
                    <span>Nat ({analytics.night.count})</span>
                  </div>
                  <div className="space-y-1 text-xs font-mono-num">
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">Temp gns</span>
                      <span className="text-white font-semibold">
                        {analytics.night.tempAvg !== null ? `${analytics.night.tempAvg.toFixed(1)} °C` : '–'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">RH max</span>
                      <span
                        className={`font-semibold ${
                          analytics.night.rhMax !== null && analytics.night.rhMax >= 65
                            ? 'text-rose-400'
                            : 'text-sky-300'
                        }`}
                      >
                        {analytics.night.rhMax !== null ? `${analytics.night.rhMax.toFixed(1)} %` : '–'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8da399]">VPD gns</span>
                      <span className="text-emerald-300 font-semibold">
                        {analytics.night.vpdAvg !== null ? `${analytics.night.vpdAvg.toFixed(2)} kPa` : '–'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0a120f] border border-white/[0.06] px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-[#8da399]">Dag/Nat temperaturforskel (ΔT)</span>
                <span className="font-mono-num font-bold text-white">
                  {analytics.tempDelta !== null
                    ? `${analytics.tempDelta > 0 ? '+' : ''}${analytics.tempDelta.toFixed(1)} °C`
                    : 'Kun data fra én periode'}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Temp & RH Chart */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-sm font-bold text-white">
                Temperatur (°C) & Luftfugtighed (% RH)
              </h4>
              <span className="text-xs text-[#8da399] font-mono-num">
                Træk i bunden for at zoome · {analytics.count} punkter
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartPoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="shortTs" stroke="#6d857a" fontSize={10} minTickGap={28} />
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
                  <Brush dataKey="shortTs" height={24} stroke="#10b981" fill="#0a120f" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Interactive VPD Chart with Green Target Band */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-sm font-bold text-white">
                VPD-kurve med {targetRange.label}-målzone (kPa)
              </h4>
              <span className="text-xs text-emerald-300 font-mono-num">
                Grøn zone: {targetRange.min.toFixed(1)}–{targetRange.max.toFixed(1)} kPa
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartPoints}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="shortTs" stroke="#6d857a" fontSize={10} minTickGap={28} />
                  <YAxis domain={[0, 2.5]} stroke="#34d399" fontSize={11} />
                  <ReferenceArea
                    y1={targetRange.min}
                    y2={targetRange.max}
                    fill="#10b981"
                    fillOpacity={0.14}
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
                    type="monotone"
                    dataKey="vpd"
                    name={useRecalcVpd ? 'Blad-VPD (genberegnet)' : 'AC Infinity VPD (kPa)'}
                    stroke="#34d399"
                    strokeWidth={2.2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Extra Controller Ports / Devices Chart (Controller 69 / Pro / AI+) */}
          {report.meta.portColumns.length > 0 && (
            <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-bold text-white">
                  Controller-porte & Enhedsaktivitet
                </h4>
                <span className="text-xs text-[#8da399]">
                  Fundet i CSV: {report.meta.portColumns.join(', ')}
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartPoints}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="shortTs" stroke="#6d857a" fontSize={10} minTickGap={28} />
                    <YAxis stroke="#a78bfa" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101916',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    {report.meta.portColumns.slice(0, 6).map((col, idx) => (
                      <Line
                        key={col}
                        type="stepAfter"
                        dataKey={col}
                        name={col}
                        stroke={PORT_COLORS[idx % PORT_COLORS.length]}
                        strokeWidth={1.9}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Integration & Export Actions */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">Brug data i GrowFlow & Eksportér</h4>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-4">
                <button
                  type="button"
                  onClick={handleSendToSensorHistory}
                  className="touch-press w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Gem i Sensor CSV & VPD-historik</span>
                </button>
              </div>

              <div className="lg:col-span-5 flex items-center gap-2">
                <select
                  aria-label="Vælg plante til Growlog"
                  value={selectedPlantId}
                  onChange={(e) => setSelectedPlantId(e.target.value)}
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-xs text-white"
                >
                  {plants.length === 0 ? (
                    <option value="">Ingen planter</option>
                  ) : (
                    plants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={handleLogAverageToGrowlog}
                  className="touch-press min-h-[44px] px-3.5 rounded-xl bg-[#0a120f] border border-emerald-500/40 hover:bg-emerald-500/15 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Log snit</span>
                </button>
              </div>

              <div className="lg:col-span-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-[#d2dfd9] inline-flex items-center justify-center gap-1.5"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-xs font-semibold text-[#d2dfd9] inline-flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>JSON</span>
                </button>
              </div>
            </div>
          </div>

          {/* Hourly / Daily Summary Table */}
          <div className="rounded-2xl bg-[#101916] border border-white/[0.08] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-white">Periode-oversigt (Min / Gns / Max)</h4>
                <p className="text-xs text-[#8da399]">
                  {groupedBuckets.length} {groupMode === 'hour' ? 'timer' : 'dage'} analyseret
                </p>
              </div>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0a120f] border border-white/10">
                <button
                  type="button"
                  onClick={() => setGroupMode('hour')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                    groupMode === 'hour' ? 'bg-emerald-600 text-white' : 'text-[#9fb3aa]'
                  }`}
                >
                  Pr. time
                </button>
                <button
                  type="button"
                  onClick={() => setGroupMode('day')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                    groupMode === 'day' ? 'bg-emerald-600 text-white' : 'text-[#9fb3aa]'
                  }`}
                >
                  Pr. dag
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono-num border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[#8da399]">
                    <th className="py-2 pr-3 font-medium">Periode</th>
                    <th className="py-2 px-2 font-medium">Temp (°C)</th>
                    <th className="py-2 px-2 font-medium">RH (%)</th>
                    <th className="py-2 px-2 font-medium">VPD (kPa)</th>
                    <th className="py-2 pl-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedBuckets.slice(-48).map((row) => {
                    const v = row.vpdAvg;
                    const statusLabel =
                      v === null
                        ? '–'
                        : v < targetRange.min
                          ? 'Lav VPD'
                          : v > targetRange.max
                            ? 'Høj VPD'
                            : 'Optimal';
                    const statusColor =
                      v === null
                        ? 'text-[#8da399]'
                        : v < targetRange.min
                          ? 'text-sky-400'
                          : v > targetRange.max
                            ? 'text-rose-400'
                            : 'text-emerald-400';
                    return (
                      <tr key={row.key} className="border-b border-white/[0.05]">
                        <td className="py-2.5 pr-3 text-[#d8e6df] whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-2 text-amber-300 whitespace-nowrap">
                          {row.tempAvg !== null ? `${row.tempAvg.toFixed(1)}°` : '–'}
                          {row.tempMin !== null && row.tempMax !== null && (
                            <span className="text-[#6d857a] ml-1">
                              ({row.tempMin.toFixed(1)}–{row.tempMax.toFixed(1)})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-sky-300 whitespace-nowrap">
                          {row.rhAvg !== null ? `${row.rhAvg.toFixed(1)}%` : '–'}
                          {row.rhMin !== null && row.rhMax !== null && (
                            <span className="text-[#6d857a] ml-1">
                              ({row.rhMin.toFixed(0)}–{row.rhMax.toFixed(0)})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-emerald-300 font-semibold whitespace-nowrap">
                          {row.vpdAvg !== null ? row.vpdAvg.toFixed(2) : '–'}
                        </td>
                        <td className={`py-2.5 pl-2 text-right font-semibold whitespace-nowrap ${statusColor}`}>
                          {statusLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl bg-[#101916] border border-white/[0.06] p-8 sm:p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-white">
            Ingen AC Infinity CSV indlæst endnu
          </p>
          <p className="text-xs text-[#8da399] max-w-md mx-auto leading-relaxed">
            Eksportér din klimafil fra AC Infinity-appen (Cloudcom B1, Controller 69 / Pro / AI+)
            og tryk på <span className="text-emerald-300 font-semibold">Upload CSV</span> eller{' '}
            <span className="text-emerald-300 font-semibold">Indsæt tekst</span> ovenfor for at få
            VPD tid-i-zone, Dag/Nat-analyse, målzone-grafer og dansk Excel-eksport.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                const sample = parseAcInfinityCsv(SAMPLE_CLOUDCOM_CSV, 'Hydroshoot (eksempel)');
                applyParsedReport(sample, false);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#0a120f] border border-emerald-500/35 hover:border-emerald-400 text-xs font-semibold text-emerald-300"
            >
              Afprøv med Cloudcom B1 eksempeldata
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
