import * as THREE from 'three';

// Falling glyphs in two depths. Color is sampled from the shrine, then blurred,
// so the letters read as frost on the glass rather than a green overlay.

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
uniform sampler2D uAtlas;
uniform vec2 uResolution;
uniform float uTime;
uniform float uAmount;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 sampleInput(vec2 uv) {
  return texture2D(tInput, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
}

vec3 blurTight(vec2 uv, float px) {
  vec2 o = px / max(uResolution, vec2(1.0));
  vec3 c = sampleInput(uv) * 0.42;
  c += sampleInput(uv + vec2(o.x, 0.0)) * 0.145;
  c += sampleInput(uv - vec2(o.x, 0.0)) * 0.145;
  c += sampleInput(uv + vec2(0.0, o.y)) * 0.145;
  c += sampleInput(uv - vec2(0.0, o.y)) * 0.145;
  return c;
}

vec3 blurWide(vec2 uv, float px) {
  vec2 o = px / max(uResolution, vec2(1.0));
  vec3 c = sampleInput(uv) * 0.2;
  c += sampleInput(uv + vec2(o.x, 0.0)) * 0.1;
  c += sampleInput(uv - vec2(o.x, 0.0)) * 0.1;
  c += sampleInput(uv + vec2(0.0, o.y)) * 0.1;
  c += sampleInput(uv - vec2(0.0, o.y)) * 0.1;
  c += sampleInput(uv + o) * 0.06;
  c += sampleInput(uv + vec2(-o.x, o.y)) * 0.06;
  c += sampleInput(uv + vec2(o.x, -o.y)) * 0.06;
  c += sampleInput(uv - o) * 0.06;
  vec2 o2 = o * 2.2;
  c += sampleInput(uv + vec2(o2.x, 0.0)) * 0.025;
  c += sampleInput(uv - vec2(o2.x, 0.0)) * 0.025;
  c += sampleInput(uv + vec2(0.0, o2.y)) * 0.025;
  c += sampleInput(uv - vec2(0.0, o2.y)) * 0.025;
  c += sampleInput(uv + o2) * 0.015;
  c += sampleInput(uv + vec2(-o2.x, o2.y)) * 0.015;
  c += sampleInput(uv + vec2(o2.x, -o2.y)) * 0.015;
  c += sampleInput(uv - o2) * 0.015;
  return c;
}

vec3 frost(vec3 sharp, vec3 blurred, float soften) {
  vec3 tint = mix(sharp, blurred, soften);
  float luma = dot(tint, vec3(0.2126, 0.7152, 0.0722));
  vec3 hue = tint - vec3(luma);
  float lifted = clamp(luma * 0.28 + 0.62, 0.0, 0.92);
  return clamp(vec3(lifted) + hue * 1.05, 0.0, 1.0);
}

// x = glyph shape, y = trail (1 at the falling head), z = per-glyph opacity.
// Columns are already mid-fall at t = 0. Shape travels downward with time.
vec3 glyphLayer(vec2 uv, float glyphPx, float cellsPerSec, float seed, float columnRate) {
  vec2 grid = max(uResolution / max(glyphPx, 1.0), vec2(2.0));
  float colF = floor(uv.x * grid.x);
  float colH = hash(vec2(colF + 0.17, seed));
  float on = step(colH, columnRate);
  float speed = cellsPerSec * (0.82 + 0.36 * hash(vec2(colF, seed + 2.0)));
  float strip = uv.y * grid.y + uTime * speed + colH * grid.y;
  float row = floor(mod(strip, 512.0));
  float localV = fract(strip);
  float fx = fract(uv.x * grid.x);
  float gutter = step(0.04, fx) * step(fx, 0.96) * step(0.05, localV) * step(localV, 0.95);

  float tick = floor(uTime * 0.65 + hash(vec2(colF, seed + 4.0)) * 6.0);
  float gid = floor(hash(vec2(colF * 1.37 + seed, row * 0.91 + tick * 3.0)) * 64.0);
  gid = clamp(gid, 0.0, 63.0);
  float cx = mod(gid, 8.0);
  float cy = floor(gid / 8.0);
  // Atlas is upright: localV 1 is the top of the cell, canvas row 0 sits at v = 1.
  vec2 auv = vec2(cx + fx, (7.0 - cy) + localV) / 8.0;
  float shape = texture2D(uAtlas, auv).a * gutter * on;

  float headY = fract(hash(vec2(colF, seed + 8.0)) - uTime * speed / grid.y);
  float above = fract(uv.y - headY);
  float trailLen = 0.14 + 0.16 * hash(vec2(colF, seed + 11.0));
  float trail = 1.0 - smoothstep(trailLen * 0.5, trailLen, above);
  trail *= 1.0 - step(trailLen + 0.001, above);
  float shade = 0.7 + 0.3 * hash(vec2(colF * 1.7, row + seed));
  return vec3(shape, trail, shade);
}

void main() {
  vec2 uv = vUv;
  vec3 base = texture2D(tInput, uv).rgb;
  float amt = clamp(uAmount, 0.0, 1.0);
  if (amt <= 0.0005) {
    gl_FragColor = vec4(base, 1.0);
    return;
  }

  vec3 back = glyphLayer(uv, 12.0, 3.4, 3.0, 0.22);
  vec3 front = glyphLayer(uv, 18.0, 3.8, 40.0, 0.16);

  float shapeB = smoothstep(0.08, 0.45, back.x);
  float shapeF = smoothstep(0.2, 0.55, front.x);
  float aB = shapeB * back.y * back.z * 0.34 * amt;
  float aF = shapeF * front.y * front.z * 0.48 * amt;

  vec3 farFrost = blurWide(uv, 22.0);
  vec2 grad = vec2(dFdx(shapeF), dFdy(shapeF));
  vec2 refr = clamp(grad, vec2(-1.0), vec2(1.0)) * (2.2 / max(uResolution, vec2(1.0)));
  float head = smoothstep(0.72, 1.0, front.y);
  vec3 nearFrost = mix(blurTight(uv + refr, 1.35), base, 0.62);

  vec3 glassB = frost(base, farFrost, 1.0);
  vec3 glassF = frost(base, nearFrost, mix(0.55, 0.18, head));
  float rimB = smoothstep(0.04, 0.22, back.x) * (1.0 - smoothstep(0.38, 0.7, back.x));
  float rimF = smoothstep(0.12, 0.34, front.x) * (1.0 - smoothstep(0.48, 0.78, front.x));
  glassB = mix(glassB, min(glassB + vec3(0.05), vec3(1.0)), rimB * 0.35);
  glassF = mix(glassF, min(glassF + vec3(0.08), vec3(1.0)), rimF * 0.4);

  vec3 color = mix(base, glassB, clamp(aB, 0.0, 0.28));
  color = mix(color, glassF, clamp(aF, 0.0, 0.42));
  gl_FragColor = vec4(color, 1.0);
}
`;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawAtlas() {
  const cells = 8;
  const cell = 128;
  const canvas = document.createElement('canvas');
  canvas.width = cells * cell;
  canvas.height = cells * cell;
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';

  for (let i = 0; i < cells * cells; i++) {
    const ox = (i % cells) * cell;
    const oy = Math.floor(i / cells) * cell;
    drawGlyph(ctx, ox, oy, cell, i);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.flipY = true;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function drawGlyph(ctx, x, y, size, index) {
  const rand = mulberry32(index * 101 + 7);
  const pad = size * 0.1;
  const left = x + pad;
  const top = y + pad;
  const w = size - pad * 2;
  const h = size - pad * 2;
  const sw = Math.max(2.2, size * 0.04);
  const cols = 4;
  const rows = 6;
  const gx = w / (cols - 1);
  const gy = h / rows;

  function bar(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * sw * 0.5;
    const ny = (dx / len) * sw * 0.5;
    ctx.beginPath();
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.lineTo(x0 - nx, y0 - ny);
    ctx.closePath();
    ctx.fill();
  }

  if (rand() > 0.12) bar(left, top + gy * 0.15, left + w, top + gy * 0.15);

  const stemCount = 2 + Math.floor(rand() * 2);
  const stemX = [];
  for (let s = 0; s < stemCount; s++) {
    const c = Math.min(cols - 1, Math.floor((s + rand()) * (cols / stemCount)));
    const x0 = left + c * gx;
    stemX.push(x0);
    const y0 = top + gy * 0.15;
    const y1 = Math.min(top + h, y0 + (3 + Math.floor(rand() * 3)) * gy);
    bar(x0, y0, x0, y1);
    if (rand() > 0.35) {
      const dir = rand() > 0.5 ? 1 : -1;
      const x2 = Math.max(left, Math.min(left + w, x0 + dir * gx * (1 + Math.floor(rand() * 2))));
      bar(x0, y1, x2, y1);
    }
  }

  if (stemX.length > 1) {
    const a = Math.min.apply(null, stemX);
    const b = Math.max.apply(null, stemX);
    const yy = top + (1 + Math.floor(rand() * 3)) * gy;
    bar(a, yy, b, yy);
  }

  if (rand() > 0.55) {
    const dx = left + Math.floor(rand() * cols) * gx;
    const dy = top + (2 + Math.floor(rand() * 3)) * gy;
    ctx.beginPath();
    ctx.arc(dx, dy, sw * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createEffect({ renderer }) {
  const resolution = new THREE.Vector2(1, 1);
  const drawSize = new THREE.Vector2();
  const atlas = drawAtlas();

  const uniforms = {
    tInput: { value: null },
    uAtlas: { value: atlas },
    uResolution: { value: resolution },
    uTime: { value: 0 },
    uAmount: { value: 0 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    extensions: { derivatives: true }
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

  function render(inputTexture, outputTarget, state) {
    const time = state && Number.isFinite(state.time) ? state.time : 0;
    const amountIn = state && Number.isFinite(state.amount) ? state.amount : 0;
    uniforms.uTime.value = Math.max(0, time);
    uniforms.uAmount.value = Math.min(1, Math.max(0, amountIn));
    uniforms.tInput.value = inputTexture || null;

    if (outputTarget && outputTarget.isWebGLRenderTarget) {
      resolution.set(Math.max(outputTarget.width, 1), Math.max(outputTarget.height, 1));
    } else {
      renderer.getDrawingBufferSize(drawSize);
      if (drawSize.x > 0 && drawSize.y > 0) resolution.set(drawSize.x, drawSize.y);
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
    atlas.dispose();
  }

  return { setSize, render, dispose };
}
