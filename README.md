# RollFit Studio

A laptop-first, 100% client-side web application for AI-assisted home bike fitting. Works **with** an indoor trainer (live webcam or uploaded video) and **without** a trainer (static side-profile photos taken while leaning against a wall).

> Note: This repository also includes a standalone **[FIT → CSV Converter](./fit-to-csv/README.md)** app inside the `fit-to-csv/` folder.

## Features

- **100% Browser-Based Pose Detection:** Uses `@mediapipe/tasks-vision` (`PoseLandmarker`) with local WebAssembly binaries under `public/mediapipe/wasm/` (zero backend uploads). Falls back to editable template landmarks if the model cannot load offline.
- **Rider & Existing Bike Setup:** Manage multiple rider profiles and bikes (inseam, height, flexibility, riding goal, stack, reach, saddle height, stem, spacers, crank length) with automatic **LeMond baseline (`inseam × 0.883`)** saddle height estimation.
- **Dual Analysis Modes:**
  - **Static Photo Mode (No Trainer):** Upload a **6 o'clock (BDC)** photo (required) and an optional **3 o'clock (Forward)** photo for KOPS evaluation, with a toggleable laptop **Framing Guide** overlay.
  - **Dynamic Video Mode (Trainer):** Live webcam capture (with countdown timer and mirror toggle) or uploaded video (`.mp4`, `.mov`, `.webm`). Automatically detects BDC (6 o'clock), TDC (12 o'clock), and 3 o'clock forward peaks and averages joint angles across detected pedal strokes.
- **Interactive Canvas & Calibration:**
  - Color-coded skeleton and angle arcs (`green` optimal, `amber` borderline, `red` out of range) for **Knee Extension**, **Hip Angle**, **Torso Angle**, **Shoulder Angle**, **Elbow Bend**, and **KOPS**.
  - Drag any joint landmark (`shoulder`, `elbow`, `wrist`, `hip`, `knee`, `ankle`, `toe`) to refine placement in real time.
  - **Scale Calibration Tool** (`700c Rim = 622 mm`, crank arm, or custom mm) to convert pixel offsets to millimeters.
- **Actionable Recommendations & Persistence:** Millimeter deltas for saddle height, stem spacers, and stem length, before/after session comparison (`Fit #1` vs `Fit #2`), and `localStorage` persistence with JSON export/import.
- **Demo Sample:** Click **Load Demo Sample** in the top bar to test every angle, gauge, and recommendation immediately without a camera or photo.

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended; tested with v26 LTS)

### Install & Run

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (typically `http://localhost:5173/`).

> **Windows PowerShell tip:** If `npm` script execution is blocked, run `npm.cmd run dev` instead of `npm run dev`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Vite dev server |
| `npm test` | Run Vitest unit tests (`biomechanics`, `videoStrokeAnalyzer`) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v3 + Lucide Icons
- `@mediapipe/tasks-vision` (WASM/WebGL)
- Vitest

## Notes

- `public/mediapipe/wasm/` contains local MediaPipe WASM files (~32 MB total across 3 `.wasm` files, each ~10–11 MB — within GitHub's 100 MB per-file limit).
- The `pose_landmarker_lite.task` model file is fetched from Google Cloud Storage at runtime on first AI pose detection; when offline, manual landmark placement remains available.
- `package.json` uses `@rollup/wasm-node` via `overrides` so Vite and Vitest run cleanly on Windows systems where unsigned native `.node` binaries are restricted by Application Control policies.

## Project Structure

```text
├── public/mediapipe/wasm/   # Local MediaPipe WASM runtime files
├── src/
│   ├── components/          # Header, setup form, toolbar, canvas, telemetry panel
│   ├── engine/              # Biomechanics math, demo sample, storage, stroke analyzer
│   ├── services/            # MediaPipe PoseLandmarker wrapper
│   └── types/               # Shared TypeScript interfaces
├── fit-to-csv/              # Standalone FIT → CSV converter web app
└── package.json
```
