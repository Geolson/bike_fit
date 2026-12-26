import React from 'react';
import {
  Bike,
  Calculator,
  Plus,
  Ruler,
  Trash2,
  User,
} from 'lucide-react';
import type {
  BikeSetup,
  FlexibilityScore,
  RiderProfile,
  RidingGoal,
} from '../types/fit';
import { computeBaselineSaddleDelta } from '../engine/biomechanics';

interface RiderBikeSetupFormProps {
  riders: RiderProfile[];
  bikes: BikeSetup[];
  activeRider: RiderProfile;
  activeBike: BikeSetup;
  onSelectRider: (riderId: string) => void;
  onUpdateRider: (rider: RiderProfile) => void;
  onAddRider: () => void;
  onDeleteRider: (riderId: string) => void;
  onSelectBike: (bikeId: string) => void;
  onUpdateBike: (bike: BikeSetup) => void;
  onAddBike: () => void;
  onDeleteBike: (bikeId: string) => void;
}

const GOAL_OPTIONS: { value: RidingGoal; label: string; hint: string }[] = [
  { value: 'endurance', label: 'Endurance Comfort', hint: 'Torso 48°–55°' },
  { value: 'all_round', label: 'All-Round Performance', hint: 'Torso 42°–48°' },
  { value: 'aero', label: 'Aggressive Aero', hint: 'Torso 35°–42°' },
];

const FLEX_OPTIONS: { value: FlexibilityScore; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
];

const CRANK_PRESETS = [165, 170, 172.5, 175];

export const RiderBikeSetupForm: React.FC<RiderBikeSetupFormProps> = ({
  riders,
  bikes,
  activeRider,
  activeBike,
  onSelectRider,
  onUpdateRider,
  onAddRider,
  onDeleteRider,
  onSelectBike,
  onUpdateBike,
  onAddBike,
  onDeleteBike,
}) => {
  const riderBikes = bikes.filter((b) => b.riderId === activeRider.id);
  const { baselineLeMondMm, deltaMm } = computeBaselineSaddleDelta(
    activeRider.inseamCm,
    activeBike.currentSaddleHeightMm,
  );

  const numChange = (val: string, fallback: number) => {
    const parsed = parseFloat(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Section 1: Rider Profile & Metrics */}
      <section className="rounded-xl border border-slate-800 bg-[#0d1420] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-cyan-400" />
            <h2 className="font-semibold text-slate-100 uppercase tracking-wider text-[11px]">
              1. Rider Metrics
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={activeRider.id}
              onChange={(e) => onSelectRider(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-200 text-[11px] focus:outline-none focus:border-cyan-500"
            >
              {riders.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onAddRider}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
              title="Add Rider Profile"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {riders.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteRider(activeRider.id)}
                className="p-1 rounded-md bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 cursor-pointer"
                title="Delete Active Rider"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="col-span-3 sm:col-span-1 space-y-1">
            <span className="text-slate-400 block">Rider Name</span>
            <input
              type="text"
              value={activeRider.name}
              onChange={(e) =>
                onUpdateRider({ ...activeRider, name: e.target.value })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Height (cm)</span>
            <input
              type="number"
              min={130}
              max={220}
              step={0.5}
              value={activeRider.heightCm}
              onChange={(e) =>
                onUpdateRider({
                  ...activeRider,
                  heightCm: numChange(e.target.value, activeRider.heightCm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-cyan-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Inseam (cm)</span>
            <input
              type="number"
              min={55}
              max={115}
              step={0.5}
              value={activeRider.inseamCm}
              onChange={(e) =>
                onUpdateRider({
                  ...activeRider,
                  inseamCm: numChange(e.target.value, activeRider.inseamCm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-cyan-500"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-slate-400 block">Flexibility / Mobility</span>
          <div className="grid grid-cols-3 gap-1.5">
            {FLEX_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onUpdateRider({ ...activeRider, flexibility: opt.value })
                }
                className={`py-1.5 px-2 rounded-lg border text-center font-medium transition-colors cursor-pointer ${
                  activeRider.flexibility === opt.value
                    ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-slate-400 block">Riding Goal</span>
          <div className="grid grid-cols-3 gap-1.5">
            {GOAL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onUpdateRider({ ...activeRider, goal: opt.value })
                }
                className={`py-1.5 px-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  activeRider.goal === opt.value
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-200'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="font-semibold leading-tight">{opt.label}</div>
                <div className="text-[10px] opacity-75 mt-0.5">{opt.hint}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Existing Bike Measurements */}
      <section className="rounded-xl border border-slate-800 bg-[#0d1420] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bike className="w-4 h-4 text-emerald-400" />
            <h2 className="font-semibold text-slate-100 uppercase tracking-wider text-[11px]">
              2. Existing Bike Measurements
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={activeBike.id}
              onChange={(e) => onSelectBike(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-200 text-[11px] focus:outline-none focus:border-emerald-500 max-w-[140px]"
            >
              {riderBikes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onAddBike}
              className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-300 cursor-pointer"
              title="Add Bike"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {riderBikes.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteBike(activeBike.id)}
                className="p-1 rounded-md bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 cursor-pointer"
                title="Delete Active Bike"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-slate-400 block">Bike Name / Model</span>
          <input
            type="text"
            value={activeBike.name}
            onChange={(e) =>
              onUpdateBike({ ...activeBike, name: e.target.value })
            }
            className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-slate-400 block">Frame Stack (mm)</span>
            <input
              type="number"
              min={450}
              max={700}
              value={activeBike.frameStackMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  frameStackMm: numChange(e.target.value, activeBike.frameStackMm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Frame Reach (mm)</span>
            <input
              type="number"
              min={320}
              max={460}
              value={activeBike.frameReachMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  frameReachMm: numChange(e.target.value, activeBike.frameReachMm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="col-span-2 space-y-1">
            <span className="text-slate-300 font-medium flex items-center justify-between">
              <span>Current Saddle Height (BB → Saddle Top, mm)</span>
              <Ruler className="w-3.5 h-3.5 text-cyan-400" />
            </span>
            <input
              type="number"
              min={550}
              max={920}
              value={activeBike.currentSaddleHeightMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  currentSaddleHeightMm: numChange(
                    e.target.value,
                    activeBike.currentSaddleHeightMm,
                  ),
                })
              }
              className="w-full bg-slate-900/90 border border-cyan-500/40 rounded-lg px-2.5 py-1.5 text-slate-100 font-semibold tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 block">Stem Length (mm)</span>
            <input
              type="number"
              min={50}
              max={150}
              step={5}
              value={activeBike.stemLengthMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  stemLengthMm: numChange(e.target.value, activeBike.stemLengthMm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Bar Reach (mm)</span>
            <input
              type="number"
              min={55}
              max={115}
              value={activeBike.barReachMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  barReachMm: numChange(e.target.value, activeBike.barReachMm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 block">Spacer Stack (mm)</span>
            <input
              type="number"
              min={0}
              max={60}
              step={5}
              value={activeBike.spacerStackMm}
              onChange={(e) =>
                onUpdateBike({
                  ...activeBike,
                  spacerStackMm: numChange(e.target.value, activeBike.spacerStackMm),
                })
              }
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 block">Crank Arm (mm)</span>
            <div className="flex gap-1">
              <input
                type="number"
                min={150}
                max={185}
                step={2.5}
                value={activeBike.crankLengthMm}
                onChange={(e) =>
                  onUpdateBike({
                    ...activeBike,
                    crankLengthMm: numChange(e.target.value, activeBike.crankLengthMm),
                  })
                }
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-lg px-2 py-1.5 text-slate-100 tabular-nums focus:outline-none focus:border-emerald-500"
              />
            </div>
          </label>
        </div>

        <div className="flex items-center gap-1.5 pt-0.5">
          <span className="text-[10px] text-slate-500">Crank quick-set:</span>
          {CRANK_PRESETS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onUpdateBike({ ...activeBike, crankLengthMm: c })}
              className={`px-2 py-0.5 rounded text-[10px] tabular-nums border cursor-pointer ${
                activeBike.crankLengthMm === c
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* Section 3: Baseline Formula Estimator */}
      <section className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-950/35 to-slate-900/80 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-cyan-400" />
            <h3 className="font-semibold text-cyan-200 uppercase tracking-wider text-[11px]">
              3. LeMond / Holmes Baseline Estimator
            </h3>
          </div>
          <span className="text-[10px] font-mono text-cyan-300/80">
            inseam × 0.883
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
            <div className="text-[10px] text-slate-400">Baseline Target</div>
            <div className="text-base font-bold text-cyan-300 tabular-nums">
              {baselineLeMondMm} <span className="text-[10px] font-normal">mm</span>
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
            <div className="text-[10px] text-slate-400">Your Current</div>
            <div className="text-base font-bold text-slate-100 tabular-nums">
              {activeBike.currentSaddleHeightMm}{' '}
              <span className="text-[10px] font-normal">mm</span>
            </div>
          </div>
          <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-2">
            <div className="text-[10px] text-slate-400">Delta vs Baseline</div>
            <div
              className={`text-base font-bold tabular-nums ${
                Math.abs(deltaMm) <= 5
                  ? 'text-emerald-400'
                  : Math.abs(deltaMm) <= 15
                    ? 'text-amber-400'
                    : 'text-rose-400'
              }`}
            >
              {deltaMm > 0 ? `+${deltaMm}` : deltaMm}{' '}
              <span className="text-[10px] font-normal">mm</span>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-300 leading-relaxed">
          {Math.abs(deltaMm) <= 4
            ? 'Your saddle height sits within ±4 mm of the classic LeMond starting estimate. Verify dynamic knee extension below.'
            : deltaMm < 0
              ? `Your current saddle is ${Math.abs(deltaMm)} mm lower than the ${baselineLeMondMm} mm LeMond baseline (common for cautious setups; verify 140°–150° knee angle).`
              : `Your current saddle is ${deltaMm} mm higher than the ${baselineLeMondMm} mm LeMond baseline. Check for over-extension (>150°).`}
        </p>
      </section>
    </div>
  );
};
