import React from 'react';
import {
  Camera,
  Eye,
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  RefreshCw,
  Ruler,
  ScanLine,
  StopCircle,
  Timer,
  Upload,
  Video,
} from 'lucide-react';
import type { FacingDirection } from '../types/fit';

export type AnalysisMode = 'static' | 'video';
export type VideoSubMode = 'webcam' | 'upload';

interface AnalysisToolbarProps {
  mode: AnalysisMode;
  onChangeMode: (m: AnalysisMode) => void;
  videoSubMode: VideoSubMode;
  onChangeVideoSubMode: (s: VideoSubMode) => void;
  poseSlot: 'bdc' | 'forward';
  onChangePoseSlot: (slot: 'bdc' | 'forward') => void;
  hasBdcMedia: boolean;
  hasForwardMedia: boolean;
  showFramingGuide: boolean;
  onToggleFramingGuide: () => void;
  facing: FacingDirection;
  onToggleFacing: () => void;
  sidePreference: 'auto' | 'left' | 'right';
  onChangeSidePreference: (s: 'auto' | 'left' | 'right') => void;
  calibrationMode: boolean;
  onToggleCalibrationMode: () => void;
  calibrationPreset: 'rim700c' | 'crank' | 'custom';
  onChangeCalibrationPreset: (p: 'rim700c' | 'crank' | 'custom') => void;
  customCalibrationMm: number;
  onChangeCustomCalibrationMm: (mm: number) => void;
  crankLengthMm: number;
  isWebcamActive: boolean;
  mirrorWebcam: boolean;
  onToggleMirrorWebcam: () => void;
  countdownSec: number;
  onChangeCountdownSec: (sec: number) => void;
  countdownRemaining: number | null;
  isCapturingStrokes: boolean;
  videoProgress: number | null;
  onStartWebcam: () => void;
  onStopWebcam: () => void;
  onCaptureWebcamStrokes: () => void;
  onUploadStaticPhoto: (slot: 'bdc' | 'forward', file: File) => void;
  onUploadVideoFile: (file: File) => void;
  onReRunDetection: () => void;
  canReRunDetection: boolean;
}

export const AnalysisToolbar: React.FC<AnalysisToolbarProps> = ({
  mode,
  onChangeMode,
  videoSubMode,
  onChangeVideoSubMode,
  poseSlot,
  onChangePoseSlot,
  hasBdcMedia,
  hasForwardMedia,
  showFramingGuide,
  onToggleFramingGuide,
  facing,
  onToggleFacing,
  sidePreference,
  onChangeSidePreference,
  calibrationMode,
  onToggleCalibrationMode,
  calibrationPreset,
  onChangeCalibrationPreset,
  customCalibrationMm,
  onChangeCustomCalibrationMm,
  crankLengthMm,
  isWebcamActive,
  mirrorWebcam,
  onToggleMirrorWebcam,
  countdownSec,
  onChangeCountdownSec,
  countdownRemaining,
  isCapturingStrokes,
  videoProgress,
  onStartWebcam,
  onStopWebcam,
  onCaptureWebcamStrokes,
  onUploadStaticPhoto,
  onUploadVideoFile,
  onReRunDetection,
  canReRunDetection,
}) => {
  const bdcInputRef = React.useRef<HTMLInputElement>(null);
  const fwdInputRef = React.useRef<HTMLInputElement>(null);
  const videoInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2 shrink-0">
      {/* Primary Mode & Media Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-[#0b1019] px-3 py-2">
        {/* Dual Mode Switcher */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => onChangeMode('static')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'static'
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Static Photo (No Trainer)</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('video')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'video'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Dynamic Video (Trainer)</span>
          </button>
        </div>

        {/* Mode-specific Actions */}
        {mode === 'static' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => onChangePoseSlot('bdc')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  poseSlot === 'bdc'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                1. 6 o’clock (BDC){hasBdcMedia ? ' ✓' : ''}
              </button>
              <button
                type="button"
                onClick={() => onChangePoseSlot('forward')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  poseSlot === 'forward'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                2. 3 o’clock (KOPS){hasForwardMedia ? ' ✓' : ''}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                poseSlot === 'bdc'
                  ? bdcInputRef.current?.click()
                  : fwdInputRef.current?.click()
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                Upload {poseSlot === 'bdc' ? '6 o’clock Photo' : '3 o’clock Photo'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleFramingGuide}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                showFramingGuide
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Toggle laptop camera height & framing guide overlay"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Framing Guide</span>
            </button>

            <input
              ref={bdcInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadStaticPhoto('bdc', file);
                e.target.value = '';
              }}
            />
            <input
              ref={fwdInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadStaticPhoto('forward', file);
                e.target.value = '';
              }}
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => onChangeVideoSubMode('webcam')}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  videoSubMode === 'webcam'
                    ? 'bg-slate-800 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Camera className="w-3 h-3" />
                <span>Webcam</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeVideoSubMode('upload')}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  videoSubMode === 'upload'
                    ? 'bg-slate-800 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Film className="w-3 h-3" />
                <span>Video File</span>
              </button>
            </div>

            {videoSubMode === 'webcam' ? (
              <>
                <button
                  type="button"
                  onClick={onToggleMirrorWebcam}
                  className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    mirrorWebcam
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                  title="Mirror webcam horizontally"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>Mirror</span>
                </button>

                <label className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={countdownSec}
                    onChange={(e) => onChangeCountdownSec(Number(e.target.value))}
                    className="bg-transparent focus:outline-none text-xs"
                  >
                    <option value={0} className="bg-slate-900">0s delay</option>
                    <option value={3} className="bg-slate-900">3s timer</option>
                    <option value={5} className="bg-slate-900">5s timer</option>
                    <option value={10} className="bg-slate-900">10s timer</option>
                  </select>
                </label>

                {!isWebcamActive ? (
                  <button
                    type="button"
                    onClick={onStartWebcam}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Start Webcam</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isCapturingStrokes || countdownRemaining !== null}
                      onClick={onCaptureWebcamStrokes}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      <span>
                        {countdownRemaining !== null
                          ? `Starting in ${countdownRemaining}s...`
                          : isCapturingStrokes
                            ? 'Recording 6s...'
                            : 'Analyze 6s Pedal Strokes'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onStopWebcam}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold cursor-pointer"
                    >
                      <StopCircle className="w-3.5 h-3.5" />
                      <span>Stop</span>
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={videoProgress !== null}
                  onClick={() => videoInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {videoProgress !== null
                      ? `Tracking (${Math.round(videoProgress * 100)}%)`
                      : 'Upload .mp4 / .mov / .webm'}
                  </span>
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadVideoFile(file);
                    e.target.value = '';
                  }}
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Secondary Calibration & Orientation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-[#0a0f18] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleFacing}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 cursor-pointer"
            title="Toggle which direction the cyclist faces in the image"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              {facing === 'right' ? 'Facing Right →' : '← Facing Left'}
            </span>
          </button>

          <label className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-md px-2 py-1 text-slate-300">
            <span className="text-slate-400">Side:</span>
            <select
              value={sidePreference}
              onChange={(e) =>
                onChangeSidePreference(e.target.value as 'auto' | 'left' | 'right')
              }
              className="bg-transparent focus:outline-none text-slate-100"
            >
              <option value="auto" className="bg-slate-900">Auto</option>
              <option value="right" className="bg-slate-900">Right</option>
              <option value="left" className="bg-slate-900">Left</option>
            </select>
          </label>

          {canReRunDetection && (
            <button
              type="button"
              onClick={onReRunDetection}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white cursor-pointer"
              title="Re-run MediaPipe PoseLandmarker on the active image"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Re-detect AI Pose</span>
            </button>
          )}
        </div>

        {/* Scale Calibration Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleCalibrationMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer ${
              calibrationMode
                ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700/80 text-cyan-300'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{calibrationMode ? 'Draw Line on Canvas...' : 'Calibrate Scale'}</span>
          </button>

          <select
            value={calibrationPreset}
            onChange={(e) =>
              onChangeCalibrationPreset(
                e.target.value as 'rim700c' | 'crank' | 'custom',
              )
            }
            className="bg-slate-900 border border-slate-700/80 rounded-md px-2 py-1 text-slate-200 focus:outline-none"
          >
            <option value="rim700c">700c Rim (622 mm)</option>
            <option value="crank">Crank Arm ({crankLengthMm} mm)</option>
            <option value="custom">Custom (mm)</option>
          </select>

          {calibrationPreset === 'custom' && (
            <input
              type="number"
              min={50}
              max={2000}
              value={customCalibrationMm}
              onChange={(e) =>
                onChangeCustomCalibrationMm(Number(e.target.value) || 500)
              }
              className="w-16 bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-slate-100 tabular-nums"
            />
          )}
        </div>
      </div>
    </div>
  );
};
