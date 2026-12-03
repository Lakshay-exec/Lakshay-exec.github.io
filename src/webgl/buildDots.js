import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const TOTAL_DOTS = 132000;
const CANDIDATES_COUNT = 396000; // 3 * 132000

/**
 * Streams a GLB file with real byte-level download progress,
 * parses it with GLTFLoader, and builds the exact 132,000-dot portrait attributes:
 * - position (world scaled x*2.8, y*2.8 - 0.68, z*2.8)
 * - aNormal
 * - aRand (uniform 0..1)
 * - aShade (ridge, thin)
 * - aPart (1 = bust, 2 = hair fringe tips, 3 = glasses border/arms, 4 = dark lenses, 5 = pixel glare)
 */
export async function streamAndBuildDots(glbUrl, onProgress) {
  const response = await fetch(glbUrl);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const contentLengthHeader = response.headers.get('Content-Length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

  let buffer;
  if (response.body && response.body.getReader) {
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      const p = totalBytes > 0 ? Math.min(1, received / totalBytes) : Math.min(0.95, received / 2464608);
      onProgress?.(p);
    }

    const merged = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    buffer = merged.buffer;
  } else {
    buffer = await response.arrayBuffer();
    onProgress?.(1);
  }

  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(buffer, '', resolve, reject);
  });

  // Extract first mesh in the scene
  let firstMesh = null;
  gltf.scene.traverse((obj) => {
    if (!firstMesh && obj.isMesh) {
      firstMesh = obj;
    }
  });
  if (!firstMesh) {
    throw new Error('No mesh found in GLB');
  }

  firstMesh.updateWorldMatrix(true, false);
  const geom = firstMesh.geometry.clone();
  geom.applyMatrix4(firstMesh.matrixWorld);
  if (!geom.getAttribute('normal')) {
    geom.computeVertexNormals();
  }

  const sampledMesh = new THREE.Mesh(geom);
  const sampler = new MeshSurfaceSampler(sampledMesh).build();

  // Sample 330,000 candidates
  const candPos = new Float32Array(CANDIDATES_COUNT * 3);
  const candNorm = new Float32Array(CANDIDATES_COUNT * 3);
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  for (let i = 0; i < CANDIDATES_COUNT; i++) {
    sampler.sample(tmpPos, tmpNorm);
    candPos[i * 3] = tmpPos.x;
    candPos[i * 3 + 1] = tmpPos.y;
    candPos[i * 3 + 2] = tmpPos.z;
    tmpNorm.normalize();
    candNorm[i * 3] = tmpNorm.x;
    candNorm[i * 3 + 1] = tmpNorm.y;
    candNorm[i * 3 + 2] = tmpNorm.z;
  }

  // ---------- Build Visor (parts 3 & 4) via front face height map ----------
  const cellMap = new Map();
  const cellKey = (cx, cy) => ((cx + 512) << 12) | (cy + 512);

  for (let i = 0; i < CANDIDATES_COUNT; i++) {
    const x = candPos[i * 3];
    const y = candPos[i * 3 + 1];
    const z = candPos[i * 3 + 2];
    const nz = candNorm[i * 3 + 2];
    if (nz >= 0.2 && x >= -0.32 && x <= 0.32 && y >= 0.2 && y <= 0.45) {
      const cx = Math.floor(x / 0.01);
      const cy = Math.floor(y / 0.01);
      const key = cellKey(cx, cy);
      const prev = cellMap.get(key);
      if (prev === undefined || z > prev) {
        cellMap.set(key, z);
      }
    }
  }

  const faceHeightAt = (x, y) => {
    const cx = Math.floor(x / 0.01);
    const cy = Math.floor(y / 0.01);
    let maxZ = -Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const val = cellMap.get(cellKey(cx + dx, cy + dy));
        if (val !== undefined && val > maxZ) maxZ = val;
      }
    }
    return maxZ === -Infinity ? 0.22 : maxZ;
  };

  const W = 0.200;
  const COLS = 27;
  const ROWS = 5;
  const pxSize = (2 * W) / COLS;
  const yTop = 0.352;
  const MEME_GRID = [
    'BBBBBBBBBBBBBBBBBBBBBBBBBBB',
    '.BBBWWBBBBBB...BBBWWBBBBBB.',
    '.BBWWBBBBBB.....BBWWBBBBBB.',
    '..BBBBBBBB.......BBBBBBBB..',
    '...BBBBBB.........BBBBBB...',
  ];

  // Sit cleanly on the eyes & upper nose bridge (so the nose tip protrudes ahead of the shades)
  let front = -Infinity;
  for (let x = -0.04; x <= 0.04; x += 0.01) {
    for (let y = 0.305; y <= 0.345; y += 0.01) {
      const h = faceHeightAt(x, y);
      if (h > front) front = h;
    }
  }
  if (!Number.isFinite(front)) front = 0.255;
  front = Math.min(front + 0.018, 0.280);
  const wrap = 1.45;

  const cellAt = (r, c) => {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return '.';
    return MEME_GRID[r][c];
  };

  const isInsideMemeGlasses = (x, y) => {
    const c = Math.floor((x + W) / pxSize);
    const r = Math.floor((yTop - y) / pxSize);
    return cellAt(r, c) !== '.';
  };

  const visorDots = [];
  const pushVisorDot = (x, y, z, nx, ny, nz, part) => {
    const len = Math.hypot(nx, ny, nz) || 1;
    visorDots.push({
      x,
      y,
      z,
      nx: nx / len,
      ny: ny / len,
      nz: nz / len,
      part,
    });
  };

  const zAt = (x) => front - wrap * x * x;

  // Collect edge segments for crisp 8-bit staircase outlines + dark lens cells + white glint cells
  const darkCells = [];
  const glintCells = [];
  const borderEdges = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = cellAt(r, c);
      if (ch === '.') continue;
      const x0 = -W + c * pxSize;
      const x1 = x0 + pxSize;
      const y1 = yTop - r * pxSize;
      const y0 = y1 - pxSize;
      if (ch === 'W') glintCells.push({ x0, x1, y0, y1 });
      else darkCells.push({ x0, x1, y0, y1 });

      // Check 4 neighbors to add crisp blocky border segments
      if (cellAt(r - 1, c) === '.') borderEdges.push([x0, y1, x1, y1]);
      if (cellAt(r + 1, c) === '.') borderEdges.push([x0, y0, x1, y0]);
      if (cellAt(r, c - 1) === '.') borderEdges.push([x0, y0, x0, y1]);
      if (cellAt(r, c + 1) === '.') borderEdges.push([x1, y0, x1, y1]);
    }
  }

  // 1,300 crisp outer pixel frame border dots (part 3)
  for (let i = 0; i < 1300; i++) {
    const [ax, ay, bx, by] = borderEdges[(Math.random() * borderEdges.length) | 0];
    const t = Math.random();
    const x = ax + (bx - ax) * t + (Math.random() - 0.5) * 0.0018;
    const y = ay + (by - ay) * t + (Math.random() - 0.5) * 0.0018;
    const z = zAt(x) + 0.004 + (Math.random() - 0.5) * 0.0018;
    pushVisorDot(x, y, z, 2 * wrap * x, 0, 1, 3);
  }

  // 1,400 dark smoked pixel lens fill dots (part 4)
  for (let i = 0; i < 1400; i++) {
    const cell = darkCells[(Math.random() * darkCells.length) | 0];
    const x = cell.x0 + Math.random() * (cell.x1 - cell.x0);
    const y = cell.y0 + Math.random() * (cell.y1 - cell.y0);
    const z = zAt(x) + (Math.random() - 0.5) * 0.0018;
    pushVisorDot(x, y, z, 2 * wrap * x, 0, 1, 4);
  }

  // 950 iconic gleaming white diagonal 8-bit reflection pixels (part 5)
  for (let i = 0; i < 950; i++) {
    const cell = glintCells[(Math.random() * glintCells.length) | 0];
    const x = cell.x0 + (0.08 + 0.84 * Math.random()) * (cell.x1 - cell.x0);
    const y = cell.y0 + (0.08 + 0.84 * Math.random()) * (cell.y1 - cell.y0);
    const z = zAt(x) + 0.005 + (Math.random() - 0.5) * 0.0014;
    pushVisorDot(x, y, z, 2 * wrap * x, 0, 1, 5);
  }

  // 150 per side for chunky pixel temple arms extending back to ears
  for (const side of [-1, 1]) {
    const startX = side * W;
    const startZ = zAt(startX);
    for (let i = 0; i < 150; i++) {
      const t = Math.random();
      const x = startX + side * 0.022 * t + (Math.random() - 0.5) * 0.002;
      const y = yTop - pxSize * (0.1 + 0.8 * Math.random());
      const z = startZ - 0.18 * t;
      pushVisorDot(x, y, z, side, 0, 0.2, 3);
    }
  }

  // ---------- Part 2: Lakshay's signature eyebrow-grazing tousled fringe ----------
  const fringeDots = [];
  const remainingIndices = [];
  for (let i = 0; i < CANDIDATES_COUNT; i++) {
    const x = candPos[i * 3];
    const y = candPos[i * 3 + 1];
    const z = candPos[i * 3 + 2];
    const nz = candNorm[i * 3 + 2];
    const isFringeHighlight = y > 0.315 && y < 0.64 && z > 0.20 && Math.abs(x) < 0.265;
    if (isFringeHighlight) {
      if (fringeDots.length < 3600 && Math.random() < 0.7) {
        fringeDots.push({
          x,
          y,
          z,
          nx: candNorm[i * 3],
          ny: candNorm[i * 3 + 1],
          nz,
          part: 2,
        });
      }
    } else if (z > 0.16 && nz > 0.2 && isInsideMemeGlasses(x, y)) {
      if (Math.random() < 0.14) {
        remainingIndices.push(i);
      }
    } else {
      remainingIndices.push(i);
    }
  }

  // ---------- Even Density Voxel Thinned Bust Dots (finer 0.0155 grid for 132k face detail) ----------
  const bustNeeded = TOTAL_DOTS - visorDots.length - fringeDots.length;
  const VOXEL = 0.0155;
  const voxelMap = new Map();
  const key3D = (ix, iy, iz) => ((ix + 512) * 1048576) + ((iy + 512) * 1024) + (iz + 512);

  for (let idx = 0; idx < remainingIndices.length; idx++) {
    const i = remainingIndices[idx];
    const vx = Math.floor(candPos[i * 3] / VOXEL);
    const vy = Math.floor(candPos[i * 3 + 1] / VOXEL);
    const vz = Math.floor(candPos[i * 3 + 2] / VOXEL);
    const key = key3D(vx, vy, vz);
    let list = voxelMap.get(key);
    if (!list) {
      list = [];
      voxelMap.set(key, list);
    }
    list.push(i);
  }

  const voxelCounts = Array.from(voxelMap.values()).map((a) => a.length);
  const targetPool = Math.ceil(bustNeeded * 1.8);
  let loCap = 1;
  let hiCap = Math.max(...voxelCounts, 1);
  let bestCap = hiCap;

  while (loCap <= hiCap) {
    const mid = (loCap + hiCap) >> 1;
    let sum = 0;
    for (let k = 0; k < voxelCounts.length; k++) {
      sum += voxelCounts[k] < mid ? voxelCounts[k] : mid;
    }
    if (sum >= targetPool) {
      bestCap = mid;
      hiCap = mid - 1;
    } else {
      loCap = mid + 1;
    }
  }

  const thinnedPool = [];
  for (const list of voxelMap.values()) {
    const take = Math.min(list.length, bestCap);
    for (let k = 0; k < take; k++) {
      thinnedPool.push(list[k]);
    }
  }

  // Fisher-Yates shuffle
  for (let i = thinnedPool.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const tmp = thinnedPool[i];
    thinnedPool[i] = thinnedPool[j];
    thinnedPool[j] = tmp;
  }

  // ---------- Spatial Hash Grid for Depth Values (aShade: ridge, thin) ----------
  const R = 0.03;
  const halfCand = Math.min(72000, Math.floor(CANDIDATES_COUNT / 2));
  const hashGrid = new Map();
  for (let i = 0; i < halfCand; i++) {
    const hx = Math.floor(candPos[i * 3] / R);
    const hy = Math.floor(candPos[i * 3 + 1] / R);
    const hz = Math.floor(candPos[i * 3 + 2] / R);
    const key = key3D(hx, hy, hz);
    let bucket = hashGrid.get(key);
    if (!bucket) {
      bucket = [];
      hashGrid.set(key, bucket);
    }
    bucket.push(i);
  }

  // Combine final 66,000 dots in model space
  const finalModelDots = [];
  for (let k = 0; k < bustNeeded; k++) {
    const i = thinnedPool[k % thinnedPool.length];
    finalModelDots.push({
      x: candPos[i * 3],
      y: candPos[i * 3 + 1],
      z: candPos[i * 3 + 2],
      nx: candNorm[i * 3],
      ny: candNorm[i * 3 + 1],
      nz: candNorm[i * 3 + 2],
      part: 1,
    });
  }
  for (const fd of fringeDots) finalModelDots.push(fd);
  for (const vd of visorDots) finalModelDots.push(vd);

  // Compute raw ridge & neighborCount
  const rawRidge = new Float32Array(TOTAL_DOTS);
  const rawCounts = new Int32Array(TOTAL_DOTS);
  const R2 = R * R;

  for (let d = 0; d < TOTAL_DOTS; d++) {
    const dot = finalModelDots[d];
    const hx = Math.floor(dot.x / R);
    const hy = Math.floor(dot.y / R);
    const hz = Math.floor(dot.z / R);

    let sumDx = 0;
    let sumDy = 0;
    let sumDz = 0;
    let cnt = 0;

    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let oz = -1; oz <= 1; oz++) {
          const bucket = hashGrid.get(key3D(hx + ox, hy + oy, hz + oz));
          if (!bucket) continue;
          for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
            const ci = bucket[bIdx];
            const dx = candPos[ci * 3] - dot.x;
            const dy = candPos[ci * 3 + 1] - dot.y;
            const dz = candPos[ci * 3 + 2] - dot.z;
            if (dx * dx + dy * dy + dz * dz <= R2) {
              sumDx += dx;
              sumDy += dy;
              sumDz += dz;
              cnt++;
            }
          }
        }
      }
    }

    rawCounts[d] = cnt;
    if (cnt > 0) {
      const avgDot = (sumDx * dot.nx + sumDy * dot.ny + sumDz * dot.nz) / cnt;
      rawRidge[d] = -avgDot / R;
    }
  }

  // 90th percentile of |ridge| & median neighbor count
  const absRidge = Array.from(rawRidge, Math.abs).sort((a, b) => a - b);
  const p90 = absRidge[Math.floor(absRidge.length * 0.9)] || 1;

  const sortedCounts = Array.from(rawCounts).sort((a, b) => a - b);
  const medianCount = sortedCounts[Math.floor(sortedCounts.length * 0.5)] || 1;
  const thinDenom = 0.55 * medianCount || 1;

  // Populate BufferGeometry attributes in world space
  const positions = new Float32Array(TOTAL_DOTS * 3);
  const normals = new Float32Array(TOTAL_DOTS * 3);
  const aRand = new Float32Array(TOTAL_DOTS);
  const aShade = new Float32Array(TOTAL_DOTS * 2);
  const aPart = new Float32Array(TOTAL_DOTS);

  let minGlintX = Infinity;
  let maxGlintX = -Infinity;

  for (let i = 0; i < TOTAL_DOTS; i++) {
    const dot = finalModelDots[i];
    const wx = dot.x * 2.8;
    const wy = dot.y * 2.8 - 0.68;
    const wz = dot.z * 2.8;

    positions[i * 3] = wx;
    positions[i * 3 + 1] = wy;
    positions[i * 3 + 2] = wz;

    normals[i * 3] = dot.nx;
    normals[i * 3 + 1] = dot.ny;
    normals[i * 3 + 2] = dot.nz;

    aRand[i] = Math.random();
    aShade[i * 2] = Math.max(-1, Math.min(1, rawRidge[i] / p90));
    aShade[i * 2 + 1] = Math.max(0, Math.min(1, 1 - rawCounts[i] / thinDenom));
    aPart[i] = dot.part;

    if (dot.part >= 2) {
      if (wx < minGlintX) minGlintX = wx;
      if (wx > maxGlintX) maxGlintX = wx;
    }
  }

  if (!Number.isFinite(minGlintX)) {
    minGlintX = -0.6;
    maxGlintX = 0.6;
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  outGeo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  outGeo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 1));
  outGeo.setAttribute('aShade', new THREE.BufferAttribute(aShade, 2));
  outGeo.setAttribute('aPart', new THREE.BufferAttribute(aPart, 1));

  // Dispose temporary geometry
  geom.dispose();

  return {
    geometry: outGeo,
    dotCount: TOTAL_DOTS,
    glintBounds: { minX: minGlintX, maxX: maxGlintX },
  };
}
