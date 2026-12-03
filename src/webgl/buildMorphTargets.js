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

function sampleThreadsAtSymbol(count, rnd) {
  // Iconic 3D Threads "@" symbol sculpture (extruded canvas glyph + volumetric parametric fallback + tilt)
  const pts = [];
  const yaw = -0.26;
  const pitch = 0.12;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  const rotate3D = (px, py, pz, nx, ny, nz) => {
    const x1 = px * cy + pz * sy;
    const z1 = -px * sy + pz * cy;
    const y2 = py * cp - z1 * sp;
    const z2 = py * sp + z1 * cp;
    const nx1 = nx * cy + nz * sy;
    const nz1 = -nx * sy + nz * cy;
    const ny2 = ny * cp - nz1 * sp;
    const nz2 = ny * sp + nz1 * cp;
    return [0.38 + x1, -0.18 + y2, z2, nx1, ny2, nz2];
  };

  let glyphPixels = null;
  const gw = 260, gh = 260;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = gw;
    c.height = gh;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, gw, gh);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 220px "Geist", system-ui, -apple-system, sans-serif';
    ctx.fillText('@', gw * 0.5, gh * 0.52);

    const data = ctx.getImageData(0, 0, gw, gh).data;
    glyphPixels = [];
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1; x < gw - 1; x++) {
        const a = data[(y * gw + x) * 4 + 3];
        if (a > 80) {
          // Detect stroke edge vs interior for crisp 3D bevel normals
          const aL = data[(y * gw + (x - 2)) * 4 + 3];
          const aR = data[(y * gw + (x + 2)) * 4 + 3];
          const aU = data[((y - 2) * gw + x) * 4 + 3];
          const aD = data[((y + 2) * gw + x) * 4 + 3];
          const isEdge = aL < 80 || aR < 80 || aU < 80 || aD < 80;
          glyphPixels.push([x, y, isEdge]);
        }
      }
    }
  }

  for (let i = 0; i < count; i++) {
    if (glyphPixels && glyphPixels.length > 0 && rnd() < 0.88) {
      const [gx, gy, isEdge] = glyphPixels[(rnd() * glyphPixels.length) | 0];
      const px = ((gx + (rnd() - 0.5) * 0.8) / gw - 0.5) * 1.18;
      const py = (0.5 - (gy + (rnd() - 0.5) * 0.8) / gh) * 1.18;
      // Volumetric front/back shell + beveled side wall
      const frontBack = rnd() < 0.5 ? 1 : -1;
      const pz = isEdge ? (rnd() * 2 - 1) * 0.13 : frontBack * (0.11 + rnd() * 0.025);
      const nx = isEdge ? px : 0.08 * px;
      const ny = isEdge ? py : 0.08 * py;
      const nz = isEdge ? 0.25 * frontBack : frontBack;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(px, py, pz, nx, ny, nz);
      pts.push({
        x: wx,
        y: wy,
        z: wz,
        nx: wnx,
        ny: wny,
        nz: wnz,
        part: isEdge ? 5 : 1,
      });
    } else {
      // Parametric @ spiral + subtle halo (also handles headless Node test verification)
      const u = rnd();
      const t = u * Math.PI * 3.15 - 0.2;
      const rSpiral = 0.19 + 0.34 * Math.pow(u, 0.82);
      const phi = rnd() * Math.PI * 2;
      const tube = 0.055;
      const px = Math.cos(t) * rSpiral + Math.cos(phi) * Math.cos(t) * tube;
      const py = Math.sin(t) * rSpiral + Math.cos(phi) * Math.sin(t) * tube;
      const pz = Math.sin(phi) * tube;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
        px,
        py,
        pz,
        Math.cos(phi) * Math.cos(t),
        Math.cos(phi) * Math.sin(t),
        Math.sin(phi)
      );
      pts.push({
        x: wx,
        y: wy,
        z: wz,
        nx: wnx,
        ny: wny,
        nz: wnz,
        part: 3,
      });
    }
  }
  return pts;
}

function sampleInstagramLogo(count, rnd) {
  // Iconic 3D Instagram Camera Glyph: rounded-square frame + center lens torus + top-right dot
  const pts = [];
  const yaw = -0.24;
  const pitch = 0.10;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  const rotate3D = (px, py, pz, nx, ny, nz) => {
    const x1 = px * cy + pz * sy;
    const z1 = -px * sy + pz * cy;
    const y2 = py * cp - z1 * sp;
    const z2 = py * sp + z1 * cp;
    const nx1 = nx * cy + nz * sy;
    const nz1 = -nx * sy + nz * cy;
    const ny2 = ny * cp - nz1 * sp;
    const nz2 = ny * sp + nz1 * cp;
    return [0.38 + x1, -0.18 + y2, z2, nx1, ny2, nz2];
  };

  // Rounded-square centerline path (half-extent S = 0.46, corner radius R = 0.14)
  const S = 0.46;
  const cR = 0.14;
  const flatHalf = S - cR; // 0.32
  const straightLen = flatHalf * 2; // 0.64 per side -> 2.56 total
  const cornerLen = Math.PI * 0.5 * cR;
  const perim = 4 * (straightLen + cornerLen);

  function roundedSquarePoint(sNorm) {
    let d = sNorm * perim;
    const seg = straightLen + cornerLen;
    const side = Math.floor(d / seg) % 4;
    d = d - side * seg;
    let cx, cy0, outX, outY;
    if (d <= straightLen) {
      const u = d - flatHalf;
      if (side === 0) { cx = u; cy0 = S; outX = 0; outY = 1; }
      else if (side === 1) { cx = S; cy0 = -u; outX = 1; outY = 0; }
      else if (side === 2) { cx = -u; cy0 = -S; outX = 0; outY = -1; }
      else { cx = -S; cy0 = u; outX = -1; outY = 0; }
    } else {
      const a = (d - straightLen) / cR;
      if (side === 0) {
        const ang = Math.PI * 0.5 - a;
        outX = Math.cos(ang); outY = Math.sin(ang);
        cx = flatHalf + cR * outX; cy0 = flatHalf + cR * outY;
      } else if (side === 1) {
        const ang = -a;
        outX = Math.cos(ang); outY = Math.sin(ang);
        cx = flatHalf + cR * outX; cy0 = -flatHalf + cR * outY;
      } else if (side === 2) {
        const ang = -Math.PI * 0.5 - a;
        outX = Math.cos(ang); outY = Math.sin(ang);
        cx = -flatHalf + cR * outX; cy0 = -flatHalf + cR * outY;
      } else {
        const ang = Math.PI - a;
        outX = Math.cos(ang); outY = Math.sin(ang);
        cx = -flatHalf + cR * outX; cy0 = flatHalf + cR * outY;
      }
    }
    return [cx, cy0, outX, outY];
  }

  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.56) {
      // 1. Rounded-square outer camera frame tube
      const [cx, cy0, outX, outY] = roundedSquarePoint(rnd());
      const phi = rnd() * Math.PI * 2;
      const rTube = 0.056;
      const nx = outX * Math.cos(phi);
      const ny = outY * Math.cos(phi);
      const nz = Math.sin(phi);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
        cx + nx * rTube,
        cy0 + ny * rTube,
        nz * rTube,
        nx,
        ny,
        nz
      );
      pts.push({
        x: wx,
        y: wy,
        z: wz,
        nx: wnx,
        ny: wny,
        nz: wnz,
        part: nz > 0.35 ? 3 : 1,
      });
    } else if (m < 0.88) {
      // 2. Center circular lens ring (outer bezel R=0.22 + inner aperture R=0.115)
      const isOuter = rnd() < 0.72;
      const R = isOuter ? 0.22 : 0.115;
      const r = isOuter ? 0.048 : 0.022;
      const u = rnd() * Math.PI * 2;
      const v = rnd() * Math.PI * 2;
      const nx = Math.cos(v) * Math.cos(u);
      const ny = Math.cos(v) * Math.sin(u);
      const nz = Math.sin(v);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
        (R + r * Math.cos(v)) * Math.cos(u),
        (R + r * Math.cos(v)) * Math.sin(u),
        0.025 + nz * r,
        nx,
        ny,
        nz
      );
      pts.push({
        x: wx,
        y: wy,
        z: wz,
        nx: wnx,
        ny: wny,
        nz: wnz,
        part: isOuter ? 5 : 2,
      });
    } else {
      // 3. Top-right viewfinder flash dot sphere
      const u = rnd() * 2 - 1;
      const theta = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const nx = s * Math.cos(theta);
      const ny = u;
      const nz = s * Math.sin(theta);
      const r = 0.056;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
        0.265 + nx * r,
        0.265 + ny * r,
        0.03 + nz * r,
        nx,
        ny,
        nz
      );
      pts.push({
        x: wx,
        y: wy,
        z: wz,
        nx: wnx,
        ny: wny,
        nz: wnz,
        part: 5,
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
    sculptPts = sampleThreadsAtSymbol(sculptDotsCount, rnd);
  } else if (lower.includes('social') || lower.includes('agent')) {
    sculptPts = sampleInstagramLogo(sculptDotsCount, rnd);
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
