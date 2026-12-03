import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const profileData = JSON.parse(
  fs.readFileSync(path.resolve('scripts/lakshay_profile.json'), 'utf8')
);
const SAMPLES = profileData.samples; // sorted descending by y: 0.70 -> -0.15

function sampleProfileAtY(y) {
  if (y >= SAMPLES[0].y) return SAMPLES[0];
  const last = SAMPLES[SAMPLES.length - 1];
  if (y <= last.y) return last;
  // Samples are spaced by 0.0125 descending from 0.70
  const idxF = (SAMPLES[0].y - y) / 0.0125;
  const i0 = Math.max(0, Math.min(SAMPLES.length - 2, Math.floor(idxF)));
  const t = idxF - i0;
  const a = SAMPLES[i0];
  const b = SAMPLES[i0 + 1];
  return {
    y,
    halfW: a.halfW + (b.halfW - a.halfW) * t,
    zFront: a.zFront + (b.zFront - a.zFront) * t,
    zBack: a.zBack + (b.zBack - a.zBack) * t,
  };
}

// ---------- SDF Helpers ----------
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a, b, k) {
  return -smin(-a, -b, k);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx;
  const y = (py - cy) / ry;
  const z = (pz - cz) / rz;
  const k0 = Math.sqrt(x * x + y * y + z * z) || 1e-6;
  const xx = x / rx;
  const yy = y / ry;
  const zz = z / rz;
  const k1 = Math.sqrt(xx * xx + yy * yy + zz * zz) || 1e-6;
  return (k0 * (k0 - 1.0)) / k1;
}

function sdCapsule(px, py, pz, ax, ay, az, bx, by, bz, r) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const len2 = bax * bax + bay * bay + baz * baz || 1e-6;
  const h = Math.min(1.0, Math.max(0.0, (pax * bax + pay * bay + paz * baz) / len2));
  const dx = pax - bax * h;
  const dy = pay - bay * h;
  const dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
}

function sdTorus(px, py, pz, R, r) {
  const qx = Math.sqrt(px * px + pz * pz) - R;
  return Math.sqrt(qx * qx + py * py) - r;
}

function hash3(x, y, z) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const lerp = (a, b, t) => a + (b - a) * t;
  return lerp(
    lerp(
      lerp(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux),
      lerp(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux),
      uy
    ),
    lerp(
      lerp(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux),
      lerp(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux),
      uy
    ),
    uz
  );
}

// ---------- Lakshay Photo-Measured Visual Hull + Anatomical SDF ----------
// Landmarks verified from reference sheet (crown = +0.69, chin = +0.04):
// - Wide fluffy crown & side puff: y = 0.36..0.69 (halfW up to 0.312, zFront up to 0.358)
// - Tousled messy fringe hanging to eyebrow level: y = 0.33..0.38
// - Eyebrows: y ≈ 0.355 | Eyes / sockets: y ≈ 0.315 | Ears: y ≈ 0.24..0.34, halfW ≈ 0.252
// - Cheekbones: y ≈ 0.26..0.30 | Nose tip: y ≈ 0.235, z ≈ 0.310
// - Lips: y ≈ 0.16..0.19, z ≈ 0.275 | Mandibular jaw angle: y ≈ 0.13..0.21
// - Chin pad: y ≈ 0.05..0.09, z ≈ 0.248 | Sharp submental chin-to-neck undercut at y = 0.03
// - Athletic neck: y = -0.22..0.04 (halfW ≈ 0.155, z center ≈ -0.025)
function bustSDF(x, y, z) {
  const ax = Math.abs(x);

  // 1. Measured Photo Visual Hull for Head & Hair (y in [0.02 .. 0.72])
  // Fades cleanly out below the jawline so the neck & torso have zero step artifacts.
  let hullDist = 1.0;
  if (y > 0.02 && y < 0.72) {
    const prof = sampleProfileAtY(y);
    const zBackClean = y < 0.08 ? Math.min(prof.zBack, -0.155) : prof.zBack;
    const zCenter = 0.5 * (prof.zFront + zBackClean);
    const rz = Math.max(0.05, 0.5 * (prof.zFront - zBackClean));
    const rx = Math.max(0.05, prof.halfW);

    const isFaceZone = smoothstep(0.04, 0.12, y) * (1.0 - smoothstep(0.32, 0.42, y));
    const ex = x / rx;
    const ez = (z - zCenter) / rz;
    const frontFactor = ez > 0 ? 1.0 + isFaceZone * 0.22 * (ex * ex) : 1.0;
    const radial = Math.sqrt(ex * ex + ez * ez * frontFactor);
    const radialScale = Math.min(rx, rz);
    hullDist = (radial - 1.0) * radialScale;
  }

  // 2. Clean Inner Cranium & Tapered Masculine Face Scaffold
  const cranium = sdEllipsoid(x, y, z, 0.0, 0.44, -0.015, 0.245, 0.255, 0.275);
  const faceCore = sdEllipsoid(x, y, z, 0.0, 0.25, 0.075, 0.192, 0.215, 0.192);
  let head = smin(cranium, faceCore, 0.065);

  // Jawline (V-tapered mandibular contour matching Lakshay's reference sheet)
  const jawRamus = sdCapsule(ax, y, z, 0.178, 0.245, 0.015, 0.144, 0.128, 0.105, 0.050);
  const jawBody = sdCapsule(ax, y, z, 0.144, 0.128, 0.105, 0.046, 0.062, 0.205, 0.045);
  const chinPad = sdEllipsoid(x, y, z, 0.0, 0.072, 0.202, 0.064, 0.046, 0.058);
  head = smin(head, jawRamus, 0.038);
  head = smin(head, jawBody, 0.035);
  head = smin(head, chinPad, 0.035);

  // Submental Chin-to-Neck Undercut Carve (clean profile transition into throat)
  const submentalCut = sdEllipsoid(x, y, z, 0.0, -0.025, 0.225, 0.130, 0.052, 0.110);
  head = smax(head, -submentalCut, 0.040);

  // Zygomatic Cheekbones
  const cheekbone = sdEllipsoid(ax, y, z, 0.125, 0.265, 0.165, 0.060, 0.050, 0.055);
  head = smin(head, cheekbone, 0.035);

  // Blend head anatomy smoothly with the measured Front+Side visual hull
  const upperBlend = smoothstep(0.05, 0.16, y) * (1.0 - smoothstep(0.34, 0.42, y));
  head = head * (1.0 - 0.32 * upperBlend) + hullDist * (0.32 * upperBlend);
  if (y > 0.36) {
    head = smin(head, hullDist, 0.045);
  }

  // Facial Landmarks (Sculpted quietly & authentically onto the front surface)
  // Eye Socket Recess
  const eyeSocket = sdEllipsoid(ax, y, z, 0.072, 0.312, 0.240, 0.048, 0.026, 0.036);
  head = smax(head, -eyeSocket, 0.018);

  // Subtle Closed/Soft Eyelid Mound inside socket (helps wireframe/dot density capture eye planes)
  const eyeBall = sdEllipsoid(ax, y, z, 0.070, 0.310, 0.222, 0.030, 0.018, 0.024);
  head = smin(head, eyeBall, 0.012);

  // Strong Straight Masculine Eyebrow Ridge
  const browRidge = sdCapsule(ax, y, z, 0.018, 0.348, 0.236, 0.118, 0.346, 0.198, 0.019);
  head = smin(head, browRidge, 0.018);

  // Stronger, Wider & More Prominent Nose (bridge -> fuller rounded tip -> wider nostrils)
  const noseBridge = sdCapsule(x, y, z, 0.0, 0.344, 0.244, 0.0, 0.236, 0.320, 0.027);
  const noseTip = sdEllipsoid(x, y, z, 0.0, 0.228, 0.322, 0.036, 0.029, 0.037);
  const noseAla = sdEllipsoid(ax, y, z, 0.036, 0.220, 0.285, 0.023, 0.018, 0.024);
  const noseSeptum = sdEllipsoid(x, y, z, 0.0, 0.214, 0.298, 0.016, 0.014, 0.020);
  head = smin(head, noseBridge, 0.018);
  head = smin(head, noseTip, 0.016);
  head = smin(head, noseAla, 0.014);
  head = smin(head, noseSeptum, 0.010);

  // Sculpted Upper & Lower Lips + Mentolabial Dip
  const upperLip = sdEllipsoid(x, y, z, 0.0, 0.182, 0.262, 0.046, 0.014, 0.022);
  const lowerLip = sdEllipsoid(x, y, z, 0.0, 0.160, 0.256, 0.042, 0.015, 0.022);
  const lipPart = sdEllipsoid(x, y, z, 0.0, 0.171, 0.280, 0.046, 0.006, 0.012);
  const mentoDip = sdEllipsoid(x, y, z, 0.0, 0.125, 0.260, 0.052, 0.015, 0.022);
  head = smin(head, upperLip, 0.012);
  head = smin(head, lowerLip, 0.012);
  head = smax(head, -lipPart, 0.008);
  head = smax(head, -mentoDip, 0.012);

  // Sculpted Ears matching photo ear position (x=0.225, y=0.27, z=-0.01)
  const ear = sdEllipsoid(ax, y, z, 0.228, 0.275, -0.010, 0.024, 0.068, 0.044);
  const earHollow = sdEllipsoid(ax, y, z, 0.242, 0.275, -0.002, 0.014, 0.042, 0.024);
  head = smin(head, ear, 0.016);
  head = smax(head, -earHollow, 0.010);

  // 3. Lakshay's Voluminous Tousled Hair Cap, Forward Fringe & Fluffy Side Puff
  const hairTop = sdEllipsoid(x, y, z, 0.0, 0.505, 0.025, 0.298, 0.215, 0.305);
  const hairFringeMass = sdEllipsoid(x, y, z, 0.0, 0.435, 0.165, 0.225, 0.110, 0.155);
  const hairSides = sdEllipsoid(ax, y, z, 0.212, 0.465, 0.005, 0.095, 0.135, 0.215);
  const hairBack = sdEllipsoid(x, y, z, 0.0, 0.375, -0.145, 0.242, 0.225, 0.165);
  const hairNape = sdEllipsoid(x, y, z, 0.0, 0.195, -0.140, 0.162, 0.120, 0.095);
  let hairVol = smin(hairTop, hairFringeMass, 0.065);
  hairVol = smin(hairVol, hairSides, 0.065);
  hairVol = smin(hairVol, hairBack, 0.075);
  hairVol = smin(hairVol, hairNape, 0.055);

  if (y > 0.34) {
    hairVol = smin(hairVol, hullDist, 0.03);
  }

  // Carve out face opening cleanly below eyebrow/fringe edge (y ≈ 0.345..0.375)
  const fringeWave = Math.sin(x * 34.0) * 0.015 + Math.cos(x * 62.0) * 0.009;
  const faceOpening = sdEllipsoid(
    x,
    y - fringeWave,
    z,
    0.0,
    0.190,
    0.220,
    0.198,
    0.165,
    0.170
  );
  hairVol = smax(hairVol, -faceOpening, 0.024);

  if (hairVol < 0.09 && y > 0.16) {
    const angle = Math.atan2(z, x);
    const clumpA = Math.sin(angle * 18.0 + y * 15.0) * 0.013;
    const clumpB = (noise3(x * 18.0, y * 16.0, z * 18.0) - 0.5) * 0.024;
    hairVol += clumpA + clumpB;
  }

  let bust = smin(head, hairVol, 0.022);

  // 4. Athletic Neck + Sternocleidomastoid Vs + Collarbone / Shoulders
  const neckCore = sdCapsule(x, y, z, 0.0, 0.11, -0.025, 0.0, -0.25, -0.045, 0.140);
  const neckMuscle = sdCapsule(ax, y, z, 0.105, 0.12, -0.02, 0.032, -0.20, 0.088, 0.034);
  const trap = sdCapsule(ax, y, z, 0.095, -0.17, -0.055, 0.39, -0.34, -0.03, 0.125);
  let neckAll = smin(neckCore, neckMuscle, 0.032);
  neckAll = smin(neckAll, trap, 0.068);
  bust = smin(bust, neckAll, 0.038);

  // 5. Relaxed Crew-Neck Tee Torso & Shoulders
  const torsoMain = sdEllipsoid(x, y, z, 0.0, -0.64, -0.010, 0.52, 0.45, 0.275);
  const upperChest = sdEllipsoid(x, y, z, 0.0, -0.34, -0.010, 0.36, 0.18, 0.215);
  const shoulder = sdCapsule(ax, y, z, 0.25, -0.35, -0.02, 0.59, -0.55, -0.02, 0.185);
  const armDrop = sdCapsule(ax, y, z, 0.59, -0.52, -0.02, 0.65, -0.92, -0.02, 0.175);
  let shirt = smin(torsoMain, upperChest, 0.085);
  shirt = smin(shirt, shoulder, 0.105);
  shirt = smin(shirt, armDrop, 0.09);

  if (y < -0.22 && shirt < 0.08) {
    const fold = (noise3(x * 7.5, y * 5.0, z * 7.5) - 0.5) * 0.014;
    shirt += fold;
  }

  // Crew-neck collar rim resting smoothly flush on the clavicles & chest
  const collarTiltY = y + 0.270 + z * 0.34;
  const collarRing = sdTorus(x, collarTiltY, z - 0.012, 0.178, 0.020);
  shirt = smin(shirt, collarRing, 0.018);

  bust = smin(bust, shirt, 0.042);

  // Clean open cut at bottom
  const bottomCut = -0.88 - y;
  bust = Math.max(bust, bottomCut);

  return bust;
}

// ---------- Marching Cubes Extractor ----------
function runMarchingCubes(nx, ny, nz, bounds) {
  const [minX, maxX, minY, maxY, minZ, maxZ] = bounds;
  const dx = (maxX - minX) / (nx - 1);
  const dy = (maxY - minY) / (ny - 1);
  const dz = (maxZ - minZ) / (nz - 1);

  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    const z = minZ + k * dz;
    for (let j = 0; j < ny; j++) {
      const y = minY + j * dy;
      for (let i = 0; i < nx; i++) {
        const x = minX + i * dx;
        field[i + nx * (j + ny * k)] = bustSDF(x, y, z);
      }
    }
  }

  function sdfNormal(x, y, z) {
    const e = 0.0035;
    const gx = bustSDF(x + e, y, z) - bustSDF(x - e, y, z);
    const gy = bustSDF(x, y + e, z) - bustSDF(x, y - e, z);
    const gz = bustSDF(x, y, z + e) - bustSDF(x, y, z - e);
    const len = Math.hypot(gx, gy, gz) || 1;
    return [gx / len, gy / len, gz / len];
  }

  const positions = [];
  const normals = [];

  const interp = (p1, p2, v1, v2) => {
    const t = Math.abs(v2 - v1) < 1e-6 ? 0.5 : -v1 / (v2 - v1);
    const ct = Math.max(0, Math.min(1, t));
    return [
      p1[0] + ct * (p2[0] - p1[0]),
      p1[1] + ct * (p2[1] - p1[1]),
      p1[2] + ct * (p2[2] - p1[2]),
    ];
  };

  const edgePairs = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const vertList = new Array(12);

  for (let k = 0; k < nz - 1; k++) {
    const z0 = minZ + k * dz;
    const z1 = z0 + dz;
    for (let j = 0; j < ny - 1; j++) {
      const y0 = minY + j * dy;
      const y1 = y0 + dy;
      for (let i = 0; i < nx - 1; i++) {
        const x0 = minX + i * dx;
        const x1 = x0 + dx;

        const idx0 = i + nx * (j + ny * k);
        const v = [
          field[idx0],
          field[idx0 + 1],
          field[idx0 + 1 + nx * ny],
          field[idx0 + nx * ny],
          field[idx0 + nx],
          field[idx0 + 1 + nx],
          field[idx0 + 1 + nx + nx * ny],
          field[idx0 + nx + nx * ny],
        ];

        let cubeIdx = 0;
        if (v[0] < 0) cubeIdx |= 1;
        if (v[1] < 0) cubeIdx |= 2;
        if (v[2] < 0) cubeIdx |= 4;
        if (v[3] < 0) cubeIdx |= 8;
        if (v[4] < 0) cubeIdx |= 16;
        if (v[5] < 0) cubeIdx |= 32;
        if (v[6] < 0) cubeIdx |= 64;
        if (v[7] < 0) cubeIdx |= 128;

        const edges = edgeTable[cubeIdx];
        if (edges === 0) continue;

        const corners = [
          [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
          [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
        ];

        for (let e = 0; e < 12; e++) {
          if (edges & (1 << e)) {
            const [a, b] = edgePairs[e];
            vertList[e] = interp(corners[a], corners[b], v[a], v[b]);
          }
        }

        const triOffset = cubeIdx * 16;
        for (let t = 0; triTable[triOffset + t] !== -1; t += 3) {
          const pA = vertList[triTable[triOffset + t]];
          const pB = vertList[triTable[triOffset + t + 1]];
          const pC = vertList[triTable[triOffset + t + 2]];

          const nA = sdfNormal(pA[0], pA[1], pA[2]);
          const e1x = pB[0] - pA[0], e1y = pB[1] - pA[1], e1z = pB[2] - pA[2];
          const e2x = pC[0] - pA[0], e2y = pC[1] - pA[1], e2z = pC[2] - pA[2];
          const cx = e1y * e2z - e1z * e2y;
          const cy = e1z * e2x - e1x * e2z;
          const cz = e1x * e2y - e1y * e2x;
          const dot = cx * nA[0] + cy * nA[1] + cz * nA[2];

          const tri = dot >= 0 ? [pA, pB, pC] : [pA, pC, pB];
          for (const pt of tri) {
            positions.push(pt[0], pt[1], pt[2]);
            const n = sdfNormal(pt[0], pt[1], pt[2]);
            normals.push(n[0], n[1], n[2]);
          }
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

// ---------- Tapered 3D Messy Fringe & Tousled Hair Locks ----------
function createHairStrandGeometry(points, baseRadius, radialSegs = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const segs = 12;
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [];
  const rings = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = baseRadius * Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.88 + 0.12) * (1 - t * 0.76);
    const ring = [];
    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const vx = pt.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r;
      const vy = pt.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r;
      const vz = pt.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r * 0.74;
      ring.push([vx, vy, vz]);
    }
    rings.push(ring);
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      const a = rings[i][j];
      const b = rings[i + 1][j];
      const c = rings[i + 1][jn];
      const d = rings[i][jn];
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      pos.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function buildLakshayHairLocks() {
  const strandGeos = [];
  let seed = 8741;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. 28 Eyebrow-Grazing Messy Fringe Locks matching reference photo's layered bangs!
  // Center strands dip right between/over eyebrows (y ≈ 0.305..0.345), outer sweep down near temples (y ≈ 0.33..0.37)
  for (let i = 0; i < 28; i++) {
    const u = (i / 27) * 2 - 1; // -1..1
    const startX = u * 0.16 + (rnd() - 0.5) * 0.03;
    const endX = u * 0.235 + (rnd() - 0.5) * 0.04;
    const centerDip = Math.abs(u) < 0.25 ? -0.025 : 0.0;
    const tipY = 0.325 + Math.abs(u) * 0.035 + centerDip + (rnd() - 0.3) * 0.05;
    const liftZ = 0.255 + (1 - Math.abs(u)) * 0.045 + rnd() * 0.02;
    const pts = [
      [startX * 0.55, 0.65 + rnd() * 0.02, 0.06 + rnd() * 0.03],
      [startX * 0.90, 0.55 + rnd() * 0.02, 0.21 + rnd() * 0.025],
      [endX * 0.90, 0.43 + rnd() * 0.02, liftZ],
      [endX, tipY, liftZ - 0.035 - Math.abs(u) * 0.055],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.024 + rnd() * 0.011, 5));
  }

  // 2. 16 Tousled Volume Crown & Side-Puff Locks (resting cleanly along the crown silhouette)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.22;
    const r0 = 0.05 + rnd() * 0.07;
    const r1 = 0.235 + Math.abs(Math.cos(a)) * 0.040 + rnd() * 0.025;
    const pts = [
      [Math.cos(a) * r0, 0.675 + rnd() * 0.015, Math.sin(a) * r0],
      [Math.cos(a) * (r0 + r1) * 0.55, 0.640 + rnd() * 0.02, Math.sin(a) * (r0 + r1) * 0.52],
      [Math.cos(a + 0.14) * r1, 0.47 + rnd() * 0.04, Math.sin(a + 0.14) * r1 * 0.85],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.028 + rnd() * 0.012, 5));
  }

  // 3. 12 Side/Temple Wisps & Sideburns blending into cheekbones & above ears
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const zOff = 0.12 - i * 0.048;
      const flare = 0.265 + (i < 3 ? 0.025 : 0.0);
      const pts = [
        [side * (0.21 + rnd() * 0.02), 0.53, zOff],
        [side * (flare + rnd() * 0.02), 0.42, zOff + 0.01],
        [side * (0.235 + rnd() * 0.015), 0.28 + i * 0.012, zOff - 0.015],
      ];
      strandGeos.push(createHairStrandGeometry(pts, 0.020 + rnd() * 0.008, 5));
    }
  }

  return strandGeos;
}

// ---------- Minimal Binary GLB 2.0 Exporter ----------
function writeBinaryGLB(geometry, outPath) {
  const posAttr = geometry.getAttribute('position');
  const normAttr = geometry.getAttribute('normal');
  const posArr = new Float32Array(posAttr.array);
  const normArr = new Float32Array(normAttr.array);
  const vertexCount = posAttr.count;

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vertexCount; i++) {
    const x = posArr[i * 3];
    const y = posArr[i * 3 + 1];
    const z = posArr[i * 3 + 2];
    if (x < min[0]) min[0] = x;
    if (y < min[1]) min[1] = y;
    if (z < min[2]) min[2] = z;
    if (x > max[0]) max[0] = x;
    if (y > max[1]) max[1] = y;
    if (z > max[2]) max[2] = z;
  }

  const posByteLen = posArr.byteLength;
  const normByteLen = normArr.byteLength;
  const binTotalUnpadded = posByteLen + normByteLen;
  const binPad = (4 - (binTotalUnpadded % 4)) % 4;
  const binBuffer = Buffer.alloc(binTotalUnpadded + binPad);
  Buffer.from(posArr.buffer).copy(binBuffer, 0);
  Buffer.from(normArr.buffer).copy(binBuffer, posByteLen);

  const gltfJson = {
    asset: { version: '2.0', generator: 'lakshay-photo-hull-sculptor' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'LakshayBust' }],
    meshes: [
      {
        name: 'LakshayBustMesh',
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1 },
            mode: 4,
          },
        ],
      },
    ],
    buffers: [{ byteLength: binBuffer.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posByteLen, target: 34962 },
      { buffer: 0, byteOffset: posByteLen, byteLength: normByteLen, target: 34962 },
    ],
    accessors: [
      {
        bufferView: 0,
        byteOffset: 0,
        componentType: 5126,
        count: vertexCount,
        type: 'VEC3',
        min,
        max,
      },
      {
        bufferView: 1,
        byteOffset: 0,
        componentType: 5126,
        count: vertexCount,
        type: 'VEC3',
      },
    ],
  };

  const jsonStr = JSON.stringify(gltfJson);
  const jsonBufRaw = Buffer.from(jsonStr, 'utf8');
  const jsonPad = (4 - (jsonBufRaw.byteLength % 4)) % 4;
  const jsonBuffer = Buffer.concat([jsonBufRaw, Buffer.alloc(jsonPad, 0x20)]);

  const totalLength = 12 + 8 + jsonBuffer.byteLength + 8 + binBuffer.byteLength;
  const glb = Buffer.alloc(totalLength);

  glb.writeUInt32LE(0x46546c67, 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(totalLength, 8);

  glb.writeUInt32LE(jsonBuffer.byteLength, 12);
  glb.writeUInt32LE(0x4e4f534a, 16);
  jsonBuffer.copy(glb, 20);

  const binChunkOffset = 20 + jsonBuffer.byteLength;
  glb.writeUInt32LE(binBuffer.byteLength, binChunkOffset);
  glb.writeUInt32LE(0x004e4942, binChunkOffset + 4);
  binBuffer.copy(glb, binChunkOffset + 8);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, glb);
  return { vertexCount, triangles: vertexCount / 3, bytes: glb.byteLength, min, max };
}

console.log('Sculpting photo-matched Lakshay bust via Marching Cubes SDF...');
const baseBust = runMarchingCubes(66, 78, 54, [-0.78, 0.78, -0.90, 0.78, -0.36, 0.42]);
const hairLocks = buildLakshayHairLocks();
const merged = mergeGeometries([baseBust, ...hairLocks], false);

const outFile = path.resolve('public/lakshay-bust.glb');
const stats = writeBinaryGLB(merged, outFile);
console.log('Generated:', stats);
