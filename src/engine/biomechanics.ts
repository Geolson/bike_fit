import type {
  AngleKey,
  AngleStatus,
  BikeSetup,
  CalibrationLine,
  FacingDirection,
  FitRecommendation,
  FlexibilityScore,
  GeometryComparisonResult,
  JointAngleMetric,
  KopsResult,
  Point2D,
  PoseLandmarks,
  RiderProfile,
  RidingGoal,
  SymmetryMetrics,
} from '../types/fit';

export interface TargetWindow {
  min: number;
  max: number;
}

export type GoalTargetWindows = Record<AngleKey, TargetWindow>;

/**
 * Computes baseline saddle height using the LeMond formula (inseam * 0.883),
 * returned in millimeters (rounded to nearest mm).
 */
export function computeLeMondSaddleHeightMm(inseamCm: number): number {
  if (!Number.isFinite(inseamCm) || inseamCm <= 0) return 0;
  return Math.round(inseamCm * 10 * 0.883);
}

/**
 * Computes Holmes method range (109% of inseam minus crank length is another classic check;
 * here we return the LeMond baseline and delta vs current BB-to-saddle measurement).
 */
export function computeBaselineSaddleDelta(
  inseamCm: number,
  currentSaddleHeightMm: number,
): { baselineLeMondMm: number; deltaMm: number } {
  const baselineLeMondMm = computeLeMondSaddleHeightMm(inseamCm);
  return {
    baselineLeMondMm,
    deltaMm: Math.round(currentSaddleHeightMm - baselineLeMondMm),
  };
}

/**
 * Scales a normalized [0..1] point into aspect-ratio-corrected isotropic 2D space
 * where Y is [0..1] and X is [0..aspectRatio].
 */
function toIsotropic(p: Point2D, aspectRatio: number): Point2D {
  const safeAspect = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 16 / 9;
  return { x: p.x * safeAspect, y: p.y };
}

/**
 * Computes the interior angle (in degrees, 0..180) at vertex B formed by segments B->A and B->C.
 */
export function calculateVertexAngleDeg(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  aspectRatio = 16 / 9,
): number {
  const pa = toIsotropic(a, aspectRatio);
  const pb = toIsotropic(b, aspectRatio);
  const pc = toIsotropic(c, aspectRatio);

  const bax = pa.x - pb.x;
  const bay = pa.y - pb.y;
  const bcx = pc.x - pb.x;
  const bcy = pc.y - pb.y;

  const magBA = Math.hypot(bax, bay);
  const magBC = Math.hypot(bcx, bcy);
  if (magBA < 1e-6 || magBC < 1e-6) return 0;

  const dot = bax * bcx + bay * bcy;
  const cosTheta = Math.max(-1, Math.min(1, dot / (magBA * magBC)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

/**
 * Computes torso angle relative to horizontal (0 deg = flat aero, 90 deg = completely upright).
 * Accounts for whether the cyclist faces left or right in the frame.
 */
export function calculateTorsoAngleDeg(
  hip: Point2D,
  shoulder: Point2D,
  facing: FacingDirection,
  aspectRatio = 16 / 9,
): number {
  const pHip = toIsotropic(hip, aspectRatio);
  const pShoulder = toIsotropic(shoulder, aspectRatio);

  const rawDx = pShoulder.x - pHip.x;
  const forwardDx = facing === 'right' ? rawDx : -rawDx;
  // Image Y increases downward, so upward torso rise is hip.y - shoulder.y
  const dyUp = pHip.y - pShoulder.y;

  const angle = (Math.atan2(dyUp, Math.max(1e-6, forwardDx)) * 180) / Math.PI;
  return Math.max(0, Math.min(90, angle));
}

/**
 * Returns tailored biomechanical target windows based on riding goal and flexibility.
 */
export function getTargetWindows(
  goal: RidingGoal,
  flexibility: FlexibilityScore,
): GoalTargetWindows {
  const flexKneeOffset = flexibility === 'low' ? -1.5 : flexibility === 'high' ? 1 : 0;
  const flexTorsoOffset = flexibility === 'low' ? 2 : flexibility === 'high' ? -1.5 : 0;
  const flexHipOffset = flexibility === 'low' ? 3 : flexibility === 'high' ? -2 : 0;

  const baseByGoal: Record<RidingGoal, GoalTargetWindows> = {
    endurance: {
      kneeExtension: { min: 140, max: 147 },
      hipAngle: { min: 106, max: 118 },
      torsoAngle: { min: 48, max: 55 },
      shoulderAngle: { min: 82, max: 95 },
      elbowBend: { min: 15, max: 25 },
      ankleAngle: { min: 92, max: 112 },
    },
    all_round: {
      kneeExtension: { min: 142, max: 149 },
      hipAngle: { min: 100, max: 112 },
      torsoAngle: { min: 42, max: 48 },
      shoulderAngle: { min: 80, max: 94 },
      elbowBend: { min: 15, max: 25 },
      ankleAngle: { min: 92, max: 114 },
    },
    aero: {
      kneeExtension: { min: 143, max: 150 },
      hipAngle: { min: 93, max: 106 },
      torsoAngle: { min: 35, max: 42 },
      shoulderAngle: { min: 80, max: 92 },
      elbowBend: { min: 15, max: 25 },
      ankleAngle: { min: 92, max: 116 },
    },
  };

  const base = baseByGoal[goal];

  return {
    kneeExtension: {
      min: Number((Math.max(138, base.kneeExtension.min + flexKneeOffset)).toFixed(1)),
      max: Number((Math.min(151, base.kneeExtension.max + flexKneeOffset)).toFixed(1)),
    },
    hipAngle: {
      min: Number((base.hipAngle.min + flexHipOffset).toFixed(1)),
      max: Number((base.hipAngle.max + flexHipOffset).toFixed(1)),
    },
    torsoAngle: {
      min: Number((Math.max(32, base.torsoAngle.min + flexTorsoOffset)).toFixed(1)),
      max: Number((Math.min(58, base.torsoAngle.max + flexTorsoOffset)).toFixed(1)),
    },
    shoulderAngle: { ...base.shoulderAngle },
    elbowBend: { ...base.elbowBend },
    ankleAngle: { ...base.ankleAngle },
  };
}

/**
 * Classifies a measured angle into optimal (green), borderline (amber), or out_of_range (red).
 */
export function classifyAngleStatus(
  value: number,
  target: TargetWindow,
  borderlineMargin = 4,
): AngleStatus {
  if (value >= target.min && value <= target.max) return 'optimal';
  if (value >= target.min - borderlineMargin && value <= target.max + borderlineMargin) {
    return 'borderline';
  }
  return 'out_of_range';
}

/**
 * Computes all five primary biomechanical joint angles from BDC (6 o'clock) landmarks.
 */
export function computeJointAngles(
  landmarks: PoseLandmarks,
  facing: FacingDirection,
  goal: RidingGoal,
  flexibility: FlexibilityScore,
  aspectRatio = 16 / 9,
): Record<AngleKey, JointAngleMetric> {
  const targets = getTargetWindows(goal, flexibility);

  const kneeRaw = calculateVertexAngleDeg(landmarks.hip, landmarks.knee, landmarks.ankle, aspectRatio);
  const hipRaw = calculateVertexAngleDeg(landmarks.shoulder, landmarks.hip, landmarks.knee, aspectRatio);
  const torsoRaw = calculateTorsoAngleDeg(landmarks.hip, landmarks.shoulder, facing, aspectRatio);
  const shoulderRaw = calculateVertexAngleDeg(landmarks.hip, landmarks.shoulder, landmarks.elbow, aspectRatio);
  const elbowInterior = calculateVertexAngleDeg(landmarks.shoulder, landmarks.elbow, landmarks.wrist, aspectRatio);
  const elbowBendRaw = Math.max(0, 180 - elbowInterior);
  const ankleRaw = calculateVertexAngleDeg(landmarks.knee, landmarks.ankle, landmarks.toe, aspectRatio);

  const round1 = (n: number) => Number(n.toFixed(1));

  const kneeVal = round1(kneeRaw);
  const hipVal = round1(hipRaw);
  const torsoVal = round1(torsoRaw);
  const shoulderVal = round1(shoulderRaw);
  const elbowVal = round1(elbowBendRaw);
  const ankleVal = round1(ankleRaw);

  return {
    kneeExtension: {
      key: 'kneeExtension',
      label: 'Knee Extension (BDC)',
      valueDeg: kneeVal,
      targetMin: targets.kneeExtension.min,
      targetMax: targets.kneeExtension.max,
      status: classifyAngleStatus(kneeVal, targets.kneeExtension, 4),
      description: 'Hip → Knee → Ankle interior angle at 6 o’clock bottom dead center.',
    },
    hipAngle: {
      key: 'hipAngle',
      label: 'Hip Angle (BDC)',
      valueDeg: hipVal,
      targetMin: targets.hipAngle.min,
      targetMax: targets.hipAngle.max,
      status: classifyAngleStatus(hipVal, targets.hipAngle, 5),
      description: 'Shoulder → Hip → Knee opening at bottom dead center.',
    },
    torsoAngle: {
      key: 'torsoAngle',
      label: 'Torso Angle',
      valueDeg: torsoVal,
      targetMin: targets.torsoAngle.min,
      targetMax: targets.torsoAngle.max,
      status: classifyAngleStatus(torsoVal, targets.torsoAngle, 3.5),
      description: 'Back angle from Hip → Shoulder relative to horizontal.',
    },
    shoulderAngle: {
      key: 'shoulderAngle',
      label: 'Shoulder Angle',
      valueDeg: shoulderVal,
      targetMin: targets.shoulderAngle.min,
      targetMax: targets.shoulderAngle.max,
      status: classifyAngleStatus(shoulderVal, targets.shoulderAngle, 5),
      description: 'Hip → Shoulder → Elbow reach angle.',
    },
    elbowBend: {
      key: 'elbowBend',
      label: 'Elbow Bend',
      valueDeg: elbowVal,
      targetMin: targets.elbowBend.min,
      targetMax: targets.elbowBend.max,
      status: classifyAngleStatus(elbowVal, targets.elbowBend, 4),
      description: 'Flexion away from straight arm (Shoulder → Elbow → Wrist).',
    },
    ankleAngle: {
      key: 'ankleAngle',
      label: 'Ankle / Cleat Angle',
      valueDeg: ankleVal,
      targetMin: targets.ankleAngle.min,
      targetMax: targets.ankleAngle.max,
      status: classifyAngleStatus(ankleVal, targets.ankleAngle, 5),
      description: 'Knee → Ankle → Toe angle (flags heel-drop or toe-down pointing).',
    },
  };
}

/**
 * Computes isotropic pixels-per-mm scale factor from a CalibrationLine.
 */
export function getAspectUnitsPerMm(
  calibration: CalibrationLine | null,
  aspectRatio = 16 / 9,
): number | null {
  if (!calibration || !Number.isFinite(calibration.knownMm) || calibration.knownMm <= 0) {
    return null;
  }
  const a = toIsotropic(calibration.start, aspectRatio);
  const b = toIsotropic(calibration.end, aspectRatio);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (dist < 1e-6) return null;
  return dist / calibration.knownMm;
}

/**
 * Evaluates Knee-Over-Pedal-Spindle (KOPS) from a 3 o'clock horizontal-forward pose.
 */
export function computeKops(
  forwardLandmarks: PoseLandmarks | null | undefined,
  facing: FacingDirection,
  calibration: CalibrationLine | null,
  aspectRatio = 16 / 9,
): KopsResult | null {
  if (!forwardLandmarks) return null;
  const knee = toIsotropic(forwardLandmarks.knee, aspectRatio);
  const ankle = toIsotropic(forwardLandmarks.ankle, aspectRatio);
  const toe = toIsotropic(forwardLandmarks.toe, aspectRatio);

  // Approximate pedal spindle at ball of foot (~65% from ankle toward toe)
  const spindleX = ankle.x + 0.65 * (toe.x - ankle.x);
  const forwardSign = facing === 'right' ? 1 : -1;
  const offsetAspect = (knee.x - spindleX) * forwardSign;

  const unitsPerMm = getAspectUnitsPerMm(calibration, aspectRatio);
  const offsetMm = unitsPerMm ? Math.round(offsetAspect / unitsPerMm) : null;

  let status: AngleStatus = 'optimal';
  let assessment = 'Knee aligns neutrally over pedal spindle.';

  if (offsetMm !== null) {
    if (Math.abs(offsetMm) <= 15) {
      status = 'optimal';
      assessment = `Neutral KOPS (${offsetMm >= 0 ? '+' : ''}${offsetMm} mm relative to spindle).`;
    } else if (Math.abs(offsetMm) <= 30) {
      status = 'borderline';
      assessment =
        offsetMm > 0
          ? `Knee is ${offsetMm} mm ahead of spindle; consider sliding saddle back ~5–10 mm.`
          : `Knee is ${Math.abs(offsetMm)} mm behind spindle; consider sliding saddle forward ~5–10 mm.`;
    } else {
      status = 'out_of_range';
      assessment =
        offsetMm > 0
          ? `Knee is ${offsetMm} mm forward of spindle (patellar stress risk); shift saddle aft.`
          : `Knee is ${Math.abs(offsetMm)} mm behind spindle; shift saddle forward.`;
    }
  } else {
    // Fallback heuristic when uncalibrated (isotropic height fraction)
    if (Math.abs(offsetAspect) <= 0.022) {
      status = 'optimal';
      assessment = 'Knee tracks closely over pedal spindle (calibrate scale for exact mm).';
    } else if (Math.abs(offsetAspect) <= 0.045) {
      status = 'borderline';
      assessment =
        offsetAspect > 0
          ? 'Knee appears slightly ahead of spindle (add scale calibration for exact mm).'
          : 'Knee appears slightly behind spindle (add scale calibration for exact mm).';
    } else {
      status = 'out_of_range';
      assessment =
        offsetAspect > 0
          ? 'Knee is notably forward of spindle; saddle setback likely too far forward.'
          : 'Knee is notably behind spindle; saddle setback likely too far back.';
    }
  }

  return {
    kneeOverSpindleAspectOffset: Number(offsetAspect.toFixed(4)),
    kneeOverSpindleMm: offsetMm,
    status,
    assessment,
  };
}

/**
 * Generates actionable millimeter adjustments for saddle height, spacer stack, and stem length.
 */
export function generateFitRecommendations(
  angles: Record<AngleKey, JointAngleMetric>,
  rider: RiderProfile,
  bike: BikeSetup,
  kops: KopsResult | null = null,
): FitRecommendation {
  const { baselineLeMondMm, deltaMm: baselineDeltaMm } = computeBaselineSaddleDelta(
    rider.inseamCm,
    bike.currentSaddleHeightMm,
  );

  // 1. Saddle Height Delta (~1.75 mm per 1 deg of knee extension deviation)
  const knee = angles.kneeExtension;
  const MM_PER_DEGREE_KNEE = 1.75;
  let saddleHeightDeltaMm = 0;
  let saddleDirection: 'raise' | 'lower' | 'keep' = 'keep';
  let saddleRationale = '';

  if (knee.valueDeg < knee.targetMin) {
    // Aim ~1.5° inside the lower bound so adjustment settles comfortably in window
    const targetPoint = Math.min(
      (knee.targetMin + knee.targetMax) / 2,
      knee.targetMin + 1.5,
    );
    const degError = targetPoint - knee.valueDeg;
    saddleHeightDeltaMm = Math.max(2, Math.round(degError * MM_PER_DEGREE_KNEE));
    saddleDirection = 'raise';
    saddleRationale = `Knee angle (${knee.valueDeg}°) is ${(knee.targetMin - knee.valueDeg).toFixed(1)}° below your ${knee.targetMin}–${knee.targetMax}° window. Raising the saddle by +${saddleHeightDeltaMm} mm opens knee extension (~1.75 mm/°).`;
  } else if (knee.valueDeg > knee.targetMax) {
    const targetPoint = Math.max(
      (knee.targetMin + knee.targetMax) / 2,
      knee.targetMax - 1.5,
    );
    const degError = knee.valueDeg - targetPoint;
    saddleHeightDeltaMm = -Math.max(2, Math.round(degError * MM_PER_DEGREE_KNEE));
    saddleDirection = 'lower';
    saddleRationale = `Knee angle (${knee.valueDeg}°) exceeds your ${knee.targetMin}–${knee.targetMax}° max extension (rocking hips / hamstring strain risk). Lowering the saddle by ${Math.abs(saddleHeightDeltaMm)} mm restores optimal flexion.`;
  } else {
    saddleDirection = 'keep';
    saddleRationale = `Knee extension (${knee.valueDeg}°) sits squarely inside your ${knee.targetMin}–${knee.targetMax}° target window. Keep current BB-to-saddle height.`;
  }

  const recommendedSaddleHeightMm = Math.round(bike.currentSaddleHeightMm + saddleHeightDeltaMm);

  // 2. Cockpit Stack / Spacers (driven by Torso Angle + Hip Angle safety check)
  const torso = angles.torsoAngle;
  let rawSpacerDelta = 0;

  if (torso.valueDeg < torso.targetMin) {
    const degLow = torso.targetMin - torso.valueDeg + 1;
    rawSpacerDelta = Math.round((degLow * 2.5) / 5) * 5;
    rawSpacerDelta = Math.max(5, Math.min(25, rawSpacerDelta));
  } else if (torso.valueDeg > torso.targetMax) {
    const degHigh = torso.valueDeg - torso.targetMax + 1;
    rawSpacerDelta = -Math.round((degHigh * 2.5) / 5) * 5;
    rawSpacerDelta = Math.min(-5, Math.max(-20, rawSpacerDelta));
    // Cap removal by available spacers under the stem
    if (bike.spacerStackMm + rawSpacerDelta < 0) {
      rawSpacerDelta = -Math.floor(bike.spacerStackMm / 5) * 5;
    }
  }

  const recommendedSpacerStackMm = Math.max(0, bike.spacerStackMm + rawSpacerDelta);

  // 3. Stem Length (driven by Shoulder Angle + Elbow Bend)
  const shoulder = angles.shoulderAngle;
  const elbow = angles.elbowBend;
  let stemDeltaMm = 0;

  if (shoulder.valueDeg > shoulder.targetMax + 2 || (elbow.valueDeg < elbow.targetMin - 3 && shoulder.valueDeg > 88)) {
    const excess = Math.max(shoulder.valueDeg - shoulder.targetMax, elbow.targetMin - elbow.valueDeg);
    stemDeltaMm = excess > 8 ? -20 : -10;
  } else if (shoulder.valueDeg < shoulder.targetMin - 2) {
    const deficit = shoulder.targetMin - shoulder.valueDeg;
    stemDeltaMm = deficit > 8 ? 20 : 10;
  } else if (elbow.valueDeg > elbow.targetMax + 6 && shoulder.valueDeg < 85) {
    stemDeltaMm = 10;
  }

  const recommendedStemLengthMm = Math.max(60, Math.min(140, bike.stemLengthMm + stemDeltaMm));
  const actualStemDeltaMm = recommendedStemLengthMm - bike.stemLengthMm;

  const cockpitParts: string[] = [];
  if (rawSpacerDelta > 0) {
    cockpitParts.push(`Add +${rawSpacerDelta} mm of stem spacers (${bike.spacerStackMm} → ${recommendedSpacerStackMm} mm) to raise torso angle from ${torso.valueDeg}° toward ${torso.targetMin}–${torso.targetMax}°.`);
  } else if (rawSpacerDelta < 0) {
    cockpitParts.push(`Remove ${Math.abs(rawSpacerDelta)} mm of spacers (${bike.spacerStackMm} → ${recommendedSpacerStackMm} mm) to achieve a lower ${torso.targetMin}–${torso.targetMax}° back angle.`);
  } else if (torso.valueDeg > torso.targetMax && bike.spacerStackMm < 5) {
    cockpitParts.push(`Torso (${torso.valueDeg}°) is upright for ${rider.goal.replace('_', ' ')}, but 0 mm spacers remain—consider a -10°/-17° stem.`);
  } else {
    cockpitParts.push(`Spacer stack (${bike.spacerStackMm} mm) aligns well with your ${torso.valueDeg}° torso angle.`);
  }

  if (actualStemDeltaMm !== 0) {
    cockpitParts.push(
      `Swap ${bike.stemLengthMm} mm stem for ${recommendedStemLengthMm} mm (${actualStemDeltaMm > 0 ? '+' : ''}${actualStemDeltaMm} mm) to bring shoulder (${shoulder.valueDeg}°) and elbow bend (${elbow.valueDeg}°) into range.`,
    );
  } else {
    cockpitParts.push(`Current ${bike.stemLengthMm} mm stem keeps shoulder (${shoulder.valueDeg}°) and elbow bend (${elbow.valueDeg}°) balanced.`);
  }

  // 4. Overall Score (0..100)
  const metricList = Object.values(angles);
  const penaltySum = metricList.reduce((acc, m) => {
    if (m.status === 'optimal') return acc;
    const dist = m.valueDeg < m.targetMin ? m.targetMin - m.valueDeg : m.valueDeg - m.targetMax;
    return acc + Math.min(20, dist * 1.6);
  }, 0);
  const kopsPenalty =
    kops?.status === 'out_of_range' ? 8 : kops?.status === 'borderline' ? 4 : 0;
  const overallScore = Math.max(25, Math.min(100, Math.round(100 - penaltySum - kopsPenalty)));

  return {
    saddleHeightDeltaMm,
    recommendedSaddleHeightMm,
    saddleDirection,
    saddleRationale,
    baselineLeMondMm,
    baselineDeltaMm,
    spacerDeltaMm: rawSpacerDelta,
    recommendedSpacerStackMm,
    stemDeltaMm: actualStemDeltaMm,
    recommendedStemLengthMm,
    cockpitRationale: cockpitParts.join(' '),
    kopsAdvice: kops ? kops.assessment : null,
    overallScore,
  };
}

/**
 * Compares the rider's current effective cockpit stack & reach against a candidate frame
 * and estimates the spacer stack and stem length required to replicate the same fit.
 */
export function compareBikeGeometry(
  currentBike: BikeSetup,
  candidateFrameStackMm: number,
  candidateFrameReachMm: number,
): GeometryComparisonResult {
  const currentEffectiveStackMm = Math.round(
    currentBike.frameStackMm + currentBike.spacerStackMm,
  );
  const currentEffectiveReachMm = Math.round(
    currentBike.frameReachMm + currentBike.stemLengthMm + currentBike.barReachMm,
  );

  const candidateStackDeltaMm = Math.round(
    candidateFrameStackMm - currentBike.frameStackMm,
  );
  const candidateReachDeltaMm = Math.round(
    candidateFrameReachMm - currentBike.frameReachMm,
  );

  const suggestedSpacersMm = Math.max(
    0,
    Math.round((currentEffectiveStackMm - candidateFrameStackMm) / 5) * 5,
  );
  const suggestedStemMm = Math.max(
    60,
    Math.min(
      140,
      Math.round(
        (currentEffectiveReachMm - candidateFrameReachMm - currentBike.barReachMm) / 10,
      ) * 10,
    ),
  );

  const parts: string[] = [];
  if (candidateStackDeltaMm > 0) {
    parts.push(`Candidate frame is ${candidateStackDeltaMm} mm taller (${suggestedSpacersMm} mm spacers needed).`);
  } else if (candidateStackDeltaMm < 0) {
    parts.push(`Candidate frame is ${Math.abs(candidateStackDeltaMm)} mm lower (${suggestedSpacersMm} mm spacers needed).`);
  } else {
    parts.push(`Same frame stack (${suggestedSpacersMm} mm spacers).`);
  }

  if (candidateReachDeltaMm > 0) {
    parts.push(`Reach is +${candidateReachDeltaMm} mm longer (try ~${suggestedStemMm} mm stem).`);
  } else if (candidateReachDeltaMm < 0) {
    parts.push(`Reach is ${candidateReachDeltaMm} mm shorter (try ~${suggestedStemMm} mm stem).`);
  } else {
    parts.push(`Same frame reach (~${suggestedStemMm} mm stem).`);
  }

  return {
    currentEffectiveStackMm,
    currentEffectiveReachMm,
    candidateStackDeltaMm,
    candidateReachDeltaMm,
    suggestedSpacersMm,
    suggestedStemMm,
    assessment: parts.join(' '),
  };
}

/**
 * Computes front/rear view symmetry metrics from MediaPipe 33-landmark pose output
 * (shoulder tilt, hip tilt, and left/right knee-over-ankle lateral tracking).
 */
export function computeFrontBackSymmetry(
  mpLandmarks: { x: number; y: number }[],
  aspectRatio = 16 / 9,
): SymmetryMetrics | null {
  if (!mpLandmarks || mpLandmarks.length < 29) return null;
  const ls = toIsotropic(mpLandmarks[11], aspectRatio);
  const rs = toIsotropic(mpLandmarks[12], aspectRatio);
  const lh = toIsotropic(mpLandmarks[23], aspectRatio);
  const rh = toIsotropic(mpLandmarks[24], aspectRatio);
  const lk = toIsotropic(mpLandmarks[25], aspectRatio);
  const rk = toIsotropic(mpLandmarks[26], aspectRatio);
  const la = toIsotropic(mpLandmarks[27], aspectRatio);
  const ra = toIsotropic(mpLandmarks[28], aspectRatio);

  const tiltDeg = (a: Point2D, b: Point2D) => {
    const dx = Math.abs(b.x - a.x);
    const dy = b.y - a.y;
    return Number(((Math.atan2(Math.abs(dy), Math.max(1e-6, dx)) * 180) / Math.PI).toFixed(1));
  };

  const hipTiltDeg = tiltDeg(lh, rh);
  const shoulderTiltDeg = tiltDeg(ls, rs);

  // Normalized knee-to-ankle lateral offset (positive = outward, negative = inward valgus relative to hip midline)
  const midX = (lh.x + rh.x) / 2;
  const leftKneeTrackingOffset = Number(
    ((lk.x - la.x) * (la.x >= midX ? 1 : -1)).toFixed(3),
  );
  const rightKneeTrackingOffset = Number(
    ((rk.x - ra.x) * (ra.x >= midX ? 1 : -1)).toFixed(3),
  );

  const hipStatus: AngleStatus =
    hipTiltDeg <= 2.5 ? 'optimal' : hipTiltDeg <= 5 ? 'borderline' : 'out_of_range';
  const shoulderStatus: AngleStatus =
    shoulderTiltDeg <= 2.5 ? 'optimal' : shoulderTiltDeg <= 5 ? 'borderline' : 'out_of_range';

  const maxKneeOff = Math.max(
    Math.abs(leftKneeTrackingOffset),
    Math.abs(rightKneeTrackingOffset),
  );
  const kneeTrackingStatus: AngleStatus =
    maxKneeOff <= 0.025 ? 'optimal' : maxKneeOff <= 0.05 ? 'borderline' : 'out_of_range';

  const notes: string[] = [];
  if (hipStatus !== 'optimal') notes.push(`Hip tilt (${hipTiltDeg}°) — check saddle height/level.`);
  if (shoulderStatus !== 'optimal') notes.push(`Shoulder tilt (${shoulderTiltDeg}°) — check hood height & core balance.`);
  if (kneeTrackingStatus !== 'optimal') notes.push('Lateral knee tracking drift detected — check cleat stance/Q-factor/insoles.');
  if (notes.length === 0) notes.push('Symmetric hips, shoulders, and knee tracking.');

  return {
    hipTiltDeg,
    shoulderTiltDeg,
    leftKneeTrackingOffset,
    rightKneeTrackingOffset,
    hipStatus,
    shoulderStatus,
    kneeTrackingStatus,
    summary: notes.join(' '),
  };
}
