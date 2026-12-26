import type {
  AppPersistedState,
  BikeSetup,
  FitSession,
  RiderProfile,
} from '../types/fit';

const STORAGE_KEY = 'rollfit_studio_state_v1';

export function createDefaultState(): AppPersistedState {
  const riderId = 'rider-default-1';
  const bikeId = 'bike-default-1';

  const defaultRider: RiderProfile = {
    id: riderId,
    name: 'Alex Mercer',
    heightCm: 178,
    inseamCm: 83.5,
    flexibility: 'moderate',
    goal: 'all_round',
  };

  const defaultBike: BikeSetup = {
    id: bikeId,
    riderId,
    name: 'Endurance Road 56cm',
    frameStackMm: 575,
    frameReachMm: 386,
    currentSaddleHeightMm: 726,
    stemLengthMm: 110,
    barReachMm: 78,
    spacerStackMm: 20,
    crankLengthMm: 172.5,
  };

  return {
    version: 1,
    activeRiderId: riderId,
    activeBikeId: bikeId,
    riders: [defaultRider],
    bikes: [defaultBike],
    sessions: [],
  };
}

export function loadPersistedState(): AppPersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
    if (
      !parsed ||
      !Array.isArray(parsed.riders) ||
      parsed.riders.length === 0 ||
      !Array.isArray(parsed.bikes) ||
      parsed.bikes.length === 0
    ) {
      return createDefaultState();
    }

    return {
      version: 1,
      activeRiderId: parsed.activeRiderId ?? parsed.riders[0].id,
      activeBikeId: parsed.activeBikeId ?? parsed.bikes[0].id,
      riders: parsed.riders,
      bikes: parsed.bikes,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return createDefaultState();
  }
}

export function savePersistedState(state: AppPersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues silently
  }
}

export function exportStateAsJson(state: AppPersistedState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedStateJson(jsonText: string): AppPersistedState {
  const parsed = JSON.parse(jsonText) as Partial<AppPersistedState>;
  if (
    !parsed ||
    !Array.isArray(parsed.riders) ||
    parsed.riders.length === 0 ||
    !Array.isArray(parsed.bikes) ||
    parsed.bikes.length === 0
  ) {
    throw new Error('Invalid RollFit JSON: missing riders or bikes array.');
  }

  return {
    version: 1,
    activeRiderId: parsed.activeRiderId ?? parsed.riders[0].id,
    activeBikeId: parsed.activeBikeId ?? parsed.bikes[0].id,
    riders: parsed.riders,
    bikes: parsed.bikes,
    sessions: Array.isArray(parsed.sessions) ? (parsed.sessions as FitSession[]) : [],
  };
}
