export interface Flake {
  x: number;
  y: number;
  radius: number;
  /** Base fall speed in px per frame at 60fps. */
  fall: number;
  /** Horizontal velocity (px per frame at 60fps). */
  vx: number;
  /** Vertical velocity offset added by Repulsion, decays back to 0. */
  vy: number;
  phase: number;
  opacity: number;
}

export interface Pointer {
  x: number;
  y: number;
  /** Smoothed pointer velocity in px per frame at 60fps. */
  vx: number;
  vy: number;
}

export const REPULSION_RADIUS = 90;
/** Pointer speed (px/frame) below which the cursor is treated as resting. */
export const MIN_POINTER_SPEED = 0.6;
/** How strongly the pointer drags nearby flakes along its direction. */
const DRAG = 0.035;
/** Small sideways parting so flakes flow around the cursor like water. */
const PART = 0.05;
/** Hard cap on the speed a flake can gain from the pointer. */
const MAX_PUSH_SPEED = 2.2;

/** Snow season: 1 December to 15 January (inclusive). */
export const isSnowSeason = (date: Date): boolean => {
  const month = date.getMonth(); // 0-based
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 15);
};

/** The year a Snow season started in (January belongs to the previous year's season). */
export const snowSeasonYear = (date: Date): number =>
  date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear();

/** Flake count scales with viewport area, within sane bounds. */
export const flakeCountFor = (width: number, height: number): number =>
  Math.max(40, Math.min(220, Math.round((width * height) / 9000)));

export const createFlake = (
  width: number,
  height: number,
  random: () => number = Math.random,
  startAtTop = false
): Flake => {
  // Small specks, like LeetCode's snow (about 1-3px across).
  const radius = 0.5 + random() * 0.9;
  return {
    x: random() * width,
    y: startAtTop ? -radius * 2 : random() * height,
    radius,
    fall: 0.3 + radius * 0.35,
    vx: 0,
    vy: 0,
    phase: random() * Math.PI * 2,
    opacity: 0.35 + random() * 0.55,
  };
};

/**
 * Advance a Flake by one frame. `step` is the frame-time ratio (1 = 60fps).
 * Mutates and returns the flake. Flakes leaving the bottom respawn at the top.
 */
export const stepFlake = (
  flake: Flake,
  step: number,
  time: number,
  width: number,
  height: number,
  pointer: Pointer | null,
  random: () => number = Math.random
): Flake => {
  if (pointer) {
    const speed = Math.hypot(pointer.vx, pointer.vy);
    const dx = flake.x - pointer.x;
    const dy = flake.y - pointer.y;
    const dist = Math.hypot(dx, dy);
    if (speed > MIN_POINTER_SPEED && dist < REPULSION_RADIUS && dist > 0.001) {
      const falloff = 1 - dist / REPULSION_RADIUS;
      const influence = falloff * falloff * step;
      // Drag along the direction the cursor is travelling...
      flake.vx += pointer.vx * DRAG * influence;
      flake.vy += pointer.vy * DRAG * influence;
      // ...plus a slight parting away from the cursor.
      const part = Math.min(speed, 12) * PART * influence;
      flake.vx += (dx / dist) * part;
      flake.vy += (dy / dist) * part;

      const pushed = Math.hypot(flake.vx, flake.vy);
      if (pushed > MAX_PUSH_SPEED) {
        flake.vx *= MAX_PUSH_SPEED / pushed;
        flake.vy *= MAX_PUSH_SPEED / pushed;
      }
    }
  }

  // Damp the pushed velocity so flakes drift back to their normal fall.
  const damping = Math.pow(0.92, step);
  flake.vx *= damping;
  flake.vy *= damping;

  const sway = Math.sin(time / 1400 + flake.phase) * 0.25;
  flake.x += (sway + flake.vx) * step;
  flake.y += (flake.fall + flake.vy) * step;

  if (flake.x < -10) flake.x = width + 10;
  else if (flake.x > width + 10) flake.x = -10;

  if (flake.y > height + 10) {
    const fresh = createFlake(width, height, random, true);
    flake.x = fresh.x;
    flake.y = fresh.y;
    flake.vx = 0;
    flake.vy = 0;
  } else if (flake.y < -50) {
    flake.y = -50; // Don't let Repulsion fling flakes far off-screen.
  }

  return flake;
};
