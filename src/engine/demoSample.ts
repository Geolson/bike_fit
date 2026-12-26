import type {
  CalibrationLine,
  FacingDirection,
  PoseLandmarks,
} from '../types/fit';

export interface DemoSampleData {
  aspectRatio: number;
  facing: FacingDirection;
  bdcLandmarks: PoseLandmarks;
  forwardLandmarks: PoseLandmarks;
  calibration: CalibrationLine;
}

/**
 * Generates an accurate SVG data URL depicting a road cyclist silhouette on a bike
 * at either 6 o'clock (BDC) or 3 o'clock (horizontal forward) so the "Load Demo Sample"
 * button renders a realistic, verifiable visual scene on the HTML5 canvas.
 */
export function buildDemoCyclistSvgDataUrl(
  pose: 'bdc' | 'forward',
): string {
  const width = 1280;
  const height = 720;
  const sample = getDemoSampleData();
  const lm = pose === 'bdc' ? sample.bdcLandmarks : sample.forwardLandmarks;

  const px = (p: { x: number; y: number }) => ({
    x: Math.round(p.x * width),
    y: Math.round(p.y * height),
  });

  const sh = px(lm.shoulder);
  const el = px(lm.elbow);
  const wr = px(lm.wrist);
  const hip = px(lm.hip);
  const kn = px(lm.knee);
  const an = px(lm.ankle);
  const toe = px(lm.toe);

  // Bike geometry anchored around the demo rider's bottom bracket and wheels
  const bb = { x: 640, y: 515 };
  const rearAxle = { x: 355, y: 505 };
  const frontAxle = { x: 935, y: 505 };
  const wheelR = 148; // 622mm rim ~ 296px diameter => ~0.476 px/mm
  const seatCluster = { x: 515, y: 315 };
  const saddleTop = { x: 485, y: 270 };
  const headTop = { x: 805, y: 278 };
  const headBot = { x: 825, y: 338 };
  const stemEnd = { x: 858, y: 266 };

  const pedal =
    pose === 'bdc'
      ? { x: Math.round(an.x + (toe.x - an.x) * 0.65), y: Math.round(an.y + (toe.y - an.y) * 0.65) }
      : { x: Math.round(an.x + (toe.x - an.x) * 0.65), y: Math.round(an.y + (toe.y - an.y) * 0.65) };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0b111c"/>
        <stop offset="100%" stop-color="#111927"/>
      </linearGradient>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" stroke-width="1" opacity="0.45"/>
      </pattern>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#bg)"/>
    <rect width="${width}" height="${height}" fill="url(#grid)"/>

    <!-- Floor & trainer mat -->
    <rect x="140" y="654" width="1000" height="10" rx="5" fill="#1e293b"/>
    <line x1="80" y1="658" x2="1200" y2="658" stroke="#334155" stroke-width="2"/>

    <!-- Rear trainer stand -->
    <path d="M ${rearAxle.x - 45} 654 L ${rearAxle.x} ${rearAxle.y} L ${rearAxle.x + 52} 654" fill="none" stroke="#475569" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>

    <!-- Wheels (700c / 622mm rim) -->
    <g stroke="#38bdf8" stroke-opacity="0.22" fill="none">
      <circle cx="${rearAxle.x}" cy="${rearAxle.y}" r="${wheelR + 12}" stroke="#1e293b" stroke-width="14"/>
      <circle cx="${rearAxle.x}" cy="${rearAxle.y}" r="${wheelR}" stroke="#475569" stroke-width="6"/>
      <circle cx="${frontAxle.x}" cy="${frontAxle.y}" r="${wheelR + 12}" stroke="#1e293b" stroke-width="14"/>
      <circle cx="${frontAxle.x}" cy="${frontAxle.y}" r="${wheelR}" stroke="#475569" stroke-width="6"/>
    </g>
    <circle cx="${rearAxle.x}" cy="${rearAxle.y}" r="8" fill="#64748b"/>
    <circle cx="${frontAxle.x}" cy="${frontAxle.y}" r="8" fill="#64748b"/>

    <!-- Bike Frame -->
    <g stroke="#64748b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <line x1="${rearAxle.x}" y1="${rearAxle.y}" x2="${bb.x}" y2="${bb.y}"/>
      <line x1="${rearAxle.x}" y1="${rearAxle.y}" x2="${seatCluster.x}" y2="${seatCluster.y}"/>
      <line x1="${bb.x}" y1="${bb.y}" x2="${seatCluster.x}" y2="${seatCluster.y}"/>
      <line x1="${seatCluster.x}" y1="${seatCluster.y}" x2="${headTop.x}" y2="${headTop.y}"/>
      <line x1="${bb.x}" y1="${bb.y}" x2="${headBot.x}" y2="${headBot.y}"/>
      <line x1="${headTop.x}" y1="${headTop.y}" x2="${headBot.x}" y2="${headBot.y}"/>
      <line x1="${headBot.x}" y1="${headBot.y}" x2="${frontAxle.x}" y2="${frontAxle.y}"/>
    </g>

    <!-- Seatpost & Saddle -->
    <line x1="${seatCluster.x}" y1="${seatCluster.y}" x2="${saddleTop.x + 8}" y2="${saddleTop.y + 8}" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${saddleTop.x - 42} ${saddleTop.y + 4} Q ${saddleTop.x} ${saddleTop.y - 6} ${saddleTop.x + 56} ${saddleTop.y + 4}" stroke="#cbd5e1" stroke-width="10" stroke-linecap="round" fill="none"/>

    <!-- Stem & Drop Handlebar -->
    <line x1="${headTop.x}" y1="${headTop.y}" x2="${stemEnd.x}" y2="${stemEnd.y}" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${stemEnd.x} ${stemEnd.y} L ${stemEnd.x + 32} ${stemEnd.y + 4} Q ${stemEnd.x + 56} ${stemEnd.y + 20} ${stemEnd.x + 36} ${stemEnd.y + 48} L ${stemEnd.x + 8} ${stemEnd.y + 52}" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round" fill="none"/>

    <!-- Crank & Chainring -->
    <circle cx="${bb.x}" cy="${bb.y}" r="34" fill="none" stroke="#475569" stroke-width="4"/>
    <line x1="${bb.x}" y1="${bb.y}" x2="${pedal.x}" y2="${pedal.y}" stroke="#94a3b8" stroke-width="7" stroke-linecap="round"/>
    <circle cx="${bb.x}" cy="${bb.y}" r="8" fill="#cbd5e1"/>

    <!-- Cyclist Silhouette (back-layer subtle fill) -->
    <g stroke="#334155" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.82">
      <!-- Torso -->
      <line x1="${hip.x}" y1="${hip.y}" x2="${sh.x}" y2="${sh.y}" stroke="#273449" stroke-width="46"/>
      <!-- Thigh & Shin -->
      <line x1="${hip.x}" y1="${hip.y}" x2="${kn.x}" y2="${kn.y}" stroke="#1e293b" stroke-width="34"/>
      <line x1="${kn.x}" y1="${kn.y}" x2="${an.x}" y2="${an.y}" stroke="#334155" stroke-width="22"/>
      <!-- Shoe -->
      <path d="M ${an.x - 10} ${an.y - 8} L ${toe.x + 8} ${toe.y + 4} L ${an.x + 8} ${an.y + 12} Z" fill="#1e293b" stroke="#475569" stroke-width="3"/>
      <!-- Arm -->
      <line x1="${sh.x}" y1="${sh.y}" x2="${el.x}" y2="${el.y}" stroke="#334155" stroke-width="20"/>
      <line x1="${el.x}" y1="${el.y}" x2="${wr.x}" y2="${wr.y}" stroke="#475569" stroke-width="16"/>
    </g>

    <!-- Helmet & Head -->
    <circle cx="${sh.x + 42}" cy="${sh.y - 44}" r="26" fill="#1e293b" stroke="#475569" stroke-width="3"/>
    <path d="M ${sh.x + 12} ${sh.y - 50} Q ${sh.x + 45} ${sh.y - 82} ${sh.x + 76} ${sh.y - 48} Z" fill="#0ea5e9" opacity="0.75"/>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Provides realistic pre-calibrated demo sample coordinates for instant testing
 * without requiring a webcam or photo upload.
 * Represents a rider with slightly low saddle (~137 deg knee extension) and slightly upright torso (~50 deg)
 * on an All-Round setup so actionable mm recommendations appear immediately!
 */
export function getDemoSampleData(): DemoSampleData {
  // 1280x720 aspect ratio = 16/9
  // Front wheel center at (935, 505), radius 148 px => rim diameter 296 px = 622 mm
  return {
    aspectRatio: 16 / 9,
    facing: 'right',
    bdcLandmarks: {
      hip: { x: 0.388, y: 0.358 },
      shoulder: { x: 0.562, y: 0.214 },
      elbow: { x: 0.625, y: 0.335 },
      wrist: { x: 0.695, y: 0.368 },
      knee: { x: 0.492, y: 0.578 },
      ankle: { x: 0.496, y: 0.818 },
      toe: { x: 0.542, y: 0.842 },
    },
    forwardLandmarks: {
      hip: { x: 0.388, y: 0.358 },
      shoulder: { x: 0.562, y: 0.214 },
      elbow: { x: 0.625, y: 0.335 },
      wrist: { x: 0.695, y: 0.368 },
      knee: { x: 0.592, y: 0.496 },
      ankle: { x: 0.556, y: 0.712 },
      toe: { x: 0.608, y: 0.728 },
    },
    calibration: {
      start: { x: 935 / 1280, y: (505 - 148) / 720 },
      end: { x: 935 / 1280, y: (505 + 148) / 720 },
      knownMm: 622,
      label: '700c Rim (622 mm)',
    },
  };
}
