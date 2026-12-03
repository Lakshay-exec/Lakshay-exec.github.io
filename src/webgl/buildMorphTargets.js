/**
 * Generates a 132,000-dot 3D morph target ({ positions, normals, parts })
 * for any GitHub repository page:
 *  - ~44,000 dots: 3D volumetric dot-matrix index + repo title sampled via offscreen 2D canvas
 *  - ~88,000 dots: bespoke procedural 3D geometric sculpture (network torus, compounding matrix,
 *                  neural orbital core, wave ribbon, or deterministic trefoil/polyhedron for any new repo)
 */

function seededRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let s = (h >>> 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sampleDotMatrixText(repoName, repoIndex, count, rnd) {
  const pts = [];
  if (typeof document === 'undefined') {
    // Node verification fallback (deterministic grid)
    for (let i = 0; i < count; i++) {
      const u = (i / count) * 2 - 1;
      pts.push({
        x: u * 0.95,
        y: 0.42 + (rnd() - 0.5) * 0.28,
        z: 0.15 + (rnd() - 0.5) * 0.08,
        nx: 0,
        ny: 0.1,
        nz: 1,
        part: 5,
      });
    }
    return pts;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 170;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';

  // Top small index + language label
  const idxLabel = `${String(repoIndex).padStart(2, '0')}  //  REPO`;
  ctx.font = '600 24px "Geist Mono", ui-monospace, monospace';
  ctx.fillText(idxLabel, 24, 34);

  // Main repo title scaled cleanly to fit
  const displayTitle = repoName.toUpperCase();
  let fontSize = 68;
  ctx.font = `700 ${fontSize}px "Geist", system-ui, sans-serif`;
  while (ctx.measureText(displayTitle).width > canvas.width - 48 && fontSize > 26) {
    fontSize -= 4;
    ctx.font = `700 ${fontSize}px "Geist", system-ui, sans-serif`;
  }
  ctx.fillText(displayTitle, 24, 108);

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const litPixels = [];
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const a = imgData[(y * canvas.width + x) * 4 + 3];
      if (a > 75) {
        litPixels.push([x, y, a / 255]);
      }
    }
  }

  if (litPixels.length === 0) {
    litPixels.push([280, 85, 1]);
  }

  // Place crisp 3D extruded dot typography cleanly in the upper-left/center stage
  for (let i = 0; i < count; i++) {
    const [px, py] = litPixels[(rnd() * litPixels.length) | 0];
    const jx = px + (rnd() - 0.5) * 0.9;
    const jy = py + (rnd() - 0.5) * 0.9;
    const wx = -1.12 + (jx / canvas.width) * 2.05;
    const wy = 0.72 - (jy / canvas.height) * 0.62;
    const wz = 0.22 + (rnd() - 0.5) * 0.09;
    pts.push({
      x: wx,
      y: wy,
      z: wz,
      nx: (rnd() - 0.5) * 0.25,
      ny: 0.15,
      nz: 0.96,
      part: py < 56 ? 3 : 5,
    });
  }
  return pts;
}

function sampleNetworkTorus(count, rnd) {
  // Dual intertwined split-tunnel routing rings + node halo
  const pts = [];
  const R = 0.56;
  const r = 0.15;
  for (let i = 0; i < count; i++) {
    const mode = rnd();
    if (mode < 0.44) {
      const u = rnd() * Math.PI * 2;
      const v = rnd() * Math.PI * 2;
      const x0 = (R + r * Math.cos(v)) * Math.cos(u);
      const y0 = (R + r * Math.cos(v)) * Math.sin(u);
      const z0 = r * Math.sin(v);
      const tilt = 0.55;
      const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
      const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
      const nx = Math.cos(v) * Math.cos(u);
      const ny0 = Math.cos(v) * Math.sin(u);
      const nz0 = Math.sin(v);
      pts.push({
        x: 0.36 + x0,
        y: -0.10 + y,
        z,
        nx,
        ny: ny0 * Math.cos(tilt) - nz0 * Math.sin(tilt),
        nz: ny0 * Math.sin(tilt) + nz0 * Math.cos(tilt),
        part: 1,
      });
    } else if (mode < 0.84) {
      const u = rnd() * Math.PI * 2;
      const v = rnd() * Math.PI * 2;
      const x0 = (R * 0.88 + r * 0.85 * Math.cos(v)) * Math.cos(u);
      const y0 = (R * 0.88 + r * 0.85 * Math.cos(v)) * Math.sin(u);
      const z0 = r * 0.85 * Math.sin(v);
      const tilt = -0.78;
      const x = x0 * Math.cos(tilt) + z0 * Math.sin(tilt);
      const z = -x0 * Math.sin(tilt) + z0 * Math.cos(tilt);
      const nx0 = Math.cos(v) * Math.cos(u);
      const ny = Math.cos(v) * Math.sin(u);
      const nz0 = Math.sin(v);
      pts.push({
        x: 0.36 + x,
        y: -0.10 + y0,
        z,
        nx: nx0 * Math.cos(tilt) + nz0 * Math.sin(tilt),
        ny,
        nz: -nx0 * Math.sin(tilt) + nz0 * Math.cos(tilt),
        part: 2,
      });
    } else {
      // Orbiting routing packet ring
      const a = rnd() * Math.PI * 2;
      const rad = 0.86 + (rnd() - 0.5) * 0.04;
      pts.push({
        x: 0.36 + Math.cos(a) * rad,
        y: -0.10 + Math.sin(a) * rad * 0.42,
        z: Math.sin(a) * rad * 0.82,
        nx: Math.cos(a),
        ny: 0.2,
        nz: Math.sin(a),
        part: 3,
      });
    }
  }
  return pts;
}

function sampleDisciplineMatrix(count, rnd) {
  // 3D Isometric 5x5x2 Discipline Voxel Matrix
  const pts = [];
  const cubes = [];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      for (let gz = 0; gz < 2; gz++) {
        // Organic stepped pattern inside matrix
        if (Math.abs(gx) + Math.abs(gy) + gz <= 4) {
          cubes.push([gx * 0.24, gy * 0.24, gz * 0.24 - 0.12]);
        }
      }
    }
  }
  const yaw = -0.52;
  const pitch = 0.38;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  for (let i = 0; i < count; i++) {
    const [bx, by, bz] = cubes[(rnd() * cubes.length) | 0];
    const s = 0.085;
    // Sample surface of a cube
    const face = (rnd() * 6) | 0;
    let lx = (rnd() * 2 - 1) * s;
    let ly = (rnd() * 2 - 1) * s;
    let lz = (rnd() * 2 - 1) * s;
    let nx = 0, ny = 0, nz = 0;
    if (face === 0) { lx = s; nx = 1; }
    else if (face === 1) { lx = -s; nx = -1; }
    else if (face === 2) { ly = s; ny = 1; }
    else if (face === 3) { ly = -s; ny = -1; }
    else if (face === 4) { lz = s; nz = 1; }
    else { lz = -s; nz = -1; }

    const px = bx + lx, py = by + ly, pz = bz + lz;
    const x1 = px * cy + pz * sy;
    const z1 = -px * sy + pz * cy;
    const y2 = py * cp - z1 * sp;
    const z2 = py * sp + z1 * cp;

    const nx1 = nx * cy + nz * sy;
    const nz1 = -nx * sy + nz * cy;
    const ny2 = ny * cp - nz1 * sp;
    const nz2 = ny * sp + nz1 * cp;

    pts.push({
      x: 0.38 + x1,
      y: -0.10 + y2,
      z: z2,
      nx: nx1,
      ny: ny2,
      nz: nz2,
      part: face === 2 || face === 4 ? 2 : 1,
    });
  }
  return pts;
}

function sampleNeuralOrb(count, rnd) {
  // Concentric AI agent sphere + tilted signal halos + lattice filaments
  const pts = [];
  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.62) {
      // Geodesic textured core sphere
      const u = rnd() * 2 - 1;
      const theta = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const nx = s * Math.cos(theta);
      const ny = u;
      const nz = s * Math.sin(theta);
      const ripple = 1 + 0.07 * Math.sin(nx * 12) * Math.cos(ny * 12);
      const rad = 0.46 * ripple;
      pts.push({
        x: 0.38 + nx * rad,
        y: -0.08 + ny * rad,
        z: nz * rad,
        nx,
        ny,
        nz,
        part: 1,
      });
    } else if (m < 0.85) {
      // Tilted equatorial orbit halo
      const a = rnd() * Math.PI * 2;
      const rad = 0.72 + (rnd() - 0.5) * 0.04;
      const x = Math.cos(a) * rad;
      const y0 = Math.sin(a) * rad * 0.32;
      const z0 = Math.sin(a) * rad * 0.92;
      pts.push({
        x: 0.38 + x * 0.92 - y0 * 0.38,
        y: -0.08 + x * 0.38 + y0 * 0.92,
        z: z0,
        nx: Math.cos(a),
        ny: 0.3,
        nz: Math.sin(a),
        part: 3,
      });
    } else {
      // Second cross halo
      const a = rnd() * Math.PI * 2;
      const rad = 0.84 + (rnd() - 0.5) * 0.03;
      const x = Math.cos(a) * rad * 0.45;
      const y = Math.sin(a) * rad;
      const z = Math.cos(a) * rad * 0.85;
      pts.push({
        x: 0.38 + x,
        y: -0.08 + y,
        z,
        nx: x / rad,
        ny: y / rad,
        nz: z / rad,
        part: 2,
      });
    }
  }
  return pts;
}

function sampleWavePrism(count, rnd) {
  // Multi-layered flowing wave surface + twin agent satellites
  const pts = [];
  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.78) {
      const u = rnd() * 2 - 1;
      const v = rnd() * 2 - 1;
      const x0 = u * 0.72;
      const z0 = v * 0.52;
      const wave = Math.sin(u * 4.2 + v * 2.1) * 0.18 + Math.cos(v * 3.5) * 0.1;
      const y0 = wave + (rnd() - 0.5) * 0.015;
      pts.push({
        x: 0.36 + x0,
        y: -0.10 + y0 * 0.85 - z0 * 0.35,
        z: z0 * 0.88 + y0 * 0.3,
        nx: -0.3 * Math.cos(u * 4.2),
        ny: 0.9,
        nz: 0.3,
        part: Math.abs(wave) > 0.18 ? 3 : 1,
      });
    } else {
      const side = m < 0.89 ? -1 : 1;
      const u = rnd() * 2 - 1;
      const theta = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const nx = s * Math.cos(theta);
      const ny = u;
      const nz = s * Math.sin(theta);
      const r = 0.16;
      pts.push({
        x: 0.36 + side * 0.55 + nx * r,
        y: -0.08 + side * 0.32 + ny * r,
        z: 0.15 + nz * r,
        nx,
        ny,
        nz,
        part: 2,
      });
    }
  }
  return pts;
}

function sampleTrefoilKnot(count, rnd, variantSeed) {
  // Deterministic sculpted 3D (p, q) torus knot for portfolio & any newly added GitHub repos
  const p = 2 + (variantSeed % 3);
  const q = 3 + ((variantSeed >> 2) % 4);
  const pts = [];
  const R = 0.48;
  const rAmp = 0.18;
  const tube = 0.11;

  for (let i = 0; i < count; i++) {
    const t = rnd() * Math.PI * 2;
    const phi = rnd() * Math.PI * 2;
    const cosQ = Math.cos(q * t);
    const sinQ = Math.sin(q * t);
    const r = R + rAmp * cosQ;
    const cx = r * Math.cos(p * t);
    const cy = r * Math.sin(p * t);
    const cz = rAmp * sinQ * 1.3;

    // Approximate normal offset
    const nx = Math.cos(phi) * Math.cos(p * t);
    const ny = Math.cos(phi) * Math.sin(p * t);
    const nz = Math.sin(phi);

    pts.push({
      x: 0.36 + cx + nx * tube,
      y: -0.08 + cy * 0.88 + ny * tube,
      z: cz + nz * tube,
      nx,
      ny,
      nz,
      part: (i % 7 === 0) ? 2 : 1,
    });
  }
  return pts;
}

export function buildRepoMorphTarget(repo, repoIndex, totalDots = 132000) {
  const rnd = seededRandom(`${repo.name}-${repoIndex}`);
  const textDotsCount = Math.floor(totalDots * 0.34); // ~44,880 dots for crisp 3D dot-matrix repo name
  const sculptDotsCount = totalDots - textDotsCount;

  const textPts = sampleDotMatrixText(repo.name, repoIndex, textDotsCount, rnd);

  const lower = repo.name.toLowerCase();
  let sculptPts;
  if (lower.includes('aether')) {
    sculptPts = sampleNetworkTorus(sculptDotsCount, rnd);
  } else if (lower.includes('chrono') || lower.includes('matrix')) {
    sculptPts = sampleDisciplineMatrix(sculptDotsCount, rnd);
  } else if (lower.includes('threads') || lower.includes('bot')) {
    sculptPts = sampleNeuralOrb(sculptDotsCount, rnd);
  } else if (lower.includes('social') || lower.includes('agent')) {
    sculptPts = sampleWavePrism(sculptDotsCount, rnd);
  } else {
    let hash = 0;
    for (let i = 0; i < repo.name.length; i++) hash = (hash * 31 + repo.name.charCodeAt(i)) | 0;
    sculptPts = sampleTrefoilKnot(sculptDotsCount, rnd, Math.abs(hash) + repoIndex);
  }

  // Combine and deterministically shuffle dot order so the NaonTech wave maps smoothly
  // without rigid clustering artifacts between bust dots and target dots
  const combined = new Array(totalDots);
  for (let i = 0; i < textDotsCount; i++) combined[i] = textPts[i];
  for (let i = 0; i < sculptDotsCount; i++) combined[textDotsCount + i] = sculptPts[i];

  for (let i = totalDots - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = combined[i];
    combined[i] = combined[j];
    combined[j] = tmp;
  }

  const positions = new Float32Array(totalDots * 3);
  const normals = new Float32Array(totalDots * 3);
  const parts = new Float32Array(totalDots);

  for (let i = 0; i < totalDots; i++) {
    const pt = combined[i];
    positions[i * 3] = pt.x;
    positions[i * 3 + 1] = pt.y;
    positions[i * 3 + 2] = pt.z;

    const len = Math.hypot(pt.nx, pt.ny, pt.nz) || 1;
    normals[i * 3] = pt.nx / len;
    normals[i * 3 + 1] = pt.ny / len;
    normals[i * 3 + 2] = pt.nz / len;
    parts[i] = pt.part;
  }

  return { positions, normals, parts };
}
