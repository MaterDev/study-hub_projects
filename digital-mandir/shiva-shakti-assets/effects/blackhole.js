import * as THREE from 'three';

// The disk is the chrome-fighter vortex march: photons bend toward the mass,
// the sheet is thin, one side is Doppler-hot, the shadow stays empty.
// uBeat is the journey track's kick, and it pushes the spin and the ring.
// The ending sun is still the limb-darkened photosphere with crepuscular shafts.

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
uniform float uBeat;
uniform vec2 uResolution;

float hash11(float n) {
  return fract(sin(n * 127.1 + 19.17) * 43758.5453);
}

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float angDiff(float a, float b) {
  return abs(atan(sin(a - b), cos(a - b)));
}

vec3 sampleSplit(vec2 uv, vec2 off) {
  vec2 rUv = clamp(uv + off, 0.0, 1.0);
  vec2 gUv = clamp(uv, 0.0, 1.0);
  vec2 bUv = clamp(uv - off * 0.9, 0.0, 1.0);
  return vec3(
    texture2D(tInput, rUv).r,
    texture2D(tInput, gUv).g,
    texture2D(tInput, bUv).b
  );
}

float archDist(vec2 p, vec2 a, vec2 ctrl, vec2 b) {
  float d = 8.0;
  vec2 prev = a;
  for (int i = 1; i <= 5; i++) {
    float t = float(i) / 5.0;
    vec2 ab = mix(a, ctrl, t);
    vec2 cb = mix(ctrl, b, t);
    vec2 q = mix(ab, cb, t);
    vec2 pa = p - prev;
    vec2 ba = q - prev;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    d = min(d, length(pa - ba * h));
    prev = q;
  }
  return d;
}

vec3 prominence(vec2 p, float ang, float span, float liftK, float thickK, float bc) {
  float R = bc * 1.42;
  vec2 a = vec2(cos(ang), sin(ang)) * R;
  vec2 b = vec2(cos(ang + span), sin(ang + span)) * R;
  vec2 mid = (a + b) * 0.5;
  vec2 outw = normalize(mid + vec2(1e-5));
  vec2 ctrl = mid + outw * bc * liftK;
  float d = archDist(p, a, ctrl, b);
  float thick = max(bc * thickK, 0.0028);
  float body = exp(-pow(d / thick, 2.0));
  float core = exp(-pow(d / (thick * 0.38), 2.0));
  return vec3(1.05, 0.62, 0.16) * body * 0.55 + vec3(1.45, 1.28, 1.06) * core;
}

vec3 shaftRgb(float ang, float pr, float center, float width, float reach, float gain, float dang, float flick) {
  float w = width * (0.55 + pr * 1.35);
  float along = exp(-pr / reach) / (1.0 + pr * pr * 1.7);
  float mot = 0.55 + 0.45 * vnoise(vec2(pr * 4.2 - uTime * 0.18, center * 5.0));
  float amp = along * gain * flick * mot;
  return vec3(
    exp(-pow(angDiff(ang + dang, center) / w, 2.0)),
    exp(-pow(angDiff(ang, center) / w, 2.0)),
    exp(-pow(angDiff(ang - dang, center) / w, 2.0))
  ) * amp;
}

vec3 emArc(vec2 p, float ang, float span, float liftK, float thickK, float bc) {
  float R = bc * 1.28;
  vec2 a = vec2(cos(ang), sin(ang)) * R;
  vec2 b = vec2(cos(ang + span), sin(ang + span)) * R;
  vec2 mid = (a + b) * 0.5;
  vec2 outw = normalize(mid + vec2(1e-4));
  vec2 ctrl = mid + outw * bc * liftK;
  float d = archDist(p, a, ctrl, b);
  float thick = max(bc * thickK, 0.0018);
  float body = exp(-pow(d / thick, 2.0));
  float core = exp(-pow(d / (thick * 0.32), 2.0));
  float travel = 0.55 + 0.45 * sin(ang * 2.0 + uTime * 3.0);
  vec3 electric = mix(vec3(0.35, 0.72, 1.0), vec3(1.0, 0.86, 0.55), travel);
  return electric * body * 0.85 + vec3(0.92, 0.97, 1.0) * core * 1.15;
}

vec3 marchDisk(vec2 p, float bc) {
  if (length(p) > bc * 3.4) return vec3(0.0);
  vec3 rd = normalize(vec3(p, 2.35));
  vec3 rp = vec3(0.0, 0.0, -3.5);
  vec3 center = vec3(0.0, 0.0, 0.12);
  float rs = max(bc * 0.92, 0.04);
  float spin = uTime * (0.62 + uBeat * 1.15);
  float stepLen = 0.26;
  vec3 emis = vec3(0.0);
  float trans = 1.0;
  for (int i = 0; i < MARCH_STEPS; i++) {
    vec3 toC = center - rp;
    float r3 = length(toC) + 0.001;
    float bendMag = min(0.52 / (r3 * r3), 5.5) * stepLen;
    rd = normalize(rd + (toC / r3) * bendMag);
    rp += rd * stepLen;
    float captured = step(r3, rs * 0.82);
    vec3 pos = rp - center;
    float cp = 0.8776;
    float sp = 0.4794;
    float Py = pos.y * cp - pos.z * sp;
    float Pz = pos.y * sp + pos.z * cp;
    float Px = pos.x;
    float r = length(vec2(Px, Pz)) + 0.0001;
    float ang = spin + (1.55 + uBeat * 0.9) * (1.85 - r);
    float ca = cos(ang);
    float sa = sin(ang);
    float xr = Px * ca - Pz * sa;
    float zr = Px * sa + Pz * ca;
    float n = vnoise(vec2(xr * 1.6, zr * 1.6 + uTime * 0.22));
    n = n * 0.62 + 0.38 * vnoise(vec2(xr, zr) * 3.2 + vec2(uTime * 0.07, 1.7));
    float yprof = exp(-abs(Py) * 8.0);
    float radial = smoothstep(2.05, 1.05, r) * smoothstep(rs * 0.85, rs * 1.62, r);
    float dens = clamp(n * 0.5 + 0.5 - 0.36, 0.0, 1.0) * radial * yprof * (0.8 + uBeat * 0.85);
    float dopp = clamp(Px / r * 0.75 + 0.82, 0.35, 1.75);
    float heat = clamp(1.0 - r / 2.05 + dens * 0.28, 0.0, 1.0);
    vec3 hot = mix(vec3(1.05, 0.48, 0.1), vec3(1.48, 1.24, 0.98), pow(heat, 1.35));
    vec3 tcol = mix(vec3(0.42, 0.14, 0.04), hot, pow(heat, 1.5));
    float ringE = exp(-pow((r - rs * 1.32) / 0.07, 2.0)) * yprof;
    vec3 glow = tcol * (0.75 + heat * 2.5) * dopp;
    glow += vec3(1.52, 1.3, 1.05) * ringE * (2.4 + uBeat * 2.1);
    float dd = dens + ringE * 0.55;
    float live = (1.0 - captured) * step(0.02, trans);
    emis += glow * dd * stepLen * trans * live;
    trans *= exp(-dd * stepLen * 1.6);
  }
  return emis;
}

void main() {
  vec3 clean = texture2D(tInput, vUv).rgb;
  if (uAmount < 0.001) {
    gl_FragColor = vec4(clean, 1.0);
    return;
  }

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  float b = length(p);
  vec2 dir = p / max(b, 1e-4);
  float ang = atan(p.y, p.x);

  float tn = clamp(uTime / 7.0, 0.0, 1.0);
  float grow = pow(tn, 1.65);
  float bc = mix(0.042, 0.98, grow);

  float tick = floor(uTime * 8.0 + hash11(floor(uTime * 2.2)) * 1.4);
  float caAng = 0.45 + (hash11(floor(tick * 0.16) + 3.0) - 0.5) * 0.45;
  for (int i = 0; i < 8; i++) {
    float id = tick - 7.0 + float(i);
    caAng += (hash11(id + 2.2) - 0.5) * 0.13;
  }
  float magTick = floor(uTime * 11.0);
  float caMag = mix(0.0065, 0.018, hash11(magTick + 4.0));
  if (hash11(magTick + 8.5) > 0.8) caMag *= 1.85;
  caMag *= mix(0.58, 1.32, hash11(floor(uTime * 24.0) + 1.7));
  float caRad = caMag * mix(0.45, 1.35, hash11(magTick + 12.0));
  vec2 lat = vec2(cos(caAng), sin(caAng));

  // Point-mass lens: beta = theta - thetaE^2 / theta. Far from the hole the
  // plate is almost itself; near the critical curve the middle of the shrine
  // is stretched into an arc. Radial derivative stays finite, so it bends
  // instead of streaking.
  float u = b / max(bc, 1e-4);
  float sourceB = b - (bc * bc) / max(b, 1e-3);
  vec2 lensP = dir * max(sourceB, 0.0);
  vec2 lensUv = vec2(lensP.x / aspect, lensP.y) + 0.5;
  float disperse = smoothstep(6.85, 9.55, uTime);
  float relax = smoothstep(7.15, 9.45, uTime);
  float rsGuess = bc * 1.05;
  float auraBand = exp(-pow((b - rsGuess * 1.62) / (bc * 0.72 + 0.02), 2.0));
  auraBand *= smoothstep(rsGuess * 0.92, rsGuess * 1.18, b);
  float swirl = uTime * (0.42 + uBeat * 0.55);
  vec2 tang = vec2(-dir.y, dir.x);
  float ripple = sin(ang * 5.0 - uTime * 2.7 + b * 14.0);
  vec2 auraOff = (tang * sin(swirl + ang * 2.0) + dir * ripple * 0.65) * auraBand * bc * 0.28;
  auraOff *= (1.0 - relax);
  lensUv += vec2(auraOff.x / aspect, auraOff.y);
  lensUv = mix(lensUv, vUv, relax);

  float edge = smoothstep(0.12, 0.95, b / 1.02);
  float nearRing = exp(-pow((u - 1.2) / 0.7, 2.0));
  float caMask = clamp(0.28 + 1.05 * edge + 1.25 * nearRing, 0.0, 1.75);
  vec2 offP = lat * caMag + dir * caRad;
  vec2 offUv = vec2(offP.x / aspect, offP.y) * caMask;
  float blockAmt = smoothstep(0.3, 1.6, uTime) * (1.0 - relax);
  if (blockAmt > 0.001) {
    float grain = hash21(floor(vUv * mix(24.0, 5.0, blockAmt) + floor(uTime * 1.7)));
    float cells = mix(80.0, mix(42.0, 7.0, grain), blockAmt);
    vec2 g = vec2(cells * aspect, cells);
    vec2 id = floor(lensUv * g);
    float h = hash21(id + floor(uTime * 7.0));
    float shove = blockAmt * (0.22 + 0.78 * h) * (0.02 + b * 0.22);
    if (h > 0.84) shove += blockAmt * 0.07;
    vec2 pushed = lensUv + vec2(dir.x / aspect, dir.y) * shove;
    vec2 snapped = (floor(pushed * g) + 0.5) / g;
    lensUv = mix(lensUv, snapped, blockAmt * (0.35 + 0.65 * h));
    offUv += vec2(dir.x / aspect, dir.y) * blockAmt * (0.003 + h * 0.008);
  }

  vec3 plate = sampleSplit(lensUv, offUv);
  float outside = max(max(-lensUv.x, lensUv.x - 1.0), max(-lensUv.y, lensUv.y - 1.0));
  plate *= 1.0 - smoothstep(0.0, 0.22, outside);
  float muLens = b / max(abs(sourceB), bc * 0.12);
  plate *= 1.0 + clamp((muLens - 1.0) * 0.08, 0.0, 0.55);

  float c1 = dir.x;
  float s1 = dir.y;
  float c2 = c1 * c1 - s1 * s1;
  float s2 = 2.0 * c1 * s1;
  float h2 = s2 * cos(uTime * 1.3) + c2 * sin(uTime * 1.3);
  float h3 = sin(ang * 3.0 - uTime * 0.9);
  float und = clamp((0.14 + uBeat * 0.1) * (h2 * 0.7 + h3 * 0.3), -0.22, 0.22);
  float rsS = bc * (1.0 + und);
  float shadow = smoothstep(rsS * 1.04, rsS * 0.9, b);
  plate *= 1.0 - shadow;

  vec3 emission = marchDisk(p, bc);
  float ringW = max(rsS * 0.01, 0.0014);
  float ring = exp(-pow((b - rsS * 1.045) / ringW, 2.0));
  emission += vec3(1.55, 1.34, 1.08) * ring * (1.15 + uBeat * 0.9);
  vec3 flares = vec3(0.0);
  flares += emArc(p, uTime * 0.72 + uBeat * 0.35, 0.55, 0.42 + 0.28 * sin(uTime * 1.1), 0.018, bc);
  flares += emArc(p, -uTime * 0.51 + 1.7, 0.38, 0.62 + 0.22 * sin(uTime * 1.6 + 1.2), 0.014, bc);
  flares += emArc(p, uTime * 0.93 + 3.1, 0.72, 0.33 + 0.36 * sin(uTime * 0.8 + 2.0), 0.022, bc);
  flares += emArc(p, -uTime * 0.37 + 4.4, 0.46, 0.70 + 0.20 * sin(uTime * 1.4 + 0.4), 0.012, bc);
  flares += emArc(p, uTime * 1.15 + 5.5, 0.28, 0.50 + 0.40 * sin(uTime * 1.9), 0.016, bc);
  emission += flares * (0.55 + uBeat * 0.9) * (1.0 - disperse);

  vec3 frame = plate + emission;

  float sunGate = smoothstep(5.38, 5.95, uTime);
  float sear = smoothstep(6.15, 7.0, uTime);
  float cover = pow(sear, 1.05) * (1.0 - smoothstep(7.2, 9.4, uTime));
  frame *= 1.0 - cover;
  if (sunGate > 0.001) {
    float sunR = mix(0.02, 0.44, pow(smoothstep(5.4, 7.0, uTime), 0.52));
    vec2 shift = lat * caMag * 1.6;
    float prR = length(p - shift);
    float prB = length(p + shift);
    float muR = sqrt(max(0.0, 1.0 - pow(prR / sunR, 2.0)));
    float muG = sqrt(max(0.0, 1.0 - pow(b / sunR, 2.0)));
    float muB = sqrt(max(0.0, 1.0 - pow(prB / sunR, 2.0)));
    float ldR = max(1.0 - 0.56 * (1.0 - muR) - 0.18 * pow(1.0 - muR, 2.0), 0.0);
    float ldG = max(1.0 - 0.56 * (1.0 - muG) - 0.18 * pow(1.0 - muG, 2.0), 0.0);
    float ldB = max(1.0 - 0.56 * (1.0 - muB) - 0.18 * pow(1.0 - muB, 2.0), 0.0);
    float shade = pow(max(muG, 0.0), 0.9);
    vec3 limbC = vec3(0.95, 0.4, 0.07);
    vec3 coreC = vec3(1.0, 0.97, 0.93);
    vec3 sunCol = vec3(
      mix(limbC.r, coreC.r, pow(max(muR, 0.0), 0.58)),
      mix(limbC.g, coreC.g, shade),
      mix(limbC.b, coreC.b, pow(max(muB, 0.0), 0.58))
    );
    sunCol *= vec3(ldR, ldG, ldB);
    float gran = 0.94 + 0.06 * vnoise(p * (12.0 / max(sunR, 0.03)) + vec2(uTime * 0.1, 0.2));
    sunCol *= gran * (0.4 + 1.55 * shade);
    float shatter = smoothstep(6.85, 8.5, uTime);
    float fadeLight = 1.0 - smoothstep(7.35, 9.6, uTime);
    float solarMask = smoothstep(1.012, 0.992, b / max(sunR, 1e-3));
    float piece = hash21(floor(p / max(sunR * 0.16, 0.012) + vec2(uTime * 0.45, 0.2)));
    float fly = shatter * sunR * (0.35 + piece * 0.9);
    float flung = smoothstep(1.06, 0.9, length(p - dir * fly) / max(sunR * mix(1.0, 0.42, shatter), 1e-3));
    solarMask = mix(solarMask, flung * smoothstep(0.18, 0.55, piece), shatter) * fadeLight;
    float corona = exp(-max(b / max(sunR, 1e-3) - 1.0, 0.0) * 42.0) * (1.0 - solarMask);
    frame = mix(frame, sunCol, solarMask * sunGate);
    frame += vec3(1.0, 0.82, 0.48) * corona * 0.22 * sunGate;

    float dang = (hash11(magTick + 5.0) - 0.5) * mix(0.035, 0.11, hash11(magTick + 6.5));
    float emerge = smoothstep(sunR * 0.92, sunR * 1.35, b);
    float flickN = floor(uTime * 5.2);
    vec3 beams = vec3(0.0);
    beams += shaftRgb(ang, b, 0.22, 0.07, 1.25, 1.0, dang, 0.72 + 0.28 * hash11(flickN + 1.0));
    beams += shaftRgb(ang, b, 0.95, 0.032, 0.48, 0.34, dang, 0.66 + 0.34 * hash11(flickN + 2.0));
    beams += shaftRgb(ang, b, 1.7, 0.055, 0.95, 0.72, dang, 0.75 + 0.25 * hash11(flickN + 3.0));
    beams += shaftRgb(ang, b, 2.55, 0.024, 0.38, 0.22, dang, 0.6 + 0.4 * hash11(flickN + 4.0));
    beams += shaftRgb(ang, b, 3.25, 0.08, 1.45, 0.9, dang, 0.78 + 0.22 * hash11(flickN + 5.0));
    beams += shaftRgb(ang, b, 4.35, 0.036, 0.62, 0.3, dang, 0.68 + 0.32 * hash11(flickN + 6.0));
    beams += shaftRgb(ang, b, 5.15, 0.064, 1.05, 0.7, dang, 0.74 + 0.26 * hash11(flickN + 7.0));
    vec3 beamTint = mix(vec3(1.0, 0.78, 0.42), vec3(1.02, 0.98, 0.9), exp(-max(b - sunR, 0.0) * 1.4));
    frame += beams * beamTint * emerge * sunGate * 2.6 * (1.0 - solarMask) * fadeLight * (1.0 + shatter * 0.85);

    float fall = exp(-b * mix(1.6, 0.35, cover));
    vec3 flood = vec3(1.12, 0.96, 0.68) * cover * fadeLight * (1.0 - shatter * 0.8) * (0.74 + 0.22 * fall);
    frame += flood * (1.0 - solarMask * 0.8);
  }

  frame = mix(clean, frame, clamp(uAmount, 0.0, 1.0));
  gl_FragColor = vec4(frame, 1.0);
}
`;

export function createEffect({ renderer }) {
  const resolution = new THREE.Vector2(1, 1);
  const drawSize = new THREE.Vector2();
  const tierName = (typeof window !== 'undefined' && window.SHRINE_TIER) || 'desktop';
  const steps = tierName === 'tablet' ? 8 : 16;

  const uniforms = {
    tInput: { value: null },
    uTime: { value: 0 },
    uAmount: { value: 1 },
    uBeat: { value: 0 },
    uResolution: { value: resolution }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: fragmentShader.replace('MARCH_STEPS', String(steps)),
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide
  });
  material.precision = tierName === 'desktop' ? 'highp' : 'mediump';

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
    const time = state && Number.isFinite(state.time) ? state.time : 0;
    const amount = state && Number.isFinite(state.amount) ? state.amount : 1;
    uniforms.uTime.value = time;
    uniforms.uAmount.value = Math.min(1, Math.max(0, amount));
    let beat = 0;
    if (window.shrineAudio && typeof window.shrineAudio.pulse === 'function') {
      beat = window.shrineAudio.pulse() || 0;
    }
    uniforms.uBeat.value = Math.min(1, Math.max(0, beat));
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
