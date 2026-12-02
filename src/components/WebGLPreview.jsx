import React, { useEffect, useRef } from 'react';

const VERT_SRC = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  uniform sampler2D u_texCurr;
  uniform sampler2D u_texPrev;
  uniform float u_reveal;
  uniform float u_bleed;
  uniform float u_time;
  uniform float u_vel;
  uniform vec2 u_mouse;
  varying vec2 v_uv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = v_uv;
    // Subtle mouse parallax + scroll velocity mosh smear
    uv += (u_mouse - 0.5) * 0.018;
    float smear = clamp(abs(u_vel) * 0.0025, 0.0, 0.06);
    float n = fbm(uv * 5.2 + vec2(u_time * 0.25, -u_time * 0.18));

    vec2 uvDistorted = uv + vec2((n - 0.5) * 0.03 * (1.0 - u_reveal), smear * (n - 0.5));
    vec4 currCol = texture2D(u_texCurr, clamp(uvDistorted, 0.0, 1.0));
    vec4 prevCol = texture2D(u_texPrev, clamp(uvDistorted, 0.0, 1.0));

    // Organic ink-bleed crossfade: sweeps 0.0 (prevCol) -> 1.0 (currCol) as u_bleed goes -0.1 -> 1.3
    float maskVal = n * 0.65 + uv.y * 0.35;
    float bleedEdge = 1.0 - smoothstep(u_bleed - 0.25, u_bleed + 0.05, maskVal);
    vec4 blended = mix(prevCol, currCol, bleedEdge);

    // Organic watercolor/ink reveal mask around edges
    float distCenter = length((uv - 0.5) * vec2(1.0, 1.15));
    float inkThreshold = u_reveal * 1.15;
    float organicMask = smoothstep(inkThreshold - 0.18, inkThreshold + 0.04, distCenter + (n - 0.5) * 0.38);
    float alpha = 1.0 - organicMask;

    // Subtle dark ink bleed rim + film grain
    float rim = smoothstep(0.05, 0.35, organicMask) * (1.0 - smoothstep(0.35, 0.85, organicMask));
    float grain = (hash(uv * 320.0 + u_time) - 0.5) * 0.06;

    vec3 finalRgb = mix(blended.rgb + grain, vec3(0.05, 0.08, 0.04), rim * 0.55);
    gl_FragColor = vec4(finalRgb, alpha * u_reveal);
  }
`;

function renderProjectToCanvas(project) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 824;
  const ctx = canvas.getContext('2d');

  // Deep matte dark base
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, 640, 824);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let x = 40; x < 640; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 824);
    ctx.stroke();
  }
  for (let y = 40; y < 824; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(640, y);
    ctx.stroke();
  }

  // Top metadata
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${project.index} // ${project.code}`, 44, 62);
  ctx.fillStyle = project.accent || '#75fe4f';
  ctx.fillText(project.year, 540, 62);

  // Center giant artwork per project
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 124px Impact, sans-serif';
  ctx.fillText(project.code, 42, 260);

  // Accent graphic box
  ctx.strokeStyle = project.accent || '#75fe4f';
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 310, 552, 290);

  ctx.fillStyle = project.accent || '#75fe4f';
  ctx.font = 'bold 42px Impact, sans-serif';
  ctx.fillText(project.name, 72, 390);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '20px monospace';
  project.specs.slice(0, 3).forEach((spec, idx) => {
    ctx.fillText(`> ${spec.slice(0, 38)}`, 72, 455 + idx * 42);
  });

  // Bottom bar
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(44, 740);
  ctx.lineTo(596, 740);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(project.stack, 44, 778);

  return canvas;
}

/**
 * Real WebGL2 shader-driven floating preview card (#ho-wo-im) with
 * ink-bleed crossfades, mouse parallax, and scroll velocity mosh smear.
 */
export function WebGLPreview({ project, visible, scrollVelocity = 0, mousePos = { x: 0.5, y: 0.5 } }) {
  const canvasRef = useRef(null);
  const glRef = useRef(null);
  const progRef = useRef(null);
  const texCurrRef = useRef(null);
  const texPrevRef = useRef(null);
  const texCacheRef = useRef(new Map());
  const rafIdRef = useRef(null);
  const startTimeRef = useRef(performance.now());

  const animState = useRef({
    reveal: 0,
    targetReveal: 0,
    bleed: 1.3,
    lastSlug: null,
    vel: 0,
    mouse: { x: 0.5, y: 0.5 },
  });

  animState.current.targetReveal = visible ? 1 : 0;
  animState.current.vel = scrollVelocity;
  animState.current.mouse = mousePos;

  const scheduleDraw = () => {
    if (rafIdRef.current !== null) return;

    const draw = (now) => {
      const canvas = canvasRef.current;
      const gl = glRef.current;
      const prog = progRef.current;
      if (!canvas || !gl || !prog) {
        rafIdRef.current = null;
        return;
      }

      const st = animState.current;
      st.reveal += (st.targetReveal - st.reveal) * (st.targetReveal > st.reveal ? 0.14 : 0.1);
      if (st.bleed < 1.3) {
        st.bleed = Math.min(1.3, st.bleed + 0.08);
      }

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (st.reveal > 0.01 && texCurrRef.current) {
        gl.useProgram(prog);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texCurrRef.current);
        gl.uniform1i(gl.getUniformLocation(prog, 'u_texCurr'), 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texPrevRef.current || texCurrRef.current);
        gl.uniform1i(gl.getUniformLocation(prog, 'u_texPrev'), 1);

        gl.uniform1f(gl.getUniformLocation(prog, 'u_reveal'), st.reveal);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_bleed'), st.bleed);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_time'), (now - startTimeRef.current) * 0.001);
        gl.uniform1f(gl.getUniformLocation(prog, 'u_vel'), st.vel);
        gl.uniform2f(gl.getUniformLocation(prog, 'u_mouse'), st.mouse.x, st.mouse.y);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // Stop RAF when completely hidden and settled (0% idle CPU/GPU)
      const isHiddenAndSettled = st.targetReveal === 0 && st.reveal <= 0.01;
      if (isHiddenAndSettled) {
        st.reveal = 0;
        rafIdRef.current = null;
        return;
      }

      rafIdRef.current = requestAnimationFrame(draw);
    };

    rafIdRef.current = requestAnimationFrame(draw);
  };

  // Initialize WebGL2 context & shader once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false }) ||
               canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false });
    if (!gl) return;
    glRef.current = gl;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    progRef.current = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  // Wake RAF when visible or switching project
  useEffect(() => {
    if (visible || animState.current.reveal > 0.01) {
      scheduleDraw();
    }
  }, [visible, project]);

  // Upload or switch project texture with ink-bleed transition
  useEffect(() => {
    const gl = glRef.current;
    if (!gl || !project) return;

    const getOrCreateTex = (proj) => {
      if (texCacheRef.current.has(proj.slug)) {
        return texCacheRef.current.get(proj.slug);
      }
      const artCanvas = renderProjectToCanvas(proj);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artCanvas);
      texCacheRef.current.set(proj.slug, tex);
      return tex;
    };

    const nextTex = getOrCreateTex(project);
    if (visible && animState.current.lastSlug && animState.current.lastSlug !== project.slug) {
      texPrevRef.current = texCurrRef.current;
      animState.current.bleed = -0.1;
    } else {
      texPrevRef.current = nextTex;
      animState.current.bleed = 1.3;
    }
    texCurrRef.current = nextTex;
    animState.current.lastSlug = project.slug;
  }, [project, visible]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={824}
      className="w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}
