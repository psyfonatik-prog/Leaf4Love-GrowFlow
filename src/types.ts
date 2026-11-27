export type MediumKey = 'soil' | 'soil_coco' | 'coco' | 'dwc';
export type StageKey =
  | 'seedling'
  | 'veg'
  | 'early_flower'
  | 'mid_flower'
  | 'late_flower'
  | 'flush';

export type NutrientLineKey = 'plagron_cocos' | 'biobizz' | 'plagron_terra';
export type WaterSourceKey = 'nordborg' | 'ro' | 'tap';

export type TabId = 'log' | 'plants' | 'nutrients' | 'climate' | 'more';
export type ClimateSubTab = 'vpd' | 'inkbird' | 'acinfinity' | 'rooms';
export type MoreSubTab = 'calendar' | 'sync' | 'android';

export interface GrowRoom {
  id: string;
  name: string;
  size: string;
  lamp: string;
  lampWatt: number;
  lampPct: number;
  lampHeight?: number;
  lampPpfd?: number;
  vent: string;
  notes: string;
}

export interface PlantHarvest {
  date: string;
  wetGrams: number | null;
  dryGrams: number | null;
  cureRh: number | null;
  notes: string;
}

export interface Plant {
  id: string;
  name: string;
  strain: string;
  startDate: string;
  pot: string;
  medium: MediumKey;
  roomId: string;
  notes: string;
  harvest: PlantHarvest | null;
}

export interface NutrientItem {
  name: string;
  mlPerL: number;
}

export interface GrowLogEntry {
  id: string;
  plantId: string;
  datetime: string;
  action: string;
  stage: StageKey;
  liters: number;
  waterSource: WaterSourceKey;
  roPct: number;
  epsomMl: number;
  nutrients: NutrientItem[];
  ph: string;
  ec: string;
  waterTemp: string;
  temp: string;
  rh: string;
  photo: string | null;
  notes: string;
}

export interface CalendarTask {
  id: string;
  date: string;
  title: string;
  plantId: string;
  done: boolean;
}

export interface DailyVisualCheck {
  done: boolean;
  time: string;
  note: string;
}

export interface InkbirdPoint {
  ts: string;
  epochMs?: number;
  temp: number | null;
  rh: number | null;
  vpd: number | null;
  sensorVpd?: number | null;
}

export interface AcInfinityMeta {
  deviceId: string;
  exportTime: string;
  sampleFrequency: string;
  sampleMinutes: number;
  startTime: string;
  endTime: string;
  temperatureUnit: 'C' | 'F';
  leafOffset: number;
  portColumns: string[];
  fileNames: string[];
}

export interface AcInfinityPoint {
  ts: string;
  epochMs: number;
  temp: number | null;
  rh: number | null;
  vpd: number | null;
  sensorVpd: number | null;
  ports?: Record<string, number>;
}

export interface AcInfinityReport {
  meta: AcInfinityMeta;
  points: AcInfinityPoint[];
  parsedAt: string;
}

export interface AppState {
  rooms: GrowRoom[];
  plants: Plant[];
  logs: GrowLogEntry[];
  tasks: CalendarTask[];
  dailyVisualChecks: Record<string, DailyVisualCheck>;
  inkbirdPoints: InkbirdPoint[];
}

export interface CloudConfig {
  url: string;
  key: string;
  autoSync: boolean;
}
