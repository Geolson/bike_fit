export type FlexibilityScore = 'low' | 'moderate' | 'high';

export type RidingGoal = 'endurance' | 'all_round' | 'aero';

export type FacingDirection = 'right' | 'left';

export type LandmarkKey =
  | 'shoulder'
  | 'elbow'
  | 'wrist'
  | 'hip'
  | 'knee'
  | 'ankle'
  | 'toe';

export interface Point2D {
  /** Normalized horizontal coordinate [0..1] relative to image/video width */
  x: number;
  /** Normalized vertical coordinate [0..1] relative to image/video height */
  y: number;
}

export type PoseLandmarks = Record<LandmarkKey, Point2D>;

export interface CalibrationLine {
  start: Point2D;
  end: Point2D;
  knownMm: number;
  label: string;
}

export interface RiderProfile {
  id: string;
  name: string;
  heightCm: number;
  inseamCm: number;
  flexibility: FlexibilityScore;
  goal: RidingGoal;
}

export interface BikeSetup {
  id: string;
  riderId: string;
  name: string;
  frameStackMm: number;
  frameReachMm: number;
  currentSaddleHeightMm: number;
  stemLengthMm: number;
  barReachMm: number;
  spacerStackMm: number;
  crankLengthMm: number;
}

export type AngleKey =
  | 'kneeExtension'
  | 'hipAngle'
  | 'torsoAngle'
  | 'shoulderAngle'
  | 'elbowBend'
  | 'ankleAngle';

export type AngleStatus = 'optimal' | 'borderline' | 'out_of_range';

export interface JointAngleMetric {
  key: AngleKey;
  label: string;
  valueDeg: number;
  targetMin: number;
  targetMax: number;
  status: AngleStatus;
  description: string;
}

export interface KopsResult {
  /** Normalized X offset in aspect-corrected space (+ means knee forward of pedal spindle) */
  kneeOverSpindleAspectOffset: number;
  /** Millimeter offset when scale calibration is present (+ ahead of spindle, - behind) */
  kneeOverSpindleMm: number | null;
  status: AngleStatus;
  assessment: string;
}

export interface FitRecommendation {
  saddleHeightDeltaMm: number;
  recommendedSaddleHeightMm: number;
  saddleDirection: 'raise' | 'lower' | 'keep';
  saddleRationale: string;
  baselineLeMondMm: number;
  baselineDeltaMm: number;
  spacerDeltaMm: number;
  recommendedSpacerStackMm: number;
  stemDeltaMm: number;
  recommendedStemLengthMm: number;
  cockpitRationale: string;
  kopsAdvice: string | null;
  overallScore: number;
}

export interface FitSession {
  id: string;
  label: string;
  createdAt: string;
  riderId: string;
  bikeId: string;
  mode: 'static' | 'video' | 'webcam' | 'demo';
  facing: FacingDirection;
  imageAspectRatio: number;
  bdcLandmarks: PoseLandmarks;
  forwardLandmarks?: PoseLandmarks | null;
  calibration: CalibrationLine | null;
  angles: Record<AngleKey, JointAngleMetric>;
  kops: KopsResult | null;
  recommendations: FitRecommendation;
  /** Optional compressed data URL snapshot for Before/After slider & PDF report */
  snapshotDataUrl?: string;
  notes?: string;
}

export interface SymmetryMetrics {
  hipTiltDeg: number;
  shoulderTiltDeg: number;
  leftKneeTrackingOffset: number;
  rightKneeTrackingOffset: number;
  hipStatus: AngleStatus;
  shoulderStatus: AngleStatus;
  kneeTrackingStatus: AngleStatus;
  summary: string;
}

export interface GeometryComparisonResult {
  currentEffectiveStackMm: number;
  currentEffectiveReachMm: number;
  candidateStackDeltaMm: number;
  candidateReachDeltaMm: number;
  suggestedSpacersMm: number;
  suggestedStemMm: number;
  assessment: string;
}

export interface AppPersistedState {
  version: number;
  activeRiderId: string;
  activeBikeId: string;
  riders: RiderProfile[];
  bikes: BikeSetup[];
  sessions: FitSession[];
}
