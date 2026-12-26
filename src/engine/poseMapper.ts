import type { FacingDirection, PoseLandmarks } from '../types/fit';

export interface MediaPipeNormalizedLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

const LEFT_INDICES = {
  shoulder: 11,
  elbow: 13,
  wrist: 15,
  hip: 23,
  knee: 25,
  ankle: 27,
  toe: 31,
} as const;

const RIGHT_INDICES = {
  shoulder: 12,
  elbow: 14,
  wrist: 16,
  hip: 24,
  knee: 26,
  ankle: 28,
  toe: 32,
} as const;

function clamp01(v: number): number {
  return Math.max(0.01, Math.min(0.99, v));
}

function sideScore(
  lm: MediaPipeNormalizedLandmark[],
  indices: typeof LEFT_INDICES | typeof RIGHT_INDICES,
): number {
  const keys = Object.values(indices);
  let visSum = 0;
  let zSum = 0;
  for (const idx of keys) {
    const p = lm[idx];
    if (!p) continue;
    visSum += p.visibility ?? 0.5;
    // More negative z means closer to camera in MediaPipe Pose
    zSum += -(p.z ?? 0);
  }
  return visSum + zSum * 0.6;
}

/**
 * Maps raw MediaPipe 33-landmark pose output to our 7 side-profile bike-fit landmarks,
 * automatically selecting the side facing the camera and inferring rider facing direction.
 */
export function extractSideLandmarks(
  mpLandmarks: MediaPipeNormalizedLandmark[],
  sidePreference: 'auto' | 'left' | 'right' = 'auto',
): {
  landmarks: PoseLandmarks;
  cameraSide: 'left' | 'right';
  inferredFacing: FacingDirection;
} | null {
  if (!mpLandmarks || mpLandmarks.length < 33) return null;

  const leftScore = sideScore(mpLandmarks, LEFT_INDICES);
  const rightScore = sideScore(mpLandmarks, RIGHT_INDICES);

  const cameraSide: 'left' | 'right' =
    sidePreference === 'auto'
      ? rightScore >= leftScore
        ? 'right'
        : 'left'
      : sidePreference;

  const map = cameraSide === 'right' ? RIGHT_INDICES : LEFT_INDICES;

  const pick = (idx: number) => {
    const p = mpLandmarks[idx];
    return {
      x: clamp01(p?.x ?? 0.5),
      y: clamp01(p?.y ?? 0.5),
    };
  };

  const landmarks: PoseLandmarks = {
    shoulder: pick(map.shoulder),
    elbow: pick(map.elbow),
    wrist: pick(map.wrist),
    hip: pick(map.hip),
    knee: pick(map.knee),
    ankle: pick(map.ankle),
    toe: pick(map.toe),
  };

  const torsoDx = landmarks.shoulder.x - landmarks.hip.x;
  const footDx = landmarks.toe.x - landmarks.ankle.x;
  const inferredFacing: FacingDirection =
    torsoDx + footDx * 0.5 >= 0 ? 'right' : 'left';

  return { landmarks, cameraSide, inferredFacing };
}
