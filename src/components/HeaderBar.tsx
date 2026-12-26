import React from 'react';
import {
  Activity,
  Bike,
  Download,
  Printer,
  Save,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import type { BikeSetup, RiderProfile } from '../types/fit';
import { CacheManagerButton } from './CacheManagerButton';

interface HeaderBarProps {
  rider: RiderProfile;
  bike: BikeSetup;
  sessionCount: number;
  isDemoActive: boolean;
  aiStatus: 'idle' | 'loading' | 'ready' | 'error';
  onLoadDemo: () => void;
  onSaveSession: () => void;
  onPrintReport: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenSetup: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  rider,
  bike,
  sessionCount,
  isDemoActive,
  aiStatus,
  onLoadDemo,
  onSaveSession,
  onPrintReport,
  onExportJson,
  onImportJson,
  onOpenSetup,
}) => {
  const importInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <header className="h-14 shrink-0 border-b border-slate-800/90 bg-[#0b1019]/95 px-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-500/40 flex items-center justify-center shrink-0">
          <Activity className="w-5 h-5 text-cyan-400" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-slate-100 truncate">
              RollFit Studio
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border border-slate-700/80 bg-slate-900 text-slate-300">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  aiStatus === 'ready'
                    ? 'bg-emerald-400'
                    : aiStatus === 'loading'
                      ? 'bg-amber-400 animate-pulse'
                      : aiStatus === 'error'
                        ? 'bg-rose-400'
                        : 'bg-cyan-400'
                }`}
              />
              {aiStatus === 'ready'
                ? 'Pose AI Ready'
                : aiStatus === 'loading'
                  ? 'Loading WASM...'
                  : aiStatus === 'error'
                    ? 'Manual Mode'
                    : 'Client-Side Vision'}
            </span>
            {isDemoActive && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                DEMO SAMPLE
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            AI Home Bike Fitting • Trainer & Wall-Lean Static Telemetry
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSetup}
          className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-200 transition-colors cursor-pointer"
          title="Edit Rider & Bike Setup"
        >
          <User className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-medium max-w-[110px] truncate">{rider.name}</span>
          <span className="text-slate-600">•</span>
          <Bike className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-slate-300 max-w-[130px] truncate">{bike.name}</span>
        </button>

        <button
          type="button"
          onClick={onLoadDemo}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Load Demo Sample</span>
        </button>

        <button
          type="button"
          onClick={onSaveSession}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save Fit #{sessionCount + 1}</span>
        </button>

        <button
          type="button"
          onClick={onPrintReport}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-200 cursor-pointer"
          title="Print / Save Fit Report as PDF"
        >
          <Printer className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden xl:inline">PDF</span>
        </button>

        <CacheManagerButton />

        <div className="flex items-center border border-slate-800 rounded-lg overflow-hidden bg-slate-900/80">
          <button
            type="button"
            onClick={onExportJson}
            className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Export Profiles & Sessions (JSON)"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-slate-800" />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="p-1.5 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Import JSON Backup"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </header>
  );
};
