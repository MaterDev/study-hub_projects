import * as THREE from 'three';

// Digital video glitch. Most frames are the photograph unchanged.
// A hit is a horizontal tear, a short RGB split, or a few bad blocks — not grain.

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = `
varying vec2 vUv;

uniform sampler2D tInput;
uniform vec2 uResolution;
uniform float uActive;
uniform vec4 uTear0;
uniform vec4 uTear1;
uniform vec4 uTear2;
uniform vec2 uSplit;
uniform vec4 uBlock0;
uniform vec4 uBlock1;
uniform vec4 uBlock2;
uniform vec4 uBlock3;
uniform vec3 uBlockP0;
uniform vec3 uBlockP1;
uniform vec3 uBlockP2;
uniform vec3 uBlockP3;

float tearMask(vec2 uv, vec4 t) {
  if (t.x < 0.5) return 0.0;
  if (t.x > 1.5) return step(uv.y, t.y);
  return step(t.y, uv.y) * step(uv.y, t.y + t.z);
}

vec3 applyBlock(vec3 color, vec2 uv, vec4 rect, vec3 param) {
  float mode = param.z;
  if (mode < 0.5) return color;
  if (uv.x < rect.x || uv.x > rect.z || uv.y < rect.y || uv.y > rect.w) return color;
  vec2 shift = param.xy;
  if (mode < 1.5) {
    vec2 p = uv + shift;
    return texture2D(tInput, vec2(fract(p.x), clamp(p.y, 0.0, 1.0))).rgb;
  }
  if (mode < 2.5) {
    vec2 p = uv + shift;
    vec2 q = uv + vec2(shift.y, -shift.x * 0.35);
    vec3 a = texture2D(tInput, vec2(fract(p.x), clamp(p.y, 0.0, 1.0))).rgb;
    vec3 b = texture2D(tInput, vec2(fract(q.x), clamp(q.y, 0.0, 1.0))).rgb;
    return vec3(a.r, color.g, b.b);
  }
  float row = clamp(rect.y + (rect.w - rect.y) * 0.42, 0.0, 1.0);
  return texture2D(tInput, vec2(fract(uv.x + shift.x), row)).rgb;
}

void main() {
  vec2 uv = vUv;
  if (uActive < 0.5) {
    gl_FragColor = vec4(texture2D(tInput, uv).rgb, 1.0);
    return;
  }

  float m0 = tearMask(uv, uTear0);
  float m1 = tearMask(uv, uTear1);
  float m2 = tearMask(uv, uTear2);
  float shift = 0.0;
  float torn = 0.0;
  if (m0 > 0.0) { shift = uTear0.w; torn = 1.0; }
  else if (m1 > 0.0) { shift = uTear1.w; torn = 1.0; }
  else if (m2 > 0.0) { shift = uTear2.w; torn = 1.0; }

  vec2 suv = uv;
  if (shift != 0.0) suv.x = fract(uv.x + shift);

  vec2 rUv = suv;
  vec2 bUv = suv;
  float sx = uSplit.x + torn / max(uResolution.x, 1.0);
  float sy = uSplit.y;
  if (sx != 0.0 || sy != 0.0) {
    rUv = vec2(fract(suv.x + sx), clamp(suv.y + sy, 0.0, 1.0));
    bUv = vec2(fract(suv.x - sx), clamp(suv.y - sy, 0.0, 1.0));
  }

  vec3 color = vec3(
    texture2D(tInput, rUv).r,
    texture2D(tInput, suv).g,
    texture2D(tInput, bUv).b
  );

  color = applyBlock(color, uv, uBlock0, uBlockP0);
  color = applyBlock(color, uv, uBlock1, uBlockP1);
  color = applyBlock(color, uv, uBlock2, uBlockP2);
  color = applyBlock(color, uv, uBlock3, uBlockP3);

  gl_FragColor = vec4(color, 1.0);
}
`;

function hash11(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function findEvent(time, period, chance, duration, seed) {
  if (!(chance > 0) || !(period > 0) || !(duration > 0)) return null;
  const span = Math.max(period, duration + 0.02);
  const iCenter = Math.floor(time / span);
  let best = null;
  for (let i = iCenter - 1; i <= iCenter + 1; i++) {
    if (i < 0) continue;
    if (hash11(i * 17.13 + seed) > chance) continue;
    const jitter = hash11(i * 9.13 + seed + 4.2);
    const dur = Math.min(0.18, Math.max(0.08, duration * (0.9 + 0.25 * hash11(i * 3.7 + seed + 8.1))));
    const slack = Math.max(0, span - dur - 0.01);
    const start = i * span + jitter * slack;
    if (time >= start && time < start + dur) {
      if (!best || start >= best.start) best = { i, u: (time - start) / dur, start };
    }
  }
  return best;
}

export function createEffect({ renderer }) {
  const resolution = new THREE.Vector2(1, 1);
  const drawSize = new THREE.Vector2();

  const uniforms = {
    tInput: { value: null },
    uResolution: { value: resolution },
    uActive: { value: 0 },
    uTear0: { value: new THREE.Vector4() },
    uTear1: { value: new THREE.Vector4() },
    uTear2: { value: new THREE.Vector4() },
    uSplit: { value: new THREE.Vector2() },
    uBlock0: { value: new THREE.Vector4(0, 0, -1, -1) },
    uBlock1: { value: new THREE.Vector4(0, 0, -1, -1) },
    uBlock2: { value: new THREE.Vector4(0, 0, -1, -1) },
    uBlock3: { value: new THREE.Vector4(0, 0, -1, -1) },
    uBlockP0: { value: new THREE.Vector3() },
    uBlockP1: { value: new THREE.Vector3() },
    uBlockP2: { value: new THREE.Vector3() },
    uBlockP3: { value: new THREE.Vector3() }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide
  });
  material.precision = 'highp';

  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  const scene = new THREE.Scene();
  scene.add(mesh);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  camera.position.z = 1;

  renderer.getDrawingBufferSize(drawSize);
  if (drawSize.x > 0 && drawSize.y > 0) resolution.set(drawSize.x, drawSize.y);

  function setSize(w, h) {
    resolution.set(Math.max(w, 1), Math.max(h, 1));
  }

  function resetHits() {
    uniforms.uActive.value = 0;
    uniforms.uTear0.value.set(0, 0, 0, 0);
    uniforms.uTear1.value.set(0, 0, 0, 0);
    uniforms.uTear2.value.set(0, 0, 0, 0);
    uniforms.uSplit.value.set(0, 0);
    uniforms.uBlock0.value.set(0, 0, -1, -1);
    uniforms.uBlock1.value.set(0, 0, -1, -1);
    uniforms.uBlock2.value.set(0, 0, -1, -1);
    uniforms.uBlock3.value.set(0, 0, -1, -1);
    uniforms.uBlockP0.value.set(0, 0, 0);
    uniforms.uBlockP1.value.set(0, 0, 0);
    uniforms.uBlockP2.value.set(0, 0, 0);
    uniforms.uBlockP3.value.set(0, 0, 0);
  }

  function fillTears(time, amount, resW, resH) {
    const presence = 0.45 + 0.55 * amount;
    const ev = findEvent(time, 2.6 - amount * 1.7, 0.85 * presence, 0.05 + amount * 0.07, 12);
    if (!ev) return false;
    const step = ev.u < 0.5 ? 0 : 1;
    const roll = hash11(ev.i * 4.1 + 1.7);
    let count = 1;
    if (amount > 0.4 && roll > 0.42) count = 2;
    if (amount > 0.72 && hash11(ev.i * 8.3 + 2.2) > 0.5) count = 3;
    const sync = amount > 0.55 && hash11(ev.i * 2.7 + 6.0) < 0.26;
    const tears = [uniforms.uTear0.value, uniforms.uTear1.value, uniforms.uTear2.value];
    for (let n = 0; n < count; n++) {
      const h = hash11(ev.i * 19.0 + step * 7.0 + n * 13.0 + 0.4);
      const h2 = hash11(ev.i * 11.0 + step * 3.0 + n * 17.0 + 2.2);
      const mode = n === 0 && sync ? 2 : 1;
      const yPx = Math.round((0.06 + h * 0.88) * resH);
      let hPx = 4;
      if (mode === 1) {
        hPx = h2 < 0.58 ? (3 + Math.floor(h2 * 5)) : (8 + Math.floor(h * (12 + amount * 32)));
      }
      const maxShift = mode === 2 ? (18 + amount * 64) : (12 + amount * (20 + h * 72));
      let shiftPx = Math.round((h2 * 2 - 1) * maxShift);
      if (Math.abs(shiftPx) < 8) shiftPx = h2 < 0.5 ? -10 : 10;
      tears[n].set(mode, yPx / resH, hPx / resH, shiftPx / resW);
    }
    return true;
  }

  function fillSplit(time, amount, resW, resH) {
    const presence = 0.45 + 0.55 * amount;
    const ev = findEvent(time, 3.1 - amount * 1.9, 0.7 * presence, 0.07 + amount * 0.035, 48);
    if (!ev) return false;
    const sign = hash11(ev.i * 8.2 + 1.1) < 0.5 ? -1 : 1;
    const mag = Math.round(3 + amount * (2 + hash11(ev.i * 4.4 + 0.6) * 9));
    const px = Math.max(3, mag) * sign;
    const yPx = hash11(ev.i * 2.2 + 3.3) < 0.22 ? (hash11(ev.i + 9.0) < 0.5 ? -1 : 1) : 0;
    uniforms.uSplit.value.set(px / resW, yPx / resH);
    return true;
  }

  function fillBlocks(time, amount, resW, resH) {
    const presence = 0.45 + 0.55 * amount;
    const ev = findEvent(time, 2.8 - amount * 1.55, 0.75 * presence, 0.07 + amount * 0.08, 80);
    if (!ev) return false;
    const gate = hash11(ev.i * 6.6 + 0.8);
    let count = 1;
    if (amount > 0.35 && gate > 0.38) count = 2;
    if (amount > 0.62 && hash11(ev.i * 3.3 + 1.4) > 0.42) count = 3;
    if (amount > 0.85 && hash11(ev.i * 9.1 + 2.6) > 0.58) count = 4;
    const rects = [uniforms.uBlock0.value, uniforms.uBlock1.value, uniforms.uBlock2.value, uniforms.uBlock3.value];
    const params = [uniforms.uBlockP0.value, uniforms.uBlockP1.value, uniforms.uBlockP2.value, uniforms.uBlockP3.value];
    for (let n = 0; n < count; n++) {
      const a = hash11(ev.i * 14.0 + n * 3.7 + 0.2);
      const b = hash11(ev.i * 9.0 + n * 5.1 + 1.1);
      const c = hash11(ev.i * 4.0 + n * 8.3 + 2.4);
      const d = hash11(ev.i * 18.0 + n * 2.2 + 3.6);
      const bw = Math.min(0.16, Math.max(0.04, (0.045 + a * 0.07) * (0.75 + amount * 0.45)));
      const bh = Math.min(0.11, Math.max(0.03, (0.028 + b * 0.05) * (0.75 + amount * 0.45)));
      const x = c * (1 - bw);
      const y = d * (1 - bh);
      const x0 = Math.round(x * resW) / resW;
      const y0 = Math.round(y * resH) / resH;
      const x1 = Math.max(x0 + 2 / resW, Math.round((x + bw) * resW) / resW);
      const y1 = Math.max(y0 + 2 / resH, Math.round((y + bh) * resH) / resH);
      let sx = (hash11(ev.i + n * 19.0 + 0.5) - 0.5) * 2 * (0.06 + amount * 0.2);
      let sy = (hash11(ev.i + n * 29.0 + 4.0) - 0.5) * 2 * (0.03 + amount * 0.1);
      sx = Math.round(sx * resW) / resW;
      sy = Math.round(sy * resH) / resH;
      if (Math.abs(sx) < 4 / resW) sx = (sx < 0 ? -6 : 6) / resW;
      const mRoll = hash11(ev.i * 5.5 + n * 2.2 + 0.9);
      const mode = mRoll < 0.5 ? 1 : mRoll < 0.82 ? 2 : 3;
      rects[n].set(x0, y0, x1, y1);
      params[n].set(sx, sy, mode);
    }
    return true;
  }

  function bindResolution(outputTarget) {
    if (outputTarget && outputTarget.isWebGLRenderTarget) {
      resolution.set(Math.max(outputTarget.width, 1), Math.max(outputTarget.height, 1));
    } else {
      renderer.getDrawingBufferSize(drawSize);
      if (drawSize.x > 0 && drawSize.y > 0) resolution.set(drawSize.x, drawSize.y);
    }
  }

  function render(inputTexture, outputTarget, state) {
    const time = state && Number.isFinite(state.time) ? state.time : 0;
    const amountIn = state && Number.isFinite(state.amount) ? state.amount : 0;
    const amount = Math.min(1, Math.max(0, amountIn));
    uniforms.tInput.value = inputTexture || null;
    bindResolution(outputTarget);
    resetHits();

    if (amount > 0 && inputTexture) {
      const resW = resolution.x;
      const resH = resolution.y;
      const t = Math.max(0, time);
      const tore = fillTears(t, amount, resW, resH);
      const split = fillSplit(t, amount, resW, resH);
      const blocks = fillBlocks(t, amount, resW, resH);
      if (tore || split || blocks) uniforms.uActive.value = 1;
    }

    const previousTarget = renderer.getRenderTarget();
    const previousAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(outputTarget || null);
    if (inputTexture) renderer.render(scene, camera);
    renderer.setRenderTarget(previousTarget);
    renderer.autoClear = previousAutoClear;
  }

  function dispose() {
    scene.remove(mesh);
    material.dispose();
    geometry.dispose();
  }

  return { setSize, render, dispose };
}
