/**
 * Generates 132,000-dot 3D morph targets ({ positions, normals, parts }) for:
 *  - Section ambient cosmos/wave fields (soft atmospheric dot curtain behind the 3 vertical cards)
 *  - Project Detail views: centered ultra-crisp 3D dot logo + subtle index arc (with description below)
 *    including a bespoke 3D sculpture matching AetherRoute's official aetherroute-mark.svg!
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

function cubicBezier2D(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  const x = uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0];
  const y = uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1];
  const dx =
    3 * uu * (p1[0] - p0[0]) +
    6 * u * t * (p2[0] - p1[0]) +
    3 * tt * (p3[0] - p2[0]);
  const dy =
    3 * uu * (p1[1] - p0[1]) +
    6 * u * t * (p2[1] - p1[1]) +
    3 * tt * (p3[1] - p2[1]);
  return [x, y, dx, dy];
}

function sampleSphere(cx, cy, cz, r, rnd, part) {
  const u = rnd() * 2 - 1;
  const theta = rnd() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  const nx = s * Math.cos(theta);
  const ny = u;
  const nz = s * Math.sin(theta);
  return {
    x: cx + nx * r,
    y: cy + ny * r,
    z: cz + nz * r,
    nx,
    ny,
    nz,
    part,
  };
}

function makeRotator(yaw, pitch, centerX, centerY, scale = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return (px, py, pz, nx, ny, nz) => {
    const sx = px * scale;
    const sy0 = py * scale;
    const sz = pz * scale;
    const x1 = sx * cy + sz * sy;
    const z1 = -sx * sy + sz * cy;
    const y2 = sy0 * cp - z1 * sp;
    const z2 = sy0 * sp + z1 * cp;

    const nx1 = nx * cy + nz * sy;
    const nz1 = -nx * sy + nz * cy;
    const ny2 = ny * cp - nz1 * sp;
    const nz2 = ny * sp + nz1 * cp;
    return [centerX + x1, centerY + y2, z2, nx1, ny2, nz2];
  };
}

// Bespoke 3D AetherRoute Logo modeled directly from aetherroute-mark.svg (viewBox 256x256):
//  - Top white arc (stroke 16): M54 164 C37 128 44 82 77 57 C110 32 154 35 185 55 C210 71 222 101 218 128
//  - Bottom cyan arc (stroke 16): M218 128 C221 160 204 191 174 207 C145 223 111 219 86 203 C69 192 58 177 54 164
//  - Inner spiral arc (stroke 13): M76 88 C95 61 127 54 153 67 C179 80 191 106 181 132 C172 159 144 177 118 167 C99 160 91 142 99 126
//  - Terminal spheres at (54, 164) & (218, 128) + center diamond at (128, 128)
function sampleAetherRouteLogo(count, rnd) {
  const rotate3D = makeRotator(-0.22, 0.14, 0.0, 0.42, 1.32);
  const toNorm = (vx, vy) => [(vx - 128) / 112, (128 - vy) / 112];

  const topSegments = [
    [[54, 164], [37, 128], [44, 82], [77, 57]],
    [[77, 57], [110, 32], [154, 35], [185, 55]],
    [[185, 55], [210, 71], [222, 101], [218, 128]],
  ].map((seg) => seg.map(([x, y]) => toNorm(x, y)));

  const bottomSegments = [
    [[218, 128], [221, 160], [204, 191], [174, 207]],
    [[174, 207], [145, 223], [111, 219], [86, 203]],
    [[86, 203], [69, 192], [58, 177], [54, 164]],
  ].map((seg) => seg.map(([x, y]) => toNorm(x, y)));

  const innerSegments = [
    [[76, 88], [95, 61], [127, 54], [153, 67]],
    [[153, 67], [179, 80], [191, 106], [181, 132]],
    [[181, 132], [172, 159], [144, 177], [118, 167]],
    [[118, 167], [99, 160], [91, 142], [99, 126]],
  ].map((seg) => seg.map(([x, y]) => toNorm(x, y)));

  const sampleCurveTube = (segments, tubeR, zBase, part) => {
    const seg = segments[(rnd() * segments.length) | 0];
    const [cx, cy, dx, dy] = cubicBezier2D(seg[0], seg[1], seg[2], seg[3], rnd());
    const tLen = Math.hypot(dx, dy) || 1;
    // Outward 2D normal perpendicular to tangent
    const ox = -dy / tLen;
    const oy = dx / tLen;
    const phi = rnd() * Math.PI * 2;
    const nx = ox * Math.cos(phi);
    const ny = oy * Math.cos(phi);
    const nz = Math.sin(phi);
    const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
      cx + nx * tubeR,
      cy + ny * tubeR,
      zBase + nz * tubeR * 1.15,
      nx,
      ny,
      nz
    );
    return { x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part };
  };

  const pts = [];
  const pNodeA = toNorm(54, 164);
  const pNodeB = toNorm(218, 128);

  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.34) {
      pts.push(sampleCurveTube(topSegments, 0.068, 0.02, 5));
    } else if (m < 0.62) {
      pts.push(sampleCurveTube(bottomSegments, 0.068, -0.02, 2));
    } else if (m < 0.87) {
      pts.push(sampleCurveTube(innerSegments, 0.056, 0.055, 3));
    } else if (m < 0.94) {
      // Endpoint circular nodes
      const [nx0, ny0] = rnd() < 0.5 ? pNodeA : pNodeB;
      const sp = sampleSphere(nx0, ny0, 0.02, 0.088, rnd, 5);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(sp.x, sp.y, sp.z, sp.nx, sp.ny, sp.nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: 5 });
    } else {
      // Central beveled diamond node (|u| + |v| <= S)
      const S = 0.16;
      const u = (rnd() * 2 - 1) * S;
      const maxV = S - Math.abs(u);
      const v = (rnd() * 2 - 1) * maxV;
      const pz = (rnd() < 0.5 ? 1 : -1) * 0.045;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(u, v, 0.07 + pz, 0.15 * u, 0.15 * v, pz >= 0 ? 1 : -1);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: 5 });
    }
  }
  return pts;
}

function sampleThreadsAtSymbol(count, rnd) {
  const rotate3D = makeRotator(-0.22, 0.12, 0.0, 0.42, 1.38);
  const pts = [];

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
          const isEdge =
            data[(y * gw + (x - 2)) * 4 + 3] < 80 ||
            data[(y * gw + (x + 2)) * 4 + 3] < 80 ||
            data[((y - 2) * gw + x) * 4 + 3] < 80 ||
            data[((y + 2) * gw + x) * 4 + 3] < 80;
          glyphPixels.push([x, y, isEdge]);
        }
      }
    }
  }

  for (let i = 0; i < count; i++) {
    if (glyphPixels && glyphPixels.length > 0 && rnd() < 0.9) {
      const [gx, gy, isEdge] = glyphPixels[(rnd() * glyphPixels.length) | 0];
      const px = ((gx + (rnd() - 0.5) * 0.8) / gw - 0.5) * 1.18;
      const py = (0.5 - (gy + (rnd() - 0.5) * 0.8) / gh) * 1.18;
      const frontBack = rnd() < 0.5 ? 1 : -1;
      const pz = isEdge ? (rnd() * 2 - 1) * 0.13 : frontBack * (0.105 + rnd() * 0.02);
      const nx = isEdge ? px : 0.08 * px;
      const ny = isEdge ? py : 0.08 * py;
      const nz = isEdge ? 0.25 * frontBack : frontBack;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(px, py, pz, nx, ny, nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: isEdge ? 5 : 1 });
    } else {
      const u = rnd();
      const t = u * Math.PI * 3.15 - 0.2;
      const rSpiral = 0.19 + 0.34 * Math.pow(u, 0.82);
      const phi = rnd() * Math.PI * 2;
      const tube = 0.055;
      const px = Math.cos(t) * rSpiral + Math.cos(phi) * Math.cos(t) * tube;
      const py = Math.sin(t) * rSpiral + Math.cos(phi) * Math.sin(t) * tube;
      const pz = Math.sin(phi) * tube;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(
        px, py, pz,
        Math.cos(phi) * Math.cos(t), Math.cos(phi) * Math.sin(t), Math.sin(phi)
      );
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: 3 });
    }
  }
  return pts;
}

function sampleDisciplineMatrix(count, rnd) {
  const rotate3D = makeRotator(-0.52, 0.38, 0.0, 0.42, 1.34);
  const cubes = [];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      for (let gz = 0; gz < 2; gz++) {
        if (Math.abs(gx) + Math.abs(gy) + gz <= 4) {
          cubes.push([gx * 0.22, gy * 0.22, gz * 0.22 - 0.11]);
        }
      }
    }
  }

  const pts = [];
  for (let i = 0; i < count; i++) {
    const [bx, by, bz] = cubes[(rnd() * cubes.length) | 0];
    const s = 0.08;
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

    const [wx, wy, wz, wnx, wny, wnz] = rotate3D(bx + lx, by + ly, bz + lz, nx, ny, nz);
    pts.push({
      x: wx,
      y: wy,
      z: wz,
      nx: wnx,
      ny: wny,
      nz: wnz,
      part: face === 2 || face === 4 ? 5 : 1,
    });
  }
  return pts;
}

function samplePortfolioOrbital(count, rnd) {
  // Architectural interlocking geodesic orbital rings + dot core for the 3D Portfolio itself
  const rotate3D = makeRotator(-0.3, 0.22, 0.0, 0.42, 1.34);
  const pts = [];
  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.72) {
      const ring = i % 3;
      const R = 0.56 - ring * 0.11;
      const r = 0.048;
      const u = rnd() * Math.PI * 2;
      const v = rnd() * Math.PI * 2;
      let px = (R + r * Math.cos(v)) * Math.cos(u);
      let py = (R + r * Math.cos(v)) * Math.sin(u);
      let pz = r * Math.sin(v);
      let nx = Math.cos(v) * Math.cos(u);
      let ny = Math.cos(v) * Math.sin(u);
      let nz = Math.sin(v);
      const tilt = ring === 0 ? 0.45 : ring === 1 ? -0.75 : 1.15;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      const py1 = py * ct - pz * st;
      const pz1 = py * st + pz * ct;
      const ny1 = ny * ct - nz * st;
      const nz1 = ny * st + nz * ct;
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(px, py1, pz1, nx, ny1, nz1);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: ring === 0 ? 5 : 2 });
    } else {
      const sp = sampleSphere(0, 0, 0, 0.16, rnd, 3);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(sp.x, sp.y, sp.z, sp.nx, sp.ny, sp.nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: 5 });
    }
  }
  return pts;
}

function sampleInstagramLogo(count, rnd) {
  const rotate3D = makeRotator(-0.22, 0.12, 0.0, 0.42, 1.32);
  const S = 0.46, cR = 0.14, flatHalf = S - cR, straightLen = flatHalf * 2;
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
      if (side === 0) { const ang = Math.PI * 0.5 - a; outX = Math.cos(ang); outY = Math.sin(ang); cx = flatHalf + cR * outX; cy0 = flatHalf + cR * outY; }
      else if (side === 1) { const ang = -a; outX = Math.cos(ang); outY = Math.sin(ang); cx = flatHalf + cR * outX; cy0 = -flatHalf + cR * outY; }
      else if (side === 2) { const ang = -Math.PI * 0.5 - a; outX = Math.cos(ang); outY = Math.sin(ang); cx = -flatHalf + cR * outX; cy0 = -flatHalf + cR * outY; }
      else { const ang = Math.PI - a; outX = Math.cos(ang); outY = Math.sin(ang); cx = -flatHalf + cR * outX; cy0 = flatHalf + cR * outY; }
    }
    return [cx, cy0, outX, outY];
  }

  const pts = [];
  for (let i = 0; i < count; i++) {
    const m = rnd();
    if (m < 0.56) {
      const [cx, cy0, outX, outY] = roundedSquarePoint(rnd());
      const phi = rnd() * Math.PI * 2;
      const rTube = 0.056;
      const nx = outX * Math.cos(phi), ny = outY * Math.cos(phi), nz = Math.sin(phi);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(cx + nx * rTube, cy0 + ny * rTube, nz * rTube, nx, ny, nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: nz > 0.35 ? 3 : 1 });
    } else if (m < 0.88) {
      const isOuter = rnd() < 0.72;
      const R = isOuter ? 0.22 : 0.115, r = isOuter ? 0.048 : 0.022;
      const u = rnd() * Math.PI * 2, v = rnd() * Math.PI * 2;
      const nx = Math.cos(v) * Math.cos(u), ny = Math.cos(v) * Math.sin(u), nz = Math.sin(v);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D((R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), 0.025 + nz * r, nx, ny, nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: isOuter ? 5 : 2 });
    } else {
      const sp = sampleSphere(0.265, 0.265, 0.03, 0.056, rnd, 5);
      const [wx, wy, wz, wnx, wny, wnz] = rotate3D(sp.x, sp.y, sp.z, sp.nx, sp.ny, sp.nz);
      pts.push({ x: wx, y: wy, z: wz, nx: wnx, ny: wny, nz: wnz, part: 5 });
    }
  }
  return pts;
}

function finalizeTarget(pts, totalDots, rnd) {
  for (let i = totalDots - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const tmp = pts[i];
    pts[i] = pts[j];
    pts[j] = tmp;
  }

  const positions = new Float32Array(totalDots * 3);
  const normals = new Float32Array(totalDots * 3);
  const parts = new Float32Array(totalDots);

  for (let i = 0; i < totalDots; i++) {
    const pt = pts[i];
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

/**
 * Ambient scattered wave-horizon dot field displayed softly behind the 3 vertical section cards.
 */
export function buildSectionAmbientTarget(sectionIdx, totalDots = 132000) {
  const rnd = seededRandom(`section-ambient-${sectionIdx}`);
  const pts = new Array(totalDots);
  for (let i = 0; i < totalDots; i++) {
    const band = rnd();
    if (band < 0.72) {
      // Sweeping dark architectural particle wave along lower & upper peripheral ribbons
      const x = (rnd() * 2 - 1) * 3.8;
      const phase = x * 0.9 + sectionIdx * 1.4;
      const yBase = (rnd() < 0.5 ? 1 : -1) * (1.15 + rnd() * 0.95);
      const y = yBase + Math.sin(phase) * 0.24 + (rnd() - 0.5) * 0.25;
      const z = -1.8 + Math.cos(phase * 0.8) * 0.7 + (rnd() - 0.5) * 0.6;
      pts[i] = { x, y, z, nx: 0, ny: 0.4, nz: 0.9, part: 1 };
    } else {
      // Wide ambient starfield dots across background
      const x = (rnd() * 2 - 1) * 4.2;
      const y = (rnd() * 2 - 1) * 2.6;
      const z = -2.2 - rnd() * 2.2;
      pts[i] = { x, y, z, nx: 0, ny: 0, nz: 1, part: 1 };
    }
  }
  return finalizeTarget(pts, totalDots, rnd);
}

/**
 * Hero 3D Logo target formed when clicking a completed project card.
 * Positioned in the upper/center stage so the project description rests cleanly below it.
 */
function sampleExamFormFitLogo(count, rnd) {
  const pts = [];
  const docX = -0.10;
  const docY = 0.04;
  for (let i = 0; i < count; i++) {
    const r = rnd();
    let x = 0, y = 0, z = 0, part = 2;
    if (r < 0.36) {
      // Document card border (tall rounded rectangle)
      const edge = rnd();
      const w = 0.44, h = 0.58;
      if (edge < 0.25) { x = docX - w + rnd() * 2 * w; y = docY + h; }
      else if (edge < 0.50) { x = docX - w + rnd() * 2 * w; y = docY - h; }
      else if (edge < 0.75) { x = docX - w; y = docY - h + rnd() * 2 * h; }
      else { x = docX + w; y = docY - h + rnd() * 2 * h; }
      z = (rnd() - 0.5) * 0.08;
    } else if (r < 0.54) {
      // Portrait silhouette (head + shoulders) inside upper-left of card
      if (rnd() < 0.48) {
        const a = rnd() * Math.PI * 2;
        const rad = 0.085 * Math.sqrt(rnd());
        x = docX - 0.14 + Math.cos(a) * rad;
        y = docY + 0.28 + Math.sin(a) * rad;
      } else {
        const a = rnd() * Math.PI;
        const rad = 0.13 * Math.sqrt(rnd());
        x = docX - 0.14 + Math.cos(a) * rad;
        y = docY + 0.08 + Math.sin(a) * rad * 0.75;
      }
      z = 0.03 + (rnd() - 0.5) * 0.06;
      part = 5;
    } else if (r < 0.66) {
      // Two horizontal form lines
      const lineIdx = rnd() < 0.5 ? 0 : 1;
      const lineW = lineIdx === 0 ? 0.26 : 0.20;
      x = docX - 0.24 + rnd() * lineW * 2;
      y = docY - (lineIdx === 0 ? 0.14 : 0.28) + (rnd() - 0.5) * 0.035;
      z = (rnd() - 0.5) * 0.06;
    } else {
      // Bottom-right circular checkmark badge
      const bx = 0.34, by = -0.34;
      if (rnd() < 0.55) {
        const a = rnd() * Math.PI * 2;
        const rad = 0.27 + (rnd() - 0.5) * 0.03;
        x = bx + Math.cos(a) * rad;
        y = by + Math.sin(a) * rad;
        z = 0.05 + (rnd() - 0.5) * 0.06;
      } else {
        // Checkmark stroke
        const t = rnd();
        if (t < 0.38) {
          const u = t / 0.38;
          x = bx - 0.12 + u * 0.09;
          y = by + 0.00 - u * 0.09;
        } else {
          const u = (t - 0.38) / 0.62;
          x = bx - 0.03 + u * 0.16;
          y = by - 0.09 + u * 0.19;
        }
        z = 0.09 + (rnd() - 0.5) * 0.05;
        part = 5;
      }
    }
    pts.push({ x, y, z, nx: 0, ny: 0, nz: 1, part });
  }
  return pts;
}

export function buildProjectMorphTarget(project, totalDots = 132000) {
  const rnd = seededRandom(`project-${project.slug || project.title}`);
  const logoCount = Math.floor(totalDots * 0.86);
  const haloCount = totalDots - logoCount;

  const lt = project.logoType || '';
  let logoPts;
  if (lt === 'aetherroute') {
    logoPts = sampleAetherRouteLogo(logoCount, rnd);
  } else if (lt === 'threads-at') {
    logoPts = sampleThreadsAtSymbol(logoCount, rnd);
  } else if (lt === 'instagram') {
    logoPts = sampleInstagramLogo(logoCount, rnd);
  } else if (lt === 'examformfit') {
    logoPts = sampleExamFormFitLogo(logoCount, rnd);
  } else if (lt === 'matrix') {
    logoPts = sampleDisciplineMatrix(logoCount, rnd);
  } else {
    logoPts = samplePortfolioOrbital(logoCount, rnd);
  }

  // Subtle ambient orbital horizon dots framing the centered 3D dot logo
  const combined = new Array(totalDots);
  for (let i = 0; i < logoCount; i++) combined[i] = logoPts[i];
  for (let i = 0; i < haloCount; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = 1.35 + rnd() * 0.85;
    combined[logoCount + i] = {
      x: Math.cos(ang) * rad * 1.15,
      y: 0.40 + Math.sin(ang) * rad * 0.46,
      z: -0.55 + Math.sin(ang * 2.0) * 0.45 + (rnd() - 0.5) * 0.25,
      nx: Math.cos(ang),
      ny: 0.25,
      nz: 0.9,
      part: 1,
    };
  }

  return finalizeTarget(combined, totalDots, rnd);
}
