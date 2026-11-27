import React, { useEffect, useRef, useState } from 'react';
import { Camera, Printer, QrCode, Stethoscope, X } from 'lucide-react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  getMediumLabel,
  getPlantAgeText,
  VISUAL_CHECK_TAGS,
} from '../data/growData';
import type { AppState, Plant } from '../types';

/* ==================== 1. VISUAL CHECK SHEET ==================== */
interface VisualCheckSheetProps {
  open: boolean;
  initialNote: string;
  plantCount: number;
  onClose: () => void;
  onConfirm: (note: string, saveToLog: boolean) => void;
}

export const VisualCheckSheet: React.FC<VisualCheckSheetProps> = ({
  open,
  initialNote,
  plantCount,
  onClose,
  onConfirm,
}) => {
  const [note, setNote] = useState(initialNote);
  const [saveToLog, setSaveToLog] = useState(true);

  useEffect(() => {
    if (open) setNote(initialNote);
  }, [open, initialNote]);

  if (!open) return null;

  const appendTag = (tag: string) => {
    setNote((prev) => (prev.trim() ? `${prev.trim()}, ${tag}` : tag));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-5 sm:p-6 pb-safe space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">Dagligt Visuelt Plante- & Klimatjek</h3>
            <p className="text-xs text-[#8da399]">Hurtig status på blade, rødder, pH/EC og telt</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {VISUAL_CHECK_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => appendTag(tag)}
              className="touch-press min-h-[38px] px-3 rounded-xl bg-[#0a120f] border border-white/10 hover:border-emerald-500/40 text-xs text-[#c7d6cf]"
            >
              + {tag}
            </button>
          ))}
        </div>

        <textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Skriv din observation for i dag..."
          className="w-full rounded-xl bg-[#0a120f] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5c7268] focus:outline-none focus:border-emerald-500"
        />

        {plantCount > 0 && (
          <label className="flex items-center gap-3 min-h-[44px] text-sm text-[#c7d6cf] cursor-pointer">
            <input
              type="checkbox"
              checked={saveToLog}
              onChange={(e) => setSaveToLog(e.target.checked)}
              className="w-5 h-5 accent-emerald-500 rounded"
            />
            <span>Gem også som log for alle {plantCount} planter</span>
          </label>
        )}

        <button
          type="button"
          onClick={() => onConfirm(note.trim() || 'Alt ser sundt og stabilt ud.', saveToLog)}
          className="touch-press w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
        >
          Bekræft dagens tjek
        </button>
      </div>
    </div>
  );
};

/* ==================== 2. PLANT DOCTOR SHEET ==================== */
interface PlantDoctorSheetProps {
  open: boolean;
  state: AppState;
  onClose: () => void;
}

export const PlantDoctorSheet: React.FC<PlantDoctorSheetProps> = ({ open, state, onClose }) => {
  const [selectedPlantId, setSelectedPlantId] = useState(state.plants[0]?.id ?? '');
  const [symptoms, setSymptoms] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setPhotoPreview(dataUrl);
      const commaIdx = dataUrl.indexOf(',');
      setPhotoBase64(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    const plant = state.plants.find((p) => p.id === selectedPlantId);
    const latestLog = plant ? state.logs.find((l) => l.plantId === plant.id) : null;

    try {
      const res = await fetch('/api/plant-doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symptoms: symptoms.trim() || 'Generelt sundhedstjek af blade og vækst',
          imageBase64: photoBase64,
          imageMimeType: photoMime,
          context: plant
            ? {
                name: plant.name,
                medium: getMediumLabel(plant.medium),
                stage: latestLog?.stage || 'veg',
                ph: latestLog?.ph || '',
                ec: latestLog?.ec || '',
              }
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Kunne ikke fuldføre analysen.');
      } else {
        setResult(data.analysis);
      }
    } catch {
      setError('Netværksfejl — Plantedoktoren kræver internetforbindelse.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-5 sm:p-6 pb-safe space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Plantedoktor</h3>
              <p className="text-xs text-[#8da399]">
                Tag et foto af blade eller beskriv symptomer for hurtig diagnose
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk Plantedoktor"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {state.plants.length > 0 && (
          <div className="space-y-1">
            <label htmlFor="doc-plant" className="text-xs text-[#9fb3aa]">
              Plante (sender seneste pH/EC og medie med)
            </label>
            <select
              id="doc-plant"
              value={selectedPlantId}
              onChange={(e) => setSelectedPlantId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#0a120f] border border-white/10 px-3 text-sm text-white"
            >
              <option value="">Ingen specifik plante</option>
              {state.plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-3">
          <label className="touch-press min-h-[44px] px-4 rounded-xl bg-[#0a120f] border border-white/15 hover:border-emerald-500/40 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer">
            <Camera className="w-4 h-4 text-emerald-400" />
            <span>{photoPreview ? 'Skift plantefoto' : 'Tag / upload foto'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSelect}
              className="hidden"
            />
          </label>
          {photoPreview && (
            <div className="relative">
              <img
                src={photoPreview}
                alt="Valgt plantefoto til diagnose"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover border border-white/15"
              />
              <button
                type="button"
                onClick={() => {
                  setPhotoPreview(null);
                  setPhotoBase64(null);
                }}
                aria-label="Fjern foto"
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="Beskriv f.eks. gule bladspidser, brune pletter på ældre blade, krøllede kanter..."
          className="w-full rounded-xl bg-[#0a120f] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5c7268] focus:outline-none focus:border-emerald-500"
        />

        <button
          type="button"
          disabled={loading}
          onClick={runAnalysis}
          className="touch-press w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold"
        >
          {loading ? 'Analyserer plante...' : 'Analysér Plante'}
        </button>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200 leading-relaxed">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl bg-[#0a120f] border border-emerald-500/30 p-4 text-sm text-[#d2dfd9] whitespace-pre-wrap leading-relaxed">
            {result}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== 3. QR SCANNER SHEET ==================== */
interface QrScannerSheetProps {
  open: boolean;
  plants: Plant[];
  onClose: () => void;
  onScannedPlant: (plantId: string) => void;
}

export const QrScannerSheet: React.FC<QrScannerSheetProps> = ({
  open,
  plants,
  onClose,
  onScannedPlant,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [camError, setCamError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let stream: MediaStream | null = null;
    let animId = 0;

    const startCamera = async () => {
      setCamError(null);
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (!active || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const tick = () => {
          if (!active) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code?.data) {
                let foundId: string | null = null;
                try {
                  const u = new URL(code.data);
                  foundId = u.searchParams.get('plant');
                } catch {
                  foundId = code.data;
                }
                const match = plants.find((p) => p.id === foundId || p.name === foundId);
                if (match) {
                  onScannedPlant(match.id);
                  onClose();
                  return;
                }
              }
            }
          }
          animId = requestAnimationFrame(tick);
        };
        animId = requestAnimationFrame(tick);
      } catch {
        setCamError('Kameraadgang blev afvist eller er ikke tilgængelig på denne enhed.');
      }
    };

    void startCamera();

    return () => {
      active = false;
      if (animId) cancelAnimationFrame(animId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, plants, onScannedPlant, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-5 pb-safe space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white">Scan Plante QR-skilt</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk scanner"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {camError ? (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-xs text-amber-200 leading-relaxed">
            {camError}
          </div>
        ) : (
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-square border border-emerald-500/35">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-10 border-2 border-emerald-400/75 rounded-2xl" />
          </div>
        )}

        <p className="text-xs text-[#8da399] text-center">
          Peg bagkameraet mod et udskrevet Leaf4love QR-skilt for straks at åbne planten.
        </p>
      </div>
    </div>
  );
};

/* ==================== 4. QR PLANT TAGS SHEET ==================== */
interface QrTagsSheetProps {
  plants: Plant[];
  open: boolean;
  onClose: () => void;
}

export const QrTagsSheet: React.FC<QrTagsSheetProps> = ({ plants, open, onClose }) => {
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open || plants.length === 0) return;
    let cancelled = false;
    const base = `${window.location.origin}${window.location.pathname}`;
    Promise.all(
      plants.map(async (p) => {
        const url = `${base}?plant=${encodeURIComponent(p.id)}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 240,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        return [p.id, dataUrl] as const;
      })
    ).then((pairs) => {
      if (!cancelled) setQrMap(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [open, plants]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-5 sm:p-6 pb-safe space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">QR Planteskilte ({plants.length})</h3>
            <p className="text-xs text-[#8da399]">Print på A4 eller gem til teltet</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="touch-press min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Luk"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="qr-print-sheet" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {plants.map((p) => (
            <div
              key={p.id}
              className="rounded-xl bg-white text-slate-900 p-4 flex items-center gap-3.5 border border-slate-200"
            >
              {qrMap[p.id] ? (
                <img
                  src={qrMap[p.id]}
                  alt={`QR-kode til ${p.name}`}
                  className="w-24 h-24 shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-lg bg-slate-100 shrink-0" />
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-bold text-emerald-700">Leaf4love GrowFlow</div>
                <div className="text-sm font-extrabold text-slate-900 truncate">{p.name}</div>
                <div className="text-xs text-slate-600 truncate">{p.strain}</div>
                <div className="text-[11px] text-slate-500">
                  {getMediumLabel(p.medium)} · {p.pot}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  Start: {p.startDate} ({getPlantAgeText(p.startDate).split(' ')[0]} d)
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
