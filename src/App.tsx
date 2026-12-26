import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeJointAngles,
  computeKops,
  generateFitRecommendations,
} from './engine/biomechanics';
import {
  buildDemoCyclistSvgDataUrl,
  getDemoSampleData,
} from './engine/demoSample';
import {
  exportStateAsJson,
  loadPersistedState,
  parseImportedStateJson,
  savePersistedState,
} from './engine/storage';
import {
  analyzePedalStrokes,
  type StrokeAnalysisSummary,
  type TrackedVideoFrame,
} from './engine/videoStrokeAnalyzer';
import {
  detectPoseFromImage,
  detectPoseFromVideoFrame,
} from './services/poseDetector';
import type {
  AppPersistedState,
  BikeSetup,
  CalibrationLine,
  FacingDirection,
  FitSession,
  PoseLandmarks,
  RiderProfile,
} from './types/fit';
import { HeaderBar } from './components/HeaderBar';
import {
  AnalysisToolbar,
  type AnalysisMode,
  type VideoSubMode,
} from './components/AnalysisToolbar';
import { PoseCanvas } from './components/PoseCanvas';
import {
  TelemetryPanel,
  type RightPanelTab,
} from './components/TelemetryPanel';

interface VideoFrameSnapshot extends TrackedVideoFrame {
  imageUrl: string;
}

function mirrorLandmarksX(lm: PoseLandmarks): PoseLandmarks {
  return {
    shoulder: { x: 1 - lm.shoulder.x, y: lm.shoulder.y },
    elbow: { x: 1 - lm.elbow.x, y: lm.elbow.y },
    wrist: { x: 1 - lm.wrist.x, y: lm.wrist.y },
    hip: { x: 1 - lm.hip.x, y: lm.hip.y },
    knee: { x: 1 - lm.knee.x, y: lm.knee.y },
    ankle: { x: 1 - lm.ankle.x, y: lm.ankle.y },
    toe: { x: 1 - lm.toe.x, y: lm.toe.y },
  };
}

function defaultTemplateLandmarks(
  facing: FacingDirection,
  slot: 'bdc' | 'forward',
): PoseLandmarks {
  const demo = getDemoSampleData();
  const base = slot === 'bdc' ? demo.bdcLandmarks : demo.forwardLandmarks;
  return facing === 'right' ? base : mirrorLandmarksX(base);
}

export function App() {
  const [persisted, setPersisted] = useState<AppPersistedState>(() =>
    loadPersistedState(),
  );

  useEffect(() => {
    savePersistedState(persisted);
  }, [persisted]);

  const activeRider = useMemo(
    () =>
      persisted.riders.find((r) => r.id === persisted.activeRiderId) ??
      persisted.riders[0],
    [persisted.riders, persisted.activeRiderId],
  );

  const activeBike = useMemo(() => {
    const riderBikes = persisted.bikes.filter(
      (b) => b.riderId === activeRider.id,
    );
    return (
      riderBikes.find((b) => b.id === persisted.activeBikeId) ??
      riderBikes[0] ??
      persisted.bikes[0]
    );
  }, [persisted.bikes, persisted.activeBikeId, activeRider.id]);

  // UI & Analysis State
  const [rightTab, setRightTab] = useState<RightPanelTab>('telemetry');
  const [mode, setMode] = useState<AnalysisMode>('static');
  const [videoSubMode, setVideoSubMode] = useState<VideoSubMode>('webcam');
  const [poseSlot, setPoseSlot] = useState<'bdc' | 'forward'>('bdc');
  const [isDemoActive, setIsDemoActive] = useState(false);

  const [facing, setFacing] = useState<FacingDirection>('right');
  const [sidePreference, setSidePreference] = useState<'auto' | 'left' | 'right'>(
    'auto',
  );
  const [aspectRatio, setAspectRatio] = useState<number>(16 / 9);
  const [showFramingGuide, setShowFramingGuide] = useState(false);

  // Media & Landmarks
  const [bdcImageSrc, setBdcImageSrc] = useState<string | null>(null);
  const [forwardImageSrc, setForwardImageSrc] = useState<string | null>(null);
  const [bdcLandmarks, setBdcLandmarks] = useState<PoseLandmarks | null>(null);
  const [forwardLandmarks, setForwardLandmarks] =
    useState<PoseLandmarks | null>(null);

  // Scale Calibration
  const [calibration, setCalibration] = useState<CalibrationLine | null>(null);
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [calibrationPreset, setCalibrationPreset] = useState<
    'rim700c' | 'crank' | 'custom'
  >('rim700c');
  const [customCalibrationMm, setCustomCalibrationMm] = useState(622);

  // Video & Webcam State
  const [videoFrames, setVideoFrames] = useState<VideoFrameSnapshot[]>([]);
  const [activeVideoFrameIdx, setActiveVideoFrameIdx] = useState<number>(0);
  const [strokeSummary, setStrokeSummary] =
    useState<StrokeAnalysisSummary | null>(null);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [mirrorWebcam, setMirrorWebcam] = useState(true);
  const [countdownSec, setCountdownSec] = useState(3);
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(
    null,
  );
  const [isCapturingStrokes, setIsCapturingStrokes] = useState(false);
  const [liveWebcamLandmarks, setLiveWebcamLandmarks] =
    useState<PoseLandmarks | null>(null);

  const [aiStatus, setAiStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const calibrationKnownMm =
    calibrationPreset === 'rim700c'
      ? 622
      : calibrationPreset === 'crank'
        ? activeBike.crankLengthMm
        : customCalibrationMm;

  const calibrationLabel =
    calibrationPreset === 'rim700c'
      ? '700c Rim'
      : calibrationPreset === 'crank'
        ? 'Crank Arm'
        : 'Reference';

  // Determine which landmarks & image are displayed on the canvas right now
  const activeCanvasImageSrc = useMemo(() => {
    if (mode === 'video' && !isWebcamActive && videoFrames.length > 0) {
      return videoFrames[activeVideoFrameIdx]?.imageUrl ?? null;
    }
    return poseSlot === 'bdc' ? bdcImageSrc : forwardImageSrc;
  }, [
    mode,
    isWebcamActive,
    videoFrames,
    activeVideoFrameIdx,
    poseSlot,
    bdcImageSrc,
    forwardImageSrc,
  ]);

  const activeCanvasLandmarks = useMemo(() => {
    if (mode === 'video') {
      if (isWebcamActive) return liveWebcamLandmarks;
      if (videoFrames.length > 0) {
        return videoFrames[activeVideoFrameIdx]?.landmarks ?? bdcLandmarks;
      }
    }
    return poseSlot === 'bdc' ? bdcLandmarks : forwardLandmarks;
  }, [
    mode,
    isWebcamActive,
    liveWebcamLandmarks,
    videoFrames,
    activeVideoFrameIdx,
    poseSlot,
    bdcLandmarks,
    forwardLandmarks,
  ]);

  // Biomechanical Metrics (Live-updated on any landmark drag or rider/bike edit)
  const computedAngles = useMemo(() => {
    if (mode === 'video' && isWebcamActive && liveWebcamLandmarks) {
      return computeJointAngles(
        liveWebcamLandmarks,
        facing,
        activeRider.goal,
        activeRider.flexibility,
        aspectRatio,
      );
    }
    if (
      mode === 'video' &&
      !isWebcamActive &&
      strokeSummary &&
      poseSlot === 'bdc'
    ) {
      // If user dragged landmarks on the representative BDC frame, recompute live
      if (bdcLandmarks) {
        return computeJointAngles(
          bdcLandmarks,
          facing,
          activeRider.goal,
          activeRider.flexibility,
          aspectRatio,
        );
      }
      return strokeSummary.averagedBdcAngles;
    }
    const targetLm =
      poseSlot === 'forward' && forwardLandmarks
        ? forwardLandmarks
        : bdcLandmarks;
    if (!targetLm) return null;
    return computeJointAngles(
      targetLm,
      facing,
      activeRider.goal,
      activeRider.flexibility,
      aspectRatio,
    );
  }, [
    mode,
    isWebcamActive,
    liveWebcamLandmarks,
    strokeSummary,
    poseSlot,
    bdcLandmarks,
    forwardLandmarks,
    facing,
    activeRider.goal,
    activeRider.flexibility,
    aspectRatio,
  ]);

  // Always compute full fit report from BDC angles (falling back to active if only forward loaded)
  const bdcAnglesForReport = useMemo(() => {
    if (mode === 'video' && isWebcamActive && liveWebcamLandmarks) {
      return computeJointAngles(
        liveWebcamLandmarks,
        facing,
        activeRider.goal,
        activeRider.flexibility,
        aspectRatio,
      );
    }
    if (!bdcLandmarks) return computedAngles;
    return computeJointAngles(
      bdcLandmarks,
      facing,
      activeRider.goal,
      activeRider.flexibility,
      aspectRatio,
    );
  }, [
    mode,
    isWebcamActive,
    liveWebcamLandmarks,
    bdcLandmarks,
    computedAngles,
    facing,
    activeRider.goal,
    activeRider.flexibility,
    aspectRatio,
  ]);

  const kopsResult = useMemo(
    () =>
      computeKops(
        forwardLandmarks,
        facing,
        calibration,
        aspectRatio,
      ),
    [forwardLandmarks, facing, calibration, aspectRatio],
  );

  const recommendations = useMemo(() => {
    if (!bdcAnglesForReport) return null;
    return generateFitRecommendations(
      bdcAnglesForReport,
      activeRider,
      activeBike,
      kopsResult,
    );
  }, [bdcAnglesForReport, activeRider, activeBike, kopsResult]);

  // Stop webcam cleanly on unmount
  const stopWebcam = useCallback(() => {
    if (webcamStreamRef.current) {
      for (const t of webcamStreamRef.current.getTracks()) {
        t.stop();
      }
      webcamStreamRef.current = null;
    }
    if (webcamVideoRef.current) {
      webcamVideoRef.current.srcObject = null;
    }
    setIsWebcamActive(false);
    setLiveWebcamLandmarks(null);
  }, []);

  useEffect(() => {
    return () => stopWebcam();
  }, [stopWebcam]);

  // Live Webcam Pose Tracking Loop
  useEffect(() => {
    if (!isWebcamActive) return;
    let cancelled = false;
    let rafId = 0;
    let lastDetectTs = 0;

    const tick = async (now: number) => {
      if (cancelled) return;
      const vid = webcamVideoRef.current;
      if (vid && vid.readyState >= 2 && now - lastDetectTs > 65) {
        lastDetectTs = now;
        try {
          setAiStatus((prev) => (prev === 'idle' ? 'loading' : prev));
          const detected = await detectPoseFromVideoFrame(
            vid,
            Math.round(performance.now()),
            sidePreference,
          );
          if (!cancelled) {
            setAiStatus('ready');
            if (detected) {
              const lm = mirrorWebcam
                ? mirrorLandmarksX(detected.landmarks)
                : detected.landmarks;
              setLiveWebcamLandmarks(lm);
            }
          }
        } catch {
          if (!cancelled) setAiStatus('error');
        }
      }
      if (!cancelled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [isWebcamActive, mirrorWebcam, sidePreference]);

  // Load Demo Sample
  const handleLoadDemo = () => {
    stopWebcam();
    const demo = getDemoSampleData();
    setMode('static');
    setPoseSlot('bdc');
    setIsDemoActive(true);
    setAspectRatio(demo.aspectRatio);
    setFacing(demo.facing);
    setBdcImageSrc(buildDemoCyclistSvgDataUrl('bdc'));
    setForwardImageSrc(buildDemoCyclistSvgDataUrl('forward'));
    setBdcLandmarks(demo.bdcLandmarks);
    setForwardLandmarks(demo.forwardLandmarks);
    setCalibration(demo.calibration);
    setStrokeSummary(null);
    setVideoFrames([]);
    setRightTab('telemetry');
    setBannerNotice(
      'Demo sample loaded (6 o’clock BDC + 3 o’clock KOPS + 622 mm 700c scale). Drag any joint node to test real-time angle & mm updates.',
    );
  };

  // Run MediaPipe image pose detection on a data URL
  const runImagePoseDetection = async (
    dataUrl: string,
    slot: 'bdc' | 'forward',
  ) => {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = dataUrl;
    });

    const imgAspect =
      img.naturalWidth && img.naturalHeight
        ? img.naturalWidth / img.naturalHeight
        : 16 / 9;
    setAspectRatio(imgAspect);

    setAiStatus('loading');
    try {
      const detected = await detectPoseFromImage(img, sidePreference);
      setAiStatus('ready');
      if (detected) {
        setFacing(detected.inferredFacing);
        if (slot === 'bdc') {
          setBdcLandmarks(detected.landmarks);
        } else {
          setForwardLandmarks(detected.landmarks);
        }
        setBannerNotice(
          `AI detected ${detected.cameraSide}-side rider landmarks. Drag any node on the canvas to fine-tune.`,
        );
      } else {
        const fallback = defaultTemplateLandmarks(facing, slot);
        if (slot === 'bdc') setBdcLandmarks(fallback);
        else setForwardLandmarks(fallback);
        setBannerNotice(
          'No cyclist silhouette auto-detected — placed editable template landmarks. Drag nodes onto your joints.',
        );
      }
    } catch {
      setAiStatus('error');
      const fallback = defaultTemplateLandmarks(facing, slot);
      if (slot === 'bdc') setBdcLandmarks(fallback);
      else setForwardLandmarks(fallback);
      setBannerNotice(
        'Pose AI model unavailable offline — placed editable template landmarks for manual fitting.',
      );
    }
  };

  const handleUploadStaticPhoto = (slot: 'bdc' | 'forward', file: File) => {
    stopWebcam();
    setIsDemoActive(false);
    setStrokeSummary(null);
    setVideoFrames([]);
    setMode('static');
    setPoseSlot(slot);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      if (slot === 'bdc') setBdcImageSrc(dataUrl);
      else setForwardImageSrc(dataUrl);
      await runImagePoseDetection(dataUrl, slot);
    };
    reader.readAsDataURL(file);
  };

  const handleStartWebcam = async () => {
    try {
      setBannerNotice(null);
      setIsDemoActive(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      webcamStreamRef.current = stream;
      if (!webcamVideoRef.current) {
        webcamVideoRef.current = document.createElement('video');
        webcamVideoRef.current.playsInline = true;
        webcamVideoRef.current.muted = true;
      }
      webcamVideoRef.current.srcObject = stream;
      await webcamVideoRef.current.play();
      const vw = webcamVideoRef.current.videoWidth || 1280;
      const vh = webcamVideoRef.current.videoHeight || 720;
      setAspectRatio(vw / vh);
      setIsWebcamActive(true);
    } catch (err) {
      setBannerNotice(
        `Unable to access laptop webcam: ${err instanceof Error ? err.message : 'permission denied'}.`,
      );
    }
  };

  const handleCaptureWebcamStrokes = async () => {
    if (!webcamVideoRef.current || !isWebcamActive) return;

    // Optional countdown
    if (countdownSec > 0) {
      for (let s = countdownSec; s >= 1; s--) {
        setCountdownRemaining(s);
        await new Promise((r) => setTimeout(r, 1000));
      }
      setCountdownRemaining(null);
    }

    setIsCapturingStrokes(true);
    setBannerNotice('Recording 6 seconds of pedal strokes...');

    const vid = webcamVideoRef.current;
    const W = vid.videoWidth || 1280;
    const H = vid.videoHeight || 720;
    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const offCtx = offscreen.getContext('2d')!;

    const captured: VideoFrameSnapshot[] = [];
    const totalMs = 6000;
    const intervalMs = 85; // ~12 fps
    const start = performance.now();
    let idx = 0;

    while (performance.now() - start < totalMs) {
      const tNow = performance.now();
      offCtx.save();
      if (mirrorWebcam) {
        offCtx.translate(W, 0);
        offCtx.scale(-1, 1);
      }
      offCtx.drawImage(vid, 0, 0, W, H);
      offCtx.restore();

      try {
        const detected = await detectPoseFromVideoFrame(
          vid,
          Math.round(tNow),
          sidePreference,
        );
        if (detected) {
          const lm = mirrorWebcam
            ? mirrorLandmarksX(detected.landmarks)
            : detected.landmarks;
          captured.push({
            frameIndex: idx++,
            timeSec: (tNow - start) / 1000,
            landmarks: lm,
            imageUrl: offscreen.toDataURL('image/jpeg', 0.82),
          });
        }
      } catch {
        // skip failed frame
      }

      await new Promise((r) => setTimeout(r, intervalMs));
    }

    setIsCapturingStrokes(false);
    stopWebcam();

    if (captured.length < 3) {
      setBannerNotice(
        'Not enough pose frames detected during webcam capture. Ensure full side profile is visible and retry.',
      );
      return;
    }

    const summary = analyzePedalStrokes(
      captured,
      facing,
      activeRider.goal,
      activeRider.flexibility,
      W / H,
    );
    setVideoFrames(captured);
    if (summary) {
      setStrokeSummary(summary);
      setActiveVideoFrameIdx(summary.representativeBdcFrameIndex);
      setBdcLandmarks(summary.averagedBdcLandmarks);
      setForwardLandmarks(summary.averagedForwardLandmarks);
      setPoseSlot('bdc');
      setBannerNotice(
        `Analyzed ${captured.length} frames across ${summary.detectedStrokes} pedal stroke(s). Showing averaged BDC (6 o’clock) & 3 o’clock KOPS.`,
      );
    }
  };

  const handleUploadVideoFile = async (file: File) => {
    stopWebcam();
    setIsDemoActive(false);
    setMode('video');
    setVideoSubMode('upload');
    setVideoProgress(0.01);
    setBannerNotice('Extracting frames and running MediaPipe PoseLandmarker...');

    const objectUrl = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.src = objectUrl;

    try {
      await new Promise<void>((resolve, reject) => {
        vid.onloadedmetadata = () => resolve();
        vid.onerror = () => reject(new Error('Unsupported video format'));
      });

      const duration = Math.min(12, Math.max(0.5, vid.duration || 4));
      const W = vid.videoWidth || 1280;
      const H = vid.videoHeight || 720;
      setAspectRatio(W / H);

      const sampleFps = 10;
      const totalSteps = Math.max(8, Math.min(100, Math.floor(duration * sampleFps)));
      const offscreen = document.createElement('canvas');
      offscreen.width = W;
      offscreen.height = H;
      const offCtx = offscreen.getContext('2d')!;

      const captured: VideoFrameSnapshot[] = [];
      let detectedFacing: FacingDirection = facing;

      setAiStatus('loading');
      for (let i = 0; i < totalSteps; i++) {
        const targetTime = (i / totalSteps) * duration;
        vid.currentTime = targetTime;
        await new Promise<void>((resolve) => {
          vid.onseeked = () => resolve();
        });

        offCtx.drawImage(vid, 0, 0, W, H);
        try {
          const detected = await detectPoseFromVideoFrame(
            vid,
            Math.round(targetTime * 1000) + 1,
            sidePreference,
          );
          setAiStatus('ready');
          if (detected) {
            detectedFacing = detected.inferredFacing;
            captured.push({
              frameIndex: captured.length,
              timeSec: Number(targetTime.toFixed(2)),
              landmarks: detected.landmarks,
              imageUrl: offscreen.toDataURL('image/jpeg', 0.82),
            });
          }
        } catch {
          setAiStatus('error');
        }
        setVideoProgress((i + 1) / totalSteps);
      }

      setFacing(detectedFacing);

      if (captured.length === 0) {
        setBannerNotice(
          'Could not auto-detect pose in video frames (or Pose AI failed to initialize).',
        );
        setVideoProgress(null);
        return;
      }

      const summary = analyzePedalStrokes(
        captured,
        detectedFacing,
        activeRider.goal,
        activeRider.flexibility,
        W / H,
      );
      setVideoFrames(captured);
      if (summary) {
        setStrokeSummary(summary);
        setActiveVideoFrameIdx(summary.representativeBdcFrameIndex);
        setBdcLandmarks(summary.averagedBdcLandmarks);
        setForwardLandmarks(summary.averagedForwardLandmarks);
        setPoseSlot('bdc');
        setBannerNotice(
          `Tracked ${captured.length} frames • Detected ${summary.detectedStrokes} pedal stroke(s) (6 o’clock BDC, 3 o’clock KOPS, 12 o’clock TDC).`,
        );
      }
    } catch (err) {
      setBannerNotice(
        `Video analysis failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      );
    } finally {
      setVideoProgress(null);
      URL.revokeObjectURL(objectUrl);
    }
  };

  // Manual landmark drag update
  const handleUpdateActiveLandmarks = (next: PoseLandmarks) => {
    if (mode === 'video' && videoFrames.length > 0) {
      setVideoFrames((prev) =>
        prev.map((f, idx) =>
          idx === activeVideoFrameIdx ? { ...f, landmarks: next } : f,
        ),
      );
      if (poseSlot === 'forward') setForwardLandmarks(next);
      else setBdcLandmarks(next);
      return;
    }

    if (poseSlot === 'bdc') {
      setBdcLandmarks(next);
    } else {
      setForwardLandmarks(next);
    }
  };

  // Save Session
  const handleSaveSession = () => {
    if (!bdcLandmarks || !bdcAnglesForReport || !recommendations) {
      setBannerNotice(
        'Load the Demo Sample or analyze a photo/video before saving a Fit Session.',
      );
      return;
    }
    const nextNum = persisted.sessions.length + 1;
    const newSession: FitSession = {
      id: `session-${Date.now()}`,
      label: `Fit #${nextNum} — ${
        nextNum === 1 ? 'Baseline' : 'Adjustment'
      } (${activeBike.currentSaddleHeightMm}mm)`,
      createdAt: new Date().toISOString(),
      riderId: activeRider.id,
      bikeId: activeBike.id,
      mode: isDemoActive ? 'demo' : mode,
      facing,
      imageAspectRatio: aspectRatio,
      bdcLandmarks,
      forwardLandmarks,
      calibration,
      angles: bdcAnglesForReport,
      kops: kopsResult,
      recommendations,
      snapshotDataUrl: activeCanvasImageSrc ?? undefined,
    };

    setPersisted((prev) => ({
      ...prev,
      sessions: [...prev.sessions, newSession],
    }));
    setRightTab('compare');
    setBannerNotice(`Saved "${newSession.label}" to local storage.`);
  };

  const handleApplyRecommendations = () => {
    if (!recommendations) return;
    const updatedBike: BikeSetup = {
      ...activeBike,
      currentSaddleHeightMm: recommendations.recommendedSaddleHeightMm,
      spacerStackMm: recommendations.recommendedSpacerStackMm,
      stemLengthMm: recommendations.recommendedStemLengthMm,
    };
    setPersisted((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) => (b.id === updatedBike.id ? updatedBike : b)),
    }));
    setBannerNotice(
      `Updated ${activeBike.name} measurements (${updatedBike.currentSaddleHeightMm}mm saddle, ${updatedBike.spacerStackMm}mm spacers, ${updatedBike.stemLengthMm}mm stem). Upload Fit #2 to verify!`,
    );
  };

  // Export & Import JSON
  const handleExportJson = () => {
    const json = exportStateAsJson(persisted);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rollfit-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedStateJson(String(reader.result));
        setPersisted(imported);
        setBannerNotice(
          `Imported ${imported.riders.length} rider(s), ${imported.bikes.length} bike(s), and ${imported.sessions.length} session(s).`,
        );
      } catch (err) {
        setBannerNotice(
          `Import error: ${err instanceof Error ? err.message : 'Invalid JSON'}`,
        );
      }
    };
    reader.readAsText(file);
  };

  // Rider / Bike CRUD
  const updateRider = (updated: RiderProfile) => {
    setPersisted((prev) => ({
      ...prev,
      riders: prev.riders.map((r) => (r.id === updated.id ? updated : r)),
    }));
  };

  const addRider = () => {
    const id = `rider-${Date.now()}`;
    const bikeId = `bike-${Date.now()}`;
    const newRider: RiderProfile = {
      id,
      name: `Rider ${persisted.riders.length + 1}`,
      heightCm: 175,
      inseamCm: 81,
      flexibility: 'moderate',
      goal: 'all_round',
    };
    const newBike: BikeSetup = {
      id: bikeId,
      riderId: id,
      name: 'Road Bike',
      frameStackMm: 560,
      frameReachMm: 382,
      currentSaddleHeightMm: Math.round(81 * 10 * 0.883),
      stemLengthMm: 100,
      barReachMm: 78,
      spacerStackMm: 20,
      crankLengthMm: 172.5,
    };
    setPersisted((prev) => ({
      ...prev,
      activeRiderId: id,
      activeBikeId: bikeId,
      riders: [...prev.riders, newRider],
      bikes: [...prev.bikes, newBike],
    }));
  };

  const deleteRider = (id: string) => {
    if (persisted.riders.length <= 1) return;
    const remainingRiders = persisted.riders.filter((r) => r.id !== id);
    const remainingBikes = persisted.bikes.filter((b) => b.riderId !== id);
    const nextRider = remainingRiders[0];
    const nextBike =
      remainingBikes.find((b) => b.riderId === nextRider.id) ?? remainingBikes[0];
    setPersisted((prev) => ({
      ...prev,
      activeRiderId: nextRider.id,
      activeBikeId: nextBike.id,
      riders: remainingRiders,
      bikes: remainingBikes,
    }));
  };

  const updateBike = (updated: BikeSetup) => {
    setPersisted((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) => (b.id === updated.id ? updated : b)),
    }));
  };

  const addBike = () => {
    const id = `bike-${Date.now()}`;
    const newBike: BikeSetup = {
      ...activeBike,
      id,
      riderId: activeRider.id,
      name: `${activeRider.name.split(' ')[0]} Bike ${
        persisted.bikes.filter((b) => b.riderId === activeRider.id).length + 1
      }`,
    };
    setPersisted((prev) => ({
      ...prev,
      activeBikeId: id,
      bikes: [...prev.bikes, newBike],
    }));
  };

  const deleteBike = (id: string) => {
    const riderBikes = persisted.bikes.filter((b) => b.riderId === activeRider.id);
    if (riderBikes.length <= 1) return;
    const remaining = persisted.bikes.filter((b) => b.id !== id);
    const nextBike = remaining.find((b) => b.riderId === activeRider.id)!;
    setPersisted((prev) => ({
      ...prev,
      activeBikeId: nextBike.id,
      bikes: remaining,
    }));
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#090d14] text-slate-100 lg:overflow-hidden">
      <HeaderBar
        rider={activeRider}
        bike={activeBike}
        sessionCount={persisted.sessions.length}
        isDemoActive={isDemoActive}
        aiStatus={aiStatus}
        onLoadDemo={handleLoadDemo}
        onSaveSession={handleSaveSession}
        onPrintReport={() => window.print()}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onOpenSetup={() => setRightTab('setup')}
      />

      {bannerNotice && (
        <div className="bg-cyan-950/50 border-b border-cyan-500/30 px-4 py-1.5 flex items-center justify-between text-xs text-cyan-200 shrink-0">
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-cyan-400 hover:text-cyan-200 font-semibold ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace (hidden during PDF print) */}
      <main className="print:hidden flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_460px] gap-3 p-3">
        {/* Left Pane: Capture Controls + Interactive HTML5 Canvas + Scrubber */}
        <section className="flex flex-col min-h-[480px] lg:min-h-0 gap-2.5">
          <AnalysisToolbar
            mode={mode}
            onChangeMode={(m) => {
              setMode(m);
              if (m === 'static') stopWebcam();
            }}
            videoSubMode={videoSubMode}
            onChangeVideoSubMode={(s) => {
              setVideoSubMode(s);
              if (s === 'upload') stopWebcam();
            }}
            poseSlot={poseSlot}
            onChangePoseSlot={setPoseSlot}
            hasBdcMedia={Boolean(bdcImageSrc)}
            hasForwardMedia={Boolean(forwardImageSrc)}
            showFramingGuide={showFramingGuide}
            onToggleFramingGuide={() => setShowFramingGuide((v) => !v)}
            facing={facing}
            onToggleFacing={() =>
              setFacing((f) => (f === 'right' ? 'left' : 'right'))
            }
            sidePreference={sidePreference}
            onChangeSidePreference={setSidePreference}
            calibrationMode={calibrationMode}
            onToggleCalibrationMode={() => setCalibrationMode((v) => !v)}
            calibrationPreset={calibrationPreset}
            onChangeCalibrationPreset={setCalibrationPreset}
            customCalibrationMm={customCalibrationMm}
            onChangeCustomCalibrationMm={setCustomCalibrationMm}
            crankLengthMm={activeBike.crankLengthMm}
            isWebcamActive={isWebcamActive}
            mirrorWebcam={mirrorWebcam}
            onToggleMirrorWebcam={() => setMirrorWebcam((v) => !v)}
            countdownSec={countdownSec}
            onChangeCountdownSec={setCountdownSec}
            countdownRemaining={countdownRemaining}
            isCapturingStrokes={isCapturingStrokes}
            videoProgress={videoProgress}
            onStartWebcam={handleStartWebcam}
            onStopWebcam={stopWebcam}
            onCaptureWebcamStrokes={handleCaptureWebcamStrokes}
            onUploadStaticPhoto={handleUploadStaticPhoto}
            onUploadVideoFile={handleUploadVideoFile}
            onReRunDetection={() => {
              if (activeCanvasImageSrc && !isDemoActive) {
                runImagePoseDetection(activeCanvasImageSrc, poseSlot);
              }
            }}
            canReRunDetection={
              mode === 'static' && Boolean(activeCanvasImageSrc) && !isDemoActive
            }
          />

          <div className="flex-1 min-h-0">
            <PoseCanvas
              imageSrc={activeCanvasImageSrc}
              liveVideoEl={webcamVideoRef.current}
              isWebcamLive={isWebcamActive}
              mirrorWebcam={mirrorWebcam}
              aspectRatio={aspectRatio}
              landmarks={activeCanvasLandmarks}
              facing={facing}
              poseSlot={poseSlot}
              angles={computedAngles}
              kops={kopsResult}
              calibration={calibration}
              calibrationMode={calibrationMode}
              calibrationKnownMm={calibrationKnownMm}
              calibrationLabel={calibrationLabel}
              showFramingGuide={showFramingGuide}
              onUpdateLandmarks={handleUpdateActiveLandmarks}
              onUpdateCalibration={setCalibration}
              onCalibrationComplete={() => setCalibrationMode(false)}
            />
          </div>

          {/* Video Stroke Timeline Scrubber */}
          {mode === 'video' && videoFrames.length > 0 && strokeSummary && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1019] px-3 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                <span className="text-[11px] font-semibold text-slate-300 tabular-nums shrink-0">
                  Frame {activeVideoFrameIdx + 1}/{videoFrames.length} (
                  {videoFrames[activeVideoFrameIdx]?.timeSec.toFixed(2)}s)
                </span>
                <input
                  type="range"
                  min={0}
                  max={videoFrames.length - 1}
                  value={activeVideoFrameIdx}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setActiveVideoFrameIdx(idx);
                    setBdcLandmarks(videoFrames[idx].landmarks);
                  }}
                  className="flex-1 accent-cyan-400 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const idx = strokeSummary.representativeBdcFrameIndex;
                    setActiveVideoFrameIdx(idx);
                    setPoseSlot('bdc');
                    setBdcLandmarks(strokeSummary.averagedBdcLandmarks);
                  }}
                  className="px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer"
                >
                  6:00 BDC ({strokeSummary.bdcFrameIndices.length})
                </button>
                {strokeSummary.representativeForwardFrameIndex !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = strokeSummary.representativeForwardFrameIndex!;
                      setActiveVideoFrameIdx(idx);
                      setPoseSlot('forward');
                    }}
                    className="px-2 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-semibold cursor-pointer"
                  >
                    3:00 KOPS ({strokeSummary.forwardFrameIndices.length})
                  </button>
                )}
                {strokeSummary.representativeTdcFrameIndex !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      const idx = strokeSummary.representativeTdcFrameIndex!;
                      setActiveVideoFrameIdx(idx);
                      setPoseSlot('bdc');
                    }}
                    className="px-2 py-1 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold cursor-pointer"
                  >
                    12:00 TDC ({strokeSummary.tdcFrameIndices.length})
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right Pane: Telemetry Gauges, Setup Form & Session Comparison */}
        <div className="min-h-[520px] lg:min-h-0">
          <TelemetryPanel
            activeTab={rightTab}
            onChangeTab={setRightTab}
            angles={bdcAnglesForReport}
            kops={kopsResult}
            minTdcHipDeg={strokeSummary?.minTdcHipAngleDeg ?? null}
            detectedStrokes={strokeSummary?.detectedStrokes ?? null}
            recommendations={recommendations}
            riders={persisted.riders}
            bikes={persisted.bikes}
            activeRider={activeRider}
            activeBike={activeBike}
            sessions={persisted.sessions}
            onSelectRider={(riderId) => {
              const riderBike = persisted.bikes.find((b) => b.riderId === riderId);
              setPersisted((prev) => ({
                ...prev,
                activeRiderId: riderId,
                activeBikeId: riderBike?.id ?? prev.activeBikeId,
              }));
            }}
            onUpdateRider={updateRider}
            onAddRider={addRider}
            onDeleteRider={deleteRider}
            onSelectBike={(bikeId) =>
              setPersisted((prev) => ({ ...prev, activeBikeId: bikeId }))
            }
            onUpdateBike={updateBike}
            onAddBike={addBike}
            onDeleteBike={deleteBike}
            onApplyRecommendations={handleApplyRecommendations}
            onDeleteSession={(id) =>
              setPersisted((prev) => ({
                ...prev,
                sessions: prev.sessions.filter((s) => s.id !== id),
              }))
            }
          />
        </div>
      </main>

      {/* Clean Printable / PDF Fit Card */}
      <section className="hidden print:block p-6 bg-white text-slate-900 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-300 pb-3">
          <div>
            <h1 className="text-xl font-bold">RollFit Studio — Bike Fit Report</h1>
            <p className="text-xs text-slate-600">
              {activeRider.name} • {activeBike.name} • {new Date().toLocaleDateString()}
            </p>
          </div>
          {recommendations && (
            <div className="text-right">
              <div className="text-xs uppercase text-slate-500">Fit Score</div>
              <div className="text-2xl font-extrabold">{recommendations.overallScore}/100</div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="border border-slate-300 rounded p-2">
            <strong>Rider:</strong> {activeRider.heightCm} cm / {activeRider.inseamCm} cm inseam ({activeRider.flexibility} flex, {activeRider.goal.replace('_', ' ')})
          </div>
          <div className="border border-slate-300 rounded p-2">
            <strong>Bike:</strong> Stack {activeBike.frameStackMm}mm / Reach {activeBike.frameReachMm}mm / Crank {activeBike.crankLengthMm}mm
          </div>
          <div className="border border-slate-300 rounded p-2">
            <strong>Cockpit:</strong> Saddle {activeBike.currentSaddleHeightMm}mm • Stem {activeBike.stemLengthMm}mm • Spacers {activeBike.spacerStackMm}mm
          </div>
        </div>

        {activeCanvasImageSrc && (
          <div className="border border-slate-300 rounded overflow-hidden">
            <img src={activeCanvasImageSrc} alt="Fit snapshot" className="max-h-72 mx-auto object-contain" />
          </div>
        )}

        {bdcAnglesForReport && (
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1 text-left">Joint Angle</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Measured</th>
                <th className="border border-slate-300 px-2 py-1 text-right">Target</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(bdcAnglesForReport).map((m) => (
                <tr key={m.key}>
                  <td className="border border-slate-300 px-2 py-1">{m.label}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right">{m.valueDeg}°</td>
                  <td className="border border-slate-300 px-2 py-1 text-right">{m.targetMin}°–{m.targetMax}°</td>
                  <td className="border border-slate-300 px-2 py-1 capitalize">{m.status.replace('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {recommendations && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="border border-slate-300 rounded p-3 space-y-1">
              <div className="font-bold">Saddle Height Adjustment</div>
              <div>
                {activeBike.currentSaddleHeightMm} mm → <strong>{recommendations.recommendedSaddleHeightMm} mm</strong> ({recommendations.saddleHeightDeltaMm >= 0 ? `+${recommendations.saddleHeightDeltaMm}` : recommendations.saddleHeightDeltaMm} mm)
              </div>
              <p className="text-slate-600">{recommendations.saddleRationale}</p>
            </div>
            <div className="border border-slate-300 rounded p-3 space-y-1">
              <div className="font-bold">Cockpit Adjustment</div>
              <div>
                Spacers: {activeBike.spacerStackMm} → <strong>{recommendations.recommendedSpacerStackMm} mm</strong> • Stem: {activeBike.stemLengthMm} → <strong>{recommendations.recommendedStemLengthMm} mm</strong>
              </div>
              <p className="text-slate-600">{recommendations.cockpitRationale}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default App;
