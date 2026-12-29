import type { RayCircleHit } from './types';

/**
 * Exact ray-vs-circle intersection.
 * Ray starts at (ox, oy) and travels in unit direction (dx, dy) for distance t >= 0.
 * Returns closest non-negative intersection point on the circle if hit.
 */
export function rayCircleIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  radius: number
): RayCircleHit {
  const fx = ox - cx;
  const fy = oy - cy;

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;

  // If ray origin is already inside the circle
  if (c <= 0) {
    return { hit: true, distance: 0, x: ox, y: oy };
  }

  const discriminant = b * b - 4 * c;
  if (discriminant < 0) {
    return { hit: false, distance: Infinity, x: 0, y: 0 };
  }

  const sqrtD = Math.sqrt(discriminant);
  const t1 = (-b - sqrtD) / 2;
  const t2 = (-b + sqrtD) / 2;

  const t = t1 >= 0 ? t1 : t2 >= 0 ? t2 : -1;
  if (t < 0) {
    return { hit: false, distance: Infinity, x: 0, y: 0 };
  }

  return {
    hit: true,
    distance: t,
    x: ox + dx * t,
    y: oy + dy * t,
  };
}

/**
 * Finds the distance from (ox, oy) along unit ray (dx, dy) to leave the
 * rectangular bounds [0, width] x [0, height].
 */
export function rayBoundsEnd(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  width: number,
  height: number,
  extra = 30
): { x: number; y: number; distance: number } {
  let minT = Infinity;

  if (Math.abs(dx) > 1e-6) {
    const tx = dx > 0 ? (width + extra - ox) / dx : (-extra - ox) / dx;
    if (tx > 0 && tx < minT) minT = tx;
  }

  if (Math.abs(dy) > 1e-6) {
    const ty = dy > 0 ? (height + extra - oy) / dy : (-extra - oy) / dy;
    if (ty > 0 && ty < minT) minT = ty;
  }

  if (!Number.isFinite(minT)) {
    minT = Math.hypot(width, height);
  }

  return {
    x: ox + dx * minT,
    y: oy + dy * minT,
    distance: minT,
  };
}
