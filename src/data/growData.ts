import type {
  AcInfinityMeta,
  AcInfinityPoint,
  AcInfinityReport,
  AppState,
  GrowRoom,
  InkbirdPoint,
  MediumKey,
  NutrientItem,
  NutrientLineKey,
  StageKey,
} from '../types';

export interface StageTarget {
  label: string;
  ph: string;
  ec: string;
}

export interface MediumProfile {
  key: MediumKey;
  shortLabel: string;
  title: string;
  subtitle: string;
  stages: Record<StageKey, StageTarget>;
}

export const MEDIUM_REFERENCE_PROFILES: Record<MediumKey, MediumProfile> = {
  soil: {
    key: 'soil',
    shortLabel: '100% Jord',
    title: '100% Jord (Soil) Reference — Mål-pH & Mål-EC',
    subtitle: 'Jordbuffer holder pH stabilt · Vanding med 10–15% runoff ved mineralsk gødning',
    stages: {
      seedling: { label: 'Spiring', ph: '6.0–6.3', ec: '0.5–0.8' },
      veg: { label: 'Vækst', ph: '6.2–6.5', ec: '1.0–1.4' },
      early_flower: { label: 'Tidlig Blomst', ph: '6.2–6.5', ec: '1.3–1.6' },
      mid_flower: { label: 'Midt Blomst', ph: '6.3–6.6', ec: '1.5–1.8' },
      late_flower: { label: 'Sen Blomst', ph: '6.3–6.6', ec: '1.3–1.6' },
      flush: { label: 'Flush', ph: '6.2–6.5', ec: '0.2–0.4' },
    },
  },
  soil_coco: {
    key: 'soil_coco',
    shortLabel: '70% Jord / 30% Coco',
    title: '70% Jord / 30% Coco Reference — Mål-pH & Mål-EC',
    subtitle: 'Luftigt hybrid-medie · Husk ekstra Cal/Mg (Epsomsalt) ved RO-vand',
    stages: {
      seedling: { label: 'Spiring', ph: '5.9–6.2', ec: '0.6–0.8' },
      veg: { label: 'Vækst', ph: '6.0–6.3', ec: '1.1–1.5' },
      early_flower: { label: 'Tidlig Blomst', ph: '6.0–6.4', ec: '1.4–1.7' },
      mid_flower: { label: 'Midt Blomst', ph: '6.1–6.4', ec: '1.6–1.9' },
      late_flower: { label: 'Sen Blomst', ph: '6.1–6.4', ec: '1.4–1.7' },
      flush: { label: 'Flush', ph: '6.0–6.3', ec: '0.2–0.4' },
    },
  },
  coco: {
    key: 'coco',
    shortLabel: '100% Coco',
    title: '100% Coco / Perlite Reference — Mål-pH & Mål-EC',
    subtitle: 'Gødning ved hver vanding · 15–20% runoff for at undgå saltophobning',
    stages: {
      seedling: { label: 'Spiring', ph: '5.6–5.9', ec: '0.6–0.9' },
      veg: { label: 'Vækst', ph: '5.7–6.0', ec: '1.2–1.6' },
      early_flower: { label: 'Tidlig Blomst', ph: '5.8–6.1', ec: '1.5–1.8' },
      mid_flower: { label: 'Midt Blomst', ph: '5.9–6.2', ec: '1.8–2.1' },
      late_flower: { label: 'Sen Blomst', ph: '6.0–6.2', ec: '1.6–1.9' },
      flush: { label: 'Flush', ph: '5.8–6.0', ec: '0.2–0.4' },
    },
  },
  dwc: {
    key: 'dwc',
    shortLabel: 'Hydro / DWC',
    title: 'Hydro / DWC & Plagron Cocos A+B Reference',
    subtitle: 'Vandtemp: 18–20 °C · Reservoir-skift hver 7.–10. dag',
    stages: {
      seedling: { label: 'Spiring', ph: '5.5–5.8', ec: '0.6–0.8' },
      veg: { label: 'Vækst', ph: '5.6–5.9', ec: '1.1–1.5' },
      early_flower: { label: 'Tidlig Blomst', ph: '5.8–6.0', ec: '1.5–1.8' },
      mid_flower: { label: 'Midt Blomst', ph: '5.9–6.2', ec: '1.8–2.1' },
      late_flower: { label: 'Sen Blomst', ph: '6.0–6.2', ec: '1.6–1.9' },
      flush: { label: 'Flush', ph: '5.8–6.0', ec: '0.2–0.4' },
    },
  },
};

export const NUTRIENT_LINE_LABELS: Record<NutrientLineKey, string> = {
  plagron_cocos: 'Plagron Cocos A+B (DWC / Coco)',
  biobizz: 'BioBizz (Økologisk Jord)',
  plagron_terra: 'Plagron Terra (Mineralsk Jord)',
};

export const NUTRIENT_RECIPES: Record<NutrientLineKey, Record<StageKey, NutrientItem[]>> = {
  plagron_cocos: {
    seedling: [
      { name: 'Plagron Cocos A', mlPerL: 0.8 },
      { name: 'Plagron Cocos B', mlPerL: 0.8 },
      { name: 'Plagron Power Roots', mlPerL: 1.0 },
    ],
    veg: [
      { name: 'Plagron Cocos A', mlPerL: 1.8 },
      { name: 'Plagron Cocos B', mlPerL: 1.8 },
      { name: 'Plagron Power Roots', mlPerL: 1.0 },
      { name: 'Plagron Pure Zym', mlPerL: 1.0 },
    ],
    early_flower: [
      { name: 'Plagron Cocos A', mlPerL: 2.2 },
      { name: 'Plagron Cocos B', mlPerL: 2.2 },
      { name: 'Plagron Pure Zym', mlPerL: 1.0 },
    ],
    mid_flower: [
      { name: 'Plagron Cocos A', mlPerL: 2.5 },
      { name: 'Plagron Cocos B', mlPerL: 2.5 },
      { name: 'Plagron Green Sensation', mlPerL: 1.0 },
    ],
    late_flower: [
      { name: 'Plagron Cocos A', mlPerL: 2.0 },
      { name: 'Plagron Cocos B', mlPerL: 2.0 },
      { name: 'Plagron Green Sensation', mlPerL: 1.0 },
    ],
    flush: [],
  },
  biobizz: {
    seedling: [
      { name: 'BioBizz Root-Juice', mlPerL: 2.0 },
      { name: 'BioBizz Bio-Heaven', mlPerL: 2.0 },
      { name: 'BioBizz Acti-Vera', mlPerL: 2.0 },
    ],
    veg: [
      { name: 'BioBizz Bio-Grow', mlPerL: 2.0 },
      { name: 'BioBizz Fish-Mix (valgfrit i veg)', mlPerL: 0.0 },
      { name: 'BioBizz Root-Juice', mlPerL: 2.0 },
      { name: 'BioBizz Bio-Heaven', mlPerL: 2.0 },
      { name: 'BioBizz Acti-Vera', mlPerL: 2.0 },
      { name: 'BioBizz Alg-A-Mic', mlPerL: 1.0 },
    ],
    early_flower: [
      { name: 'BioBizz Bio-Grow', mlPerL: 2.0 },
      { name: 'BioBizz Bio-Bloom', mlPerL: 2.0 },
      { name: 'BioBizz Top-Max', mlPerL: 1.0 },
      { name: 'BioBizz Bio-Heaven', mlPerL: 3.0 },
      { name: 'BioBizz Acti-Vera', mlPerL: 3.0 },
      { name: 'BioBizz Alg-A-Mic', mlPerL: 2.0 },
    ],
    mid_flower: [
      { name: 'BioBizz Bio-Grow', mlPerL: 2.0 },
      { name: 'BioBizz Bio-Bloom', mlPerL: 3.0 },
      { name: 'BioBizz Top-Max', mlPerL: 2.0 },
      { name: 'BioBizz Bio-Heaven', mlPerL: 4.0 },
      { name: 'BioBizz Acti-Vera', mlPerL: 4.0 },
      { name: 'BioBizz Alg-A-Mic', mlPerL: 3.0 },
    ],
    late_flower: [
      { name: 'BioBizz Bio-Grow', mlPerL: 1.0 },
      { name: 'BioBizz Bio-Bloom', mlPerL: 4.0 },
      { name: 'BioBizz Top-Max', mlPerL: 4.0 },
      { name: 'BioBizz Bio-Heaven', mlPerL: 5.0 },
      { name: 'BioBizz Acti-Vera', mlPerL: 5.0 },
      { name: 'BioBizz Alg-A-Mic', mlPerL: 4.0 },
    ],
    flush: [],
  },
  plagron_terra: {
    seedling: [{ name: 'Plagron Power Roots', mlPerL: 1.0 }],
    veg: [
      { name: 'Plagron Terra Grow', mlPerL: 2.5 },
      { name: 'Plagron Power Roots', mlPerL: 1.0 },
    ],
    early_flower: [
      { name: 'Plagron Terra Bloom', mlPerL: 3.0 },
      { name: 'Plagron Pure Zym', mlPerL: 1.0 },
    ],
    mid_flower: [
      { name: 'Plagron Terra Bloom', mlPerL: 4.0 },
      { name: 'Plagron Green Sensation', mlPerL: 1.0 },
    ],
    late_flower: [
      { name: 'Plagron Terra Bloom', mlPerL: 3.5 },
      { name: 'Plagron Green Sensation', mlPerL: 1.0 },
    ],
    flush: [],
  },
};

export const STAGE_LABELS: Record<StageKey, string> = {
  seedling: 'Spiring',
  veg: 'Vækst',
  early_flower: 'Tidlig Blomst',
  mid_flower: 'Midt Blomst',
  late_flower: 'Sen Blomst',
  flush: 'Flush',
};

export const LOG_ACTIONS = [
  'Vanding & Gødning',
  'Kun Vand / Flush',
  'Reservoir-skift (DWC)',
  'Træning (LST / Topping / Defol)',
  'Visuelt tjek & Klima',
  'pH / EC Justering',
  'Høst & Tørring',
];

export const VISUAL_CHECK_TAGS = [
  'Blade strutter fint',
  'Hvide, friske rødder',
  'pH & EC stabile',
  'Ingen skadedyr set',
  'God luftcirkulation',
  'Lette gule spidser',
  'Skal vandes i morgen',
];

export const GROWING_TIPS = [
  {
    tag: 'Klima & VPD',
    text: 'Hold bladtemperaturen ca. 1,5 °C lavere end lufttemperaturen under LED for en nøjagtig VPD-beregning.',
  },
  {
    tag: 'Hydro / DWC',
    text: 'Hold vandtemperaturen i DWC-spanden på 18–20 °C og sørg for kraftig iltning, så rødderne forbliver kridhvide.',
  },
  {
    tag: 'Plagron Cocos & RO',
    text: 'Ved 65,5% RO-vand og 34,5% Nordborg postevand giver 5,0 ml/L Epsomsalt stamopløsning (100 g/L) en ideel Mg-balance.',
  },
  {
    tag: 'Lys & DLI',
    text: 'I blomst (12/12) uden ekstra CO₂ trives de fleste sorter bedst omkring 40–48 DLI (ca. 900–1100 µmol/m²/s).',
  },
  {
    tag: 'Træning (LST)',
    text: 'Buk hovedstammen vandret i uge 3–4 (LST) for at bryde apikal dominans og skabe en jævn baldakin med flere topskud.',
  },
  {
    tag: 'Høst & Curing',
    text: 'Tør langsomt ved 18–20 °C og 55–60% RH i 10–14 dage, før buds lægges på glas med 62% RH til curing.',
  },
];

export const VPD_STAGE_RANGES: Record<
  'seedling' | 'veg' | 'flower' | 'late_flower',
  { label: string; min: number; max: number }
> = {
  seedling: { label: 'Spiring / Stikling', min: 0.4, max: 0.8 },
  veg: { label: 'Vækst (Veg)', min: 0.8, max: 1.2 },
  flower: { label: 'Tidlig / Midt Blomst', min: 1.1, max: 1.5 },
  late_flower: { label: 'Sen Blomst (Skimmelbeskyttelse)', min: 1.2, max: 1.6 },
};

export const DLI_TARGETS: Record<
  'seedling' | 'veg' | 'flower' | 'flower_co2',
  { min: number; max: number; label: string }
> = {
  seedling: { min: 12, max: 20, label: 'Spiring / Stikling' },
  veg: { min: 25, max: 40, label: 'Vækst (Veg)' },
  flower: { min: 38, max: 50, label: 'Blomst (uden CO₂)' },
  flower_co2: { min: 50, max: 65, label: 'Blomst (med CO₂)' },
};

export function createDefaultState(): AppState {
  const startDate = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
  const nowLocal = getNowLocalInput();
  return {
    rooms: [
      {
        id: 'room-1',
        name: '120×120 Hovedtelt',
        size: '120x120x200',
        lamp: 'Mars Hydro FC-E4800',
        lampWatt: 480,
        lampPct: 80,
        lampHeight: 45,
        lampPpfd: 0,
        vent: 'AC Infinity T6',
        notes: 'Hovedtelt med aktiv udsugning og kulfilter',
      },
    ],
    plants: [
      {
        id: 'plant-1',
        name: '#1 Gorilla Cookies (DWC)',
        strain: 'FastBuds Gorilla Cookies',
        startDate,
        pot: '20L DWC Spand',
        medium: 'dwc',
        roomId: 'room-1',
        notes: 'Kører Plagron Cocos A+B i DWC med 65,5% RO-vand',
        harvest: null,
      },
    ],
    logs: [
      {
        id: 'log-seed-1',
        plantId: 'plant-1',
        datetime: nowLocal,
        action: 'Reservoir-skift (DWC)',
        stage: 'veg',
        liters: 15,
        waterSource: 'nordborg',
        roPct: 65.5,
        epsomMl: 75,
        nutrients: [
          { name: 'Plagron Cocos A', mlPerL: 1.8 },
          { name: 'Plagron Cocos B', mlPerL: 1.8 },
          { name: 'Plagron Power Roots', mlPerL: 1.0 },
        ],
        ph: '5.8',
        ec: '1.35',
        waterTemp: '19.2',
        temp: '24.5',
        rh: '60',
        photo: null,
        notes: 'Frisk reservoir-blanding. Rødder ser helt kridhvide ud.',
      },
    ],
    tasks: [
      {
        id: 'task-seed-1',
        date: getTodayKey(),
        title: 'Kalibrér pH-pen og tjek iltsten i DWC',
        plantId: 'plant-1',
        done: false,
      },
    ],
    dailyVisualChecks: {},
    inkbirdPoints: [],
  };
}

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function getMediumLabel(med: MediumKey): string {
  return MEDIUM_REFERENCE_PROFILES[med]?.shortLabel ?? 'Jord';
}

export function getStageLabel(st: StageKey): string {
  return STAGE_LABELS[st] ?? 'Vækst';
}

export function getPlantAgeText(startDateStr: string): string {
  if (!startDateStr) return '0 dage';
  const start = new Date(startDateStr);
  if (Number.isNaN(start.getTime())) return '0 dage';
  const diffDays = Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
  const weeks = Math.floor(diffDays / 7);
  const rem = diffDays % 7;
  return weeks > 0 ? `${diffDays} dage (Uge ${weeks + 1}, dag ${rem + 1})` : `${diffDays} dage (Uge 1)`;
}

export function calcRecommendedEpsomMlPerL(roPct: number): number {
  return +((Math.max(0, Math.min(100, roPct)) / 65.5) * 5.0).toFixed(1);
}

export function calcLeafVpd(airTempC: number, rhPct: number, leafOffsetC = -1.5): number {
  const leafTemp = airTempC + leafOffsetC;
  const svpLeaf = 0.61078 * Math.exp((17.27 * leafTemp) / (leafTemp + 237.3));
  const svpAir = 0.61078 * Math.exp((17.27 * airTempC) / (airTempC + 237.3));
  const avp = svpAir * (rhPct / 100);
  return Math.max(0, svpLeaf - avp);
}

export function getVpdStatus(
  vpd: number,
  stage: keyof typeof VPD_STAGE_RANGES
): { status: 'low' | 'optimal' | 'high'; label: string; advice: string } {
  const range = VPD_STAGE_RANGES[stage];
  if (vpd < range.min) {
    return {
      status: 'low',
      label: 'For lav VPD (For fugtigt)',
      advice: `Øg udsugning, sænk luftfugtigheden (RH) eller hæv temperaturen lidt for at ramme ${range.min.toFixed(1)}–${range.max.toFixed(1)} kPa.`,
    };
  }
  if (vpd > range.max) {
    return {
      status: 'high',
      label: 'For høj VPD (For tørt)',
      advice: `Tilføj fugtighed (luftfugter) eller sænk lufttemperaturen for at undgå stress og ramme ${range.min.toFixed(1)}–${range.max.toFixed(1)} kPa.`,
    };
  }
  return {
    status: 'optimal',
    label: 'Optimal VPD',
    advice: `Perfekt transpiration og næringsoptag til ${range.label} (${range.min.toFixed(1)}–${range.max.toFixed(1)} kPa).`,
  };
}

export function calcRoomEffectivePpfd(r: GrowRoom): { ppfd: number; isMeasured: boolean } {
  const measured = Number(r.lampPpfd || 0);
  if (measured > 0) {
    return { ppfd: Math.round(measured), isMeasured: true };
  }
  const activeWatt = (r.lampWatt || 0) * ((r.lampPct || 0) / 100);
  if (activeWatt <= 0) return { ppfd: 0, isMeasured: false };
  const dimMatch = String(r.size || '').match(/(\d+)\s*[xX×*]\s*(\d+)/);
  const areaM2 = dimMatch
    ? (parseFloat(dimMatch[1]) / 100) * (parseFloat(dimMatch[2]) / 100)
    : 1.44;
  const heightCm = Number(r.lampHeight || 45);
  const heightFactor =
    heightCm > 0 ? Math.min(1.45, Math.max(0.55, Math.pow(45 / heightCm, 0.45))) : 1.0;
  const estPpfd = Math.round(((activeWatt * 2.45) / (areaM2 || 1.44)) * heightFactor);
  return { ppfd: estPpfd, isMeasured: false };
}

export function parseFirstNumericValue(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === '') return null;
  const m = String(val)
    .replace(',', '.')
    .match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseClockTo24h(hStr: string, miStr: string, ampm?: string): { h: string; mi: string } {
  let h = Number(hStr);
  const mer = (ampm || '').toLowerCase();
  if (mer === 'pm' && h < 12) h += 12;
  if (mer === 'am' && h === 12) h = 0;
  return { h: String(h).padStart(2, '0'), mi: miStr.padStart(2, '0') };
}

function detectFileDateOrder(rawTimestamps: string[]): 'MDY' | 'DMY' | null {
  let sawFirstGt12 = false;
  let sawSecondGt12 = false;
  for (const raw of rawTimestamps) {
    const s = raw.replace(/^"|"$/g, '').trim();
    const m = s.match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})\b/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = Number(m[3]);
    if (a > 12) sawFirstGt12 = true;
    if (b > 12) sawSecondGt12 = true;
  }
  if (sawFirstGt12 && !sawSecondGt12) return 'DMY';
  if (sawSecondGt12 && !sawFirstGt12) return 'MDY';
  return null;
}

export function normalizeInkbirdTimestamp(
  rawStr: string,
  dateOrderHint: 'MDY' | 'DMY' | null = null
): string {
  const s = String(rawStr || '')
    .replace(/^"|"$/g, '')
    .trim();
  if (!s) return '';

  // 1) YYYY/MM/DD or YYYY-MM-DD or YYYY.MM.DD + optional comma/space + HH:mm(:ss) (optional AM/PM)
  const isoMatch = s.match(
    /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})[\sT,]+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?/i
  );
  if (isoMatch) {
    const [, y, mo, d, hRaw, miRaw, ampm] = isoMatch;
    const { h, mi } = parseClockTo24h(hRaw, miRaw, ampm);
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')} ${h}:${mi}`;
  }

  // 2) MM/DD/YYYY or DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY + optional comma/space + HH:mm(:ss)
  // Handles AC Infinity format: "11/27/2026, 11:34:00" and Inkbird format: "04/12/2026 10:00:00"
  const nonIsoMatch = s.match(
    /^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})[\sT,]+(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(AM|PM))?/i
  );
  if (nonIsoMatch) {
    const [, first, sep, second, y, hRaw, miRaw, ampm] = nonIsoMatch;
    const n1 = Number(first);
    const n2 = Number(second);
    let order: 'MDY' | 'DMY';
    if (n1 > 12) {
      order = 'DMY';
    } else if (n2 > 12) {
      order = 'MDY';
    } else if (dateOrderHint) {
      order = dateOrderHint;
    } else {
      order = sep === '/' ? 'MDY' : 'DMY';
    }
    const mo = (order === 'MDY' ? first : second).padStart(2, '0');
    const d = (order === 'MDY' ? second : first).padStart(2, '0');
    const { h, mi } = parseClockTo24h(hRaw, miRaw, ampm);
    return `${y}-${mo}-${d} ${h}:${mi}`;
  }

  return s.replace(/\//g, '-');
}

export function inkbirdTsToEpochMs(normTs: string): number {
  const m = String(normTs || '').match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
  if (!m) return NaN;
  return new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    0,
    0
  ).getTime();
}

export function formatEpochMsToTs(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export interface SensorCsvMeta {
  deviceName?: string;
  isAcInfinity?: boolean;
  leafOffset?: number | null;
}

export function extractSensorCsvMeta(text: string): SensorCsvMeta {
  const cleanText = String(text || '')
    .replace(/^\uFEFF/, '')
    .replace(/\u0000/g, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 15);

  const meta: SensorCsvMeta = {};
  for (const line of lines) {
    const cols = splitCsvLine(line, line.includes(';') && !line.includes(',') ? ';' : ',');
    const key = (cols[0] || '').toLowerCase();
    const val = cols[1] || '';
    if (key === 'device id' && val) {
      meta.deviceName = val;
      meta.isAcInfinity = true;
    } else if (key === 'leaf temperature offset') {
      const num = parseFirstNumericValue(val);
      if (num !== null) meta.leafOffset = num;
      meta.isAcInfinity = true;
    } else if (key === 'sample frequency' || key === 'temperature units') {
      meta.isAcInfinity = true;
    }
  }
  return meta;
}

export function parseInkbirdCsvText(text: string): InkbirdPoint[] {
  const cleanText = String(text || '')
    .replace(/^\uFEFF/, '')
    .replace(/\u0000/g, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return [];

  // Detect delimiter from data/header lines (preferring lines with >= 2 delimiters)
  const sampleLine =
    lines.find((l) => (l.match(/;/g) || []).length >= 2 || (l.match(/\t/g) || []).length >= 2 || (l.match(/,/g) || []).length >= 2) ||
    lines.find((l) => l.includes(';') || l.includes('\t') || l.includes(',')) ||
    lines[0];
  const semiCount = (sampleLine.match(/;/g) || []).length;
  const tabCount = (sampleLine.match(/\t/g) || []).length;
  const commaCount = (sampleLine.match(/,/g) || []).length;
  const delimiter = tabCount > 0 ? '\t' : semiCount >= commaCount && semiCount > 0 ? ';' : ',';

  let timeCol = 0;
  let dateOnlyCol = -1;
  let clockOnlyCol = -1;
  let tempCol = -1;
  let rhCol = -1;
  let vpdCol = -1;
  let singleValCol = -1;
  let singleKind: '' | 'temp' | 'rh' = '';
  let unitCol = -1;
  let startRow = 0;
  let fileTempIsFahrenheit = false;
  let fileLeafOffset = -1.5;

  // Scan up to 25 lines for AC Infinity metadata + column header row
  for (let i = 0; i < Math.min(25, lines.length); i++) {
    const cols = splitCsvLine(lines[i], delimiter).map((c) => c.toLowerCase());

    // AC Infinity metadata rows (2 columns)
    if (cols.length >= 2) {
      if (cols[0] === 'temperature units') {
        if (cols[1].includes('f') || cols[1].includes('℉')) fileTempIsFahrenheit = true;
        continue;
      }
      if (cols[0] === 'leaf temperature offset') {
        const parsedOffset = parseFirstNumericValue(cols[1]);
        if (parsedOffset !== null) fileLeafOffset = parsedOffset;
        continue;
      }
      if (
        cols[0] === 'device id' ||
        cols[0] === 'export time' ||
        cols[0] === 'sample frequency' ||
        cols[0] === 'start time' ||
        cols[0] === 'end time'
      ) {
        continue;
      }
    }

    const foundValue = cols.findIndex((c) => c === 'value' || c === 'værdi' || c === 'val');
    const foundUnit = cols.findIndex((c) => c === 'unit' || c === 'enhed');
    const foundTemp = cols.findIndex(
      (c) => c.includes('temp') || c.includes('°c') || c.includes('℃') || c.includes('°f')
    );
    const foundRh = cols.findIndex(
      (c) => c.includes('hum') || c.includes('rh') || c.includes('fugt') || c.includes('%')
    );
    const foundVpd = cols.findIndex((c) => c === 'vpd' || c.includes('vpd'));
    const foundDateTime = cols.findIndex(
      (c) => c.includes('time') || c.includes('date') || c.includes('dato') || c.includes('tid')
    );

    if (foundValue !== -1) {
      singleValCol = foundValue;
      unitCol = foundUnit;
      timeCol = foundDateTime !== -1 ? foundDateTime : 0;
      startRow = i + 1;
      break;
    }
    if (foundTemp !== -1 && foundRh === -1) {
      singleValCol = foundTemp;
      singleKind = 'temp';
      unitCol = foundUnit;
      timeCol = foundDateTime !== -1 ? foundDateTime : 0;
      startRow = i + 1;
      break;
    }
    if (foundRh !== -1 && foundTemp === -1) {
      singleValCol = foundRh;
      singleKind = 'rh';
      unitCol = foundUnit;
      timeCol = foundDateTime !== -1 ? foundDateTime : 0;
      startRow = i + 1;
      break;
    }
    if (foundTemp !== -1 && foundRh !== -1) {
      tempCol = foundTemp;
      rhCol = foundRh;
      vpdCol = foundVpd;
      const foundDate = cols.findIndex((c) => c === 'date' || c === 'dato');
      const foundClock = cols.findIndex((c) => c === 'time' || c === 'tid' || c === 'kl');
      if (foundDate !== -1 && foundClock !== -1 && foundDate !== foundClock) {
        dateOnlyCol = foundDate;
        clockOnlyCol = foundClock;
      } else {
        timeCol = foundDateTime !== -1 ? foundDateTime : 0;
      }
      startRow = i + 1;
      break;
    }
  }

  if (tempCol === -1 && rhCol === -1 && singleValCol === -1) {
    tempCol = 1;
    rhCol = 2;
  }

  // Pass 1: collect raw timestamp strings to infer file-level MDY vs DMY order reliably
  const rawRowCols: string[][] = [];
  const rawTimestamps: string[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 2) continue;
    rawRowCols.push(cols);
    const rawTs =
      dateOnlyCol !== -1 && clockOnlyCol !== -1
        ? `${cols[dateOnlyCol] || ''} ${cols[clockOnlyCol] || ''}`.trim()
        : cols[timeCol] || cols[0] || '';
    rawTimestamps.push(rawTs);
  }
  const dateOrderHint = detectFileDateOrder(rawTimestamps);

  const points: InkbirdPoint[] = [];
  for (let idx = 0; idx < rawRowCols.length; idx++) {
    const cols = rawRowCols[idx];
    const ts = normalizeInkbirdTimestamp(rawTimestamps[idx], dateOrderHint);
    if (!ts) continue;

    let temp: number | null = null;
    let rh: number | null = null;
    let sensorVpd: number | null = null;

    if (singleValCol !== -1) {
      const val = parseFirstNumericValue(cols[singleValCol]);
      const unitStr = (unitCol !== -1 ? cols[unitCol] : cols[singleValCol] || '').toLowerCase();
      if (val !== null) {
        const isExplicitRh = unitStr.includes('rh') || unitStr.includes('%');
        const isExplicitTemp =
          unitStr.includes('c') ||
          unitStr.includes('℃') ||
          unitStr.includes('°') ||
          unitStr.includes('f');
        if (isExplicitRh || (!isExplicitTemp && singleKind === 'rh')) {
          rh = val;
        } else if (isExplicitTemp || singleKind === 'temp') {
          temp =
            fileTempIsFahrenheit || unitStr.includes('f') || val > 45
              ? +(((val - 32) * 5) / 9).toFixed(2)
              : val;
        } else {
          if (val <= 36) temp = val;
          else rh = val;
        }
      }
    } else {
      const rawT = tempCol !== -1 ? parseFirstNumericValue(cols[tempCol]) : null;
      temp =
        rawT !== null && (fileTempIsFahrenheit || rawT > 45)
          ? +(((rawT - 32) * 5) / 9).toFixed(2)
          : rawT;
      rh = rhCol !== -1 ? parseFirstNumericValue(cols[rhCol]) : null;
      if (vpdCol !== -1) {
        sensorVpd = parseFirstNumericValue(cols[vpdCol]);
      }
    }

    if (temp === null && rh === null) continue;
    const epochMs = inkbirdTsToEpochMs(ts);
    const vpd =
      sensorVpd !== null
        ? sensorVpd
        : temp !== null && rh !== null
          ? +calcLeafVpd(temp, rh, fileLeafOffset).toFixed(2)
          : null;
    points.push({
      ts,
      epochMs: Number.isNaN(epochMs) ? undefined : epochMs,
      temp,
      rh,
      vpd,
      sensorVpd,
    });
  }

  return points;
}

function trySwapMonthDayMs(ms: number): number | null {
  const d = new Date(ms);
  const mo = d.getMonth() + 1;
  const day = d.getDate();
  if (day > 12 || mo > 12) return null;
  const swapped = new Date(d.getFullYear(), day - 1, mo, d.getHours(), d.getMinutes(), 0, 0);
  if (swapped.getMonth() !== day - 1 || swapped.getDate() !== mo) return null;
  return swapped.getTime();
}

function hasOverlap(a: Array<[number, number]>, b: Array<[number, number]>, toleranceMs = 45 * 60 * 1000): boolean {
  if (!a.length || !b.length) return false;
  const aMin = a[0][0];
  const aMax = a[a.length - 1][0];
  const bMin = b[0][0];
  const bMax = b[b.length - 1][0];
  return aMin <= bMax + toleranceMs && bMin <= aMax + toleranceMs;
}

export function mergeInkbirdPoints(existing: InkbirdPoint[], incoming: InkbirdPoint[]): InkbirdPoint[] {
  const tempByMs = new Map<number, number>();
  const rhByMs = new Map<number, number>();
  const sensorVpdByMs = new Map<number, number>();

  for (const p of [...existing, ...incoming]) {
    const ms =
      typeof p.epochMs === 'number' && !Number.isNaN(p.epochMs)
        ? p.epochMs
        : inkbirdTsToEpochMs(p.ts);
    if (Number.isNaN(ms)) continue;
    if (p.temp !== null && !Number.isNaN(p.temp)) tempByMs.set(ms, p.temp);
    if (p.rh !== null && !Number.isNaN(p.rh)) rhByMs.set(ms, p.rh);
    if (typeof p.sensorVpd === 'number' && !Number.isNaN(p.sensorVpd)) {
      sensorVpdByMs.set(ms, p.sensorVpd);
    }
  }

  let tempEntries = Array.from(tempByMs.entries()).sort((a, b) => a[0] - b[0]);
  let rhEntries = Array.from(rhByMs.entries()).sort((a, b) => a[0] - b[0]);

  if (!tempEntries.length && !rhEntries.length) return [];

  // If both controllers have data but zero date overlap, test whether one controller used swapped MDY/DMY
  if (tempEntries.length && rhEntries.length && !hasOverlap(tempEntries, rhEntries)) {
    const swappedRh: Array<[number, number]> = [];
    let allRhSwappable = true;
    for (const [ms, val] of rhEntries) {
      const s = trySwapMonthDayMs(ms);
      if (s === null) {
        allRhSwappable = false;
        break;
      }
      swappedRh.push([s, val]);
    }
    swappedRh.sort((a, b) => a[0] - b[0]);
    if (allRhSwappable && hasOverlap(tempEntries, swappedRh)) {
      rhEntries = swappedRh;
    } else {
      const swappedTemp: Array<[number, number]> = [];
      let allTempSwappable = true;
      for (const [ms, val] of tempEntries) {
        const s = trySwapMonthDayMs(ms);
        if (s === null) {
          allTempSwappable = false;
          break;
        }
        swappedTemp.push([s, val]);
      }
      swappedTemp.sort((a, b) => a[0] - b[0]);
      if (allTempSwappable && hasOverlap(swappedTemp, rhEntries)) {
        tempEntries = swappedTemp;
      }
    }
  }

  let aligned: InkbirdPoint[] = [];

  if (!tempEntries.length) {
    aligned = rhEntries.map(([ms, rh]) => ({
      ts: formatEpochMsToTs(ms),
      epochMs: ms,
      temp: null,
      rh,
      vpd: null,
    }));
  } else if (!rhEntries.length) {
    aligned = tempEntries.map(([ms, temp]) => ({
      ts: formatEpochMsToTs(ms),
      epochMs: ms,
      temp,
      rh: null,
      vpd: null,
    }));
  } else {
    // Align 1-min Temp timeline with 15-min RH carry-forward (hold up to 45 min)
    let rhIdx = 0;
    let currentRh: number | null = null;
    let lastRhMs: number | null = null;
    const firstTempMs = tempEntries[0][0];

    while (rhIdx < rhEntries.length && rhEntries[rhIdx][0] <= firstTempMs) {
      if (firstTempMs - rhEntries[rhIdx][0] <= 30 * 60 * 1000) {
        currentRh = rhEntries[rhIdx][1];
        lastRhMs = rhEntries[rhIdx][0];
      }
      rhIdx++;
    }

    for (let i = 0; i < tempEntries.length; i++) {
      const [tMs, tempVal] = tempEntries[i];
      while (rhIdx < rhEntries.length && rhEntries[rhIdx][0] <= tMs) {
        currentRh = rhEntries[rhIdx][1];
        lastRhMs = rhEntries[rhIdx][0];
        rhIdx++;
      }
      const validRh =
        currentRh !== null && lastRhMs !== null && tMs - lastRhMs <= 45 * 60 * 1000
          ? currentRh
          : null;
      const directSensorVpd = sensorVpdByMs.get(tMs) ?? null;
      const vpd =
        directSensorVpd !== null
          ? directSensorVpd
          : validRh !== null
            ? +calcLeafVpd(tempVal, validRh, -1.5).toFixed(2)
            : null;
      aligned.push({
        ts: formatEpochMsToTs(tMs),
        epochMs: tMs,
        temp: tempVal,
        rh: validRh,
        vpd,
        sensorVpd: directSensorVpd,
      });
    }
  }

  if (aligned.length <= 1500) return aligned;
  const step = Math.ceil(aligned.length / 1500);
  return aligned.filter((_, idx) => idx % step === 0);
}

export function normalizeStoredInkbirdPoints(rawPts: unknown): InkbirdPoint[] {
  if (!Array.isArray(rawPts)) return [];
  const out: InkbirdPoint[] = [];

  for (const item of rawPts) {
    if (!item) continue;

    // Compact tuple format from original Leaf4love Cloudflare KV / JSON backups: [ms, temp, rh, optionalSensorVpd]
    if (Array.isArray(item)) {
      const ms = Number(item[0]);
      if (Number.isNaN(ms) || ms <= 0) continue;
      const temp =
        item[1] !== null && item[1] !== undefined && !Number.isNaN(Number(item[1]))
          ? Number(item[1])
          : null;
      const rh =
        item[2] !== null && item[2] !== undefined && !Number.isNaN(Number(item[2]))
          ? Number(item[2])
          : null;
      const sensorVpd =
        item[3] !== null && item[3] !== undefined && !Number.isNaN(Number(item[3]))
          ? Number(item[3])
          : null;
      if (temp === null && rh === null) continue;
      const vpd =
        sensorVpd !== null
          ? sensorVpd
          : temp !== null && rh !== null
            ? +calcLeafVpd(temp, rh, -1.5).toFixed(2)
            : null;
      out.push({
        ts: formatEpochMsToTs(ms),
        epochMs: ms,
        temp,
        rh,
        vpd,
        sensorVpd,
      });
      continue;
    }

    // Object format: { ts, ms/epochMs, temp, rh, vpd, sensorVpd }
    if (typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const rawMs =
        typeof rec.epochMs === 'number'
          ? rec.epochMs
          : typeof rec.ms === 'number'
            ? rec.ms
            : typeof rec.ts === 'string'
              ? inkbirdTsToEpochMs(rec.ts)
              : NaN;
      const ts =
        typeof rec.ts === 'string' && rec.ts.trim().length > 0
          ? rec.ts.trim()
          : !Number.isNaN(rawMs)
            ? formatEpochMsToTs(rawMs)
            : '';
      if (!ts) continue;
      const temp =
        rec.temp !== null && rec.temp !== undefined && !Number.isNaN(Number(rec.temp))
          ? Number(rec.temp)
          : null;
      const rh =
        rec.rh !== null && rec.rh !== undefined && !Number.isNaN(Number(rec.rh))
          ? Number(rec.rh)
          : null;
      const sensorVpd =
        rec.sensorVpd !== null &&
        rec.sensorVpd !== undefined &&
        !Number.isNaN(Number(rec.sensorVpd))
          ? Number(rec.sensorVpd)
          : null;
      const vpd =
        sensorVpd !== null
          ? sensorVpd
          : rec.vpd !== null && rec.vpd !== undefined && !Number.isNaN(Number(rec.vpd))
            ? Number(rec.vpd)
            : temp !== null && rh !== null
              ? +calcLeafVpd(temp, rh, -1.5).toFixed(2)
              : null;
      out.push({
        ts,
        epochMs: Number.isNaN(rawMs) ? undefined : rawMs,
        temp,
        rh,
        vpd,
        sensorVpd,
      });
    }
  }

  return out;
}

function parseSampleFrequencyMinutes(freq: string): number {
  const s = String(freq || '').toUpperCase();
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return 1;
  const val = parseFloat(m[1]);
  if (s.includes('HOUR') || s.includes('HR') || s.includes('TIME')) return val * 60;
  if (s.includes('SEC')) return Math.max(0.1, val / 60);
  return Math.max(1, val);
}

export function parseAcInfinityCsv(text: string, fileName = 'AC Infinity CSV'): AcInfinityReport {
  const cleanText = String(text || '')
    .replace(/^\uFEFF/, '')
    .replace(/\u0000/g, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const meta: AcInfinityMeta = {
    deviceId: '',
    exportTime: '',
    sampleFrequency: '',
    sampleMinutes: 1,
    startTime: '',
    endTime: '',
    temperatureUnit: 'C',
    leafOffset: -1.5,
    portColumns: [],
    fileNames: fileName ? [fileName] : [],
  };

  if (!lines.length) {
    return { meta, points: [], parsedAt: new Date().toISOString() };
  }

  // Detect delimiter from data/header lines
  const sampleLine =
    lines.find(
      (l) =>
        (l.match(/;/g) || []).length >= 2 ||
        (l.match(/\t/g) || []).length >= 2 ||
        (l.match(/,/g) || []).length >= 2
    ) ||
    lines.find((l) => l.includes(';') || l.includes('\t') || l.includes(',')) ||
    lines[0];
  const semiCount = (sampleLine.match(/;/g) || []).length;
  const tabCount = (sampleLine.match(/\t/g) || []).length;
  const commaCount = (sampleLine.match(/,/g) || []).length;
  const delimiter = tabCount > 0 ? '\t' : semiCount >= commaCount && semiCount > 0 ? ';' : ',';

  let timeCol = 0;
  let tempCol = -1;
  let rhCol = -1;
  let vpdCol = -1;
  let headerRowIdx = -1;
  const portColIndices: Array<{ idx: number; name: string }> = [];

  for (let i = 0; i < Math.min(30, lines.length); i++) {
    const rawCols = splitCsvLine(lines[i], delimiter);
    const cols = rawCols.map((c) => c.toLowerCase());

    // Metadata key/value lines (2 columns)
    if (cols.length >= 2 && headerRowIdx === -1) {
      const k = cols[0];
      const v = rawCols[1] || '';
      if (k === 'device id' || k === 'device name' || k === 'controller') {
        meta.deviceId = v;
        continue;
      }
      if (k === 'export time') {
        meta.exportTime = v;
        continue;
      }
      if (k === 'sample frequency' || k === 'interval') {
        meta.sampleFrequency = v;
        meta.sampleMinutes = parseSampleFrequencyMinutes(v);
        continue;
      }
      if (k === 'start time') {
        meta.startTime = v;
        continue;
      }
      if (k === 'end time') {
        meta.endTime = v;
        continue;
      }
      if (k === 'temperature units' || k === 'temp units') {
        meta.temperatureUnit = v.toLowerCase().includes('f') || v.includes('℉') ? 'F' : 'C';
        continue;
      }
      if (k === 'leaf temperature offset' || k === 'leaf temp offset') {
        const parsed = parseFirstNumericValue(v);
        if (parsed !== null) meta.leafOffset = parsed;
        continue;
      }
    }

    const foundTime = cols.findIndex(
      (c) => c === 'time' || c.includes('time') || c.includes('date') || c.includes('tid') || c.includes('dato')
    );
    const foundTemp = cols.findIndex(
      (c) => c.includes('temp') && !c.includes('water') && !c.includes('leaf')
    );
    const foundRh = cols.findIndex(
      (c) => c.includes('hum') || c === 'rh' || c.includes('rh ') || c.includes('fugt')
    );
    const foundVpd = cols.findIndex((c) => c === 'vpd' || c.includes('vpd'));

    if (foundTime !== -1 && (foundTemp !== -1 || foundRh !== -1 || foundVpd !== -1)) {
      timeCol = foundTime;
      tempCol = foundTemp;
      rhCol = foundRh;
      vpdCol = foundVpd;
      headerRowIdx = i;

      // Capture any extra AC Infinity controller port/sensor columns (Port 1..8, Fan, Humidifier, Heater, Light, CO2, etc.)
      rawCols.forEach((colLabel, idx) => {
        if (idx === timeCol || idx === tempCol || idx === rhCol || idx === vpdCol) return;
        const cleanLabel = colLabel.trim();
        if (!cleanLabel) return;
        portColIndices.push({ idx, name: cleanLabel });
      });
      meta.portColumns = portColIndices.map((p) => p.name);
      break;
    }
  }

  const startRow = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
  if (tempCol === -1 && rhCol === -1 && vpdCol === -1) {
    tempCol = 1;
    rhCol = 2;
    vpdCol = 3;
  }

  const rawRows: string[][] = [];
  const rawTimestamps: string[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 2) continue;
    rawRows.push(cols);
    rawTimestamps.push(cols[timeCol] || cols[0] || '');
  }

  const dateOrderHint = detectFileDateOrder(rawTimestamps);
  const byMs = new Map<number, AcInfinityPoint>();

  for (let i = 0; i < rawRows.length; i++) {
    const cols = rawRows[i];
    const ts = normalizeInkbirdTimestamp(rawTimestamps[i], dateOrderHint);
    if (!ts) continue;
    const epochMs = inkbirdTsToEpochMs(ts);
    if (Number.isNaN(epochMs)) continue;

    const rawT = tempCol !== -1 ? parseFirstNumericValue(cols[tempCol]) : null;
    const temp =
      rawT !== null && (meta.temperatureUnit === 'F' || rawT > 45)
        ? +(((rawT - 32) * 5) / 9).toFixed(2)
        : rawT;
    const rh = rhCol !== -1 ? parseFirstNumericValue(cols[rhCol]) : null;
    const sensorVpd = vpdCol !== -1 ? parseFirstNumericValue(cols[vpdCol]) : null;

    if (temp === null && rh === null && sensorVpd === null) continue;

    const vpd =
      sensorVpd !== null
        ? sensorVpd
        : temp !== null && rh !== null
          ? +calcLeafVpd(temp, rh, meta.leafOffset).toFixed(2)
          : null;

    let ports: Record<string, number> | undefined;
    if (portColIndices.length > 0) {
      const portValues: Record<string, number> = {};
      for (const pc of portColIndices) {
        const val = parseFirstNumericValue(cols[pc.idx]);
        if (val !== null) portValues[pc.name] = val;
      }
      if (Object.keys(portValues).length > 0) ports = portValues;
    }

    byMs.set(epochMs, {
      ts: formatEpochMsToTs(epochMs),
      epochMs,
      temp,
      rh,
      vpd,
      sensorVpd,
      ports,
    });
  }

  const points = Array.from(byMs.values()).sort((a, b) => a.epochMs - b.epochMs);

  // Fill in Start/End/SampleFrequency if omitted in file headers
  if (points.length > 0) {
    if (!meta.startTime) meta.startTime = points[0].ts;
    if (!meta.endTime) meta.endTime = points[points.length - 1].ts;
    if (!meta.sampleFrequency && points.length >= 2) {
      const diffMin = Math.max(1, Math.round((points[1].epochMs - points[0].epochMs) / 60000));
      meta.sampleMinutes = diffMin;
      meta.sampleFrequency = `${diffMin} MIN`;
    }
  }

  // Filter portColumns to only columns that actually had numeric readings
  if (meta.portColumns.length > 0) {
    const activePorts = new Set<string>();
    for (const p of points) {
      if (!p.ports) continue;
      for (const k of Object.keys(p.ports)) activePorts.add(k);
    }
    meta.portColumns = meta.portColumns.filter((c) => activePorts.has(c));
  }

  return {
    meta,
    points,
    parsedAt: new Date().toISOString(),
  };
}

export function mergeAcInfinityReports(
  existing: AcInfinityReport | null,
  incoming: AcInfinityReport
): AcInfinityReport {
  if (!existing || existing.points.length === 0) return incoming;
  if (incoming.points.length === 0) return existing;

  const byMs = new Map<number, AcInfinityPoint>();
  for (const p of existing.points) byMs.set(p.epochMs, p);
  for (const p of incoming.points) {
    const prev = byMs.get(p.epochMs);
    byMs.set(p.epochMs, {
      ...prev,
      ...p,
      ports: prev?.ports || p.ports ? { ...(prev?.ports || {}), ...(p.ports || {}) } : undefined,
    });
  }

  const points = Array.from(byMs.values()).sort((a, b) => a.epochMs - b.epochMs);
  const portCols = Array.from(
    new Set([...existing.meta.portColumns, ...incoming.meta.portColumns])
  );
  const fileNames = Array.from(
    new Set([...existing.meta.fileNames, ...incoming.meta.fileNames])
  );

  return {
    meta: {
      deviceId: incoming.meta.deviceId || existing.meta.deviceId,
      exportTime: incoming.meta.exportTime || existing.meta.exportTime,
      sampleFrequency: incoming.meta.sampleFrequency || existing.meta.sampleFrequency,
      sampleMinutes: incoming.meta.sampleMinutes || existing.meta.sampleMinutes,
      startTime: points[0]?.ts || incoming.meta.startTime || existing.meta.startTime,
      endTime: points[points.length - 1]?.ts || incoming.meta.endTime || existing.meta.endTime,
      temperatureUnit: incoming.meta.temperatureUnit || existing.meta.temperatureUnit,
      leafOffset: incoming.meta.leafOffset,
      portColumns: portCols,
      fileNames,
    },
    points,
    parsedAt: new Date().toISOString(),
  };
}

export function exportAcInfinityCleanCsv(report: AcInfinityReport): string {
  const portCols = report.meta.portColumns;
  const header = ['Tidspunkt', 'Temperatur (°C)', 'Luftfugtighed (% RH)', 'VPD (kPa)', ...portCols].join(';');
  const rows = report.points.map((p) => {
    const base = [
      p.ts,
      p.temp !== null ? p.temp.toFixed(2).replace('.', ',') : '',
      p.rh !== null ? p.rh.toFixed(2).replace('.', ',') : '',
      p.vpd !== null ? p.vpd.toFixed(2).replace('.', ',') : '',
    ];
    for (const col of portCols) {
      const val = p.ports?.[col];
      base.push(typeof val === 'number' ? String(val).replace('.', ',') : '');
    }
    return base.join(';');
  });
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export const CLOUDFLARE_WORKER_CODE = `export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const key = request.headers.get('X-Sync-Key');
    if (!key || key.length < 4) {
      return new Response('Missing X-Sync-Key', { status: 401, headers: cors });
    }

    if (request.method === 'GET') {
      const data = await env.GROWLOG_KV.get('growflow_' + key);
      return new Response(data || '{}', {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'POST') {
      const body = await request.text();
      await env.GROWLOG_KV.put('growflow_' + key, body);
      return new Response(JSON.stringify({ ok: true, bytes: body.length }), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    return new Response('Method not allowed', { status: 405, headers: cors });
  },
};`;
