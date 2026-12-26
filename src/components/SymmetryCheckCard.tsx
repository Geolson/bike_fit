import React, { useRef, useState } from 'react';
import { ScanFace, Upload } from 'lucide-react';
import type { AngleStatus, SymmetryMetrics } from '../types/fit';
import { computeFrontBackSymmetry } from '../engine/biomechanics';
import { detectRawLandmarksFromImage } from '../services/poseDetector';

function badgeClass(status: AngleStatus): string {
  if (status === 'optimal') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  if (status === 'borderline') return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
}

export const SymmetryCheckCard: React.FC = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [metrics, setMetrics] = useState<SymmetryMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = (file: File) => {
    setBusy(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('Could not load image'));
          img.src = String(reader.result);
        });
        const raw = await detectRawLandmarksFromImage(img);
        if (!raw) {
          setError('No full-body front/rear pose detected. Ensure hips, shoulders, knees, and ankles are visible.');
          setMetrics(null);
        } else {
          const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 16 / 9;
          const res = computeFrontBackSymmetry(raw, aspect);
          setMetrics(res);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Symmetry detection failed.');
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ScanFace className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-slate-200">Front / Rear Symmetry Check</span>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 font-semibold cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-3 h-3" />
          <span>{busy ? 'Analyzing...' : 'Upload View'}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
      </div>

      {error && <p className="text-[11px] text-rose-300">{error}</p>}

      {!metrics && !error && (
        <p className="text-[11px] text-slate-400 leading-snug">
          Optional: upload a straight-on front or rear photo to check hip tilt, shoulder tilt, and lateral knee tracking (valgus/varus).
        </p>
      )}

      {metrics && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5 tabular-nums text-[11px]">
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
              <div className="text-[10px] text-slate-400">Hip Tilt</div>
              <div className="font-bold text-slate-100 mt-0.5">{metrics.hipTiltDeg}°</div>
              <span className={`inline-block mt-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badgeClass(metrics.hipStatus)}`}>
                {metrics.hipStatus.replace('_', ' ')}
              </span>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
              <div className="text-[10px] text-slate-400">Shoulder Tilt</div>
              <div className="font-bold text-slate-100 mt-0.5">{metrics.shoulderTiltDeg}°</div>
              <span className={`inline-block mt-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badgeClass(metrics.shoulderStatus)}`}>
                {metrics.shoulderStatus.replace('_', ' ')}
              </span>
            </div>
            <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
              <div className="text-[10px] text-slate-400">Knee Drift</div>
              <div className="font-bold text-slate-100 mt-0.5">
                {Math.max(Math.abs(metrics.leftKneeTrackingOffset), Math.abs(metrics.rightKneeTrackingOffset))}
              </div>
              <span className={`inline-block mt-1 px-1.5 py-0.5 rounded border text-[9px] font-semibold ${badgeClass(metrics.kneeTrackingStatus)}`}>
                {metrics.kneeTrackingStatus.replace('_', ' ')}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">{metrics.summary}</p>
        </div>
      )}
    </div>
  );
};
