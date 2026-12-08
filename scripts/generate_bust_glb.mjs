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

// ---------- Lakshay Diamond Face & Crisp Human Jawline SDF ----------
// Key anatomical fixes for a true sculpted human diamond face:
// 1. High prominent cheekbones (widest part of face at x ≈ ±0.190, y ≈ 0.260)
// 2. Clean continuous mandibular ridge tapering smoothly forward & downward:
//    ear-below angle (x=0.148, y=0.148, z=0.030) -> mid-jaw (0.112, 0.098, 0.130) -> chin (0.048, 0.064, 0.215)
// 3. Slender neck set cleanly BEHIND the chin & jaw (r=0.106, centered z=-0.045, throat front z=+0.062)
//    so the ENTIRE jaw border from ear -> chin overhangs cleanly with sharp ridge + shadow!
function bustSDF(x, y, z) {
  const ax = Math.abs(x);

  // 1. Lean Cranium & Smooth Sculpted Human Diamond Face (zero puffy cheek/jaw bubbles)
  const cranium = sdEllipsoid(x, y, z, 0.0, 0.425, -0.035, 0.214, 0.246, 0.274);
  const midFace = sdEllipsoid(x, y, z, 0.0, 0.270, 0.068, 0.168, 0.174, 0.180);
  let head = smin(cranium, midFace, 0.082);

  // Smooth high cheekbones & flat/lean human cheek transition (no protruding spheres on sides)
  const zygoma = sdEllipsoid(ax, y, z, 0.118, 0.258, 0.132, 0.052, 0.044, 0.056);
  const cheekPlane = sdCapsule(ax, y, z, 0.118, 0.252, 0.132, 0.086, 0.148, 0.138, 0.042);
  head = smin(head, zygoma, 0.064);
  head = smin(head, cheekPlane, 0.064);

  // Lean Clean Diamond Jawline & Defined Chin
  const jawBack = sdCapsule(ax, y, z, 0.142, 0.232, 0.015, 0.132, 0.146, 0.038, 0.035);
  const jawBorder = sdCapsule(ax, y, z, 0.132, 0.146, 0.038, 0.044, 0.086, 0.200, 0.035);
  const chinTip = sdEllipsoid(x, y, z, 0.0, 0.088, 0.206, 0.054, 0.038, 0.046);
  const submentalFloor = sdCapsule(x, y, z, 0.0, 0.088, 0.172, 0.0, 0.100, 0.038, 0.034);
  head = smin(head, jawBack, 0.052);
  head = smin(head, jawBorder, 0.050);
  head = smin(head, chinTip, 0.042);
  head = smin(head, submentalFloor, 0.040);

  // 2. Sculpted Facial Features
  const nasionIndent = sdEllipsoid(x, y, z, 0.0, 0.335, 0.242, 0.032, 0.022, 0.030);
  const eyeSocket = sdEllipsoid(ax, y, z, 0.072, 0.315, 0.238, 0.046, 0.025, 0.035);
  head = smax(head, -nasionIndent, 0.015);
  head = smax(head, -eyeSocket, 0.018);

  const eyeMound = sdEllipsoid(ax, y, z, 0.070, 0.314, 0.222, 0.027, 0.016, 0.020);
  head = smin(head, eyeMound, 0.012);

  const browRidge = sdCapsule(ax, y, z, 0.018, 0.350, 0.230, 0.118, 0.346, 0.190, 0.018);
  head = smin(head, browRidge, 0.018);

  // Bigger Prominent Convex Nose (cleanly projecting ahead of eyes & lips)
  const upperBridge = sdCapsule(x, y, z, 0.0, 0.326, 0.222, 0.0, 0.278, 0.288, 0.022);
  const midDorsalHump = sdEllipsoid(x, y, z, 0.0, 0.275, 0.290, 0.024, 0.026, 0.027);
  const lowerBridge = sdCapsule(x, y, z, 0.0, 0.278, 0.288, 0.0, 0.242, 0.312, 0.025);
  const noseTip = sdEllipsoid(x, y, z, 0.0, 0.238, 0.312, 0.033, 0.026, 0.034);
  const noseAla = sdEllipsoid(ax, y, z, 0.035, 0.230, 0.276, 0.021, 0.016, 0.022);
  const noseSeptum = sdEllipsoid(x, y, z, 0.0, 0.224, 0.290, 0.015, 0.012, 0.020);
  head = smin(head, upperBridge, 0.014);
  head = smin(head, midDorsalHump, 0.014);
  head = smin(head, lowerBridge, 0.014);
  head = smin(head, noseTip, 0.013);
  head = smin(head, noseAla, 0.012);
  head = smin(head, noseSeptum, 0.010);

  // Natural Curved Simple Smile & Subtle Mentolabial Sulcus (follows face curvature, zero cone bulge)
  const smileY = y - 2.8 * x * x;
  const smileZ = z + 2.5 * x * x;
  const upperLip = sdEllipsoid(x, smileY, smileZ, 0.0, 0.181, 0.226, 0.054, 0.009, 0.011);
  const lowerLip = sdEllipsoid(x, smileY, smileZ, 0.0, 0.165, 0.223, 0.048, 0.010, 0.011);
  const smileCrease = sdEllipsoid(x, smileY, smileZ, 0.0, 0.173, 0.237, 0.056, 0.0045, 0.014);
  const smileCorner = sdEllipsoid(ax, y, z, 0.056, 0.182, 0.219, 0.011, 0.009, 0.012);
  const mentoDip = sdEllipsoid(x, y, z, 0.0, 0.138, 0.229, 0.042, 0.011, 0.016);
  head = smin(head, upperLip, 0.014);
  head = smin(head, lowerLip, 0.014);
  head = smax(head, -smileCrease, 0.007);
  head = smax(head, -smileCorner, 0.008);
  head = smax(head, -mentoDip, 0.012);

  // Anatomically Visible Sculpted Ears seated cleanly alongside lean cheeks
  const earBackFlare = ax - Math.max(0.0, (-z - 0.005) * 0.24);
  const earPlate = sdEllipsoid(earBackFlare, y, z, 0.204, 0.272, -0.028, 0.024, 0.065, 0.042);
  const earHelixRim = sdCapsule(earBackFlare, y, z, 0.208, 0.326, -0.015, 0.218, 0.268, -0.050, 0.014);
  const earLobe = sdEllipsoid(earBackFlare, y, z, 0.202, 0.215, -0.014, 0.017, 0.021, 0.018);
  const earHollow = sdEllipsoid(earBackFlare, y, z, 0.222, 0.270, -0.020, 0.017, 0.038, 0.021);
  let earAll = smin(earPlate, earHelixRim, 0.012);
  earAll = smin(earAll, earLobe, 0.012);
  earAll = smax(earAll, -earHollow, 0.009);
  head = smin(head, earAll, 0.015);

  // 3. Textured Tousled Crown & Forward Fringe
  const hairTop = sdEllipsoid(x, y, z, 0.0, 0.505, -0.015, 0.276, 0.202, 0.294);
  const hairSidePuff = sdEllipsoid(ax, y, z, 0.205, 0.465, -0.005, 0.076, 0.112, 0.190);
  const hairBack = sdEllipsoid(x, y, z, 0.0, 0.365, -0.165, 0.224, 0.215, 0.162);
  const hairNape = sdEllipsoid(x, y, z, 0.0, 0.185, -0.145, 0.146, 0.112, 0.088);
  const hairFringeMass = sdEllipsoid(x + 0.012, y, z, 0.0, 0.440, 0.180, 0.198, 0.095, 0.142);

  let hairVol = smin(hairTop, hairSidePuff, 0.060);
  hairVol = smin(hairVol, hairBack, 0.072);
  hairVol = smin(hairVol, hairNape, 0.055);
  hairVol = smin(hairVol, hairFringeMass, 0.058);

  const asymTilt = -x * 0.065;
  const fringeWave = Math.sin(x * 38.0 + 0.7) * 0.014 + Math.cos(x * 66.0) * 0.008;
  const faceOpening = sdEllipsoid(
    x,
    y - asymTilt - fringeWave,
    z,
    0.0,
    0.198,
    0.220,
    0.202,
    0.164,
    0.168
  );
  // Trim hair cleanly around & above ears so both ears stay crisp and unobstructed
  const earHairTrim = sdEllipsoid(ax, y, z, 0.218, 0.268, -0.025, 0.056, 0.080, 0.062);
  hairVol = smax(hairVol, -faceOpening, 0.024);
  hairVol = smax(hairVol, -earHairTrim, 0.022);

  if (hairVol < 0.09 && y > 0.14) {
    const angle = Math.atan2(z + 0.02, x);
    const clumpA = Math.sin(angle * 18.0 + y * 15.0) * 0.012;
    const clumpB = (noise3(x * 18.0, y * 16.0, z * 18.0) - 0.5) * 0.022;
    hairVol += clumpA + clumpB;
  }

  let bust = smin(head, hairVol, 0.022);

  // 4. Muscular Athletic Neck & Traps balanced cleanly behind leaner jawline
  const neckCore = sdCapsule(x, y, z, 0.0, 0.10, -0.044, 0.0, -0.25, -0.050, 0.128);
  const neckMuscle = sdCapsule(ax, y, z, 0.098, 0.11, -0.032, 0.035, -0.22, 0.080, 0.030);
  const trap = sdCapsule(ax, y, z, 0.102, -0.18, -0.050, 0.40, -0.34, -0.03, 0.132);
  let neckAll = smin(neckCore, neckMuscle, 0.028);
  neckAll = smin(neckAll, trap, 0.068);
  bust = smin(bust, neckAll, 0.026);

  // 5. Relaxed Crew-Neck Tee Shoulders & Upper Chest
  const torsoMain = sdEllipsoid(x, y, z, 0.0, -0.66, -0.015, 0.50, 0.45, 0.265);
  const upperChest = sdEllipsoid(x, y, z, 0.0, -0.35, -0.015, 0.36, 0.18, 0.215);
  const shoulder = sdCapsule(ax, y, z, 0.24, -0.35, -0.02, 0.58, -0.56, -0.02, 0.185);
  const armDrop = sdCapsule(ax, y, z, 0.58, -0.52, -0.02, 0.64, -0.92, -0.02, 0.175);
  let shirt = smin(torsoMain, upperChest, 0.085);
  shirt = smin(shirt, shoulder, 0.105);
  shirt = smin(shirt, armDrop, 0.09);

  if (y < -0.22 && shirt < 0.08) {
    const fold = (noise3(x * 7.5, y * 5.0, z * 7.5) - 0.5) * 0.014;
    shirt += fold;
  }

  const collarTiltY = y + 0.265 + z * 0.34;
  const collarRing = sdTorus(x, collarTiltY, z - 0.015, 0.196, 0.022);
  shirt = smin(shirt, collarRing, 0.016);

  bust = smin(bust, shirt, 0.042);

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

  for (let i = 0; i < 28; i++) {
    const u = (i / 27) * 2 - 1;
    const startX = u * 0.155 + 0.02 + (rnd() - 0.5) * 0.03;
    const sweepBias = -0.035;
    const endX = u * 0.21 + sweepBias + (rnd() - 0.5) * 0.04;
    const centerTipDrop = -0.026 * (1 - Math.abs(u));
    const tipY = 0.352 + centerTipDrop + u * 0.018 + (rnd() - 0.4) * 0.05;
    const liftZ = 0.268 + (1 - Math.abs(u)) * 0.055 + rnd() * 0.028;
    const pts = [
      [startX * 0.55, 0.66 + rnd() * 0.02, 0.04 + rnd() * 0.04],
      [startX * 0.88, 0.55 + rnd() * 0.02, 0.205 + rnd() * 0.03],
      [endX * 0.90, 0.44 + rnd() * 0.025, liftZ],
      [endX, tipY, liftZ - 0.018 - Math.abs(u) * 0.052],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.022 + rnd() * 0.011, 5));
  }

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rnd() * 0.22;
    const r0 = 0.05 + rnd() * 0.06;
    const r1 = 0.225 + Math.abs(Math.cos(a)) * 0.035 + rnd() * 0.022;
    const pts = [
      [Math.cos(a) * r0, 0.675 + rnd() * 0.015, Math.sin(a) * r0 - 0.015],
      [Math.cos(a) * (r0 + r1) * 0.55, 0.640 + rnd() * 0.02, Math.sin(a) * (r0 + r1) * 0.52 - 0.015],
      [Math.cos(a + 0.12) * r1, 0.46 + rnd() * 0.04, Math.sin(a + 0.12) * r1 * 0.88 - 0.015],
    ];
    strandGeos.push(createHairStrandGeometry(pts, 0.025 + rnd() * 0.010, 5));
  }

  for (const side of [-1, 1]) {
    // Forward sideburns framing cheeks cleanly in front of the ears
    for (let i = 0; i < 4; i++) {
      const zOff = 0.095 - i * 0.020;
      const pts = [
        [side * (0.195 + rnd() * 0.015), 0.48, zOff],
        [side * (0.215 + rnd() * 0.012), 0.39, zOff + 0.005],
        [side * (0.198 + rnd() * 0.010), 0.29 + i * 0.010, zOff - 0.008],
      ];
      strandGeos.push(createHairStrandGeometry(pts, 0.016 + rnd() * 0.006, 5));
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
    asset: { version: '2.0', generator: 'lakshay-crisp-jawline-sculptor' },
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

console.log('Sculpting crisp diamond jawline & slender neck Lakshay bust...');
const baseBust = runMarchingCubes(74, 88, 62, [-0.76, 0.76, -0.90, 0.78, -0.38, 0.40]);
const hairLocks = buildLakshayHairLocks();
const merged = mergeGeometries([baseBust, ...hairLocks], false);

const outFile = path.resolve('public/lakshay-bust.glb');
const stats = writeBinaryGLB(merged, outFile);
console.log('Generated:', stats);
