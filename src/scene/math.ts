import { HALF, RGB, TAU } from './constants';

export type Vec3 = [number, number, number];
export type Mat3Rows = [Vec3, Vec3, Vec3];

export class SeededRng {
  private state: number;
  private spare: number | null = null;

  constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  uniform(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }

  int(lo: number, hiExclusive: number): number {
    return lo + Math.floor(this.next() * (hiExclusive - lo));
  }

  choiceWeighted(probs: readonly number[]): number {
    const r = this.next();
    let acc = 0;
    for (let i = 0; i < probs.length; i++) {
      acc += probs[i];
      if (r <= acc) return i;
    }
    return probs.length - 1;
  }

  normal(mean = 0, std = 1): number {
    if (this.spare !== null) {
      const v = this.spare;
      this.spare = null;
      return mean + std * v;
    }
    let u = 0;
    while (u <= 1e-12) u = this.next();
    const v = this.next();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    const angle = TAU * v;
    this.spare = mag * Math.sin(angle);
    return mean + std * mag * Math.cos(angle);
  }
}

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

export function smoothstep(lo: number, hi: number, x: number): number {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

export function spike(x: number, power: number): number {
  return Math.pow(Math.max(x, 0), power);
}

export function mixRgb(a: RGB, b: RGB, t: number): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

export function scaleRgb(c: readonly [number, number, number], s: number): [number, number, number] {
  return [c[0] * s, c[1] * s, c[2] * s];
}

export function worldCoord(x: number, y: number, z = 0.0): Vec3 {
  return [x - 0.5, HALF - y, z];
}

export function cross3(a: readonly number[], b: readonly number[]): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function normalize3(v: readonly number[]): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1e-9;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function add3(a: readonly number[], b: readonly number[]): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a: readonly number[], b: readonly number[]): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(v: readonly number[], s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Matches Python glowing_lilies.flower_frame(axis, spin):
 * side = normalize(cross(axis, (0, 0, 1)))
 * front = cross(side, axis)
 * rows = [c*side + s*front, axis, c*front - s*side]
 */
export function flowerFrame(axisIn: readonly number[], spin: number): Mat3Rows {
  const axis = normalize3(axisIn);
  const side = normalize3(cross3(axis, [0, 0, 1]));
  const front = cross3(side, axis);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  const r0: Vec3 = [
    c * side[0] + s * front[0],
    c * side[1] + s * front[1],
    c * side[2] + s * front[2],
  ];
  const r2: Vec3 = [
    c * front[0] - s * side[0],
    c * front[1] - s * side[1],
    c * front[2] - s * side[2],
  ];
  return [r0, axis, r2];
}

export function applyFrame(local: readonly number[], frame: Mat3Rows): Vec3 {
  return [
    local[0] * frame[0][0] + local[1] * frame[1][0] + local[2] * frame[2][0],
    local[0] * frame[0][1] + local[1] * frame[1][1] + local[2] * frame[2][1],
    local[0] * frame[0][2] + local[1] * frame[1][2] + local[2] * frame[2][2],
  ];
}

export function bezier3(pts: readonly [Vec3, Vec3, Vec3, Vec3], n: number): Vec3[] {
  const out: Vec3[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    out[i] = [
      b0 * pts[0][0] + b1 * pts[1][0] + b2 * pts[2][0] + b3 * pts[3][0],
      b0 * pts[0][1] + b1 * pts[1][1] + b2 * pts[2][1] + b3 * pts[3][1],
      b0 * pts[0][2] + b1 * pts[1][2] + b2 * pts[2][2] + b3 * pts[3][2],
    ];
  }
  return out;
}

export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smoothstep(0, 1, x - xi);
  const fy = smoothstep(0, 1, y - yi);

  const corner = (i: number, j: number) => {
    const h = Math.sin((xi + i) * 127.1 + (yi + j) * 311.7 + seed * 74.7) * 43758.5453;
    return h - Math.floor(h);
  };

  const top = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * fx;
  const bottom = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * fx;
  return top + (bottom - top) * fy;
}

export function fbm(x: number, y: number, octaves: number, seed: number): number {
  let total = 0;
  let amp = 0.5;
  let norm = 0;
  let cx = x;
  let cy = y;
  for (let k = 0; k < octaves; k++) {
    total += amp * valueNoise(cx, cy, seed + k);
    norm += amp;
    cx = cx * 2.03 + 1.7;
    cy = cy * 2.03 + 9.2;
    amp *= 0.5;
  }
  return total / norm;
}

export function interp1D(x: number, xs: readonly number[], ys: readonly number[]): number {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  for (let i = 0; i < n - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return ys[i] + (ys[i + 1] - ys[i]) * t;
    }
  }
  return ys[n - 1];
}
