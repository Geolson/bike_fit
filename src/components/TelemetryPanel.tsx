import React from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Compass,
  GitCompare,
  Sliders,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  AngleKey,
  AngleStatus,
  BikeSetup,
  FitRecommendation,
  FitSession,
  JointAngleMetric,
  KopsResult,
  RiderProfile,
} from '../types/fit';
import { RiderBikeSetupForm } from './RiderBikeSetupForm';
import { GeometryComparatorCard } from './GeometryComparatorCard';
import { SymmetryCheckCard } from './SymmetryCheckCard';

export type RightPanelTab = 'telemetry' | 'setup' | 'compare';

interface TelemetryPanelProps {
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  angles: Record<AngleKey, JointAngleMetric> | null;
  kops: KopsResult | null;
  minTdcHipDeg: number | null;
  detectedStrokes: number | null;
  recommendations: FitRecommendation | null;
  riders: RiderProfile[];
  bikes: BikeSetup[];
  activeRider: RiderProfile;
  activeBike: BikeSetup;
  sessions: FitSession[];
  onSelectRider: (id: string) => void;
  onUpdateRider: (r: RiderProfile) => void;
  onAddRider: () => void;
  onDeleteRider: (id: string) => void;
  onSelectBike: (id: string) => void;
  onUpdateBike: (b: BikeSetup) => void;
  onAddBike: () => void;
  onDeleteBike: (id: string) => void;
  onApplyRecommendations: () => void;
  onDeleteSession: (id: string) => void;
}

function statusPillClass(status: AngleStatus): string {
  if (status === 'optimal') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  }
  if (status === 'borderline') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
  return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
}

function statusLabel(status: AngleStatus): string {
  if (status === 'optimal') return 'Optimal';
  if (status === 'borderline') return 'Borderline';
  return 'Out of Range';
}

function statusBarColor(status: AngleStatus): string {
  if (status === 'optimal') return 'bg-emerald-400';
  if (status === 'borderline') return 'bg-amber-400';
  return 'bg-rose-400';
}

const ANGLE_ORDER: AngleKey[] = [
  'kneeExtension',
  'torsoAngle',
  'hipAngle',
  'shoulderAngle',
  'elbowBend',
  'ankleAngle',
];

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  activeTab,
  onChangeTab,
  angles,
  kops,
  minTdcHipDeg,
  detectedStrokes,
  recommendations,
  riders,
  bikes,
  activeRider,
  activeBike,
  sessions,
  onSelectRider,
  onUpdateRider,
  onAddRider,
  onDeleteRider,
  onSelectBike,
  onUpdateBike,
  onAddBike,
  onDeleteBike,
  onApplyRecommendations,
  onDeleteSession,
}) => {
  const [compareAId, setCompareAId] = React.useState<string>('');
  const [compareBId, setCompareBId] = React.useState<string>('');
  const [sliderPct, setSliderPct] = React.useState<number>(50);

  React.useEffect(() => {
    if (sessions.length >= 2) {
      if (!sessions.some((s) => s.id === compareAId)) {
        setCompareAId(sessions[0].id);
      }
      if (!sessions.some((s) => s.id === compareBId)) {
        setCompareBId(sessions[sessions.length - 1].id);
      }
    } else if (sessions.length === 1) {
      setCompareAId(sessions[0].id);
      setCompareBId(sessions[0].id);
    }
  }, [sessions, compareAId, compareBId]);

  const sessionA = sessions.find((s) => s.id === compareAId) ?? null;
  const sessionB = sessions.find((s) => s.id === compareBId) ?? null;

  return (
    <aside className="flex flex-col h-full bg-[#0b1019] border border-slate-800/90 rounded-xl overflow-hidden">
      {/* Tab Bar */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-[#090d14] p-1 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab('telemetry')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'telemetry'
              ? 'bg-slate-800 text-cyan-300 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Telemetry & Fit</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('setup')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'setup'
              ? 'bg-slate-800 text-emerald-300 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Rider & Bike</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab('compare')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'compare'
              ? 'bg-slate-800 text-amber-300 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          <span>Compare ({sessions.length})</span>
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'setup' && (
          <div className="space-y-4">
            <RiderBikeSetupForm
              riders={riders}
              bikes={bikes}
              activeRider={activeRider}
              activeBike={activeBike}
              onSelectRider={onSelectRider}
              onUpdateRider={onUpdateRider}
              onAddRider={onAddRider}
              onDeleteRider={onDeleteRider}
              onSelectBike={onSelectBike}
              onUpdateBike={onUpdateBike}
              onAddBike={onAddBike}
              onDeleteBike={onDeleteBike}
            />
            <GeometryComparatorCard activeBike={activeBike} />
          </div>
        )}

        {activeTab === 'telemetry' && (
          <>
            {!angles || !recommendations ? (
              <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-5 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-200">
                  No Pose Telemetry Yet
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Upload a side-profile photo, analyze a cycling video, or click{' '}
                  <span className="text-cyan-300 font-medium">Load Demo Sample</span> to inspect live joint angles and millimeter recommendations.
                </p>
              </div>
            ) : (
              <>
                {/* Score & Profile Banner */}
                <div className="rounded-xl border border-slate-800 bg-gradient-to-r from-[#0f1726] to-[#0d1420] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                      Fit Telemetry Score
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span
                        className={`text-2xl font-extrabold tabular-nums ${
                          recommendations.overallScore >= 85
                            ? 'text-emerald-400'
                            : recommendations.overallScore >= 65
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {recommendations.overallScore}
                      </span>
                      <span className="text-xs text-slate-500">/ 100</span>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="text-[11px] font-medium text-slate-200 capitalize">
                      {activeRider.goal.replace('_', ' ')} • {activeRider.flexibility} flex
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      LeMond Baseline: {recommendations.baselineLeMondMm} mm (
                      {recommendations.baselineDeltaMm >= 0 ? '+' : ''}
                      {recommendations.baselineDeltaMm} mm)
                    </div>
                    {detectedStrokes !== null && (
                      <div className="text-[10px] text-cyan-300 font-medium tabular-nums">
                        Averaged across {detectedStrokes} pedal stroke
                        {detectedStrokes > 1 ? 's' : ''}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Joint Angle Gauges */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Live Joint Angle Gauges
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      Drag nodes on canvas to refine
                    </span>
                  </div>

                  {ANGLE_ORDER.map((key) => {
                    const metric = angles[key];
                    const span = Math.max(24, (metric.targetMax - metric.targetMin) * 2.8);
                    const minDomain = metric.targetMin - span * 0.35;
                    const maxDomain = metric.targetMax + span * 0.35;
                    const pct = (v: number) =>
                      Math.max(0, Math.min(100, ((v - minDomain) / (maxDomain - minDomain)) * 100));
                    const targetLeft = pct(metric.targetMin);
                    const targetWidth = Math.max(4, pct(metric.targetMax) - targetLeft);
                    const needleLeft = pct(metric.valueDeg);

                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-slate-800/90 bg-[#0d1420] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-200">
                            {metric.label}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-100 tabular-nums">
                              {metric.valueDeg.toFixed(1)}°
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusPillClass(metric.status)}`}
                            >
                              {statusLabel(metric.status)}
                            </span>
                          </div>
                        </div>

                        {/* Target Band Gauge */}
                        <div className="relative h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                          <div
                            className="absolute top-0 bottom-0 bg-emerald-500/25 border-x border-emerald-500/50"
                            style={{ left: `${targetLeft}%`, width: `${targetWidth}%` }}
                          />
                          <div
                            className={`absolute top-0 bottom-0 w-1.5 -ml-[3px] rounded-full ${statusBarColor(metric.status)}`}
                            style={{ left: `${needleLeft}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span className="truncate pr-2">{metric.description}</span>
                          <span className="shrink-0 tabular-nums font-medium text-slate-300">
                            Target: {metric.targetMin}°–{metric.targetMax}°
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* KOPS & TDC Optional Telemetry */}
                {(kops || minTdcHipDeg !== null) && (
                  <div className="space-y-2">
                    {kops && (
                      <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-2.5 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-200">
                            KOPS (3 o’clock Forward)
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border tabular-nums ${statusPillClass(kops.status)}`}
                          >
                            {kops.kneeOverSpindleMm !== null
                              ? `${kops.kneeOverSpindleMm > 0 ? '+' : ''}${kops.kneeOverSpindleMm} mm`
                              : statusLabel(kops.status)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {kops.assessment}
                        </p>
                      </div>
                    )}

                    {minTdcHipDeg !== null && (
                      <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-2.5 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-slate-200">
                            TDC Hip Closure (12 o’clock)
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Keep &gt; 45° to avoid diaphragm/hip impingement
                          </div>
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums ${
                            minTdcHipDeg >= 45 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {minTdcHipDeg}°
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Actionable Millimeter Recommendations */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5" />
                      Actionable Millimeter Adjustments
                    </h3>
                  </div>

                  {/* Saddle Height Delta Card */}
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        Saddle Height (BB → Saddle Top)
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                          recommendations.saddleDirection === 'keep'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-cyan-500/20 text-cyan-200'
                        }`}
                      >
                        {recommendations.saddleDirection === 'raise' && (
                          <ArrowUp className="w-3.5 h-3.5" />
                        )}
                        {recommendations.saddleDirection === 'lower' && (
                          <ArrowDown className="w-3.5 h-3.5" />
                        )}
                        {recommendations.saddleDirection === 'keep' && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {recommendations.saddleHeightDeltaMm > 0
                          ? `+${recommendations.saddleHeightDeltaMm} mm`
                          : `${recommendations.saddleHeightDeltaMm} mm`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="text-slate-400">
                        Current: <strong className="text-slate-200">{activeBike.currentSaddleHeightMm} mm</strong>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-cyan-300 font-bold">
                        Target: {recommendations.recommendedSaddleHeightMm} mm
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {recommendations.saddleRationale}
                    </p>
                  </div>

                  {/* Cockpit / Reach & Stack Card */}
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-100">
                      Cockpit Stack & Reach Advice
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">Spacers Under Stem</div>
                        <div className="text-xs font-bold text-slate-100 tabular-nums mt-0.5">
                          {activeBike.spacerStackMm} mm →{' '}
                          <span className="text-emerald-300">
                            {recommendations.recommendedSpacerStackMm} mm
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          Delta:{' '}
                          {recommendations.spacerDeltaMm > 0
                            ? `+${recommendations.spacerDeltaMm}`
                            : recommendations.spacerDeltaMm}{' '}
                          mm
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">Stem / Bar Reach</div>
                        <div className="text-xs font-bold text-slate-100 tabular-nums mt-0.5">
                          {activeBike.stemLengthMm} mm →{' '}
                          <span className="text-emerald-300">
                            {recommendations.recommendedStemLengthMm} mm
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums">
                          Delta:{' '}
                          {recommendations.stemDeltaMm > 0
                            ? `+${recommendations.stemDeltaMm}`
                            : recommendations.stemDeltaMm}{' '}
                          mm
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {recommendations.cockpitRationale}
                    </p>
                  </div>

                  {(recommendations.saddleHeightDeltaMm !== 0 ||
                    recommendations.spacerDeltaMm !== 0 ||
                    recommendations.stemDeltaMm !== 0) && (
                    <button
                      type="button"
                      onClick={onApplyRecommendations}
                      className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer"
                    >
                      Apply Recommended mm Values to Active Bike
                    </button>
                  )}
                </div>
              </>
            )}
            <SymmetryCheckCard />
          </>
        )}

        {activeTab === 'compare' && (
          <div className="space-y-3.5 text-xs">
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-5 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-200">
                  No Saved Fit Sessions
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click <span className="text-emerald-300 font-semibold">Save Fit #1</span> in the header, adjust your saddle/spacers on the bike, analyze Fit #2, and compare before/after angles side-by-side.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                      Before (Session A)
                    </span>
                    <select
                      value={compareAId}
                      onChange={(e) => setCompareAId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 text-xs"
                    >
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                      After (Session B)
                    </span>
                    <select
                      value={compareBId}
                      onChange={(e) => setCompareBId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 text-xs"
                    >
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {sessionA && sessionB && sessionA.snapshotDataUrl && sessionB.snapshotDataUrl && (
                  <div className="rounded-xl border border-slate-800 bg-[#0d1420] p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                      <span>Before / After Overlay Slider</span>
                      <span className="tabular-nums text-cyan-300">{sliderPct}%</span>
                    </div>
                    <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-800">
                      <img
                        src={sessionB.snapshotDataUrl}
                        alt="After Fit"
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                      <div
                        className="absolute inset-0 overflow-hidden"
                        style={{ width: `${sliderPct}%` }}
                      >
                        <img
                          src={sessionA.snapshotDataUrl}
                          alt="Before Fit"
                          className="w-full h-full object-contain"
                          style={{ width: '100%', maxWidth: 'none' }}
                        />
                      </div>
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 pointer-events-none"
                        style={{ left: `${sliderPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sliderPct}
                      onChange={(e) => setSliderPct(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                )}

                {sessionA && sessionB && (
                  <div className="rounded-xl border border-slate-800 bg-[#0d1420] overflow-hidden">
                    <div className="grid grid-cols-4 gap-2 px-3 py-2 bg-slate-900/80 border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <div>Metric</div>
                      <div className="text-right">Before</div>
                      <div className="text-right">After</div>
                      <div className="text-right">Delta</div>
                    </div>

                    <div className="divide-y divide-slate-800/80 tabular-nums">
                      <div className="grid grid-cols-4 gap-2 px-3 py-2 items-center">
                        <div className="font-semibold text-slate-200">Fit Score</div>
                        <div className="text-right text-slate-300">
                          {sessionA.recommendations.overallScore}
                        </div>
                        <div className="text-right font-bold text-emerald-300">
                          {sessionB.recommendations.overallScore}
                        </div>
                        <div className="text-right font-semibold text-cyan-300">
                          {sessionB.recommendations.overallScore -
                            sessionA.recommendations.overallScore >=
                          0
                            ? `+${
                                sessionB.recommendations.overallScore -
                                sessionA.recommendations.overallScore
                              }`
                            : sessionB.recommendations.overallScore -
                              sessionA.recommendations.overallScore}
                        </div>
                      </div>

                      {ANGLE_ORDER.map((k) => {
                        const a = sessionA.angles[k];
                        const b = sessionB.angles[k];
                        const d = Number((b.valueDeg - a.valueDeg).toFixed(1));
                        return (
                          <div
                            key={k}
                            className="grid grid-cols-4 gap-2 px-3 py-2 items-center"
                          >
                            <div className="text-slate-300 truncate">{a.label}</div>
                            <div className="text-right text-slate-400">
                              {a.valueDeg}°
                            </div>
                            <div
                              className={`text-right font-semibold ${
                                b.status === 'optimal'
                                  ? 'text-emerald-300'
                                  : b.status === 'borderline'
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                              }`}
                            >
                              {b.valueDeg}°
                            </div>
                            <div className="text-right text-slate-200">
                              {d > 0 ? `+${d}°` : `${d}°`}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Saved Snapshots
                  </div>
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d1420] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-200 truncate">
                          {s.label}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(s.createdAt).toLocaleString()} • Score{' '}
                          {s.recommendations.overallScore}/100 • {s.mode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                        title="Delete Session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
