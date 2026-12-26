import React, { useEffect, useRef, useState } from 'react';
import type {
  AngleKey,
  AngleStatus,
  CalibrationLine,
  FacingDirection,
  JointAngleMetric,
  KopsResult,
  LandmarkKey,
  Point2D,
  PoseLandmarks,
} from '../types/fit';

interface PoseCanvasProps {
  imageSrc: string | null;
  liveVideoEl?: HTMLVideoElement | null;
  isWebcamLive?: boolean;
  mirrorWebcam?: boolean;
  aspectRatio: number;
  landmarks: PoseLandmarks | null;
  facing: FacingDirection;
  poseSlot: 'bdc' | 'forward';
  angles: Record<AngleKey, JointAngleMetric> | null;
  kops: KopsResult | null;
  calibration: CalibrationLine | null;
  calibrationMode: boolean;
  calibrationKnownMm: number;
  calibrationLabel: string;
  showFramingGuide: boolean;
  onUpdateLandmarks: (next: PoseLandmarks) => void;
  onUpdateCalibration: (next: CalibrationLine) => void;
  onCalibrationComplete?: () => void;
}

const LANDMARK_LABELS: Record<LandmarkKey, string> = {
  shoulder: 'Shoulder',
  elbow: 'Elbow',
  wrist: 'Wrist',
  hip: 'Hip',
  knee: 'Knee',
  ankle: 'Ankle',
  toe: 'Toe / Cleat',
};

const LANDMARK_KEYS: LandmarkKey[] = [
  'shoulder',
  'elbow',
  'wrist',
  'hip',
  'knee',
  'ankle',
  'toe',
];

function statusColor(status: AngleStatus): string {
  if (status === 'optimal') return '#10b981';
  if (status === 'borderline') return '#f59e0b';
  return '#ef4444';
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  color: string,
  bg = 'rgba(9, 13, 20, 0.86)',
) {
  ctx.save();
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  const padX = 7;
  const w = ctx.measureText(text).width + padX * 2;
  const h = 20;
  const rx = Math.max(4, Math.min(ctx.canvas.width - w - 4, x - w / 2));
  const ry = Math.max(4, Math.min(ctx.canvas.height - h - 4, y - h / 2));

  ctx.fillStyle = bg;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rx + w / 2, ry + h / 2 + 0.5);
  ctx.restore();
}

function drawAngleArc(
  ctx: CanvasRenderingContext2D,
  center: Point2D,
  p1: Point2D,
  p2: Point2D,
  radius: number,
  color: string,
) {
  const a1 = Math.atan2(p1.y - center.y, p1.x - center.x);
  const a2 = Math.atan2(p2.y - center.y, p2.x - center.x);
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(center.x, center.y);
  ctx.arc(center.x, center.y, radius, a1, a1 + diff, diff < 0);
  ctx.closePath();
  ctx.fillStyle = `${color}28`;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, a1, a1 + diff, diff < 0);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export const PoseCanvas: React.FC<PoseCanvasProps> = ({
  imageSrc,
  liveVideoEl,
  isWebcamLive = false,
  mirrorWebcam = false,
  aspectRatio,
  landmarks,
  facing,
  poseSlot,
  angles,
  kops,
  calibration,
  calibrationMode,
  calibrationKnownMm,
  calibrationLabel,
  showFramingGuide,
  onUpdateLandmarks,
  onUpdateCalibration,
  onCalibrationComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const [imageVersion, setImageVersion] = useState(0);

  const [hoveredLandmark, setHoveredLandmark] = useState<LandmarkKey | null>(null);
  const [draggingLandmark, setDraggingLandmark] = useState<LandmarkKey | null>(null);
  const [calDragStart, setCalDragStart] = useState<Point2D | null>(null);
  const [calDragCurrent, setCalDragCurrent] = useState<Point2D | null>(null);
  const [draggingCalEndpoint, setDraggingCalEndpoint] = useState<'start' | 'end' | null>(null);

  useEffect(() => {
    if (!imageSrc) {
      loadedImageRef.current = null;
      setImageVersion((v) => v + 1);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        loadedImageRef.current = img;
        setImageVersion((v) => v + 1);
      }
    };
    img.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc]);

  // Main render loop (continuous RAF when webcam is live, otherwise reactive render)
  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 1280;
      const H = Math.max(480, Math.round(W / (aspectRatio || 16 / 9)));
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      // 1. Background fill
      ctx.fillStyle = '#090e17';
      ctx.fillRect(0, 0, W, H);

      // Subtle telemetry grid when no image
      if (!loadedImageRef.current && !(isWebcamLive && liveVideoEl)) {
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += 48) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += 48) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
      }

      // 2. Render live webcam or static/video image
      if (isWebcamLive && liveVideoEl && liveVideoEl.readyState >= 2) {
        ctx.save();
        if (mirrorWebcam) {
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(liveVideoEl, 0, 0, W, H);
        ctx.restore();
      } else if (loadedImageRef.current) {
        ctx.drawImage(loadedImageRef.current, 0, 0, W, H);
      }

      const toPx = (p: Point2D): Point2D => ({ x: p.x * W, y: p.y * H });

      // 3. Framing Guide Overlay
      if (showFramingGuide) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);

        // Outer framing margin (2.5-3.0m full-bike clearance)
        const padX = W * 0.1;
        const padY = H * 0.1;
        ctx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);

        // Ideal laptop camera height line (Hip / BB axis ~58% height)
        const camY = H * 0.58;
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
        ctx.beginPath();
        ctx.moveTo(padX, camY);
        ctx.lineTo(W - padX, camY);
        ctx.stroke();

        // Vertical center plumb reference
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
        ctx.beginPath();
        ctx.moveTo(W * 0.5, padY);
        ctx.lineTo(W * 0.5, H - padY);
        ctx.stroke();

        ctx.setLineDash([]);
        drawPill(
          ctx,
          W * 0.5,
          padY + 14,
          'SIDE PROFILE FRAMING: 2.5–3.0 m AWAY • FIT BOTH WHEELS INSIDE BOX',
          '#22d3ee',
        );
        drawPill(
          ctx,
          W * 0.28,
          camY - 14,
          'LAPTOP CAMERA HEIGHT: HIP / BB LEVEL',
          '#10b981',
        );
        ctx.restore();
      }

      // 4. Scale Calibration Line
      const activeCal: CalibrationLine | null =
        calDragStart && calDragCurrent
          ? {
              start: calDragStart,
              end: calDragCurrent,
              knownMm: calibrationKnownMm,
              label: calibrationLabel,
            }
          : calibration;

      if (activeCal) {
        const s = toPx(activeCal.start);
        const e = toPx(activeCal.end);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const pt of [s, e]) {
          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        const midX = (s.x + e.x) / 2;
        const midY = (s.y + e.y) / 2;
        drawPill(
          ctx,
          midX,
          midY - 14,
          `${activeCal.label} (${activeCal.knownMm} mm)`,
          '#38bdf8',
        );
        ctx.restore();
      }

      // 5. Skeleton, Angle Arcs & Landmarks
      if (landmarks && angles) {
        const sh = toPx(landmarks.shoulder);
        const el = toPx(landmarks.elbow);
        const wr = toPx(landmarks.wrist);
        const hip = toPx(landmarks.hip);
        const kn = toPx(landmarks.knee);
        const an = toPx(landmarks.ankle);
        const toe = toPx(landmarks.toe);

        const kneeColor = statusColor(angles.kneeExtension.status);
        const hipColor = statusColor(angles.hipAngle.status);
        const torsoColor = statusColor(angles.torsoAngle.status);
        const shoulderColor = statusColor(angles.shoulderAngle.status);
        const elbowColor = statusColor(angles.elbowBend.status);
        const ankleColor = statusColor(angles.ankleAngle.status);

        // Horizontal reference ray at Hip for Torso Angle
        const dir = facing === 'right' ? 1 : -1;
        const horizRef: Point2D = { x: hip.x + dir * 135, y: hip.y };

        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(hip.x, hip.y);
        ctx.lineTo(horizRef.x, horizRef.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Angle Arcs
        drawAngleArc(ctx, hip, horizRef, sh, 44, torsoColor);
        drawAngleArc(ctx, hip, sh, kn, 32, hipColor);
        drawAngleArc(ctx, kn, hip, an, 38, kneeColor);
        drawAngleArc(ctx, sh, hip, el, 34, shoulderColor);
        drawAngleArc(ctx, el, sh, wr, 28, elbowColor);
        drawAngleArc(ctx, an, kn, toe, 24, ankleColor);

        // Limb Segments
        const drawBone = (a: Point2D, b: Point2D, color: string, width = 4) => {
          ctx.save();
          ctx.strokeStyle = 'rgba(9, 13, 20, 0.65)';
          ctx.lineWidth = width + 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        };

        drawBone(hip, sh, torsoColor, 4.5);
        drawBone(hip, kn, kneeColor, 4.5);
        drawBone(kn, an, kneeColor, 4.5);
        drawBone(an, toe, ankleColor, 3.5);
        drawBone(sh, el, shoulderColor, 4);
        drawBone(el, wr, elbowColor, 4);

        // KOPS plumb line in 3 o'clock forward mode
        if (poseSlot === 'forward' && kops) {
          const spindleX = an.x + 0.65 * (toe.x - an.x);
          const spindleY = an.y + 0.65 * (toe.y - an.y);
          const kopsColor = statusColor(kops.status);
          ctx.save();
          ctx.strokeStyle = kopsColor;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(kn.x, kn.y);
          ctx.lineTo(kn.x, spindleY + 18);
          ctx.stroke();

          ctx.setLineDash([]);
          // Horizontal offset bar at pedal level
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(spindleX, spindleY);
          ctx.lineTo(kn.x, spindleY);
          ctx.stroke();

          // Pedal spindle marker
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(spindleX, spindleY, 5, 0, Math.PI * 2);
          ctx.fill();

          const kopsLabel =
            kops.kneeOverSpindleMm !== null
              ? `KOPS: ${kops.kneeOverSpindleMm > 0 ? '+' : ''}${kops.kneeOverSpindleMm} mm`
              : 'KOPS (Calibrate for mm)';
          drawPill(ctx, (kn.x + spindleX) / 2, spindleY + 26, kopsLabel, kopsColor);
          ctx.restore();
        }

        // Angle Degree Pills
        drawPill(
          ctx,
          kn.x - dir * 56,
          kn.y,
          `Knee ${angles.kneeExtension.valueDeg}°`,
          kneeColor,
        );
        drawPill(
          ctx,
          hip.x - dir * 52,
          hip.y + 28,
          `Hip ${angles.hipAngle.valueDeg}°`,
          hipColor,
        );
        drawPill(
          ctx,
          hip.x + dir * 74,
          hip.y - 26,
          `Torso ${angles.torsoAngle.valueDeg}°`,
          torsoColor,
        );
        drawPill(
          ctx,
          sh.x - dir * 12,
          sh.y - 34,
          `Shoulder ${angles.shoulderAngle.valueDeg}°`,
          shoulderColor,
        );
        drawPill(
          ctx,
          el.x + dir * 54,
          el.y + 18,
          `Elbow ${angles.elbowBend.valueDeg}°`,
          elbowColor,
        );
        drawPill(
          ctx,
          an.x - dir * 54,
          an.y - 6,
          `Ankle ${angles.ankleAngle.valueDeg}°`,
          ankleColor,
        );

        // Draggable Joint Nodes
        for (const key of LANDMARK_KEYS) {
          const pt = toPx(landmarks[key]);
          const isHovered = hoveredLandmark === key;
          const isDragging = draggingLandmark === key;
          const r = isDragging ? 9 : isHovered ? 8 : 6.5;

          ctx.save();
          if (isHovered || isDragging) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r + 6, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fillStyle = isDragging ? '#22d3ee' : '#0f172a';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = isHovered || isDragging ? '#22d3ee' : '#f8fafc';
          ctx.stroke();

          if (isHovered || isDragging) {
            drawPill(ctx, pt.x, pt.y - 22, LANDMARK_LABELS[key], '#22d3ee');
          }
          ctx.restore();
        }
      }

      if (isWebcamLive) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    aspectRatio,
    calibration,
    calibrationKnownMm,
    calibrationLabel,
    calDragCurrent,
    calDragStart,
    draggingLandmark,
    facing,
    hoveredLandmark,
    imageVersion,
    isWebcamLive,
    kops,
    landmarks,
    liveVideoEl,
    mirrorWebcam,
    poseSlot,
    showFramingGuide,
    angles,
  ]);

  const getNormFromPointer = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0.005, Math.min(0.995, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0.005, Math.min(0.995, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const findHitLandmark = (norm: Point2D): LandmarkKey | null => {
    if (!landmarks || !canvasRef.current) return null;
    const W = canvasRef.current.width;
    const H = canvasRef.current.height;
    let bestKey: LandmarkKey | null = null;
    let bestDist = 22; // generous 22px grab radius
    for (const key of LANDMARK_KEYS) {
      const dx = (landmarks[key].x - norm.x) * W;
      const dy = (landmarks[key].y - norm.y) * H;
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
      }
    }
    return bestKey;
  };

  const findHitCalEndpoint = (norm: Point2D): 'start' | 'end' | null => {
    if (!calibration || !canvasRef.current) return null;
    const W = canvasRef.current.width;
    const H = canvasRef.current.height;
    const dStart = Math.hypot(
      (calibration.start.x - norm.x) * W,
      (calibration.start.y - norm.y) * H,
    );
    const dEnd = Math.hypot(
      (calibration.end.x - norm.x) * W,
      (calibration.end.y - norm.y) * H,
    );
    if (dStart < 18 && dStart <= dEnd) return 'start';
    if (dEnd < 18) return 'end';
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const norm = getNormFromPointer(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (calibrationMode) {
      setCalDragStart(norm);
      setCalDragCurrent(norm);
      return;
    }

    const calHit = findHitCalEndpoint(norm);
    if (calHit) {
      setDraggingCalEndpoint(calHit);
      return;
    }

    const lmHit = findHitLandmark(norm);
    if (lmHit) {
      setDraggingLandmark(lmHit);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const norm = getNormFromPointer(e);

    if (calibrationMode && calDragStart) {
      setCalDragCurrent(norm);
      return;
    }

    if (draggingCalEndpoint && calibration) {
      onUpdateCalibration({
        ...calibration,
        [draggingCalEndpoint]: norm,
      });
      return;
    }

    if (draggingLandmark && landmarks) {
      onUpdateLandmarks({
        ...landmarks,
        [draggingLandmark]: norm,
      });
      return;
    }

    const hit = findHitLandmark(norm);
    if (hit !== hoveredLandmark) {
      setHoveredLandmark(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (calibrationMode && calDragStart && calDragCurrent) {
      const dist = Math.hypot(
        calDragCurrent.x - calDragStart.x,
        calDragCurrent.y - calDragStart.y,
      );
      if (dist > 0.015) {
        onUpdateCalibration({
          start: calDragStart,
          end: calDragCurrent,
          knownMm: calibrationKnownMm,
          label: calibrationLabel,
        });
        onCalibrationComplete?.();
      }
      setCalDragStart(null);
      setCalDragCurrent(null);
    }

    setDraggingLandmark(null);
    setDraggingCalEndpoint(null);
  };

  const cursorClass = calibrationMode
    ? 'cursor-crosshair'
    : draggingLandmark || draggingCalEndpoint
      ? 'cursor-grabbing'
      : hoveredLandmark
        ? 'cursor-grab'
        : 'cursor-default';

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#070b12] rounded-xl border border-slate-800/90 overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoveredLandmark(null);
        }}
        className={`max-w-full max-h-full w-auto h-auto object-contain touch-none ${cursorClass}`}
      />

      {!imageSrc && !isWebcamLive && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-6 text-center">
          <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-950/85 backdrop-blur-sm p-5 space-y-2">
            <div className="text-sm font-semibold text-slate-100">
              Upload a Side-Profile Photo, Video, or Start Webcam
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              No trainer? Lean against a wall and upload a 6 o’clock (BDC) photo.
              Or click <span className="text-cyan-300 font-semibold">Load Demo Sample</span> above to test all telemetry and mm adjustments immediately.
            </p>
          </div>
        </div>
      )}

      {calibrationMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-cyan-500/90 text-slate-950 text-xs font-bold shadow-lg pointer-events-none">
          Click & drag across {calibrationLabel} ({calibrationKnownMm} mm)
        </div>
      )}
    </div>
  );
};
