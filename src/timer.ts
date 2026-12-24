export const DEFAULT_TURN_SECONDS = 120;
export const MIN_TURN_SECONDS = 60;
export const MAX_TURN_SECONDS = 180;
export const TURN_SECONDS_STEP = 10;
export type TurnTimerState = { durationSeconds: number; deadline: number | null; acknowledged: boolean; pausedRemainingMs?: number };

export function validTurnDuration(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_TURN_SECONDS && value <= MAX_TURN_SECONDS && value % TURN_SECONDS_STEP === 0;
}

export function normalizeTurnDuration(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TURN_SECONDS;
  return Math.max(MIN_TURN_SECONDS, Math.min(MAX_TURN_SECONDS, Math.round(value / TURN_SECONDS_STEP) * TURN_SECONDS_STEP));
}

export function startTurnTimer(timer: TurnTimerState | undefined, now = Date.now()): TurnTimerState | undefined {
  return timer ? { ...timer, deadline: now + timer.durationSeconds * 1000, acknowledged: false, pausedRemainingMs: undefined } : undefined;
}

export function remainingTurnSeconds(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
