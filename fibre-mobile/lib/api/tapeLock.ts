// ── Live lock rule ────────────────────────────────────────────────────────
//
// The viewfinder polls one full server read per frame, and a Qwen frame costs
// seconds and a model call. Three frames that agree are a lock: the number
// stops changing and the poller stops asking. The rule lives here rather than
// inside the screen so it can be tested without a camera: the screen only
// keeps the streak in a ref and acts on the lock.

/** Frames that must agree in a row before the reading locks. */
export const LOCK_FRAMES = 3;
/** Widest spread, in millimetres, those frames may have. */
export const LOCK_TOLERANCE_MM = 15;

export interface LockedReading {
  /** The newest frame in the agreeing run. */
  mm: number;
  frames: number;
}

export interface LockStep {
  /** The readings still counted, oldest first (at most LOCK_FRAMES). */
  streak: number[];
  /** Set on the frame that completes a run; null on every other frame. */
  lock: LockedReading | null;
}

/**
 * One frame of the lock rule.
 *
 * `mm` is a usable reading, or null for a frame the reader refused. A refusal
 * clears the run, so the three frames that lock are three in a row; a jump
 * keeps the streak but cannot lock until the last three agree again.
 */
export function nextLock(streak: number[], mm: number | null): LockStep {
  if (mm === null || !Number.isFinite(mm)) return { streak: [], lock: null };
  const next = [...streak, mm].slice(-LOCK_FRAMES);
  if (next.length < LOCK_FRAMES) return { streak: next, lock: null };
  const spread = Math.max(...next) - Math.min(...next);
  if (spread > LOCK_TOLERANCE_MM) return { streak: next, lock: null };
  return { streak: next, lock: { mm, frames: next.length } };
}
