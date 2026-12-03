import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/examples/jsm/objects/MarchingCubes.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

// ---------- Lakshay Real-Photo Proportioned Bust SDF ----------
// Derived directly from Front (38fcf254), Right Profile (aa7efef6), Left Profile (6070de27):
// - Crown height: y = +0.685, chin bottom: y = +0.042
// - Broad masculine square jaw: cheek halfW ≈ 0.224, gonial jaw angle halfW ≈ 0.205, chin z ≈ +0.268
// - Prominent convex / aquiline nose arch: deep nasion (y=0.335, z=0.234), curved bridge -> bold tip (y=0.244, z=0.328)
// - Forward-projecting tousled diagonal fringe & full occiput hair (zB ≈ -0.33, halfW ≈ 0.285)
// - Relaxed hoodie collar fold & chest/shoulders matching the uploaded photos
function bustSDF(x, y, z) {
  const ax = Math.abs(x);

  // 1. Cranium & Face Volume (wider jaw & stronger anterior projection matching real profile)
  const cranium = sdEllipsoid(x, y, z, 0.0, 0.41, -0.04, 0.238, 0.258, 0.295);
  const upperFace = sdEllipsoid(x, y, z, 0.0, 0.27, 0.085, 0.215, 0.205, 0.195);
  const lowerFace = sdEllipsoid(x, y, z, 0.0, 0.145, 0.125, 0.182, 0.125, 0.155);
  let head = smin(cranium, upperFace, 0.065);
  head = smin(head, lowerFace, 0.055);

  // Strong, Wide, Squared-Off Jawline (Gonion nearly as wide as cheekbones + crisp flat horizontal lower edge!)
  const jawRamus = sdCapsule(ax, y, z, 0.192, 0.255, 0.005, 0.172, 0.105, 0.055, 0.050);
  const jawAngle = sdEllipsoid(ax, y, z, 0.165, 0.108, 0.075, 0.048, 0.045, 0.055);
  const jawBody = sdCapsule(ax, y, z, 0.165, 0.105, 0.075, 0.068, 0.078, 0.222, 0.046);
  const chinPad = sdEllipsoid(x, y, z, 0.0, 0.082, 0.226, 0.088, 0.046, 0.060);
  head = smin(head, jawRamus, 0.036);
  head = smin(head, jawAngle, 0.032);
  head = smin(head, jawBody, 0.035);
  head = smin(head, chinPad, 0.035);

  // Clean horizontal submental jaw underside & throat undercut (matches sharp horizontal jaw contour in profile)
  const submentalCut = sdEllipsoid(x, y, z, 0.0, 0.002, 0.215, 0.175, 0.045, 0.140);
  head = smax(head, -submentalCut, 0.024);

  // Broad Cheekbones & Sub-cheek fullness
  const cheekbone = sdEllipsoid(ax, y, z, 0.138, 0.262, 0.175, 0.065, 0.050, 0.056);
  head = smin(head, cheekbone, 0.038);

  // 2. Facial Features Matched to Real Front + Profile Photos
  // Deep Nasion & Eye Socket Recess (profile shows distinct dip between brow & dorsal nose arch!)
  const nasionIndent = sdEllipsoid(x, y, z, 0.0, 0.335, 0.262, 0.036, 0.024, 0.034);
  const eyeSocket = sdEllipsoid(ax, y, z, 0.076, 0.318, 0.258, 0.050, 0.026, 0.038);
  head = smax(head, -nasionIndent, 0.014);
  head = smax(head, -eyeSocket, 0.018);

  // Subtle Eye Globe / Eyelids inside sockets
  const eyeMound = sdEllipsoid(ax, y, z, 0.074, 0.316, 0.238, 0.028, 0.017, 0.022);
  head = smin(head, eyeMound, 0.012);

  // Straight Strong Eyebrows
  const browRidge = sdCapsule(ax, y, z, 0.020, 0.352, 0.246, 0.125, 0.350, 0.210, 0.019);
  head = smin(head, browRidge, 0.018);

  // Prominent Convex / Aquiline Nose Arch + Bold Wide Tip & Flared Nostrils
  // Upper bridge -> mid dorsal arch hump -> strong protruding tip -> alae
  const upperBridge = sdCapsule(x, y, z, 0.0, 0.328, 0.236, 0.0, 0.282, 0.296, 0.024);
  const midDorsalHump = sdEllipsoid(x, y, z, 0.0, 0.280, 0.298, 0.026, 0.028, 0.030);
  const lowerBridge = sdCapsule(x, y, z, 0.0, 0.282, 0.296, 0.0, 0.244, 0.318, 0.027);
  const noseTip = sdEllipsoid(x, y, z, 0.0, 0.240, 0.318, 0.035, 0.028, 0.036);
  const noseAla = sdEllipsoid(ax, y, z, 0.039, 0.232, 0.282, 0.024, 0.018, 0.025);
  const noseSeptum = sdEllipsoid(x, y, z, 0.0, 0.226, 0.296, 0.017, 0.014, 0.022);
  head = smin(head, upperBridge, 0.014);
  head = smin(head, midDorsalHump, 0.014);
  head = smin(head, lowerBridge, 0.014);
  head = smin(head, noseTip, 0.014);
  head = smin(head, noseAla, 0.013);
  head = smin(head, noseSeptum, 0.010);

  // Fuller Sculptural Lips + Distinct Mentolabial Sulcus (noticeable in aa7efef6 & 38fcf254)
  const upperLip = sdEllipsoid(x, y, z, 0.0, 0.184, 0.272, 0.049, 0.015, 0.024);
  const lowerLip = sdEllipsoid(x, y, z, 0.0, 0.160, 0.268, 0.044, 0.016, 0.024);
  const lipPart = sdEllipsoid(x, y, z, 0.0, 0.172, 0.292, 0.050, 0.006, 0.013);
  const mentoDip = sdEllipsoid(x, y, z, 0.0, 0.128, 0.276, 0.056, 0.017, 0.026);
  head = smin(head, upperLip, 0.012);
  head = smin(head, lowerLip, 0.012);
  head = smax(head, -lipPart, 0.008);
  head = smax(head, -mentoDip, 0.013);

  // Ears positioned slightly back & angled per real side profile
  const ear = sdEllipsoid(ax, y, z, 0.226, 0.278, -0.025, 0.024, 0.068, 0.044);
  const earHollow = sdEllipsoid(ax, y, z, 0.240, 0.278, -0.017, 0.014, 0.042, 0.024);
  head = smin(head, ear, 0.016);
  head = smax(head, -earHollow, 0.010);

  // 3. Hair Cap & Real Tousled Silhouette (compact crown width, full back occiput, diagonal messy sweep!)
  const hairTop = sdEllipsoid(x, y, z, 0.0, 0.495, -0.025, 0.272, 0.195, 0.298);
  const hairBack = sdEllipsoid(x, y, z, 0.0, 0.360, -0.175, 0.235, 0.225, 0.175);
  const hairNape = sdEllipsoid(x, y, z, 0.0, 0.180, -0.155, 0.158, 0.125, 0.098);
  const hairSideUpper = sdEllipsoid(ax, y, z, 0.212, 0.445, -0.010, 0.072, 0.125, 0.195);
  // Forward projecting messy fringe mass resting over upper forehead (z up to ~0.34)
  const hairFringeMass = sdEllipsoid(x + 0.015, y, z, 0.0, 0.445, 0.195, 0.205, 0.095, 0.145);

  let hairVol = smin(hairTop, hairBack, 0.075);
  hairVol = smin(hairVol, hairNape, 0.055);
  hairVol = smin(hairVol, hairSideUpper, 0.055);
  hairVol = smin(hairVol, hairFringeMass, 0.060);

  // Asymmetrical diagonal fringe cutoff matching front photo (sweeping lower on viewer-right / +x side toward center-left brow!)
  const asymTilt = -x * 0.085;
  const fringeWave = Math.sin(x * 38.0 + 0.8) * 0.015 + Math.cos(x * 68.0) * 0.008;
  const faceOpening = sdEllipsoid(
    x,
    y - asymTilt - fringeWave,
    z,
    0.0,
    0.198,
    0.230,
    0.208,
    0.168,
    0.175
  );
  hairVol = smax(hairVol, -faceOpening, 0.024);

  // Tousled hair strands & organic wave ridges
  if (hairVol < 0.09 && y > 0.14) {
    const angle = Math.atan2(z + 0.02, x);
    const clumpA = Math.sin(angle * 18.0 + y * 15.0) * 0.012;
    const clumpB = (noise3(x * 18.0, y * 16.0, z * 18.0) - 0.5) * 0.022;
    hairVol += clumpA + clumpB;
  }

  let bust = smin(head, hairVol, 0.022);

  // 4. Strong Athletic Neck & Trapezius (matches aa7efef6 & 38fcf254!)
  const neckCore = sdCapsule(x, y, z, 0.0, 0.12, -0.028, 0.0, -0.25, -0.048, 0.144);
  const neckMuscle = sdCapsule(ax, y, z, 0.105, 0.12, -0.02, 0.032, -0.21, 0.088, 0.035);
  const trap = sdCapsule(ax, y, z, 0.095, -0.17, -0.055, 0.40, -0.34, -0.03, 0.128);
  let neckAll = smin(neckCore, neckMuscle, 0.032);
  neckAll = smin(neckAll, trap, 0.068);
  bust = smin(bust, neckAll, 0.038);

  // 5. Relaxed Hoodie Torso, Folded Hood Collar & Broad Shoulders (matches all 3 real photos!)
  const torsoMain = sdEllipsoid(x, y, z, 0.0, -0.66, -0.010, 0.54, 0.46, 0.285);
  const upperChest = sdEllipsoid(x, y, z, 0.0, -0.35, -0.010, 0.38, 0.19, 0.225);
  const shoulder = sdCapsule(ax, y, z, 0.25, -0.35, -0.02, 0.61, -0.56, -0.02, 0.192);
  const armDrop = sdCapsule(ax, y, z, 0.61, -0.52, -0.02, 0.67, -0.92, -0.02, 0.180);
  let shirt = smin(torsoMain, upperChest, 0.085);
  shirt = smin(shirt, shoulder, 0.105);
  shirt = smin(shirt, armDrop, 0.09);

  // Draped Hoodie Collar & Hood Fold behind neck/shoulders (visible clearly in aa7efef6 & 6070de27)
  const hoodBackFold = sdEllipsoid(x, y, z, 0.0, -0.21, -0.175, 0.285, 0.105, 0.125);
  const collarTiltY = y + 0.250 + z * 0.38;
  const hoodieCollar = sdTorus(x, collarTiltY, z - 0.012, 0.202, 0.036);
  const collarOverlap = sdCapsule(x, y, z, -0.05, -0.255, 0.145, 0.05, -0.295, 0.155, 0.026);
  shirt = smin(shirt, hoodBackFold, 0.045);
  shirt = smin(shirt, hoodieCollar, 0.026);
  shirt = smin(shirt, collarOverlap, 0.018);

  if (y < -0.20 && shirt < 0.08) {
    const fold = (noise3(x * 7.0, y * 5.0, z * 7.0) - 0.5) * 0.015;
    shirt += fold;
  }

  bust = smin(bust, shirt, 0.042);

  // Clean bottom slice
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
    for (let j = 0; j < ny - 1; j++) {
      const y0 = minY + j * dy;
      for (let i = 0; i < nx - 1; i++) {
        const x0 = minX + i * dx;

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
          [x0, y0, z0], [x0 + dx, y0, z0], [x0 + dx, y0, z0 + dz], [x0, y0, z0 + dz],
          [x0, y0 + dy, z0], [x0 + dx, y0 + dy, z0], [x0 + dx, y0 + dy, z0 + dz], [x0, y0 + dy, z0 + dz],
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

// ---------- Tapered 3D Hair Strands (Asymmetrical Sweep + Forward Spiky Fringe) ----------
function createHairStrandGeometry(points, baseRadius, radialSegs = 5) {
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
  let seed = 9157;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. 28 Forward-Jutting Diagonal Messy Fringe Locks (matching aa7efef6/38fcf254 forward hair tufts!)
  // Sweep slightly toward -x (viewer left) with upturned/forward tips peeking ahead of forehead (z up to 0.365)
  for (let i = 0; i < 28; i++) {
    const u = (i / 27) * 2 - 1; // -1..1
    const startX = u * 0.16 + 0.025 + (rnd() - 0.5) * 0.03;
    const sweepBias = -0.045;
    const endX = u * 0.215 + sweepBias + (rnd() - 0.5) * 0.04;
    const centerTipDrop = -0.028 * (1 - Math.abs(u));
    const tipY = 0.358 + centerTipDrop + u * 0.022 + (rnd() - 0.4) * 0.055;
    const liftZ = 0.285 + (1 - Math.abs(u)) * 0.068 + rnd() * 0.030;
    const pts = [
      [startX * 0.55, 0.65 + rnd() * 0.02, 0.04 + rnd() * 0.04],
      [startX * 0.88, 0.54 + rnd() * 0.02, 0.22 + rnd() * 0.03],
      [endX * 0.90, 0.44 + rnd() * 0.025, liftZ],
      [endX, tipY, liftZ - 0.015 - Math.abs(u) * 0.055],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.022 + rnd() * 0.011, 5));
  }

  // 2. 14 Crown & Back Layered Locks (sleeker crown profile, fuller back occiput)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.22;
    const r0 = 0.05 + rnd() * 0.06;
    const r1 = 0.225 + Math.abs(Math.cos(a)) * 0.030 + rnd() * 0.022;
    const pts = [
      [Math.cos(a) * r0, 0.665 + rnd() * 0.015, Math.sin(a) * r0 - 0.02],
      [Math.cos(a) * (r0 + r1) * 0.55, 0.630 + rnd() * 0.02, Math.sin(a) * (r0 + r1) * 0.52 - 0.02],
      [Math.cos(a + 0.12) * r1, 0.46 + rnd() * 0.04, Math.sin(a + 0.12) * r1 * 0.88 - 0.02],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.025 + rnd() * 0.010, 5));
  }

  // 3. 10 Temple / Sideburn Locks framing ears cleanly
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const zOff = 0.09 - i * 0.045;
      const pts = [
        [side * (0.20 + rnd() * 0.02), 0.50, zOff],
        [side * (0.24 + rnd() * 0.015), 0.40, zOff + 0.005],
        [side * (0.228 + rnd() * 0.012), 0.28 + i * 0.012, zOff - 0.01],
      ];
      strandGeos.push(createHairStrandGeometry(pts, 0.018 + rnd() * 0.007, 5));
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
    asset: { version: '2.0', generator: 'lakshay-real-photo-sculptor' },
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

console.log('Sculpting real-photo-matched Lakshay bust via Marching Cubes SDF...');
const baseBust = runMarchingCubes(66, 78, 56, [-0.78, 0.78, -0.90, 0.76, -0.38, 0.42]);
const hairLocks = buildLakshayHairLocks();
const merged = mergeGeometries([baseBust, ...hairLocks], false);

const outFile = path.resolve('public/lakshay-bust.glb');
const stats = writeBinaryGLB(merged, outFile);
console.log('Generated:', stats);
