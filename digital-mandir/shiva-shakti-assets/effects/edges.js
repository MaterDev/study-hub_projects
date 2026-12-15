import * as THREE from 'three';

// Screen-edge elements. One pass, mode picked by state.mode.
// The shrine image is sampled from tInput and written back, so a pixel
// the effect does not touch stays the photograph.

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
uniform float uTime;
uniform float uAmount;
uniform float uMode;
uniform vec2 uResolution;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Diffusion flame off one edge. y = 0 is the burner.
// Low-frequency noise opens separate tongues. Inside a tongue the gas
// rises faster as it gets higher, and the tip tears in the turbulence.
// Gaps stay dark all the way to the edge, so this is not a ribbon of color.
float flame(float s, float y, float seed) {
  float amt = clamp(uAmount, 0.0, 1.0);
  float column = fbm(vec2(s * 1.7 + seed, seed * 0.37 + uTime * 0.23));
  float flicker = fbm(vec2(s * 3.4 + seed * 1.3, uTime * 0.85));
  float tongue = smoothstep(0.28, 0.74, column * 0.72 + flicker * 0.4);
  float reach = (0.055 + 0.24 * amt) * (0.28 + tongue);
  float yNorm = y / max(reach, 0.001);
  float lean = (column - 0.5) * 1.4;
  float ph = (y + lean * y * 0.35) - uTime * (0.45 + y * 1.35);
  float turb = fbm(vec2(s * 3.2 + lean + seed, ph * 3.6));
  float turb2 = fbm(vec2(s * 7.5 - turb * 1.2, ph * 7.0 + 4.0));
  float gap = smoothstep(0.08, 0.58, tongue);
  float front = yNorm - (turb - 0.38) * (0.35 + yNorm * 0.9);
  float body = 1.0 - smoothstep(0.42, 1.08, front);
  body *= gap;
  body *= 0.55 + 0.45 * smoothstep(0.25, 0.7, turb2);
  float yFade = 1.0 - smoothstep(0.45, 1.12, yNorm);
  body *= yFade;
  float core = smoothstep(0.5, 0.92, tongue) * (1.0 - smoothstep(0.0, 0.7, yNorm));
  core *= smoothstep(0.4, 0.75, turb);
  float heat = body * (0.4 + 0.6 * turb2) + core * 0.5;
  float foot = (1.0 - smoothstep(0.0, 0.045, y)) * smoothstep(0.22, 0.62, tongue);
  heat = max(heat, foot);
  heat *= mix(1.25, 0.42, smoothstep(0.0, 1.0, yNorm));
  return clamp(heat, 0.0, 1.0);
}

float embers(float s, float y, float seed) {
  float rise = y * 5.0 - uTime * (1.8 + y * 2.6);
  float n = noise(vec2(s * 38.0 + seed * 3.0, rise));
  float e = smoothstep(0.84, 0.95, n);
  e *= smoothstep(0.0, 0.025, y) * smoothstep(0.48, 0.08, y);
  return e;
}

vec3 fireColor(float heat) {
  vec3 c = mix(vec3(0.28, 0.0, 0.0), vec3(0.92, 0.1, 0.0), smoothstep(0.0, 0.22, heat));
  c = mix(c, vec3(1.0, 0.38, 0.03), smoothstep(0.18, 0.48, heat));
  c = mix(c, vec3(1.0, 0.68, 0.22), smoothstep(0.42, 0.72, heat));
  c = mix(c, vec3(1.0, 0.95, 0.78), smoothstep(0.68, 1.0, heat));
  return c;
}

vec3 renderFire(vec2 uv) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float ax = uv.x * aspect;
  float tB = flame(ax, uv.y, 0.4);
  float tT = flame(ax, 1.0 - uv.y, 2.6);
  float tL = flame(uv.y, uv.x * aspect, 5.1);
  float tR = flame(uv.y, (1.0 - uv.x) * aspect, 7.8);
  float temp = max(max(tB, tT), max(tL, tR));

  float eB = embers(ax, uv.y, 0.4);
  float eT = embers(ax, 1.0 - uv.y, 2.6);
  float eL = embers(uv.y, uv.x * aspect, 5.1);
  float eR = embers(uv.y, (1.0 - uv.x) * aspect, 7.8);
  float ember = max(max(eB, eT), max(eL, eR));

  vec2 haze = clamp(vec2(dFdx(temp), dFdy(temp)) * 0.9, -0.016, 0.016);
  vec2 ruv = clamp(uv + haze, vec2(0.001), vec2(0.999));
  vec3 scene = texture2D(tInput, ruv).rgb;

  float body = smoothstep(0.02, 0.55, temp);
  scene += fireColor(temp) * body * (0.95 + temp);
  scene += vec3(1.0, 0.96, 0.84) * smoothstep(0.72, 1.0, temp) * 0.7;
  scene += vec3(1.0, 0.58, 0.16) * ember * 1.25;
  return scene;
}

void strikeParams(float edge, out float life, out float seed, out float along, out float jitter) {
  float cycle = 0.88;
  float shifted = uTime + edge * 0.37;
  float sid = floor(shifted / cycle);
  float localT = fract(shifted / cycle);
  float gate = step(0.16, hash(vec2(sid + 1.3, edge * 4.0 + 2.2)));
  float dur = 0.11 + hash(vec2(sid, edge + 6.5)) * 0.13;
  float fade = 1.0 - smoothstep(dur * 0.28, dur, localT);
  float flick = 0.62 + 0.38 * step(0.48, hash(vec2(sid * 1.7, floor(localT * 46.0) + edge * 9.0)));
  life = gate * fade * flick;
  seed = sid * 3.0 + edge * 19.0;
  along = hash(vec2(sid, edge + 0.37));
  jitter = hash(vec2(sid, edge + 1.9)) - 0.5;
}

// Stepped leader: a polyline with large perpendicular kicks, plus short branches.
// The path is constant for the life of the strike, then the seed changes.
float leaderDist(vec2 p, vec2 start, vec2 inward, float seed) {
  vec2 dir = inward / max(length(inward), 1e-4);
  vec2 a = start;
  float reach = (0.22 + 0.72 * hash(vec2(seed, 3.7))) * (0.5 + 0.5 * clamp(uAmount, 0.0, 1.0));
  float stepLen = reach / 8.0;
  float d = 3.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float h1 = hash(vec2(seed, fi + 1.25));
    float h2 = hash(vec2(seed, fi + 27.0));
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 b = a + dir * stepLen * (0.55 + h2 * 0.9);
    b += perp * (h1 - 0.5) * stepLen * 2.8;
    b += inward / max(length(inward), 1e-4) * stepLen * 0.42;
    d = min(d, sdSegment(p, a, b));
    if (h2 > 0.55 && fi > 0.5) {
      float side = h1 > 0.5 ? 1.0 : -1.0;
      vec2 bdir = perp * side * (0.55 + h1) + inward * 0.25;
      bdir = bdir / max(length(bdir), 1e-4);
      float bl = stepLen * (1.15 + h1 * 2.4);
      vec2 c = b + bdir * bl;
      d = min(d, sdSegment(p, b, c));
      if (h1 > 0.72) {
        vec2 ddir = bdir + perp * (h2 - 0.5) * 0.8;
        ddir = ddir / max(length(ddir), 1e-4);
        d = min(d, sdSegment(p, c, c + ddir * bl * 0.62));
      }
    }
    vec2 stepv = b - a;
    dir = stepv / max(length(stepv), 1e-4);
    a = b;
  }
  return d;
}

vec3 renderLightning(vec2 uv) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec3 scene = texture2D(tInput, uv).rgb;
  vec3 col = scene;

  for (int e = 0; e < 4; e++) {
    float edge = float(e);
    float life;
    float seed;
    float along;
    float jitter;
    strikeParams(edge, life, seed, along, jitter);
    if (life >= 0.001) {
      vec2 start;
      vec2 inward;
      if (edge < 0.5) {
        start = vec2(along * aspect, 0.0);
        inward = vec2(jitter * 0.85, 1.0);
      } else if (edge < 1.5) {
        start = vec2(along * aspect, 1.0);
        inward = vec2(jitter * 0.85, -1.0);
      } else if (edge < 2.5) {
        start = vec2(0.0, along);
        inward = vec2(1.0, jitter * 0.9);
      } else {
        start = vec2(aspect, along);
        inward = vec2(-1.0, jitter * 0.9);
      }

      float d = leaderDist(p, start, inward, seed);
      if (hash(vec2(seed, 11.0)) > 0.62) {
        vec2 shift = vec2(-inward.y, inward.x);
        shift = shift / max(length(shift), 1e-4) * 0.045;
        d = min(d, leaderDist(p, start + shift, inward + vec2(jitter, -jitter) * 0.4, seed + 23.0));
      }

    float px = d * uResolution.y;
    float core = exp(-px * px / 0.85);
    float sheath = exp(-px * px / 6.5);
    float glow = exp(-px * px / 70.0);
    col += scene * vec3(0.35, 0.48, 0.85) * glow * life;
    col += vec3(0.62, 0.78, 1.0) * sheath * life * 0.55;
    col += vec3(1.0, 0.98, 0.96) * core * life;
    }
  }
  return col;
}

float gauss(float d, float radius) {
  float x = d / max(radius, 0.004);
  return exp(-x * x);
}

// Height of water leaving the four edges. A sheet at the lip breaks into
// fingers. Distance fallen enters as sqrt, which is the free-fall coordinate,
// so the streams stretch as they accelerate. Side streams bend downward.
float waterHeight(vec2 uv) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float x = uv.x * aspect;
  float y = uv.y;
  float t = uTime;
  float fallen = 1.0 - y;
  float age = sqrt(fallen + 0.02);
  float h = 0.0;

  float lipBand = exp(-fallen * fallen / 0.0035);
  float rip = noise(vec2(x * 9.0, age * 5.0 - t * 1.6));
  float holes = smoothstep(0.22, 0.62, noise(vec2(x * 4.5 + rip, 1.7)));
  h += lipBand * (0.35 + 0.65 * rip) * holes * 0.75;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float x0 = (0.04 + hash(vec2(fi, 4.4)) * 0.92) * aspect;
    float wob = (noise(vec2(age * 1.6 - t * 0.55, fi * 1.7)) - 0.5) * (0.04 + fallen * 0.12);
    float width = (0.012 + hash(vec2(fi, 9.1)) * 0.028) * (1.1 - fallen * 0.35);
    float column = gauss(x - (x0 + wob), width);
    float flow = 0.45 + 0.55 * noise(vec2((x0 + wob) * 6.0, age * 7.5 - t * 2.4));
    float exist = smoothstep(0.015, 0.08, fallen) * exp(-max(fallen - 0.02, 0.0) * 2.15);
    h += column * flow * exist;
  }

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float y0 = 0.18 + fi * 0.28 + hash(vec2(fi, 8.0)) * 0.08;
    float drop = max(y0 - y, 0.0);
    float ageS = sqrt(drop + 0.02) + sqrt(uv.x * aspect + 0.01);
    float wob = (noise(vec2(ageS * 2.2 - t * 0.9, fi + 3.0)) - 0.5) * 0.06;
    float path = 0.012 + wob + drop * 0.08 + fi * 0.015;
    float width = 0.018 + 0.01 * (1.0 - drop);
    float column = gauss(uv.x - path, width);
    float flow = 0.4 + 0.6 * noise(vec2(ageS * 8.0 - t * 2.0, y * 5.0));
    float exist = smoothstep(0.0, 0.08, drop + uv.x) * exp(-uv.x * 3.2) * exp(-drop * 0.6);
    h += column * flow * exist * 1.15;

    float wobR = (noise(vec2(ageS * 2.0 - t * 0.84, fi + 11.0)) - 0.5) * 0.06;
    float pathR = 0.012 + wobR + drop * 0.075 + fi * 0.012;
    float columnR = gauss((1.0 - uv.x) - pathR, width);
    float flowR = 0.4 + 0.6 * noise(vec2(ageS * 7.4 - t * 1.8, y * 4.5 + 2.0));
    float existR = smoothstep(0.0, 0.08, drop + (1.0 - uv.x)) * exp(-(1.0 - uv.x) * 3.2) * exp(-drop * 0.6);
    h += columnR * flowR * existR * 1.15;
  }

  float apex = 0.055 + 0.04 * clamp(uAmount, 0.0, 1.0);
  float launch = exp(-y * y / max(apex * apex, 0.001));
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float x0 = (fi + 0.4) / 6.0 * aspect;
    float speed = sqrt(max(apex - y, 0.0) + 0.01);
    float wob = (noise(vec2(fi * 2.4, speed * 3.0 + t * 0.7)) - 0.5) * 0.05;
    float drip = gauss(x - (x0 + wob), 0.02);
    float flow = 0.4 + 0.6 * noise(vec2(x0 * 4.0, y * 10.0 + t * (0.6 + speed * 3.0)));
    h += drip * launch * flow * 0.7;
  }

  return h * clamp(uAmount, 0.0, 1.0);
}

vec3 renderWater(vec2 uv) {
  float h = waterHeight(uv);
  float wet = smoothstep(0.04, 0.28, h);
  vec2 raw = vec2(dFdx(h), dFdy(h));
  vec2 ofs = clamp(raw * 0.85, -0.018, 0.018) * smoothstep(0.02, 0.25, h);
  vec3 N = normalize(vec3(raw.x * 55.0, raw.y * 55.0, 1.0));
  float fres = pow(clamp(1.0 - N.z, 0.0, 1.0), 2.0) * wet;

  vec2 ruv = clamp(uv + ofs, vec2(0.001), vec2(0.999));
  vec2 luv = clamp(uv - vec2(ofs.x * 0.8, ofs.y * 1.25), vec2(0.001), vec2(0.999));
  vec3 refr = texture2D(tInput, ruv).rgb;
  vec3 refl = texture2D(tInput, luv).rgb;
  vec3 col = mix(refr, refl, clamp(fres * 0.7, 0.0, 0.55));

  float thick = smoothstep(0.2, 0.7, h);
  col = mix(col, col * vec3(0.78, 0.9, 0.98) + vec3(0.0, 0.015, 0.025), thick * 0.45);

  vec3 L = normalize(vec3(-0.15, 0.9, 0.38));
  float spec = pow(max(dot(N, L), 0.0), 48.0) * wet;
  float crest = smoothstep(0.35, 0.85, h) * (1.0 - smoothstep(0.85, 1.15, h));
  col += vec3(0.9, 0.95, 1.0) * (spec * 0.65 + crest * 0.22);
  return col;
}

// Inward velocity. Drag keeps it against the edges until a gust raises
// the length scale. The gust itself is a slow spatial field, not a wash.
vec2 windField(vec2 uv, float t) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y);
  float g = fbm(p * 1.15 + vec2(t * 0.28, -t * 0.06));
  float g2 = fbm(p * 2.35 + vec2(-t * 0.2, t * 0.14));
  float envelope = smoothstep(0.4, 0.82, g) * (0.3 + 0.7 * smoothstep(0.32, 0.74, g2));

  float minDim = min(uResolution.x, uResolution.y);
  float scale = mix(0.1, 0.26, envelope) * minDim;
  vec2 px = vec2(uv.x * uResolution.x, uv.y * uResolution.y);
  float dL = exp(-px.x / max(scale, 1.0));
  float dR = exp(-(uResolution.x - px.x) / max(scale, 1.0));
  float dB = exp(-px.y / max(scale, 1.0));
  float dT = exp(-(uResolution.y - px.y) / max(scale, 1.0));
  vec2 v = vec2((dL - dR) / aspect, dB - dT);
  vec2 tang = vec2(-v.y, v.x);
  v += tang * (g2 - 0.5) * 1.25 * envelope;
  v *= 0.25 + envelope * 1.15;
  return v;
}

vec3 renderWind(vec2 uv) {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float amt = clamp(uAmount, 0.0, 1.0);
  vec2 air = windField(uv, uTime) * amt;
  float spd = length(air);
  vec2 dir = air / max(spd, 1e-4);
  float reach = spd * 0.13;

  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 7; i++) {
    float s = float(i) / 6.0;
    float w = exp(-s * 1.05);
    vec2 suv = clamp(uv - dir * reach * s, vec2(0.001), vec2(0.999));
    acc += texture2D(tInput, suv).rgb * w;
    wsum += w;
  }
  vec3 col = acc / max(wsum, 1e-4);

  // Dust lags the air. A slower gust time and a smaller gain is the
  // low-pass a particle with inertia actually follows.
  vec2 dustV = windField(uv, uTime - 0.48) * (0.34 * amt);
  vec2 q = vec2(uv.x * aspect, uv.y) - dustV * 0.3 + vec2(uTime * 0.02, -uTime * 0.014);
  vec2 dustDir = dustV / max(length(dustV), 1e-4);
  float sA = noise(q * 130.0);
  float sB = noise((q - dustDir * 0.018) * 130.0);
  float speck = smoothstep(0.9, 0.985, sA) * smoothstep(0.6, 0.9, sB);
  float edgeW = max(
    max(exp(-uv.x * 7.0), exp(-(1.0 - uv.x) * 7.0)),
    max(exp(-uv.y * 7.0), exp(-(1.0 - uv.y) * 7.0))
  );
  col += vec3(0.92, 0.9, 0.82) * speck * edgeW * amt * 0.9;
  return col;
}

void main() {
  vec2 uv = vUv;
  vec3 scene = texture2D(tInput, uv).rgb;
  float amt = clamp(uAmount, 0.0, 1.0);
  if (amt <= 0.0005) {
    gl_FragColor = vec4(scene, 1.0);
    return;
  }

  vec3 col;
  if (uMode < 0.5) col = renderFire(uv);
  else if (uMode < 1.5) col = renderLightning(uv);
  else if (uMode < 2.5) col = renderWater(uv);
  else col = renderWind(uv);

  gl_FragColor = vec4(mix(scene, col, amt), 1.0);
}
`;

const MODES = { fire: 0, lightning: 1, water: 2, wind: 3 };

export function createEffect({ renderer }) {
  const resolution = new THREE.Vector2(1, 1);
  const drawSize = new THREE.Vector2();

  const uniforms = {
    tInput: { value: null },
    uTime: { value: 0 },
    uAmount: { value: 0 },
    uMode: { value: 0 },
    uResolution: { value: resolution }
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

  function setSize(w, h) {
    resolution.set(Math.max(w, 1), Math.max(h, 1));
  }

  function render(inputTexture, outputTarget, state) {
    const modeName = state && state.mode;
    uniforms.uMode.value = Object.prototype.hasOwnProperty.call(MODES, modeName) ? MODES[modeName] : 0;
    const time = state && Number.isFinite(state.time) ? state.time : 0;
    const amount = state && Number.isFinite(state.amount) ? state.amount : 0;
    uniforms.uTime.value = time;
    uniforms.uAmount.value = Math.min(1, Math.max(0, amount));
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
  }

  return { setSize, render, dispose };
}
