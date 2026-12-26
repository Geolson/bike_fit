import { describe, expect, it } from 'vitest';
import {
  calculateTorsoAngleDeg,
  calculateVertexAngleDeg,
  compareBikeGeometry,
  computeBaselineSaddleDelta,
  computeFrontBackSymmetry,
  computeJointAngles,
  computeKops,
  computeLeMondSaddleHeightMm,
  generateFitRecommendations,
  getTargetWindows,
} from './biomechanics';
import { getDemoSampleData } from './demoSample';
import type { BikeSetup, PoseLandmarks, RiderProfile } from '../types/fit';

const baseRider: RiderProfile = {
  id: 'r1',
  name: 'Test Rider',
  heightCm: 178,
  inseamCm: 83.5,
  flexibility: 'moderate',
  goal: 'all_round',
};

const baseBike: BikeSetup = {
  id: 'b1',
  riderId: 'r1',
  name: 'Test Bike',
  frameStackMm: 575,
  frameReachMm: 386,
  currentSaddleHeightMm: 726,
  stemLengthMm: 110,
  barReachMm: 78,
  spacerStackMm: 20,
  crankLengthMm: 172.5,
};

describe('LeMond baseline estimator', () => {
  it('computes inseam * 0.883 in mm accurately', () => {
    expect(computeLeMondSaddleHeightMm(83.5)).toBe(737);
    expect(computeLeMondSaddleHeightMm(80)).toBe(706);
  });

  it('computes delta between current saddle height and baseline', () => {
    const res = computeBaselineSaddleDelta(83.5, 726);
    expect(res.baselineLeMondMm).toBe(737);
    expect(res.deltaMm).toBe(-11);
  });
});

describe('Geometric angle calculations', () => {
  it('calculates exact 90-degree and 150-degree vertex angles with aspect ratio correction', () => {
    // In 16:9 space, a square step is dx_norm = 0.1 * (9/16) = 0.05625, dy_norm = 0.1
    const aspect = 16 / 9;
    const a = { x: 0.5, y: 0.4 };
    const b = { x: 0.5, y: 0.5 };
    const c = { x: 0.5 + 0.1 / aspect, y: 0.5 };
    expect(calculateVertexAngleDeg(a, b, c, aspect)).toBeCloseTo(90, 3);

    // 180-degree straight line
    const d = { x: 0.5, y: 0.6 };
    expect(calculateVertexAngleDeg(a, b, d, aspect)).toBeCloseTo(180, 3);
  });

  it('calculates torso angle symmetrically for right-facing and left-facing riders', () => {
    const aspect = 16 / 9;
    // Right-facing: 45-degree torso rise
    const hipR = { x: 0.4, y: 0.5 };
    const shoulderR = { x: 0.4 + 0.2 / aspect, y: 0.3 };
    expect(calculateTorsoAngleDeg(hipR, shoulderR, 'right', aspect)).toBeCloseTo(45, 2);

    // Mirrored left-facing: same 45-degree torso rise
    const hipL = { x: 0.6, y: 0.5 };
    const shoulderL = { x: 0.6 - 0.2 / aspect, y: 0.3 };
    expect(calculateTorsoAngleDeg(hipL, shoulderL, 'left', aspect)).toBeCloseTo(45, 2);
  });
});

describe('Target windows & joint angle classification', () => {
  it('provides goal-specific torso windows (Aero < All-Round < Endurance)', () => {
    const aero = getTargetWindows('aero', 'moderate');
    const allRound = getTargetWindows('all_round', 'moderate');
    const endurance = getTargetWindows('endurance', 'moderate');

    expect(aero.torsoAngle).toEqual({ min: 35, max: 42 });
    expect(allRound.torsoAngle).toEqual({ min: 42, max: 48 });
    expect(endurance.torsoAngle).toEqual({ min: 48, max: 55 });
  });

  it('computes all 5 joint angles for demo sample landmarks', () => {
    const demo = getDemoSampleData();
    const angles = computeJointAngles(
      demo.bdcLandmarks,
      demo.facing,
      'all_round',
      'moderate',
      demo.aspectRatio,
    );

    expect(angles.kneeExtension.valueDeg).toBeGreaterThan(130);
    expect(angles.kneeExtension.valueDeg).toBeLessThan(155);
    expect(angles.torsoAngle.valueDeg).toBeGreaterThan(20);
    expect(angles.torsoAngle.valueDeg).toBeLessThan(65);
    expect(angles.elbowBend.valueDeg).toBeGreaterThanOrEqual(0);
  });
});

describe('Scale calibration & KOPS millimeter calculation', () => {
  it('converts pixel offset to exact millimeters using calibration line', () => {
    const aspect = 16 / 9;
    // Calibration line vertically spanning 0.5 normalized height = 500 mm (so 1.0 norm Y = 1000 mm)
    const calibration = {
      start: { x: 0.2, y: 0.2 },
      end: { x: 0.2, y: 0.7 },
      knownMm: 500,
      label: 'Test 500mm',
    };

    const forwardLandmarks: PoseLandmarks = {
      shoulder: { x: 0.5, y: 0.2 },
      elbow: { x: 0.58, y: 0.32 },
      wrist: { x: 0.65, y: 0.35 },
      hip: { x: 0.35, y: 0.35 },
      // Knee 25 mm ahead of spindle in isotropic space:
      // 25 mm = 0.025 in Y-normalized units -> 0.025 / aspect in X-normalized units
      knee: { x: 0.5 + 0.025 / aspect, y: 0.5 },
      ankle: { x: 0.4675, y: 0.7 },
      toe: { x: 0.5175, y: 0.7 }, // spindleX = 0.4675 + 0.65 * 0.05 = 0.5
    };

    const kops = computeKops(forwardLandmarks, 'right', calibration, aspect);
    expect(kops).not.toBeNull();
    expect(kops!.kneeOverSpindleMm).toBe(25);
    expect(kops!.status).toBe('borderline');
  });
});

describe('Millimeter delta engine (generateFitRecommendations)', () => {
  it('recommends raising saddle when knee extension is below target window', () => {
    const angles = computeJointAngles(
      {
        hip: { x: 0.4, y: 0.3 },
        shoulder: { x: 0.55, y: 0.18 },
        elbow: { x: 0.6, y: 0.3 },
        wrist: { x: 0.67, y: 0.33 },
        knee: { x: 0.52, y: 0.54 }, // bent knee (~130-135 deg)
        ankle: { x: 0.47, y: 0.78 },
        toe: { x: 0.52, y: 0.8 },
      },
      'right',
      'all_round',
      'moderate',
      16 / 9,
    );

    expect(angles.kneeExtension.valueDeg).toBeLessThan(142);
    const rec = generateFitRecommendations(angles, baseRider, baseBike);
    expect(rec.saddleDirection).toBe('raise');
    expect(rec.saddleHeightDeltaMm).toBeGreaterThan(0);
    expect(rec.recommendedSaddleHeightMm).toBe(
      baseBike.currentSaddleHeightMm + rec.saddleHeightDeltaMm,
    );
  });

  it('recommends lowering saddle when knee extension exceeds target window', () => {
    const angles = computeJointAngles(
      {
        hip: { x: 0.4, y: 0.3 },
        shoulder: { x: 0.55, y: 0.18 },
        elbow: { x: 0.6, y: 0.3 },
        wrist: { x: 0.67, y: 0.33 },
        knee: { x: 0.45, y: 0.54 }, // nearly straight leg (>155 deg)
        ankle: { x: 0.47, y: 0.78 },
        toe: { x: 0.52, y: 0.8 },
      },
      'right',
      'all_round',
      'moderate',
      16 / 9,
    );

    expect(angles.kneeExtension.valueDeg).toBeGreaterThan(149);
    const rec = generateFitRecommendations(angles, baseRider, baseBike);
    expect(rec.saddleDirection).toBe('lower');
    expect(rec.saddleHeightDeltaMm).toBeLessThan(0);
    expect(rec.recommendedSaddleHeightMm).toBeLessThan(baseBike.currentSaddleHeightMm);
  });

  it('caps spacer removal to available spacers under stem', () => {
    const zeroSpacerBike: BikeSetup = { ...baseBike, spacerStackMm: 5 };
    const uprightAngles = computeJointAngles(
      {
        hip: { x: 0.4, y: 0.4 },
        shoulder: { x: 0.44, y: 0.15 }, // very upright torso (>60 deg)
        elbow: { x: 0.52, y: 0.28 },
        wrist: { x: 0.62, y: 0.3 },
        knee: { x: 0.47, y: 0.6 },
        ankle: { x: 0.47, y: 0.83 },
        toe: { x: 0.52, y: 0.84 },
      },
      'right',
      'aero',
      'moderate',
      16 / 9,
    );

    const rec = generateFitRecommendations(uprightAngles, { ...baseRider, goal: 'aero' }, zeroSpacerBike);
    expect(rec.recommendedSpacerStackMm).toBeGreaterThanOrEqual(0);
    expect(rec.spacerDeltaMm).toBeGreaterThanOrEqual(-5);
  });
});

describe('Geometry comparator, ankle angle & symmetry', () => {
  it('computes ankle/cleat angle inside joint angles', () => {
    const demo = getDemoSampleData();
    const angles = computeJointAngles(demo.bdcLandmarks, demo.facing, 'all_round', 'moderate', demo.aspectRatio);
    expect(angles.ankleAngle.valueDeg).toBeGreaterThan(60);
    expect(angles.ankleAngle.valueDeg).toBeLessThan(160);
  });

  it('compares current bike against candidate frame stack & reach', () => {
    const cmp = compareBikeGeometry(baseBike, 560, 396);
    expect(cmp.candidateStackDeltaMm).toBe(-15);
    expect(cmp.candidateReachDeltaMm).toBe(10);
    expect(cmp.suggestedSpacersMm).toBe(35);
    expect(cmp.suggestedStemMm).toBe(100);
  });

  it('computes level symmetry metrics from balanced front/rear landmarks', () => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
    lm[11] = { x: 0.4, y: 0.2 };
    lm[12] = { x: 0.6, y: 0.2 };
    lm[23] = { x: 0.42, y: 0.5 };
    lm[24] = { x: 0.58, y: 0.5 };
    lm[25] = { x: 0.42, y: 0.7 };
    lm[26] = { x: 0.58, y: 0.7 };
    lm[27] = { x: 0.42, y: 0.9 };
    lm[28] = { x: 0.58, y: 0.9 };

    const sym = computeFrontBackSymmetry(lm, 16 / 9);
    expect(sym).not.toBeNull();
    expect(sym!.hipTiltDeg).toBe(0);
    expect(sym!.shoulderTiltDeg).toBe(0);
    expect(sym!.hipStatus).toBe('optimal');
    expect(sym!.kneeTrackingStatus).toBe('optimal');
  });
});
