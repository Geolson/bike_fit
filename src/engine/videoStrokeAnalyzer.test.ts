import { describe, expect, it } from 'vitest';
import { analyzePedalStrokes, type TrackedVideoFrame } from './videoStrokeAnalyzer';

describe('analyzePedalStrokes', () => {
  it('detects BDC (6 o-clock), TDC (12 o-clock), and 3 o-clock forward peaks across 3 pedal cycles', () => {
    const frames: TrackedVideoFrame[] = [];
    const totalFrames = 60; // 3 full crank revolutions (20 frames per rev)

    for (let i = 0; i < totalFrames; i++) {
      // theta = 0 at 3 o'clock (max X), pi/2 at 6 o'clock BDC (max Y), 3pi/2 at 12 o'clock TDC (min Y)
      const theta = (i / 20) * Math.PI * 2;
      const ankleX = 0.5 + 0.08 * Math.cos(theta);
      const ankleY = 0.72 + 0.1 * Math.sin(theta);
      const kneeX = 0.5 + 0.06 * Math.cos(theta - 0.3);
      const kneeY = 0.52 + 0.06 * Math.sin(theta - 0.3);

      frames.push({
        frameIndex: i,
        timeSec: i * 0.05,
        landmarks: {
          hip: { x: 0.4, y: 0.35 },
          shoulder: { x: 0.56, y: 0.21 },
          elbow: { x: 0.62, y: 0.33 },
          wrist: { x: 0.69, y: 0.36 },
          knee: { x: kneeX, y: kneeY },
          ankle: { x: ankleX, y: ankleY },
          toe: { x: ankleX + 0.045, y: ankleY + 0.015 },
        },
      });
    }

    const summary = analyzePedalStrokes(frames, 'right', 'all_round', 'moderate', 16 / 9);
    expect(summary).not.toBeNull();
    expect(summary!.detectedStrokes).toBe(3);
    expect(summary!.bdcFrameIndices.length).toBe(3);
    expect(summary!.tdcFrameIndices.length).toBe(3);
    expect(summary!.forwardFrameIndices.length).toBeGreaterThanOrEqual(2);
    expect(summary!.averagedBdcLandmarks.ankle.y).toBeGreaterThan(0.8);
    expect(summary!.averagedForwardLandmarks).not.toBeNull();
    expect(summary!.minTdcHipAngleDeg).not.toBeNull();
  });
});
