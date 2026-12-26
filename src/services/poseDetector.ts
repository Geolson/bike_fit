import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { FacingDirection, PoseLandmarks } from '../types/fit';
import { extractSideLandmarks } from '../engine/poseMapper';

const BASE_URL = import.meta.env.BASE_URL || './';
const WASM_BASE_PATH = `${BASE_URL}mediapipe/wasm`;
const MODEL_LOCAL_PATH = `${BASE_URL}mediapipe/models/pose_landmarker_lite.task`;
const AI_CACHE_NAME = 'rollfit-local-ai-cache-v1';

let imageLandmarkerPromise: Promise<PoseLandmarker> | null = null;
let videoLandmarkerPromise: Promise<PoseLandmarker> | null = null;
let modelBufferPromise: Promise<Uint8Array> | null = null;

/**
 * Loads the MediaPipe pose model locally from the browser Cache API first,
 * falling back to a same-origin fetch and caching the binary locally so it
 * never needs to be downloaded again and never contacts third-party servers.
 */
async function loadCachedModelBytes(): Promise<Uint8Array> {
  if ('caches' in window) {
    try {
      const cache = await caches.open(AI_CACHE_NAME);
      const cached = await cache.match(MODEL_LOCAL_PATH);
      if (cached && cached.ok) {
        return new Uint8Array(await cached.arrayBuffer());
      }
      const res = await fetch(MODEL_LOCAL_PATH, { cache: 'force-cache' });
      if (!res.ok) {
        throw new Error(`Failed to fetch local pose model (${res.status})`);
      }
      await cache.put(MODEL_LOCAL_PATH, res.clone());
      return new Uint8Array(await res.arrayBuffer());
    } catch {
      // Fall through to direct same-origin fetch if Cache API is restricted
    }
  }

  const res = await fetch(MODEL_LOCAL_PATH);
  if (!res.ok) {
    throw new Error(`Failed to fetch local pose model (${res.status})`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function getModelBytes(): Promise<Uint8Array> {
  if (!modelBufferPromise) {
    modelBufferPromise = loadCachedModelBytes().catch((err) => {
      modelBufferPromise = null;
      throw err;
    });
  }
  return modelBufferPromise;
}

async function createLandmarker(runningMode: 'IMAGE' | 'VIDEO'): Promise<PoseLandmarker> {
  const [vision, modelBytes] = await Promise.all([
    FilesetResolver.forVisionTasks(WASM_BASE_PATH),
    getModelBytes(),
  ]);

  // Pass a copy because MediaPipe may transfer/detach the buffer inside WASM
  const bufferCopy = modelBytes.slice();

  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetBuffer: bufferCopy,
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
        modelAssetBuffer: modelBytes.slice(),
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

export async function detectRawLandmarksFromImage(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<{ x: number; y: number; z?: number; visibility?: number }[] | null> {
  const landmarker = await getImagePoseLandmarker();
  const result = landmarker.detect(image);
  if (!result.landmarks || result.landmarks.length === 0) return null;
  return result.landmarks[0];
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
