/*
 * YumaPlayer (2026) | Original work by MuwMix / GPL-3.0 License
 */

import { TWO_PI, type Particle, type ShapeLayout, type Slot } from "./particleTypes";

const FORMATION_HEIGHT_RATIO = 0.35;
const CROSS_THICKNESS = 0.15;

function buildCrossPolygon(): [number, number][] {
  const half = CROSS_THICKNESS / 2;
  const raw: [number, number][] = [
    [0.5 - half, 0], [0.5 + half, 0], [0.5 + half, 0.5 - half],
    [1, 0.5 - half], [1, 0.5 + half], [0.5 + half, 0.5 + half],
    [0.5 + half, 1], [0.5 - half, 1], [0.5 - half, 0.5 + half],
    [0, 0.5 + half], [0, 0.5 - half], [0.5 - half, 0.5 - half],
  ];
  const s = Math.SQRT1_2;
  return raw.map(([x, y]) => {
    const dx = x - 0.5;
    const dy = y - 0.5;
    return [0.5 + (dx - dy) * s * s, 0.5 + (dx + dy) * s * s];
  });
}

function resamplePolygon(
  pts: [number, number][],
  count: number
): [number, number][] {
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    segLengths.push(len);
    total += len;
  }

  const out: [number, number][] = [];
  const step = total / count;
  let seg = 0;
  let acc = 0;

  for (let i = 0; i < count; i++) {
    const dist = i * step;
    while (acc + segLengths[seg] < dist && seg < segLengths.length - 1) {
      acc += segLengths[seg];
      seg++;
    }
    const t = segLengths[seg] > 0 ? (dist - acc) / segLengths[seg] : 0;
    const [x1, y1] = pts[seg];
    const [x2, y2] = pts[(seg + 1) % pts.length];
    out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
  }
  return out;
}

export function shiftLayoutY(layout: ShapeLayout, dy: number): void {
  layout.center.y += dy;
  for (const s of layout.slots) s.y += dy;
}

export function buildCrossLayout(
  count: number,
  w: number,
  h: number
): ShapeLayout {
  const size = Math.min(h * FORMATION_HEIGHT_RATIO, w * 0.52);
  const ox = (w - size) / 2;
  const oy = (h - size) / 2;
  return {
    slots: resamplePolygon(buildCrossPolygon(), count).map(([x, y], order) => ({
      x: ox + x * size,
      y: oy + y * size,
      comp: 0,
      order,
    })),
    center: { x: ox + size / 2, y: oy + size / 2 },
    height: size,
  };
}

export function matchSlots(particles: Particle[], slots: Slot[]): number[] {
  const pairs: { p: number; s: number; d: number }[] = [];
  for (let p = 0; p < particles.length; p++) {
    for (let s = 0; s < slots.length; s++) {
      pairs.push({
        p,
        s,
        d: Math.hypot(particles[p].x - slots[s].x, particles[p].y - slots[s].y),
      });
    }
  }
  pairs.sort((a, b) => a.d - b.d);

  const assigned = new Array<number>(particles.length).fill(-1);
  const usedSlots = new Set<number>();
  const target = Math.min(particles.length, slots.length);
  let count = 0;

  for (const pair of pairs) {
    if (count === target) break;
    if (assigned[pair.p] === -1 && !usedSlots.has(pair.s)) {
      assigned[pair.p] = pair.s;
      usedSlots.add(pair.s);
      count++;
    }
  }
  return assigned;
}

export function selectNearestMembers(
  particles: Particle[],
  memberLimit: number,
  cx: number,
  cy: number
): Particle[] {
  if (!particles.length) return [];
  const targetCount = Math.min(memberLimit, particles.length);
  const ranked = particles
    .map((p, idx) => ({
      idx,
      distSq: (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy),
    }))
    .sort((a, b) => a.distSq - b.distSq);

  const chosen = new Set<number>();
  for (let i = 0; i < targetCount; i++) {
    chosen.add(ranked[i].idx);
  }

  const members: Particle[] = [];
  particles.forEach((p, idx) => {
    p.isMember = chosen.has(idx);
    p.burstEnergy = 0;
    if (p.isMember) members.push(p);
  });
  return members;
}

export function assignRingOrder(
  members: Particle[],
  cx: number,
  cy: number,
  startAngle: number
): void {
  // Sorting by polar angle avoids particles crossing through the center while gathering.
  members
    .map((p) => ({
      p,
      a: (Math.atan2(p.y - cy, p.x - cx) - startAngle + TWO_PI * 2) % TWO_PI,
    }))
    .sort((a, b) => a.a - b.a)
    .forEach((item, idx) => {
      item.p.ring = idx;
    });
}

export function fillRingSlots(
  out: number[],
  count: number,
  cx: number,
  cy: number,
  radius: number,
  angle: number
): number[] {
  const buf = out.length === count * 2 ? out : new Array<number>(count * 2);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TWO_PI + angle;
    buf[i * 2] = cx + Math.cos(a) * radius;
    buf[i * 2 + 1] = cy + Math.sin(a) * radius;
  }
  return buf;
}
