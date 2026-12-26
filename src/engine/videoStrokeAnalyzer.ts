import type {
  AngleKey,
  FacingDirection,
  FlexibilityScore,
  JointAngleMetric,
  PoseLandmarks,
  RidingGoal,
} from '../types/fit';
import { computeJointAngles, calculateVertexAngleDeg } from './biomechanics';

export interface TrackedVideoFrame {
  frameIndex: number;
  timeSec: number;
  landmarks: PoseLandmarks;
}

export interface StrokeAnalysisSummary {
  totalFrames: number;
  detectedStrokes: number;
  bdcFrameIndices: number[];
  tdcFrameIndices: number[];
  forwardFrameIndices: number[];
  representativeBdcFrameIndex: number;
  representativeForwardFrameIndex: number | null;
  representativeTdcFrameIndex: number | null;
  averagedBdcLandmarks: PoseLandmarks;
  averagedForwardLandmarks: PoseLandmarks | null;
  averagedBdcAngles: Record<AngleKey, JointAngleMetric>;
  minTdcHipAngleDeg: number | null;
}

/**
 * Finds local extrema indices in a 1D signal with a minimum index spacing and amplitude threshold.
 */
function findLocalExtrema(
  values: number[],
  mode: 'max' | 'min',
  minSeparation = 4,
  minProminenceRatio = 0.25,
): number[] {
  if (values.length < 3) return [];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal;
  if (range < 0.015) return [];

  const threshold =
    mode === 'max'
      ? maxVal - range * minProminenceRatio
      : minVal + range * minProminenceRatio;

  const candidates: number[] = [];
  for (let i = 1; i < values.length - 1; i++) {
    const prev = values[i - 1];
    const curr = values[i];
    const next = values[i + 1];
    const isExtremum =
      mode === 'max'
        ? curr >= prev && curr >= next && curr >= threshold
        : curr <= prev && curr <= next && curr <= threshold;

    if (isExtremum) {
      if (candidates.length === 0) {
        candidates.push(i);
      } else {
        const lastIdx = candidates[candidates.length - 1];
        if (i - lastIdx < minSeparation) {
          const better =
            mode === 'max' ? curr > values[lastIdx] : curr < values[lastIdx];
          if (better) candidates[candidates.length - 1] = i;
        } else {
          candidates.push(i);
        }
      }
    }
  }
  return candidates;
}

function averageLandmarks(frames: PoseLandmarks[]): PoseLandmarks {
  const keys: (keyof PoseLandmarks)[] = [
    'shoulder',
    'elbow',
    'wrist',
    'hip',
    'knee',
    'ankle',
    'toe',
  ];
  const n = frames.length;
  const out = {} as PoseLandmarks;
  for (const k of keys) {
    let sx = 0;
    let sy = 0;
    for (const f of frames) {
      sx += f[k].x;
      sy += f[k].y;
    }
    out[k] = { x: sx / n, y: sy / n };
  }
  return out;
}

/**
 * Analyzes a sequence of tracked pose frames from a cycling video or webcam capture:
 * - Detects ankle Y-axis maxima (BDC 6 o'clock) and minima (TDC 12 o'clock)
 * - Detects ankle X-axis extrema in the facing direction (3 o'clock forward)
 * - Averages joint angles across all detected pedal strokes
 */
export function analyzePedalStrokes(
  frames: TrackedVideoFrame[],
  facing: FacingDirection,
  goal: RidingGoal,
  flexibility: FlexibilityScore,
  aspectRatio = 16 / 9,
): StrokeAnalysisSummary | null {
  if (frames.length === 0) return null;

  const ankleYs = frames.map((f) => f.landmarks.ankle.y);
  const ankleXs = frames.map((f) => f.landmarks.ankle.x);

  // Smooth ankle trajectories slightly with 3-point moving average to resist pose jitter
  const smooth = (arr: number[]) =>
    arr.map((v, i) => {
      if (i === 0 || i === arr.length - 1) return v;
      return (arr[i - 1] + v * 2 + arr[i + 1]) / 4;
    });

  const smoothY = smooth(ankleYs);
  const smoothX = smooth(ankleXs);

  let bdcIndices = findLocalExtrema(smoothY, 'max', 4, 0.25);
  let tdcIndices = findLocalExtrema(smoothY, 'min', 4, 0.25);
  let forwardIndices = findLocalExtrema(
    smoothX,
    facing === 'right' ? 'max' : 'min',
    4,
    0.25,
  );

  // Fallback to global extrema if video segment is shorter than one full pedal revolution
  if (bdcIndices.length === 0) {
    let bestIdx = 0;
    for (let i = 1; i < smoothY.length; i++) {
      if (smoothY[i] > smoothY[bestIdx]) bestIdx = i;
    }
    bdcIndices = [bestIdx];
  }
  if (tdcIndices.length === 0 && frames.length >= 3) {
    let bestIdx = 0;
    for (let i = 1; i < smoothY.length; i++) {
      if (smoothY[i] < smoothY[bestIdx]) bestIdx = i;
    }
    tdcIndices = [bestIdx];
  }
  if (forwardIndices.length === 0 && frames.length >= 3) {
    let bestIdx = 0;
    for (let i = 1; i < smoothX.length; i++) {
      const better =
        facing === 'right'
          ? smoothX[i] > smoothX[bestIdx]
          : smoothX[i] < smoothX[bestIdx];
      if (better) bestIdx = i;
    }
    forwardIndices = [bestIdx];
  }

  const bdcLandmarksList = bdcIndices.map((idx) => frames[idx].landmarks);
  const averagedBdcLandmarks = averageLandmarks(bdcLandmarksList);

  // Average joint angles across each detected BDC stroke rather than only once
  const perStrokeAngles = bdcLandmarksList.map((lm) =>
    computeJointAngles(lm, facing, goal, flexibility, aspectRatio),
  );
  const baseAngles = computeJointAngles(
    averagedBdcLandmarks,
    facing,
    goal,
    flexibility,
    aspectRatio,
  );

  const angleKeys: AngleKey[] = [
    'kneeExtension',
    'hipAngle',
    'torsoAngle',
    'shoulderAngle',
    'elbowBend',
    'ankleAngle',
  ];

  for (const key of angleKeys) {
    const avgDeg =
      perStrokeAngles.reduce((sum, a) => sum + a[key].valueDeg, 0) /
      perStrokeAngles.length;
    baseAngles[key].valueDeg = Number(avgDeg.toFixed(1));
  }
  // Re-classify status using averaged values against target windows
  const recomputed = computeJointAngles(
    averagedBdcLandmarks,
    facing,
    goal,
    flexibility,
    aspectRatio,
  );
  for (const key of angleKeys) {
    const val = baseAngles[key].valueDeg;
    const min = recomputed[key].targetMin;
    const max = recomputed[key].targetMax;
    const margin = key === 'torsoAngle' ? 3.5 : key === 'hipAngle' || key === 'shoulderAngle' ? 5 : 4;
    recomputed[key].valueDeg = val;
    recomputed[key].status =
      val >= min && val <= max
        ? 'optimal'
        : val >= min - margin && val <= max + margin
          ? 'borderline'
          : 'out_of_range';
  }

  const forwardLandmarksList = forwardIndices.map((idx) => frames[idx].landmarks);
  const averagedForwardLandmarks =
    forwardLandmarksList.length > 0 ? averageLandmarks(forwardLandmarksList) : null;

  const tdcHipAngles = tdcIndices.map((idx) => {
    const lm = frames[idx].landmarks;
    return calculateVertexAngleDeg(lm.shoulder, lm.hip, lm.knee, aspectRatio);
  });
  const minTdcHipAngleDeg =
    tdcHipAngles.length > 0
      ? Number(Math.min(...tdcHipAngles).toFixed(1))
      : null;

  // Choose middle BDC stroke as representative visual frame
  const repBdc = bdcIndices[Math.floor(bdcIndices.length / 2)];
  const repFwd =
    forwardIndices.length > 0
      ? forwardIndices[Math.floor(forwardIndices.length / 2)]
      : null;
  const repTdc =
    tdcIndices.length > 0
      ? tdcIndices[Math.floor(tdcIndices.length / 2)]
      : null;

  return {
    totalFrames: frames.length,
    detectedStrokes: Math.max(1, bdcIndices.length),
    bdcFrameIndices: bdcIndices,
    tdcFrameIndices: tdcIndices,
    forwardFrameIndices: forwardIndices,
    representativeBdcFrameIndex: repBdc,
    representativeForwardFrameIndex: repFwd,
    representativeTdcFrameIndex: repTdc,
    averagedBdcLandmarks,
    averagedForwardLandmarks,
    averagedBdcAngles: recomputed,
    minTdcHipAngleDeg,
  };
}
