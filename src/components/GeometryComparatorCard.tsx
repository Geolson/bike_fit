import React, { useState } from 'react';
import { GitCompare } from 'lucide-react';
import type { BikeSetup } from '../types/fit';
import { compareBikeGeometry } from '../engine/biomechanics';

interface GeometryComparatorCardProps {
  activeBike: BikeSetup;
}

export const GeometryComparatorCard: React.FC<GeometryComparatorCardProps> = ({
  activeBike,
}) => {
  const [candidateStack, setCandidateStack] = useState(activeBike.frameStackMm - 15);
  const [candidateReach, setCandidateReach] = useState(activeBike.frameReachMm + 5);

  const cmp = compareBikeGeometry(activeBike, candidateStack, candidateReach);

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1420] p-3.5 space-y-2.5 text-xs">
      <div className="flex items-center gap-2">
        <GitCompare className="w-4 h-4 text-amber-400" />
        <h3 className="font-semibold text-slate-100 uppercase tracking-wider text-[11px]">
          4. Frame Geometry Comparator
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-slate-400 block">Candidate Stack (mm)</span>
          <input
            type="number"
            min={450}
            max={700}
            value={candidateStack}
            onChange={(e) => setCandidateStack(Number(e.target.value) || activeBike.frameStackMm)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100 tabular-nums"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 block">Candidate Reach (mm)</span>
          <input
            type="number"
            min={320}
            max={460}
            value={candidateReach}
            onChange={(e) => setCandidateReach(Number(e.target.value) || activeBike.frameReachMm)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100 tabular-nums"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2 tabular-nums">
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Match Stack With</div>
          <div className="text-sm font-bold text-amber-300">
            {cmp.suggestedSpacersMm} mm <span className="text-[10px] font-normal">spacers</span>
          </div>
          <div className="text-[10px] text-slate-500">
            Δ Frame Stack: {cmp.candidateStackDeltaMm >= 0 ? `+${cmp.candidateStackDeltaMm}` : cmp.candidateStackDeltaMm} mm
          </div>
        </div>
        <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Match Reach With</div>
          <div className="text-sm font-bold text-cyan-300">
            {cmp.suggestedStemMm} mm <span className="text-[10px] font-normal">stem</span>
          </div>
          <div className="text-[10px] text-slate-500">
            Δ Frame Reach: {cmp.candidateReachDeltaMm >= 0 ? `+${cmp.candidateReachDeltaMm}` : cmp.candidateReachDeltaMm} mm
          </div>
        </div>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed">{cmp.assessment}</p>
    </section>
  );
};
