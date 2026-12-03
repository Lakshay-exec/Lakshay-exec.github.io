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

// ---------- Lakshay Diamond-Shaped Human Sculpt SDF ----------
// Classic natural Diamond Face proportions (matching 32adeddc.jpg + user feedback):
// - Narrower temples (rx ≈ 0.172) flaring gently to widest high cheekbones (rx ≈ 0.192 at y ≈ 0.255)
// - Smooth, organic human jawline tapering cleanly inward through slender gonial corner (x ≈ 0.132, y ≈ 0.155)
//   down into a softly defined human chin (rx ≈ 0.056 at y ≈ 0.058, z ≈ +0.220) — zero boxy square shelves!
// - Subtle cheek hollow below zygomatic arch so diamond bone structure catches light naturally
// - Prominent convex / rounded bigger nose bridge & tip (y = 0.240, z = 0.318)
// - Tousled messy hair with diagonal forward fringe & clean crew-neck shoulders
function bustSDF(x, y, z) {
  const ax = Math.abs(x);

  // 1. Cranium & Diamond-Oval Human Face Core
  const cranium = sdEllipsoid(x, y, z, 0.0, 0.42, -0.035, 0.220, 0.255, 0.280);
  // Narrower upper forehead/temples, fuller high cheekbone region, tapering down cleanly
  const faceUpper = sdEllipsoid(x, y, z, 0.0, 0.275, 0.068, 0.184, 0.185, 0.185);
  let head = smin(cranium, faceUpper, 0.065);

  // Prominent High Cheekbones (widest bony point of the diamond silhouette!)
  const zygoma = sdEllipsoid(ax, y, z, 0.128, 0.262, 0.155, 0.062, 0.044, 0.060);
  head = smin(head, zygoma, 0.040);

  // Tapered Natural Human Jawline (flows diagonally inward from ear/cheek to chin)
  const jawSlope = sdCapsule(ax, y, z, 0.148, 0.235, 0.020, 0.042, 0.068, 0.205, 0.046);
  const chin = sdEllipsoid(x, y, z, 0.0, 0.062, 0.214, 0.056, 0.046, 0.056);
  head = smin(head, jawSlope, 0.045);
  head = smin(head, chin, 0.042);

  // Subtle Natural Buccal/Sub-Malar Hollow (accentuates diamond cheekbones smoothly!)
  const cheekHollow = sdEllipsoid(ax, y, z, 0.118, 0.185, 0.175, 0.036, 0.038, 0.032);
  head = smax(head, -cheekHollow, 0.025);

  // Gentle Anatomical Submental Neck-to-Chin Curve (natural sloped throat transition, NOT flat box!)
  const throatCurve = sdCapsule(x, y, z, 0.0, 0.005, 0.195, 0.0, -0.025, 0.105, 0.065);
  head = smax(head, -throatCurve, 0.032);

  // 2. Sculpted Facial Features
  // Deep Nasion & Orbital Recess
  const nasionIndent = sdEllipsoid(x, y, z, 0.0, 0.335, 0.250, 0.034, 0.022, 0.032);
  const eyeSocket = sdEllipsoid(ax, y, z, 0.072, 0.315, 0.245, 0.048, 0.026, 0.036);
  head = smax(head, -nasionIndent, 0.015);
  head = smax(head, -eyeSocket, 0.018);

  // Subtle Soft Eyelids inside Orbital Socket
  const eyeMound = sdEllipsoid(ax, y, z, 0.070, 0.314, 0.228, 0.028, 0.017, 0.022);
  head = smin(head, eyeMound, 0.012);

  // Brow Ridge
  const browRidge = sdCapsule(ax, y, z, 0.018, 0.350, 0.238, 0.118, 0.346, 0.198, 0.018);
  head = smin(head, browRidge, 0.018);

  // Bigger Prominent Convex Nose (smooth dorsal arch -> fuller wide tip -> flared alae)
  const upperBridge = sdCapsule(x, y, z, 0.0, 0.326, 0.228, 0.0, 0.278, 0.292, 0.023);
  const midDorsalHump = sdEllipsoid(x, y, z, 0.0, 0.275, 0.294, 0.025, 0.027, 0.028);
  const lowerBridge = sdCapsule(x, y, z, 0.0, 0.278, 0.292, 0.0, 0.242, 0.314, 0.026);
  const noseTip = sdEllipsoid(x, y, z, 0.0, 0.238, 0.314, 0.034, 0.027, 0.035);
  const noseAla = sdEllipsoid(ax, y, z, 0.036, 0.230, 0.278, 0.022, 0.017, 0.023);
  const noseSeptum = sdEllipsoid(x, y, z, 0.0, 0.224, 0.292, 0.015, 0.013, 0.020);
  head = smin(head, upperBridge, 0.015);
  head = smin(head, midDorsalHump, 0.015);
  head = smin(head, lowerBridge, 0.015);
  head = smin(head, noseTip, 0.014);
  head = smin(head, noseAla, 0.013);
  head = smin(head, noseSeptum, 0.010);

  // Sculpted Upper/Lower Lips + Philtrum + Mentolabial Sulcus
  const upperLip = sdEllipsoid(x, y, z, 0.0, 0.178, 0.258, 0.046, 0.014, 0.022);
  const lowerLip = sdEllipsoid(x, y, z, 0.0, 0.155, 0.252, 0.041, 0.015, 0.022);
  const lipPart = sdEllipsoid(x, y, z, 0.0, 0.167, 0.276, 0.046, 0.0055, 0.012);
  const mentoDip = sdEllipsoid(x, y, z, 0.0, 0.122, 0.256, 0.048, 0.015, 0.022);
  head = smin(head, upperLip, 0.012);
  head = smin(head, lowerLip, 0.012);
  head = smax(head, -lipPart, 0.008);
  head = smax(head, -mentoDip, 0.012);

  // Ears
  const ear = sdEllipsoid(ax, y, z, 0.205, 0.276, -0.022, 0.023, 0.066, 0.042);
  const earHollow = sdEllipsoid(ax, y, z, 0.219, 0.276, -0.014, 0.013, 0.040, 0.022);
  head = smin(head, ear, 0.016);
  head = smax(head, -earHollow, 0.010);

  // 3. Textured Tousled Crown & Layered Forward Fringe (matching 32adeddc.jpg silhouettes)
  const hairTop = sdEllipsoid(x, y, z, 0.0, 0.505, -0.015, 0.275, 0.205, 0.295);
  const hairSidePuff = sdEllipsoid(ax, y, z, 0.205, 0.455, -0.005, 0.078, 0.125, 0.195);
  const hairBack = sdEllipsoid(x, y, z, 0.0, 0.365, -0.165, 0.228, 0.220, 0.165);
  const hairNape = sdEllipsoid(x, y, z, 0.0, 0.185, -0.145, 0.150, 0.115, 0.092);
  const hairFringeMass = sdEllipsoid(x + 0.012, y, z, 0.0, 0.440, 0.185, 0.198, 0.095, 0.145);

  let hairVol = smin(hairTop, hairSidePuff, 0.060);
  hairVol = smin(hairVol, hairBack, 0.072);
  hairVol = smin(hairVol, hairNape, 0.055);
  hairVol = smin(hairVol, hairFringeMass, 0.058);

  // Clean asymmetrical wavy fringe border above eyebrows
  const asymTilt = -x * 0.065;
  const fringeWave = Math.sin(x * 38.0 + 0.7) * 0.014 + Math.cos(x * 66.0) * 0.008;
  const faceOpening = sdEllipsoid(
    x,
    y - asymTilt - fringeWave,
    z,
    0.0,
    0.198,
    0.222,
    0.196,
    0.166,
    0.172
  );
  hairVol = smax(hairVol, -faceOpening, 0.024);

  if (hairVol < 0.09 && y > 0.14) {
    const angle = Math.atan2(z + 0.02, x);
    const clumpA = Math.sin(angle * 18.0 + y * 15.0) * 0.012;
    const clumpB = (noise3(x * 18.0, y * 16.0, z * 18.0) - 0.5) * 0.022;
    hairVol += clumpA + clumpB;
  }

  let bust = smin(head, hairVol, 0.022);

  // 4. Lean Athletic Human Neck & Trapezius (noticeably slenderer than diamond cheekbones!)
  const neckCore = sdCapsule(x, y, z, 0.0, 0.11, -0.022, 0.0, -0.25, -0.045, 0.128);
  const neckMuscle = sdCapsule(ax, y, z, 0.095, 0.12, -0.018, 0.030, -0.21, 0.082, 0.030);
  const trap = sdCapsule(ax, y, z, 0.085, -0.17, -0.050, 0.38, -0.34, -0.03, 0.118);
  let neckAll = smin(neckCore, neckMuscle, 0.030);
  neckAll = smin(neckAll, trap, 0.068);
  bust = smin(bust, neckAll, 0.038);

  // 5. Relaxed Crew-Neck Tee Shoulders & Upper Chest (clean balanced silhouette)
  const torsoMain = sdEllipsoid(x, y, z, 0.0, -0.66, -0.010, 0.50, 0.45, 0.265);
  const upperChest = sdEllipsoid(x, y, z, 0.0, -0.35, -0.010, 0.35, 0.18, 0.210);
  const shoulder = sdCapsule(ax, y, z, 0.24, -0.35, -0.02, 0.58, -0.56, -0.02, 0.185);
  const armDrop = sdCapsule(ax, y, z, 0.58, -0.52, -0.02, 0.64, -0.92, -0.02, 0.175);
  let shirt = smin(torsoMain, upperChest, 0.085);
  shirt = smin(shirt, shoulder, 0.105);
  shirt = smin(shirt, armDrop, 0.09);

  if (y < -0.22 && shirt < 0.08) {
    const fold = (noise3(x * 7.5, y * 5.0, z * 7.5) - 0.5) * 0.014;
    shirt += fold;
  }

  // Crew-neck collar rim matching reference sheet
  const collarTiltY = y + 0.265 + z * 0.34;
  const collarRing = sdTorus(x, collarTiltY, z - 0.012, 0.172, 0.020);
  shirt = smin(shirt, collarRing, 0.016);

  bust = smin(bust, shirt, 0.042);

  // Clean bottom slice
  const bottomCut = -0.88 - y;
  bust = Math.max(bust, bottomCut);

  return bust;
}

// ---------- Marching Cubes Extractor (Higher Resolution 74x88x62 for Crisp Facial Planes) ----------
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
    const e = 0.003;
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

// ---------- Tapered 3D Hair Strands ----------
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

  // 1. 28 Eyebrow-Grazing Forward Fringe Locks
  for (let i = 0; i < 28; i++) {
    const u = (i / 27) * 2 - 1;
    const startX = u * 0.155 + 0.02 + (rnd() - 0.5) * 0.03;
    const sweepBias = -0.035;
    const endX = u * 0.21 + sweepBias + (rnd() - 0.5) * 0.04;
    const centerTipDrop = -0.026 * (1 - Math.abs(u));
    const tipY = 0.352 + centerTipDrop + u * 0.018 + (rnd() - 0.4) * 0.05;
    const liftZ = 0.275 + (1 - Math.abs(u)) * 0.060 + rnd() * 0.028;
    const pts = [
      [startX * 0.55, 0.66 + rnd() * 0.02, 0.04 + rnd() * 0.04],
      [startX * 0.88, 0.55 + rnd() * 0.02, 0.21 + rnd() * 0.03],
      [endX * 0.90, 0.44 + rnd() * 0.025, liftZ],
      [endX, tipY, liftZ - 0.018 - Math.abs(u) * 0.052],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.022 + rnd() * 0.011, 5));
  }

  // 2. 14 Crown & Back Layered Volume Locks
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.22;
    const r0 = 0.05 + rnd() * 0.06;
    const r1 = 0.228 + Math.abs(Math.cos(a)) * 0.035 + rnd() * 0.022;
    const pts = [
      [Math.cos(a) * r0, 0.675 + rnd() * 0.015, Math.sin(a) * r0 - 0.015],
      [Math.cos(a) * (r0 + r1) * 0.55, 0.640 + rnd() * 0.02, Math.sin(a) * (r0 + r1) * 0.52 - 0.015],
      [Math.cos(a + 0.12) * r1, 0.46 + rnd() * 0.04, Math.sin(a + 0.12) * r1 * 0.88 - 0.015],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.025 + rnd() * 0.010, 5));
  }

  // 3. 10 Temple / Sideburn Wisps
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const zOff = 0.085 - i * 0.045;
      const pts = [
        [side * (0.195 + rnd() * 0.02), 0.50, zOff],
        [side * (0.235 + rnd() * 0.015), 0.40, zOff + 0.005],
        [side * (0.215 + rnd() * 0.012), 0.28 + i * 0.012, zOff - 0.01],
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
    asset: { version: '2.0', generator: 'lakshay-diamond-sculptor' },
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

console.log('Sculpting smooth diamond-face Lakshay bust via Marching Cubes SDF...');
const baseBust = runMarchingCubes(74, 88, 62, [-0.76, 0.76, -0.90, 0.78, -0.38, 0.40]);
const hairLocks = buildLakshayHairLocks();
const merged = mergeGeometries([baseBust, ...hairLocks], false);

const outFile = path.resolve('public/lakshay-bust.glb');
const stats = writeBinaryGLB(merged, outFile);
console.log('Generated:', stats);
