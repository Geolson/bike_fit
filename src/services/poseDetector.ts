import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { FacingDirection, PoseLandmarks } from '../types/fit';
import { extractSideLandmarks } from '../engine/poseMapper';

const WASM_BASE_PATH = '/mediapipe/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let imageLandmarkerPromise: Promise<PoseLandmarker> | null = null;
let videoLandmarkerPromise: Promise<PoseLandmarker> | null = null;

async function createLandmarker(runningMode: 'IMAGE' | 'VIDEO'): Promise<PoseLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(WASM_BASE_PATH);
  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
      runningMode,
      numPoses: 1,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });
  } catch {
    // Fallback to CPU delegate if WebGL is unavailable
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'CPU',
      },
      runningMode,
      numPoses: 1,
      minPoseDetectionConfidence: 0.45,
      minPosePresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    });
  }
}

export async function getImagePoseLandmarker(): Promise<PoseLandmarker> {
  if (!imageLandmarkerPromise) {
    imageLandmarkerPromise = createLandmarker('IMAGE').catch((err) => {
      imageLandmarkerPromise = null;
      throw err;
    });
  }
  return imageLandmarkerPromise;
}

export async function getVideoPoseLandmarker(): Promise<PoseLandmarker> {
  if (!videoLandmarkerPromise) {
    videoLandmarkerPromise = createLandmarker('VIDEO').catch((err) => {
      videoLandmarkerPromise = null;
      throw err;
    });
  }
  return videoLandmarkerPromise;
}

export interface PoseDetectionOutput {
  landmarks: PoseLandmarks;
  cameraSide: 'left' | 'right';
  inferredFacing: FacingDirection;
}

export async function detectPoseFromImage(
  image: HTMLImageElement | HTMLCanvasElement,
  sidePreference: 'auto' | 'left' | 'right' = 'auto',
): Promise<PoseDetectionOutput | null> {
  const landmarker = await getImagePoseLandmarker();
  const result = landmarker.detect(image);
  if (!result.landmarks || result.landmarks.length === 0) return null;
  return extractSideLandmarks(result.landmarks[0], sidePreference);
}

export async function detectPoseFromVideoFrame(
  video: HTMLVideoElement,
  timestampMs: number,
  sidePreference: 'auto' | 'left' | 'right' = 'auto',
): Promise<PoseDetectionOutput | null> {
  const landmarker = await getVideoPoseLandmarker();
  const result = landmarker.detectForVideo(video, timestampMs);
  if (!result.landmarks || result.landmarks.length === 0) return null;
  return extractSideLandmarks(result.landmarks[0], sidePreference);
}
