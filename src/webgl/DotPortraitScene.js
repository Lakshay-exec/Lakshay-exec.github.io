import * as THREE from 'three';

const BUST_VERT = `
  attribute vec3 aNormal;
  attribute float aRand;
  attribute vec2 aShade;
  attribute float aPart;

  attribute vec3 aTargetPos;
  attribute vec3 aTargetNormal;
  attribute float aTargetPart;

  uniform float uTime;
  uniform float uAssemble;
  uniform float uMorph;
  uniform float uMorphDir;
  uniform float uIsRepoA;
  uniform float uIsRepoB;
  uniform float uDimA;
  uniform float uDimB;
  uniform float uSize;
  uniform float uGlint;
  uniform float uShine;
  uniform vec2 uHead;
  uniform vec3 uLight;
  uniform vec3 uRingCenter;
  uniform float uRingRadius;

  varying float vBrightness;
  varying float vAlpha;
  varying float vShine;
  varying float vGlint;
  varying float vPart;
  varying float vWave;

  mat3 rotY(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  }

  mat3 rotX(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
  }

  void main() {
    float r2 = fract(sin(aRand * 91.7) * 43758.5453);

    // 0. Traveling NaonTech-style wave morph between Page A and Page B
    float dirSign = uMorphDir >= 0.0 ? -1.0 : 1.0;
    float waveDelay = clamp(
      (position.y * 0.16 * dirSign + position.x * 0.12 + 0.30) * 0.55 + aRand * 0.32,
      0.0,
      0.56
    );
    float w = smoothstep(waveDelay, waveDelay + 0.44, uMorph);
    float wEase = w < 0.5
      ? 4.0 * w * w * w
      : 1.0 - pow(-2.0 * w + 2.0, 3.0) / 2.0;
    float waveCrest = sin(wEase * 3.14159265);

    vec3 homePos = mix(position, aTargetPos, wEase);
    vec3 homeNorm = normalize(mix(normalize(aNormal), normalize(aTargetNormal), wEase));
    float activePart = mix(aPart, aTargetPart, step(0.5, wEase));
    float activeRepo = mix(uIsRepoA, uIsRepoB, wEase);
    float activeDim = mix(uDimA, uDimB, wEase);

    // 1. Pivot rotation (head look on Hero; centered gentle 3D tilt on Project Logos)
    float head = mix(smoothstep(-1.3, -0.6, homePos.y), 0.72, activeRepo);
    float repoYaw = activeRepo * sin(uTime * 0.35) * 0.14;
    mat3 turn = rotY(uHead.x * (0.25 + 0.75 * head) + repoYaw) * rotX(uHead.y * head);
    vec3 pivot = mix(vec3(0.0, -1.0, 0.0), vec3(0.0, 0.42, 0.0), activeRepo);
    vec3 turnedHome = pivot + turn * (homePos - pivot);
    vec3 turnedNorm = normalize(turn * homeNorm);

    // 2. Subtle breathing along normal + NaonTech traveling wave displacement
    vec3 breathedHome = turnedHome + turnedNorm * sin(uTime * 1.4 + aRand * 60.0) * 0.006;
    float swirlA = aRand * 22.0 + uTime * 1.3 + homePos.y * 2.5 + homePos.x * 1.8;
    vec3 waveDisp = vec3(
      cos(swirlA) * 0.62 + sin(homePos.y * 3.2 + uMorph * 6.283) * 0.38,
      sin(swirlA * 0.85) * 0.46 + 0.24 * uMorphDir,
      0.75 + r2 * 1.35
    ) * waveCrest * 0.82;
    breathedHome += waveDisp;

    // 3. Entrance from loader ring
    float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0.0, 1.0);
    float e = t < 0.5
      ? 4.0 * t * t * t
      : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

    float angle = aRand * 6.2831853;
    float ringR = uRingRadius * (1.0 + (r2 - 0.5) * 0.06);
    vec3 startPos = uRingCenter + vec3(sin(angle) * ringR, cos(angle) * ringR, 0.0);
    vec3 arcOffset = vec3(
      sin(aRand * 40.0 + uTime * 0.3),
      cos(aRand * 31.0),
      0.9 + r2 * 1.4
    ) * sin(e * 3.14159265) * 0.45;

    vec3 worldPos = mix(startPos, breathedHome, e) + arcOffset;

    // 4. Light terms
    vec3 toLight = uLight - worldPos;
    float d2 = dot(toLight, toLight);
    vec3 lightDir = normalize(toLight);
    float lit = max(dot(turnedNorm, lightDir), 0.0) / (1.0 + d2 * 0.32);

    float key = max(dot(turnedNorm, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
    float facing = normalize(normalMatrix * turnedNorm).z;
    float rim = pow(1.0 - abs(facing), 3.0);

    // 5. Brightness (balanced for 132k fine dots)
    float b = (0.28 + key * 0.22 + lit * 1.45 + rim * 0.14) * 0.78;
    b *= mix(0.52, 1.0, smoothstep(-0.3, 0.25, facing));

    // 6. Depth attributes (ridge & thin, attenuated smoothly on repo morph pages)
    float shadeMask = 1.0 - activeRepo;
    float ridge = aShade.x * shadeMask;
    float thin = aShade.y * shadeMask;
    b *= ridge > 0.0 ? (1.0 + ridge * 0.7) : (1.0 + ridge * 0.5);
    b += thin * (0.26 + key * 0.3);

    // 7. Parts modulation (0-5 bust+meme glasses OR repo typography+sculpture highlights)
    if (activePart > 1.5 && activePart < 2.5) {
      b *= mix(0.94, 1.15, activeRepo);
    } else if (activePart > 2.5 && activePart < 3.5) {
      b = 0.88 + key * 0.25 + lit * 0.9 + rim * 0.15;
    } else if (activePart > 3.5 && activePart < 4.5) {
      b *= 0.22;
    } else if (activePart > 4.5) {
      b = mix(1.65, 1.25, activeRepo) + lit * 0.85;
    }
    b *= 0.7 + r2 * 0.5;
    b *= activeDim;
    b += waveCrest * 0.85;

    // 8. Glint across fringe, meme glasses & repo text/accents (parts 2-5)
    float glint = 0.0;
    if (activePart > 1.5) {
      glint = smoothstep(0.09, 0.0, abs(homePos.x - uGlint));
      b += glint * (activePart > 3.5 && activePart < 4.5 ? 0.5 : 1.15);
    }

    // 9. Diagonal shine band across turned home position
    float band = turnedHome.y - turnedHome.x * 0.5 - uShine;
    float shine = exp(-band * band * 4.0);
    b += shine * 1.3;

    // 10. Alpha
    vAlpha = mix(0.75, 1.0, e);
    vBrightness = b;
    vShine = shine;
    vGlint = glint;
    vPart = activePart;
    vWave = waveCrest;

    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // 11. Size
    float depth = max(0.1, -mvPos.z);
    gl_PointSize = uSize * (0.45 + r2 * r2 * 1.3) * (1.0 + shine * 0.6 + waveCrest * 0.45) / depth;
  }
`;

const BUST_FRAG = `
  precision mediump float;

  uniform vec3 uInk;
  uniform vec3 uBlue;
  uniform vec3 uCream;

  varying float vBrightness;
  varying float vAlpha;
  varying float vShine;
  varying float vGlint;
  varying float vPart;
  varying float vWave;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;

    float alpha = exp(-16.0 * r2) * vAlpha;

    vec3 ink = mix(uInk, uCream, clamp(vShine * 0.65 + vWave * 0.55, 0.0, 1.0));
    if (vPart > 4.5) {
      // Crisp ice-white cyan highlights
      ink = mix(ink, uBlue, 0.92);
    } else if (vPart > 3.5) {
      // Deep obsidian smoked lens tint
      ink *= 0.38;
    }
    ink = mix(ink, uBlue, clamp(vGlint * 0.85, 0.0, 1.0));

    gl_FragColor = vec4(ink * vBrightness * alpha, 1.0);
  }
`;

const LIGHT_VERT = `
  uniform float uSize;
  uniform float uOn;
  varying float vOn;

  void main() {
    vOn = uOn;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float depth = max(0.1, -mvPos.z);
    gl_PointSize = uSize * uOn / depth;
  }
`;

const LIGHT_FRAG = `
  precision mediump float;
  varying float vOn;

  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;

    float core = smoothstep(0.15, 0.07, r);
    float glow = exp(-3.8 * r) * 0.48 + exp(-11.0 * r) * 0.72;
    vec3 auraTint = mix(vec3(0.32, 0.84, 1.0), vec3(1.0), core);
    float intensity = (core + glow) * vOn;

    gl_FragColor = vec4(auraTint * intensity, 1.0);
  }
`;

const DUST_VERT = `
  attribute float aRand;
  uniform float uTime;
  uniform float uSize;
  uniform float uOn;
  varying float vBright;

  void main() {
    vec3 p = position;
    float speed = 0.03 + aRand * 0.05;
    p.y = mod(p.y + uTime * speed + 6.0, 12.0) - 6.0;
    p.x += sin(uTime * 0.2 + aRand * 40.0) * 0.15;

    vBright = (0.1 + aRand * 0.18) * uOn;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float depth = max(0.1, -mvPos.z);
    gl_PointSize = uSize * (0.5 + aRand) / depth;
  }
`;

const DUST_FRAG = `
  precision mediump float;
  uniform vec3 uInk;
  varying float vBright;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r2 = dot(c, c);
    if (r2 > 0.25) discard;
    float alpha = exp(-16.0 * r2);
    gl_FragColor = vec4(uInk * vBright * alpha, 1.0);
  }
`;

export function createDotPortraitScene(container, dotResult, { onReadyPhase, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
  });
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x060910, 1);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const target = new THREE.Vector3(0, -0.15, 0);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const tan15 = Math.tan(THREE.MathUtils.degToRad(15));

  // Snapshot Page 0 (portrait bust) attributes & attach dynamic morph targets
  const geo = dotResult.geometry;
  const basePos = new Float32Array(geo.getAttribute('position').array);
  const baseNorm = new Float32Array(geo.getAttribute('aNormal').array);
  const basePart = new Float32Array(geo.getAttribute('aPart').array);

  const targetPosAttr = new THREE.BufferAttribute(new Float32Array(basePos), 3);
  const targetNormAttr = new THREE.BufferAttribute(new Float32Array(baseNorm), 3);
  const targetPartAttr = new THREE.BufferAttribute(new Float32Array(basePart), 1);
  geo.setAttribute('aTargetPos', targetPosAttr);
  geo.setAttribute('aTargetNormal', targetNormAttr);
  geo.setAttribute('aTargetPart', targetPartAttr);

  // 1. Bust Points
  const bustUniforms = {
    uTime: { value: 0 },
    uAssemble: { value: reducedMotion ? 1 : 0 },
    uMorph: { value: 0 },
    uMorphDir: { value: 1 },
    uIsRepoA: { value: 0 },
    uIsRepoB: { value: 0 },
    uDimA: { value: 1 },
    uDimB: { value: 1 },
    uSize: { value: 20.5 * dpr },
    uGlint: { value: -9 },
    uShine: { value: 99 },
    uHead: { value: new THREE.Vector2(0, 0) },
    uLight: { value: new THREE.Vector3(-1.4, 1.2, 1.6) },
    uRingCenter: { value: new THREE.Vector3(0, -0.15, 0) },
    uRingRadius: { value: 0.4 },
    uInk: { value: new THREE.Color('#92b4d2') },
    uBlue: { value: new THREE.Color('#e0faff') },
    uCream: { value: new THREE.Color('#66e3ff') },
  };

  const bustPoints = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      vertexShader: BUST_VERT,
      fragmentShader: BUST_FRAG,
      uniforms: bustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  bustPoints.frustumCulled = false;
  scene.add(bustPoints);

  // 2. Cursor Light Sprite
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
  const lightUniforms = {
    uSize: { value: 240 * dpr },
    uOn: { value: reducedMotion ? 1 : 0 },
  };
  const lightPoints = new THREE.Points(
    lightGeo,
    new THREE.ShaderMaterial({
      vertexShader: LIGHT_VERT,
      fragmentShader: LIGHT_FRAG,
      uniforms: lightUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  lightPoints.frustumCulled = false;
  lightPoints.position.copy(bustUniforms.uLight.value);
  scene.add(lightPoints);

  // 3. Dust (900 points)
  const DUST_COUNT = 900;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustRand = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3] = (Math.random() * 2 - 1) * 9;
    dustPos[i * 3 + 1] = (Math.random() * 2 - 1) * 6;
    dustPos[i * 3 + 2] = -6 + Math.random() * 8;
    dustRand[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aRand', new THREE.BufferAttribute(dustRand, 1));
  const dustUniforms = {
    uTime: { value: 0 },
    uSize: { value: 22 * dpr },
    uOn: { value: reducedMotion ? 1 : 0 },
    uInk: { value: new THREE.Color('#5ec8eb') },
  };
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);

    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const distance = Math.max(2.35 / tan15, 1.7 / (tan15 * aspect));
    camera.position.set(0, -0.15, distance);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const worldPerPx = (2 * distance * tan15) / h;
    bustUniforms.uRingRadius.value = 92 * worldPerPx;
    bustUniforms.uRingCenter.value.set(0, -0.15, 0);
    bustUniforms.uSize.value = 20.5 * dpr;
    lightUniforms.uSize.value = 240 * dpr;
    dustUniforms.uSize.value = 22 * dpr;
  };

  resize();
  window.addEventListener('resize', resize);

  // Pointer raycast onto z = 2.6 plane
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2(0, 0);
  const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.6);
  const hitPoint = new THREE.Vector3();

  let hasActivePointer = false;
  let lastTouchTime = -99;
  let pointerTarget = new THREE.Vector3(-1.4, 1.2, 2.6);
  let headTarget = new THREE.Vector2(0, 0);
  const curLight = new THREE.Vector3(-1.4, 1.2, 1.6);
  const curHead = new THREE.Vector2(0, 0);

  const updatePointer = (clientX, clientY, isTouch) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    ndc.set(nx, ny);

    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(planeZ, hitPoint)) {
      pointerTarget.copy(hitPoint);
    }
    headTarget.set(0.5 * nx, 0.18 * ny);
    hasActivePointer = true;
    if (isTouch) {
      lastTouchTime = performance.now() * 0.001;
    }
  };

  const onPointerMove = (e) => {
    updatePointer(e.clientX, e.clientY, e.pointerType === 'touch');
  };
  const onPointerDown = (e) => {
    updatePointer(e.clientX, e.clientY, e.pointerType === 'touch');
  };
  const onPointerLeave = () => {
    hasActivePointer = false;
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.addEventListener('pointerleave', onPointerLeave);

  let rafId = null;
  let readyFired = false;
  const startMs = performance.now();
  let lastMs = startMs;

  if (reducedMotion) {
    readyFired = true;
    onReadyPhase?.();
    renderer.render(scene, camera);
  }

  const animate = (nowMs) => {
    const dt = Math.min(0.05, (nowMs - lastMs) * 0.001);
    lastMs = nowMs;
    const t = (nowMs - startMs) * 0.001;
    const nowSec = nowMs * 0.001;

    if (!reducedMotion) {
      bustUniforms.uTime.value = t;
      dustUniforms.uTime.value = t;

      const uAssemble = Math.min(1, t / 2.6);
      bustUniforms.uAssemble.value = uAssemble;

      if (!readyFired && uAssemble > 0.55) {
        readyFired = true;
        onReadyPhase?.();
      }

      // Fade in light & dust
      const lightTargetOn = Math.min(1, 1.6 * uAssemble);
      lightUniforms.uOn.value += (lightTargetOn - lightUniforms.uOn.value) * (1 - Math.exp(-dt * 4));
      dustUniforms.uOn.value += (1 - dustUniforms.uOn.value) * (1 - Math.exp(-dt * 0.8));

      // Diagonal shine band: 2.34s -> 4.54s
      if (t >= 2.34 && t <= 4.54) {
        const s = (t - 2.34) / 2.2;
        const easeOut = 1 - (1 - s) * (1 - s);
        bustUniforms.uShine.value = 2.8 - easeOut * 7.4;
      } else {
        bustUniforms.uShine.value = 99;
      }

      // Glint across visor/fringe: starts at 4.6s, repeats every 4.2s over 0.9s
      if (t >= 4.6) {
        const cycle = (t - 4.6) % 4.2;
        if (cycle <= 0.9) {
          const g = cycle / 0.9;
          const x0 = dotResult.glintBounds.minX - 0.15;
          const x1 = dotResult.glintBounds.maxX + 0.15;
          bustUniforms.uGlint.value = x0 + (x1 - x0) * g;
        } else {
          bustUniforms.uGlint.value = -9;
        }
      } else {
        bustUniforms.uGlint.value = -9;
      }

      // Pointer vs idle orbit
      const touchExpired = lastTouchTime > 0 && nowSec - lastTouchTime > 1.5;
      if (hasActivePointer && !touchExpired) {
        curLight.lerp(pointerTarget, 1 - Math.exp(-dt * 5));
        curHead.lerp(headTarget, 1 - Math.exp(-dt * 3));
      } else {
        const idleLight = new THREE.Vector3(
          1.9 * Math.sin(0.45 * t),
          0.5 + 0.8 * Math.cos(0.33 * t),
          2.6
        );
        const idleHead = new THREE.Vector2(
          0.35 * Math.sin(0.45 * t),
          0.12 * Math.cos(0.33 * t)
        );
        curLight.lerp(idleLight, 1 - Math.exp(-dt * 1.5));
        curHead.lerp(idleHead, 1 - Math.exp(-dt * 1.5));
      }

      bustUniforms.uLight.value.copy(curLight);
      lightPoints.position.copy(curLight);
      bustUniforms.uHead.value.set(curHead.x, -curHead.y);
    } else {
      // Reduced motion: snap light cleanly when moved
      if (hasActivePointer) {
        curLight.copy(pointerTarget);
        bustUniforms.uLight.value.copy(curLight);
        lightPoints.position.copy(curLight);
      }
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  let activeKeyA = 'hero';
  let activeKeyB = 'hero';

  const getDimForKey = (k) => (typeof k === 'string' && k.startsWith('section:') ? 0.22 : 1.0);
  const getIsRepoForKey = (k) => (k && k !== 'hero' ? 1.0 : 0.0);

  const setTransition = (keyA, keyB, morphT, dir, getTargetByKey) => {
    if (keyA !== activeKeyA || keyB !== activeKeyB) {
      const targetA = keyA === 'hero' ? { positions: basePos, normals: baseNorm, parts: basePart } : getTargetByKey(keyA);
      const targetB = keyB === 'hero' ? { positions: basePos, normals: baseNorm, parts: basePart } : getTargetByKey(keyB);

      if (targetA && targetB) {
        const posAttr = geo.getAttribute('position');
        const normAttr = geo.getAttribute('aNormal');
        const partAttr = geo.getAttribute('aPart');

        posAttr.array.set(targetA.positions);
        normAttr.array.set(targetA.normals);
        partAttr.array.set(targetA.parts);
        posAttr.needsUpdate = true;
        normAttr.needsUpdate = true;
        partAttr.needsUpdate = true;

        targetPosAttr.array.set(targetB.positions);
        targetNormAttr.array.set(targetB.normals);
        targetPartAttr.array.set(targetB.parts);
        targetPosAttr.needsUpdate = true;
        targetNormAttr.needsUpdate = true;
        targetPartAttr.needsUpdate = true;

        activeKeyA = keyA;
        activeKeyB = keyB;
      }
    }

    bustUniforms.uMorph.value = morphT;
    bustUniforms.uMorphDir.value = dir >= 0 ? 1 : -1;
    bustUniforms.uIsRepoA.value = getIsRepoForKey(keyA);
    bustUniforms.uIsRepoB.value = getIsRepoForKey(keyB);
    bustUniforms.uDimA.value = getDimForKey(keyA);
    bustUniforms.uDimB.value = getDimForKey(keyB);
  };

  const destroy = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointerleave', onPointerLeave);
    dotResult.geometry.dispose();
    lightGeo.dispose();
    dustGeo.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return { destroy, setTransition };
}
