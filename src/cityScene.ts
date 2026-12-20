// Procedural, fully deterministic 3D city renderer drawn to a 2D canvas.
// Every value is derived from the frame number, so Remotion can render frames
// in any order (and in parallel) without flicker.

type V3 = [number, number, number];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a: V3): V3 => {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

const rgba = (c: V3, alpha = 1): string =>
  `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha.toFixed(3)})`;

const makeRng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Stable per-window pseudo random number.
const hash4 = (a: number, b: number, c: number, d: number) => {
  let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  n = (n + Math.imul(c, 2147483647)) | 0;
  n = (n + Math.imul(d, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return ((n >>> 0) % 100000) / 100000;
};

type Building = {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tone: number;
  seed: number;
  neon: number;
};

const makeBuildings = (): Building[] => {
  const rng = makeRng(20261220);
  const out: Building[] = [];
  for (let gx = -9; gx <= 9; gx++) {
    for (let gz = -9; gz <= 9; gz++) {
      const x = gx * 36 + (rng() - 0.5) * 9;
      const z = gz * 36 + (rng() - 0.5) * 9;
      const dist = Math.hypot(x, z);
      if (dist > 300) continue;
      const w = 19 + rng() * 12;
      const d = 19 + rng() * 12;
      const hMax = 16 + 188 * Math.pow(Math.max(0, 1 - dist / 380), 1.55);
      const h = 8 + hMax * (0.3 + rng() * 0.7);
      const tone = rng();
      const seed = Math.floor(rng() * 1e9);
      const neon = rng() > 0.85 ? 1 : 0;
      out.push({x, z, w, d, h, tone, seed, neon});
    }
  }
  return out;
};

const BUILDINGS = makeBuildings();

const STARS = (() => {
  const rng = makeRng(777);
  return Array.from({length: 260}, () => ({
    x: rng(),
    y: rng(),
    phase: rng() * Math.PI * 2,
    bright: 0.35 + rng() * 0.65,
    size: rng() > 0.9 ? 2 : 1,
  }));
})();

const CLOUDS = (() => {
  const rng = makeRng(4242);
  return Array.from({length: 14}, () => ({
    x: rng(),
    y: rng(),
    radius: 0.16 + rng() * 0.22,
    stretch: 2.2 + rng() * 2.6,
    alpha: 0.18 + rng() * 0.3,
    speed: 0.4 + rng() * 0.9,
  }));
})();

const LAMPS: V3[] = (() => {
  const out: V3[] = [];
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      out.push([18 + i * 72, 0.8, 18 + j * 72]);
    }
  }
  return out;
})();

type Pt = {x: number; y: number; z: number};

type Camera = {
  pos: V3;
  fwd: V3;
  right: V3;
  up: V3;
  focal: number;
};

const makeCamera = (
  pos: V3,
  lookAt: V3,
  focal: number,
): Camera => {
  const fwd = normalize(sub(lookAt, pos));
  const right = normalize(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  return {pos, fwd, right, up, focal};
};

const projectPoint = (cam: Camera, p: V3, VW: number, VH: number): Pt | null => {
  const d = sub(p, cam.pos);
  const z = dot(d, cam.fwd);
  if (z < 0.5) return null;
  const x = dot(d, cam.right);
  const y = dot(d, cam.up);
  return {
    x: VW / 2 + (x * cam.focal) / z,
    y: VH / 2 - (y * cam.focal) / z,
    z,
  };
};

const quadPath = (ctx: CanvasRenderingContext2D, pts: Pt[]) => {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
};

// Face corners: A = top-left, B = top-right, C = bottom-right, D = bottom-left.
type Face = {A: V3; B: V3; C: V3; D: V3; normal: V3; shade: number; top: boolean};

const facePoint = (f: Face, u: number, v: number): V3 => {
  const top = mix(f.A, f.B, u);
  const bottom = mix(f.D, f.C, u);
  return mix(top, bottom, v);
};

const makeFaces = (b: Building): Face[] => {
  const x0 = b.x - b.w / 2;
  const x1 = b.x + b.w / 2;
  const z0 = b.z - b.d / 2;
  const z1 = b.z + b.d / 2;
  const h = b.h;
  return [
    {
      A: [x1, h, z0],
      B: [x0, h, z0],
      C: [x0, 0, z0],
      D: [x1, 0, z0],
      normal: [0, 0, -1],
      shade: 0.58,
      top: false,
    },
    {
      A: [x0, h, z1],
      B: [x1, h, z1],
      C: [x1, 0, z1],
      D: [x0, 0, z1],
      normal: [0, 0, 1],
      shade: 0.58,
      top: false,
    },
    {
      A: [x0, h, z0],
      B: [x0, h, z1],
      C: [x0, 0, z1],
      D: [x0, 0, z0],
      normal: [-1, 0, 0],
      shade: 0.58,
      top: false,
    },
    {
      A: [x1, h, z1],
      B: [x1, h, z0],
      C: [x1, 0, z0],
      D: [x1, 0, z1],
      normal: [1, 0, 0],
      shade: 0.58,
      top: false,
    },
    {
      A: [x0, h, z0],
      B: [x1, h, z0],
      C: [x1, h, z1],
      D: [x0, h, z1],
      normal: [0, 1, 0],
      shade: 0.82,
      top: true,
    },
  ];
};

const drawGlow = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: V3,
  alpha: number,
) => {
  if (alpha <= 0.002 || radius <= 0.2) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.35, rgba(color, alpha * 0.45));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
};

const rollAt = (t: number) => Math.sin(t * Math.PI * 2) * 0.011 + Math.sin(t * 23) * 0.0022;

export const drawCity = (
  ctx: CanvasRenderingContext2D,
  frame: number,
  VW: number,
  VH: number,
): void => {
  const t = clamp01(frame / 449);
  const day = Math.pow(t, 0.92);
  const ease = t * t * (3 - 2 * t);

  const camRadius = 252 + (520 - 252) * ease;
  const camHeight = 62 + (400 - 62) * ease + Math.sin(t * 9) * 1.5;
  const lookY = 22 + (190 - 22) * ease;
  const angle = 0.9 + t * Math.PI * 2;

  const fovDeg = 62;
  const focal = VH / 2 / Math.tan((fovDeg * Math.PI) / 360);
  const camPos: V3 = [Math.sin(angle) * camRadius, camHeight, Math.cos(angle) * camRadius];
  const cam = makeCamera(camPos, [0, lookY, 0], focal);

  const horizonRay = normalize([cam.fwd[0], 0, cam.fwd[2]] as V3);
  const horizonHit = projectPoint(
    cam,
    add(camPos, mul(horizonRay, 100000)),
    VW,
    VH,
  );
  const horizonY = Math.max(72, Math.min(VH * 0.72, horizonHit ? horizonHit.y : VH * 0.4));

  // ---- Palette ------------------------------------------------------------
  const skyTop = mix([5, 8, 22], [50, 116, 198], day);
  const skyMid = mix([12, 18, 48], [142, 192, 234], day);
  const skyHor = mix([32, 38, 74], [255, 214, 168], day);
  const groundNear = mix([4, 5, 11], [56, 63, 72], day);
  const groundFar = mix([20, 24, 44], [150, 170, 192], day);
  const starAlpha = Math.pow(clamp01(1 - day), 2.3);
  const lampAlpha = clamp01(1 - day * 1.1);
  const neonAlpha = clamp01(1 - day * 0.95);
  const cloudAlpha = 0.16 + 0.34 * day;
  const cloudColor = mix([42, 50, 84], [255, 226, 208], smoothstep(0.08, 0.85, day));
  const sunIntensity = smoothstep(0.34, 0.86, day);
  const sunX = VW * 0.68;
  const sunY = Math.max(48, horizonY - 22 - 95 * smoothstep(0.34, 1, day));

  ctx.save();
  ctx.translate(VW / 2, VH / 2);
  ctx.rotate(rollAt(t));
  ctx.scale(1.02, 1.02);
  ctx.translate(-VW / 2, -VH / 2);

  // ---- Sky ----------------------------------------------------------------
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, rgba(skyTop, 1));
  sky.addColorStop(0.55, rgba(skyMid, 1));
  sky.addColorStop(1, rgba(skyHor, 1));
  ctx.fillStyle = sky;
  ctx.fillRect(-80, -80, VW + 160, VH + 160);

  if (starAlpha > 0.015) {
    for (const s of STARS) {
      const twinkle = 0.6 + 0.4 * Math.sin(frame * 0.07 + s.phase);
      const alpha = starAlpha * s.bright * twinkle;
      if (alpha < 0.02) continue;
      const y = s.y * horizonY * 0.94;
      ctx.fillStyle = `rgba(214,226,255,${alpha.toFixed(3)})`;
      ctx.fillRect(s.x * VW, y, s.size, s.size);
    }
  }

  // Moon (night only), fading out as the dawn arrives.
  const moonAlpha = Math.pow(clamp01(1 - day * 1.7), 1.4);
  if (moonAlpha > 0.01) {
    const mx = VW * 0.18;
    const my = Math.min(130, horizonY * 0.32);
    drawGlow(ctx, mx, my, 120, [150, 180, 255], 0.22 * moonAlpha);
    ctx.beginPath();
    ctx.arc(mx, my, 15, 0, Math.PI * 2);
    ctx.fillStyle = rgba([226, 234, 255], 0.9 * moonAlpha);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(mx + 7, my - 4, 13, 0, Math.PI * 2);
    ctx.fillStyle = rgba(skyTop, 0.85 * moonAlpha);
    ctx.fill();
  }

  // Soft cloud bank drifting slowly.
  for (const c of CLOUDS) {
    const x = (((c.x + frame * 0.00018 * c.speed) % 1.25) - 0.12) * VW;
    const y = (0.12 + c.y * 0.68) * horizonY;
    const r = c.radius * VW;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(c.stretch, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(cloudColor, c.alpha * cloudAlpha));
    g.addColorStop(0.55, rgba(cloudColor, c.alpha * cloudAlpha * 0.55));
    g.addColorStop(1, rgba(cloudColor, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sunrise: big warm glow + sun disc.
  if (sunIntensity > 0.005) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 470);
    glow.addColorStop(0, rgba([255, 240, 205], 0.95 * sunIntensity));
    glow.addColorStop(0.07, rgba([255, 214, 150], 0.65 * sunIntensity));
    glow.addColorStop(0.28, rgba([255, 150, 90], 0.24 * sunIntensity));
    glow.addColorStop(1, rgba([255, 120, 80], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(sunX, sunY, 25, 0, Math.PI * 2);
    ctx.fillStyle = rgba([255, 246, 222], Math.min(1, sunIntensity * 1.25));
    ctx.fill();
  }

  // ---- Ground -------------------------------------------------------------
  const ground = ctx.createLinearGradient(0, horizonY, 0, VH);
  ground.addColorStop(0, rgba(groundFar, 1));
  ground.addColorStop(0.32, rgba(mix(groundFar, groundNear, 0.55), 1));
  ground.addColorStop(1, rgba(groundNear, 1));
  ctx.fillStyle = ground;
  ctx.fillRect(-80, horizonY, VW + 160, VH - horizonY + 160);

  // Horizon haze band.
  const haze = ctx.createLinearGradient(0, horizonY - 40, 0, horizonY + 150);
  haze.addColorStop(0, rgba(skyHor, 0));
  haze.addColorStop(0.4, rgba(skyHor, 0.32 + 0.1 * day));
  haze.addColorStop(1, rgba(skyHor, 0));
  ctx.fillStyle = haze;
  ctx.fillRect(-80, horizonY - 40, VW + 160, 190);

  // Catch-light on the wet streets before the city is drawn on top.
  ctx.save();
  ctx.lineWidth = 1.6;
  for (let r = -9; r <= 9; r++) {
    for (const axis of [0, 1]) {
      const linePos = r * 36 + 18;
      for (let s0 = -324; s0 < 324; s0 += 72) {
        const a: V3 = axis === 0 ? [s0, 0, linePos] : [linePos, 0, s0];
        const b: V3 = axis === 0 ? [s0 + 72, 0, linePos] : [linePos, 0, s0 + 72];
        const pa = projectPoint(cam, a, VW, VH);
        const pb = projectPoint(cam, b, VW, VH);
        if (!pa || !pb) continue;
        const alpha = (0.1 + 0.12 * day) * (1 - smoothstep(600, 1400, pa.z));
        if (alpha < 0.01) continue;
        ctx.strokeStyle = rgba(mix([70, 82, 98], [188, 200, 212], day), alpha);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // ---- Night ambience: city glow, lamp pools, car lights ------------------
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const center = projectPoint(cam, [0, 4, 0], VW, VH);
  if (center) {
    const cityGlow = 0.24 * clamp01(1 - day * 0.9) + 0.03;
    drawGlow(ctx, center.x, center.y, 400, [255, 150, 80], cityGlow);
    drawGlow(ctx, center.x, center.y, 210, [255, 186, 120], cityGlow * 0.7);
  }

  for (const lamp of LAMPS) {
    const p = projectPoint(cam, lamp, VW, VH);
    if (!p) continue;
    if (p.x < -100 || p.x > VW + 100 || p.y < horizonY - 20 || p.y > VH + 100) continue;
    const near = clamp01(1 - (p.z - 120) / 1200);
    const a = lampAlpha * (0.3 + 0.7 * near);
    drawGlow(ctx, p.x, p.y, 46 * (0.5 + near), [255, 176, 96], a * 0.16);
    drawGlow(ctx, p.x, p.y, 9 * (0.5 + near), [255, 214, 150], a * 0.9);
  }

  // Cars streaming along the avenues.
  for (let k = 0; k < 17; k++) {
    const road = -288 + k * 36;
    for (let c = 0; c < 2; c++) {
      const speed = 1.5 + ((k + c) % 3) * 0.6;
      const offset = k * 173 + c * 241;
      const span = 648;
      const along = ((frame * speed + offset) % span) - span / 2;
      const dir = c === 0 ? 1 : -1;
      // Road along X.
      const p = projectPoint(cam, [along * dir, 0.9, road], VW, VH);
      const prev = projectPoint(cam, [(along * dir - 7 * dir), 0.9, road], VW, VH);
      if (p && prev) {
        const a = lampAlpha * 0.85;
        ctx.strokeStyle = rgba([255, 214, 150], a * 0.35);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        drawGlow(ctx, p.x, p.y, 8, [255, 224, 170], a);
      }
      // Road along Z.
      const q = projectPoint(cam, [road, 0.9, along * dir], VW, VH);
      const qPrev = projectPoint(cam, [road, 0.9, along * dir - 7 * dir], VW, VH);
      if (q && qPrev) {
        const a = lampAlpha * 0.85;
        ctx.strokeStyle = rgba([255, 100, 80], a * 0.3);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(qPrev.x, qPrev.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        drawGlow(ctx, q.x, q.y, 8, [255, 120, 96], a);
      }
    }
  }
  ctx.restore();

  // ---- Buildings ----------------------------------------------------------
  const distances = new Map<Building, number>();
  for (const b of BUILDINGS) {
    const dz = b.z - camPos[2];
    distances.set(b, dz * dz + (b.x - camPos[0]) ** 2);
  }
  const sorted = [...BUILDINGS].sort((a, b) => distances.get(b)! - distances.get(a)!);

  const sunDir = normalize([-0.65, 0.55, 0.52]);
  const concreteBase = (tone: number): V3 => [
    70 + tone * 46,
    68 + tone * 42,
    78 + tone * 40,
  ];
  const nightBase = (tone: number): V3 => [
    6 + tone * 5,
    8 + tone * 6,
    16 + tone * 8,
  ];
  const facadeShade = (normal: V3, shade: number) => {
    const s = 0.62 + 0.38 * Math.max(0, dot(normal, sunDir));
    return Math.min(1.15, shade * s);
  };

  for (const b of sorted) {
    // Skip buildings that are fully behind the camera.
    const centerDepth = dot(sub([b.x, b.h / 2, b.z], camPos), cam.fwd);
    if (centerDepth < -30) continue;

    const faces = makeFaces(b);
    for (let fi = 0; fi < faces.length; fi++) {
      const f = faces[fi];
      const faceCenter = mul(add(add(f.A, f.B), add(f.C, f.D)), 0.25);
      if (dot(f.normal, sub(camPos, faceCenter)) <= 0) continue;

      const pA = projectPoint(cam, f.A, VW, VH);
      const pB = projectPoint(cam, f.B, VW, VH);
      const pC = projectPoint(cam, f.C, VW, VH);
      const pD = projectPoint(cam, f.D, VW, VH);
      if (!pA || !pB || !pC || !pD) continue;

      const depth = (pA.z + pB.z + pC.z + pD.z) / 4;
      if (depth > 1800) continue;

      const fog = clamp01(Math.pow(Math.max(0, depth - 140) / 1200, 1.25) * 1.1);
      const shade = facadeShade(f.normal, f.shade);

      let color = mix(nightBase(b.tone), mul(concreteBase(b.tone), shade), day);
      if (day > 0.2 && f.normal[1] < 0.5) {
        // Warm dawn light kissing the facades.
        const warm = 0.2 * day * Math.max(0, dot(f.normal, sunDir));
        color = mix(color, [255, 184, 130], warm);
      }
      color = mix(color, f.top ? mix(skyHor, groundFar, 0.3) : skyHor, fog);

      ctx.fillStyle = rgba(color, 1);
      quadPath(ctx, [
        {x: pA.x, y: pA.y, z: pA.z},
        {x: pB.x, y: pB.y, z: pB.z},
        {x: pC.x, y: pC.y, z: pC.z},
        {x: pD.x, y: pD.y, z: pD.z},
      ]);
      ctx.fill();

      // Faint edge highlight to give the blocks some definition.
      if (day > 0.25) {
        ctx.strokeStyle = rgba(mix(color, [255, 235, 210], 0.35), 0.22 * day);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      if (f.top) continue;

      // Face width drives the window grid density.
      const faceWidth = Math.hypot(
        f.B[0] - f.A[0],
        f.B[1] - f.A[1],
        f.B[2] - f.A[2],
      );
      const cols = Math.max(2, Math.min(5, Math.round(faceWidth / 7)));
      const rows = Math.max(2, Math.min(18, Math.round(b.h / 8)));

      const windowFade = clamp01(1 - day * 1.1);
      if (windowFade > 0.01) {
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const h1 = hash4(b.seed, fi + 1, col, row);
            const h2 = hash4(b.seed, fi + 17, row, col);
            const h3 = hash4(b.seed, fi + 31, col + 7, row + 3);
            const litChance = 0.44 * clamp01(1 - day * 1.05);
            if (h1 > litChance) continue;

            const u0 = (col + 0.22) / cols;
            const u1 = (col + 0.78) / cols;
            const v0 = 0.08 + ((row + 0.24) / rows) * 0.84;
            const v1 = 0.08 + ((row + 0.76) / rows) * 0.84;

            const wA = facePoint(f, u0, v0);
            const wB = facePoint(f, u1, v0);
            const wC = facePoint(f, u1, v1);
            const wD = facePoint(f, u0, v1);
            const qA = projectPoint(cam, wA, VW, VH);
            const qB = projectPoint(cam, wB, VW, VH);
            const qC = projectPoint(cam, wC, VW, VH);
            const qD = projectPoint(cam, wD, VW, VH);
            if (!qA || !qB || !qC || !qD) continue;

            const wDepth = (qA.z + qB.z + qC.z + qD.z) / 4;
            const wFog = clamp01((wDepth - 200) / 1500);
            let alpha = windowFade * (0.45 + 0.55 * h2) * (1 - wFog * 0.75);
            if (h3 > 0.88) {
              // A handful of windows flicker.
              alpha *=
                0.35 + 0.65 * Math.abs(Math.sin(frame * 0.21 + h1 * 31 + h3 * 17));
            }
            if (alpha < 0.015) continue;

            let wc: V3;
            if (h2 > 0.94) wc = [255, 104, 214];
            else if (h2 > 0.86) wc = [138, 226, 255];
            else if (h2 > 0.5) wc = [255, 214, 146];
            else wc = [255, 236, 196];

            ctx.fillStyle = rgba(wc, Math.min(1, alpha));
            quadPath(ctx, [qA, qB, qC, qD]);
            ctx.fill();
          }
        }
      }

      // Neon signage on a few facades.
      if (b.neon && neonAlpha > 0.02 && fi < 4) {
        const wA = facePoint(f, 0.24, 0.2);
        const wB = facePoint(f, 0.32, 0.2);
        const wC = facePoint(f, 0.32, 0.62);
        const wD = facePoint(f, 0.24, 0.62);
        const qA = projectPoint(cam, wA, VW, VH);
        const qB = projectPoint(cam, wB, VW, VH);
        const qC = projectPoint(cam, wC, VW, VH);
        const qD = projectPoint(cam, wD, VW, VH);
        if (qA && qB && qC && qD) {
          const neonColor: V3 = b.seed % 2 === 0 ? [255, 78, 196] : [86, 232, 255];
          const pulse = 0.72 + 0.28 * Math.sin(frame * 0.13 + b.tone * 40);
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = rgba(neonColor, 0.2 * neonAlpha * pulse);
          quadPath(ctx, [
            {x: qA.x - 3, y: qA.y - 3, z: qA.z},
            {x: qB.x + 3, y: qB.y - 3, z: qB.z},
            {x: qC.x + 3, y: qC.y + 3, z: qC.z},
            {x: qD.x - 3, y: qD.y + 3, z: qD.z},
          ]);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = rgba(neonColor, 0.85 * neonAlpha * pulse);
          quadPath(ctx, [qA, qB, qC, qD]);
          ctx.fill();
        }
      }
    }
  }

  // ---- Sunlight wash and ground bounce -----------------------------------
  if (sunIntensity > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, sunX, horizonY, 620, [255, 160, 100], 0.16 * sunIntensity);
    const puddle = projectPoint(cam, [0, 0, 0], VW, VH);
    if (puddle) {
      drawGlow(ctx, puddle.x, puddle.y, 560, [255, 190, 140], 0.14 * sunIntensity);
    }
    ctx.restore();
  }

  ctx.restore();

  // ---- Post: vignette and a soft night colour wash ------------------------
  const vignette = ctx.createRadialGradient(
    VW / 2,
    VH * 0.52,
    VH * 0.28,
    VW / 2,
    VH * 0.52,
    VH * 0.92,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, `rgba(0,0,0,${(0.62 - 0.34 * day).toFixed(3)})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VW, VH);

  // Extra bottom darkening keeps the foreground grounded at night.
  const bottom = ctx.createLinearGradient(0, VH * 0.72, 0, VH);
  bottom.addColorStop(0, "rgba(0,0,0,0)");
  bottom.addColorStop(1, `rgba(0,0,0,${(0.35 - 0.18 * day).toFixed(3)})`);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, VH * 0.72, VW, VH * 0.28);
};
