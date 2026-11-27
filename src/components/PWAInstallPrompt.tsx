import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`touch-press inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 font-medium whitespace-nowrap shrink-0 transition-colors ${
          compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? 'Installér Android App' : isIOS ? 'Installér på iOS' : 'Installér App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#101916] border border-white/10 p-6 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Installér Leaf4love GrowFlow</h3>
                  <p className="text-xs text-[#8da399]">Kør i fuld skærm med offline-support</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Luk"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#8da399] hover:text-white hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#c7d6cf] leading-relaxed">
                <li>1. Tryk på <strong className="text-white">Del-knappen</strong> nederst i Safari.</li>
                <li>2. Rul ned og vælg <strong className="text-white">Føj til hjemmeskærm</strong>.</li>
                <li>3. Tryk <strong className="text-white">Tilføj</strong> for at åbne GrowFlow som app.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#c7d6cf] leading-relaxed">
                <li>1. Åbn denne side i <strong className="text-white">Chrome på Android</strong>.</li>
                <li>2. Tryk på menuen <strong className="text-white">⋮</strong> øverst til højre.</li>
                <li>3. Vælg <strong className="text-white">Installér app</strong> eller <strong className="text-white">Føj til startskærm</strong>.</li>
                <li className="text-xs text-[#8da399] pt-1">
                  Appen caches automatisk til offline brug i vækstteltet — selv uden Wi-Fi.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
            >
              Forstået
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-xl bg-amber-950/95 border border-amber-500/40 px-3.5 py-2.5 text-xs font-medium text-amber-200 shadow-xl backdrop-blur-md">
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Offline-tilstand — Dine lokale data og beregnere virker stadig.</span>
    </div>
  );
};
