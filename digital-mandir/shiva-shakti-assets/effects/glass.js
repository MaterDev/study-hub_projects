import * as THREE from 'three';

// Annealed plate glass, slowed just enough to read.
// Radial cracks race from the impact, concentric rings follow, the sheet
// holds as a web, then the shards tip, tumble, and fall. By FALLEN the pane
// is empty. strength mixes that break back toward the intact frame.
// state.reverse plays that same clock backward: return seconds ease from
// the empty pane to a healed sheet. strength still fades the overlay.
const CRACK_END = 0.72;
const RELEASE = 1.12;
const FALLEN = 3.5;
const RETURN_SPAN = 3.5;
const GRAVITY = 0.92;
const THICK = 0.006;
const RADIALS = (typeof window !== 'undefined' && window.SHRINE_TIER === 'tablet') ? 8 : 13;
const RING_R = [0, 0.048, 0.11, 0.2, 0.33, 0.5, 0.72, 1.02];
const RIBBON_HALF = 0.0015;

const paneVert = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}'
].join('\n');

const imageFrag = [
  'uniform sampler2D uMap;',
  'uniform vec2 uImpact;',
  'uniform float uFlash;',
  'varying vec2 vUv;',
  'void main() {',
  '  float d = distance(vUv, uImpact);',
  '  float flash = uFlash * smoothstep(0.07, 0.0, d);',
  '  gl_FragColor = vec4(vec3(0.9, 0.97, 1.0), 0.1 + flash * 0.35);',
  '}'
].join('\n');

const voidFrag = [
  'void main() {',
  '  gl_FragColor = vec4(0.035, 0.024, 0.018, 1.0);',
  '}'
].join('\n');

const crackVert = [
  'attribute float aAlong;',
  'attribute float aAcross;',
  'attribute vec2 aPerp;',
  'uniform float uReach;',
  'varying vec2 vUv;',
  'varying float vAcross;',
  'varying float vShow;',
  'varying float vHead;',
  'varying vec2 vPerp;',
  'void main() {',
  '  vUv = uv;',
  '  vAcross = aAcross;',
  '  vPerp = aPerp;',
  '  float ahead = uReach - aAlong;',
  '  vShow = smoothstep(0.0, 0.01, ahead);',
  '  vHead = (1.0 - smoothstep(0.0, 0.05, ahead)) * step(0.0, ahead);',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}'
].join('\n');

const crackFrag = [
  'uniform sampler2D uMap;',
  'uniform float uFade;',
  'varying vec2 vUv;',
  'varying float vAcross;',
  'varying float vShow;',
  'varying float vHead;',
  'varying vec2 vPerp;',
  'void main() {',
  '  float d = abs(vAcross);',
  '  float bright = smoothstep(0.38, 0.02, d);',
  '  float core = smoothstep(0.1, 0.0, d);',
  '  vec3 sR = texture2D(uMap, clamp(vUv + vPerp * 0.0012, 0.0, 1.0)).rgb;',
  '  vec3 sG = texture2D(uMap, clamp(vUv, 0.0, 1.0)).rgb;',
  '  vec3 sB = texture2D(uMap, clamp(vUv - vPerp * 0.0012, 0.0, 1.0)).rgb;',
  '  vec3 scene = vec3(sR.r, sG.g, sB.b);',
  '  vec3 silver = vec3(0.95, 0.98, 0.97);',
  '  vec3 col = mix(scene, silver, bright * 0.22);',
  '  col = mix(col, scene * 0.72, core * 0.2);',
  '  col += silver * vHead * bright * 0.16;',
  '  float alpha = bright * vShow * uFade * 0.42;',
  '  if (alpha < 0.004) discard;',
  '  gl_FragColor = vec4(col, alpha);',
  '}'
].join('\n');

const shardVert = [
  'attribute float aRim;',
  'attribute float aSide;',
  'attribute float aEdge;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vWorld;',
  'varying float vRim;',
  'varying float vSide;',
  'varying float vEdge;',
  'void main() {',
  '  vUv = uv;',
  '  vRim = aRim;',
  '  vSide = aSide;',
  '  vEdge = aEdge;',
  '  vec4 world = modelMatrix * vec4(position, 1.0);',
  '  vWorld = world.xyz;',
  '  vNormal = normalize(mat3(modelMatrix) * normal);',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}'
].join('\n');

const shardFrag = [
  'uniform sampler2D uMap;',
  'uniform vec2 uResolution;',
  'varying vec2 vUv;',
  'varying vec3 vNormal;',
  'varying vec3 vWorld;',
  'varying float vRim;',
  'varying float vSide;',
  'varying float vEdge;',
  'void main() {',
  '  vec3 n = normalize(vNormal);',
  '  vec3 V = normalize(cameraPosition - vWorld);',
  '  float ndv = clamp(dot(n, V), 0.0, 1.0);',
  '  float fres = pow(1.0 - ndv, 1.7);',
  '  vec2 suv = gl_FragCoord.xy / max(uResolution, vec2(1.0));',
  '  float shift = mix(0.0015, 0.004, step(0.5, vRim)) * (0.25 + fres * 0.35);',
  '  vec2 o = normalize(n.xy + vec2(0.0001, 0.0)) * shift;',
  '  vec3 sR = texture2D(uMap, clamp(suv + o, 0.0, 1.0)).rgb;',
  '  vec3 sG = texture2D(uMap, clamp(suv, 0.0, 1.0)).rgb;',
  '  vec3 sB = texture2D(uMap, clamp(suv - o, 0.0, 1.0)).rgb;',
  '  vec3 tex = vec3(sR.r, sG.g, sB.b);',
  '  vec3 silver = vec3(0.82, 0.95, 0.92);',
  '  vec3 col = mix(sG, tex, 0.45);',
  '  float alpha = 0.05 + fres * 0.08;',
  '  if (vRim > 0.5) {',
  '    col = mix(tex, silver, 0.18);',
  '    col += vec3(0.93, 0.99, 0.96) * pow(fres, 2.6) * 0.14;',
  '    alpha = mix(0.08, 0.28, fres);',
  '  } else {',
  '    float faceOn = smoothstep(0.1, 0.75, ndv);',
  '    float crack = smoothstep(0.0018, 0.00025, vEdge);',
  '    col += vec3(0.92, 0.98, 0.96) * fres * 0.1;',
  '    col = mix(col, silver, crack * faceOn * 0.16);',
  '    alpha = max(alpha, crack * 0.2);',
  '  }',
  '  vec3 L = normalize(vec3(-0.12, 0.42, 0.9));',
  '  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 48.0);',
  '  col += vec3(0.9, 0.98, 0.95) * spec * (vRim > 0.5 ? 0.16 : 0.06);',
  '  if (vSide < 0.0) col *= vec3(0.64, 0.75, 0.7);',
  '  gl_FragColor = vec4(col, alpha);',
  '}'
].join('\n');

const compFrag = [
  'uniform sampler2D uInput;',
  'uniform sampler2D uBroken;',
  'uniform float uStrength;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec3 intact = texture2D(uInput, vUv).rgb;',
  '  vec4 glass = texture2D(uBroken, vUv);',
  '  float a = clamp(glass.a * uStrength, 0.0, 1.0);',
  '  gl_FragColor = vec4(mix(intact, glass.rgb, a), 1.0);',
  '}'
].join('\n');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toUv(x, y, aspect) {
  return [(x / aspect) * 0.5 + 0.5, y * 0.5 + 0.5];
}

function cornerDist(impact, aspect) {
  let m = 0;
  const xs = [-aspect, aspect];
  const ys = [-1, 1];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const d = Math.hypot(xs[i] - impact.x, ys[j] - impact.y);
      if (d > m) m = d;
    }
  }
  return m;
}

function makeAngles(n, rand) {
  const gaps = [];
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const g = 0.62 + rand() * 0.75;
    gaps.push(g);
    sum += g;
  }
  const angles = [];
  let a = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    angles.push(a);
    a += (gaps[i] / sum) * Math.PI * 2;
  }
  return angles;
}

function sectorGap(angles, ai) {
  const n = angles.length;
  const a = angles[ai];
  const b = ai + 1 < n ? angles[ai + 1] : angles[0] + Math.PI * 2;
  return b - a;
}

function buildVerts(impact, rings, angles, rand) {
  const nR = rings.length;
  const nA = angles.length;
  const verts = [];
  for (let ri = 0; ri < nR; ri++) {
    verts[ri] = [];
    const sentinel = ri === nR - 1;
    for (let ai = 0; ai < nA; ai++) {
      if (ri === 0) {
        verts[ri][ai] = { x: impact.x, y: impact.y };
        continue;
      }
      const a = angles[ai];
      let r = rings[ri];
      let wob = 0;
      if (!sentinel) {
        const prev = rings[ri - 1];
        const next = rings[ri + 1];
        const midLo = (prev + rings[ri]) * 0.5;
        const midHi = (rings[ri] + next) * 0.5;
        const amp = (midHi - midLo) * 0.32;
        r = rings[ri] + (rand() - 0.5) * 2 * amp;
        const arc = r * sectorGap(angles, ai);
        wob = (rand() - 0.5) * arc * 0.38;
      }
      const c = Math.cos(a);
      const s = Math.sin(a);
      verts[ri][ai] = {
        x: impact.x + c * r - s * wob,
        y: impact.y + s * r + c * wob
      };
    }
  }
  return verts;
}

function kinkPoint(a, b) {
  const q = (v) => (Math.round(v * 8000) | 0);
  let x1 = q(a.x);
  let y1 = q(a.y);
  let x2 = q(b.x);
  let y2 = q(b.y);
  if (x1 > x2 || (x1 === x2 && y1 > y2)) {
    const tx = x1;
    const ty = y1;
    x1 = x2;
    y1 = y2;
    x2 = tx;
    y2 = ty;
  }
  let n = Math.imul(x1, 374761393) ^ Math.imul(y1, 668265263) ^ Math.imul(x2, 1274126177) ^ Math.imul(y2, 1440673);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  const h = ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const amp = Math.min(0.026, len * 0.15);
  const j = (h - 0.5) * 2 * amp;
  return {
    x: (a.x + b.x) * 0.5 + (-dy / len) * j,
    y: (a.y + b.y) * 0.5 + (dx / len) * j
  };
}

function withKinks(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    out.push(a);
    if (Math.hypot(b.x - a.x, b.y - a.y) > 0.075) out.push(kinkPoint(a, b));
  }
  return out;
}

function clipSegment(a, b, halfW, halfH) {
  const yb = halfH == null ? 1 : halfH;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  function side(p, q) {
    if (Math.abs(p) < 1e-9) return q >= -1e-6;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  }
  if (!side(-dx, a.x + halfW)) return null;
  if (!side(dx, halfW - a.x)) return null;
  if (!side(-dy, a.y + yb)) return null;
  if (!side(dy, yb - a.y)) return null;
  if (t1 < t0) return null;
  return {
    a: { x: a.x + dx * t0, y: a.y + dy * t0 },
    b: { x: a.x + dx * t1, y: a.y + dy * t1 },
    t0: t0,
    t1: t1
  };
}

function hitVertical(a, b, x) {
  const dx = b.x - a.x;
  const t = Math.abs(dx) < 1e-8 ? 0 : (x - a.x) / dx;
  return { x: x, y: a.y + (b.y - a.y) * t };
}

function hitHorizontal(a, b, y) {
  const dy = b.y - a.y;
  const t = Math.abs(dy) < 1e-8 ? 0 : (y - a.y) / dy;
  return { x: a.x + (b.x - a.x) * t, y: y };
}

function sutherland(poly, inside, intersect) {
  if (!poly.length) return [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ain = inside(a);
    const bin = inside(b);
    if (ain && bin) out.push(b);
    else if (ain && !bin) out.push(intersect(a, b));
    else if (!ain && bin) {
      out.push(intersect(a, b));
      out.push(b);
    }
  }
  return out;
}

function clipPoly(poly, halfW, halfH) {
  const yb = halfH == null ? 1 : halfH;
  const e = 1e-5;
  let p = poly;
  p = sutherland(p, (pt) => pt.x >= -halfW - e, (a, b) => hitVertical(a, b, -halfW));
  p = sutherland(p, (pt) => pt.x <= halfW + e, (a, b) => hitVertical(a, b, halfW));
  p = sutherland(p, (pt) => pt.y >= -yb - e, (a, b) => hitHorizontal(a, b, -yb));
  p = sutherland(p, (pt) => pt.y <= yb + e, (a, b) => hitHorizontal(a, b, yb));
  return dedupe(p);
}

function dedupe(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = out[out.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1e-5) out.push(p);
  }
  if (out.length > 1) {
    const a = out[0];
    const b = out[out.length - 1];
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-5) out.pop();
  }
  return out;
}

function signedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function polyStats(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const c = p.x * q.y - q.x * p.y;
    a += c;
    cx += (p.x + q.x) * c;
    cy += (p.y + q.y) * c;
  }
  a *= 0.5;
  if (Math.abs(a) < 1e-8) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < poly.length; i++) {
      x += poly[i].x;
      y += poly[i].y;
    }
    return { x: x / poly.length, y: y / poly.length, area: 0 };
  }
  return { x: cx / (6 * a), y: cy / (6 * a), area: Math.abs(a) };
}

function pushTri(dst, a, b, c) {
  dst.position.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  dst.uv.push(a.u, a.v, b.u, b.v, c.u, c.v);
  dst.normal.push(a.nx, a.ny, a.nz, b.nx, b.ny, b.nz, c.nx, c.ny, c.nz);
  dst.rim.push(a.rim, b.rim, c.rim);
  dst.side.push(a.side, b.side, c.side);
  dst.edge.push(a.edge, b.edge, c.edge);
}

function vert(x, y, z, u, v, nx, ny, nz, rim, side, edge) {
  return { x: x, y: y, z: z, u: u, v: v, nx: nx, ny: ny, nz: nz, rim: rim, side: side, edge: edge };
}

function buildShardGeometry(poly, aspect) {
  const stats = polyStats(poly);
  const cx = stats.x;
  const cy = stats.y;
  const half = THICK * 0.5;
  const cuv = toUv(cx, cy, aspect);
  const dst = { position: [], uv: [], normal: [], rim: [], side: [], edge: [] };
  const n = poly.length;
  const local = [];
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const uv = toUv(p.x, p.y, aspect);
    local.push({ x: p.x - cx, y: p.y - cy, u: uv[0], v: uv[1] });
  }

  for (let i = 0; i < n; i++) {
    const a = local[i];
    const b = local[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const edgeDist = Math.abs(a.x * dy - a.y * dx) / len;
    pushTri(dst,
      vert(0, 0, half, cuv[0], cuv[1], 0, 0, 1, 0, 1, edgeDist),
      vert(a.x, a.y, half, a.u, a.v, 0, 0, 1, 0, 1, 0),
      vert(b.x, b.y, half, b.u, b.v, 0, 0, 1, 0, 1, 0)
    );
    pushTri(dst,
      vert(0, 0, -half, cuv[0], cuv[1], 0, 0, -1, 0, -1, edgeDist),
      vert(b.x, b.y, -half, b.u, b.v, 0, 0, -1, 0, -1, 0),
      vert(a.x, a.y, -half, a.u, a.v, 0, 0, -1, 0, -1, 0)
    );
    const ox = dy / len;
    const oy = -dx / len;
    const aF = vert(a.x, a.y, half, a.u, a.v, ox, oy, 0, 1, 0, 1);
    const bF = vert(b.x, b.y, half, b.u, b.v, ox, oy, 0, 1, 0, 1);
    const bB = vert(b.x, b.y, -half, b.u, b.v, ox, oy, 0, 1, 0, 1);
    const aB = vert(a.x, a.y, -half, a.u, a.v, ox, oy, 0, 1, 0, 1);
    pushTri(dst, aF, aB, bB);
    pushTri(dst, aF, bB, bF);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dst.position), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(dst.uv), 2));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(dst.normal), 3));
  geo.setAttribute('aRim', new THREE.BufferAttribute(new Float32Array(dst.rim), 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(dst.side), 1));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(dst.edge), 1));
  geo.computeBoundingSphere();
  return { geometry: geo, cx: cx, cy: cy, area: stats.area };
}

function addRibbon(dst, a, b, alongA, alongB, aspect) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-5) return;
  const ux = dx / len;
  const uy = dy / len;
  const ext = RIBBON_HALF * 0.65;
  const a2 = { x: a.x - ux * ext, y: a.y - uy * ext };
  const b2 = { x: b.x + ux * ext, y: b.y + uy * ext };
  const px = -uy;
  const py = ux;
  const pu = (px / aspect) * 0.5;
  const pv = py * 0.5;
  const z = 0.04;
  const corners = [
    { x: a2.x + px * RIBBON_HALF, y: a2.y + py * RIBBON_HALF, across: 1, along: alongA },
    { x: a2.x - px * RIBBON_HALF, y: a2.y - py * RIBBON_HALF, across: -1, along: alongA },
    { x: b2.x - px * RIBBON_HALF, y: b2.y - py * RIBBON_HALF, across: -1, along: alongB },
    { x: b2.x + px * RIBBON_HALF, y: b2.y + py * RIBBON_HALF, across: 1, along: alongB }
  ];
  function put(p) {
    const uv = toUv(p.x, p.y, aspect);
    dst.position.push(p.x, p.y, z);
    dst.uv.push(uv[0], uv[1]);
    dst.along.push(p.along);
    dst.across.push(p.across);
    dst.perp.push(pu, pv);
  }
  put(corners[0]); put(corners[1]); put(corners[2]);
  put(corners[0]); put(corners[2]); put(corners[3]);
}

function crackGeometry(segments, aspect) {
  const dst = { position: [], uv: [], along: [], across: [], perp: [] };
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    addRibbon(dst, s.a, s.b, s.alongA, s.alongB, aspect);
  }
  const geo = new THREE.BufferGeometry();
  if (!dst.position.length) {
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0]), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
    geo.setAttribute('aAlong', new THREE.BufferAttribute(new Float32Array(3), 1));
    geo.setAttribute('aAcross', new THREE.BufferAttribute(new Float32Array(3), 1));
    geo.setAttribute('aPerp', new THREE.BufferAttribute(new Float32Array(6), 2));
    return geo;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dst.position), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(dst.uv), 2));
  geo.setAttribute('aAlong', new THREE.BufferAttribute(new Float32Array(dst.along), 1));
  geo.setAttribute('aAcross', new THREE.BufferAttribute(new Float32Array(dst.across), 1));
  geo.setAttribute('aPerp', new THREE.BufferAttribute(new Float32Array(dst.perp), 2));
  geo.computeBoundingSphere();
  return geo;
}

function paneGeometry(aspect) {
  const x = aspect;
  const positions = new Float32Array([
    -x, -1, 0, x, -1, 0, x, 1, 0,
    -x, -1, 0, x, 1, 0, -x, 1, 0
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1,
    0, 0, 1, 1, 0, 1
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeBoundingSphere();
  return geo;
}

function distOf(impact, p) {
  return Math.hypot(p.x - impact.x, p.y - impact.y);
}

function emitEdge(segments, a, b, alongA, alongB, halfW, halfH) {
  const parts = [[a, b, alongA, alongB]];
  if (Math.hypot(b.x - a.x, b.y - a.y) > 0.075) {
    const k = kinkPoint(a, b);
    const mid = (alongA + alongB) * 0.5;
    parts[0] = [a, k, alongA, mid];
    parts.push([k, b, mid, alongB]);
  }
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const clipped = clipSegment(p[0], p[1], halfW, halfH);
    if (!clipped) continue;
    const da = p[2];
    const db = p[3];
    segments.push({
      a: clipped.a,
      b: clipped.b,
      alongA: da + (db - da) * clipped.t0,
      alongB: da + (db - da) * clipped.t1
    });
  }
}

export function createEffect({ renderer }) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);

  const compCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  compCamera.position.set(0, 0, 1);

  const plateScene = new THREE.Scene();
  const crackScene = new THREE.Scene();
  const shardScene = new THREE.Scene();
  const compScene = new THREE.Scene();

  const imageMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uImpact: { value: new THREE.Vector2(0.5, 0.5) },
      uFlash: { value: 0 }
    },
    vertexShader: paneVert,
    fragmentShader: imageFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const voidMat = new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: paneVert,
    fragmentShader: voidFrag,
    depthTest: false,
    depthWrite: false
  });
  const crackMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uReach: { value: 0 },
      uFade: { value: 1 }
    },
    vertexShader: crackVert,
    fragmentShader: crackFrag,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const shardMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) }
    },
    vertexShader: shardVert,
    fragmentShader: shardFrag,
    transparent: true,
    side: THREE.FrontSide,
    depthTest: false,
    depthWrite: false
  });
  const compMat = new THREE.ShaderMaterial({
    uniforms: {
      uInput: { value: null },
      uBroken: { value: null },
      uStrength: { value: 1 }
    },
    vertexShader: paneVert,
    fragmentShader: compFrag,
    depthTest: false,
    depthWrite: false
  });

  const compGeo = new THREE.PlaneGeometry(2, 2);
  const compMesh = new THREE.Mesh(compGeo, compMat);
  compMesh.frustumCulled = false;
  compScene.add(compMesh);

  let breakRT = null;
  let paneGeo = null;
  let crackGeo = null;
  let voidMesh = null;
  let imageMesh = null;
  let crackMesh = null;
  const shardMeshes = [];
  const shardGeos = [];
  let reachEnd = 2;
  let curW = 0;
  let curH = 0;
  let dead = false;
  let builtAspect = 1;
  const builtImpact = { x: 0, y: 0 };
  const impactShift = { x: 0, y: 0 };
  const clearColor = new THREE.Color();

  function clearBuilt() {
    if (voidMesh) plateScene.remove(voidMesh);
    if (imageMesh) plateScene.remove(imageMesh);
    if (crackMesh) crackScene.remove(crackMesh);
    voidMesh = null;
    imageMesh = null;
    crackMesh = null;
    for (let i = 0; i < shardMeshes.length; i++) shardScene.remove(shardMeshes[i]);
    shardMeshes.length = 0;
    for (let i = 0; i < shardGeos.length; i++) shardGeos[i].dispose();
    shardGeos.length = 0;
    if (paneGeo) paneGeo.dispose();
    if (crackGeo) crackGeo.dispose();
    paneGeo = null;
    crackGeo = null;
  }

  function rebuild(aspect) {
    clearBuilt();
    const rand = mulberry32(0x51A7E);
    const impact = { x: 0, y: 0 };
    builtImpact.x = impact.x;
    builtImpact.y = impact.y;
    builtAspect = aspect;
    const pad = 1.45;
    const halfW = aspect + pad;
    const halfH = 1 + pad;
    const far = Math.hypot(halfW, halfH);
    reachEnd = far + 0.28;
    const rings = RING_R.slice();
    rings.push(far + 0.75);
    const angles = makeAngles(RADIALS, rand);
    const verts = buildVerts(impact, rings, angles, rand);
    const uv = toUv(impact.x, impact.y, aspect);
    imageMat.uniforms.uImpact.value.set(uv[0], uv[1]);

    const segments = [];
    const nA = angles.length;
    const nR = rings.length;

    for (let ai = 0; ai < nA; ai++) {
      for (let ri = 0; ri < nR - 1; ri++) {
        const a = verts[ri][ai];
        const b = verts[ri + 1][ai];
        emitEdge(segments, a, b, distOf(impact, a), distOf(impact, b), halfW, halfH);
      }
    }
    for (let ri = 1; ri < nR - 1; ri++) {
      for (let ai = 0; ai < nA; ai++) {
        const a = verts[ri][ai];
        const b = verts[ri][(ai + 1) % nA];
        emitEdge(segments, a, b, distOf(impact, a) + 0.07, distOf(impact, b) + 0.07, halfW, halfH);
      }
    }

    paneGeo = paneGeometry(aspect);
    voidMesh = new THREE.Mesh(paneGeo, voidMat);
    voidMesh.frustumCulled = false;
    voidMesh.renderOrder = 0;
    imageMesh = new THREE.Mesh(paneGeo, imageMat);
    imageMesh.frustumCulled = false;
    imageMesh.renderOrder = 1;
    imageMesh.position.z = 0.004;
    plateScene.add(imageMesh);

    crackGeo = crackGeometry(segments, aspect);
    crackMesh = new THREE.Mesh(crackGeo, crackMat);
    crackMesh.frustumCulled = false;
    crackScene.add(crackMesh);

    for (let ri = 0; ri < nR - 1; ri++) {
      for (let ai = 0; ai < nA; ai++) {
        const ai1 = (ai + 1) % nA;
        let poly = ri === 0
          ? [verts[0][ai], verts[1][ai], verts[1][ai1]]
          : [verts[ri][ai], verts[ri][ai1], verts[ri + 1][ai1], verts[ri + 1][ai]];
        poly = clipPoly(withKinks(poly), halfW, halfH);
        if (poly.length < 3) continue;
        if (signedArea(poly) < 0) poly.reverse();
        if (Math.abs(signedArea(poly)) < 1e-5) continue;
        const built = buildShardGeometry(poly, aspect);
        shardGeos.push(built.geometry);
        const mesh = new THREE.Mesh(built.geometry, shardMat);
        const dx = built.cx - impact.x;
        const dy = built.cy - impact.y;
        const dist = Math.hypot(dx, dy);
        const inv = dist > 0.02 ? 1 / dist : 0;
        const smallness = THREE.MathUtils.clamp(1 - Math.sqrt(built.area) / 0.42, 0, 1);
        const axisA = new THREE.Vector3(
          (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.8),
          (rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.85),
          (rand() - 0.5) * 0.22
        );
        const axisB = new THREE.Vector3(rand() - 0.5, rand() - 0.5, (rand() - 0.5) * 0.7);
        if (axisA.lengthSq() < 1e-6) axisA.set(1, 0, 0);
        if (axisB.lengthSq() < 1e-6) axisB.set(0, 1, 0);
        axisA.normalize();
        axisB.normalize();
        let vz = (0.12 + rand() * 0.4) * (0.35 + smallness * 0.75);
        if (rand() < 0.25) vz = -vz * 0.5;
        const open = 0.008 + Math.min(dist, 1.3) * 0.012;
        mesh.userData = {
          cx: built.cx,
          cy: built.cy,
          delay: dist * 0.05 * (0.7 + rand() * 0.55),
          gravLag: 0.03 + (1 - smallness) * 0.08,
          vx: dx * inv * (0.015 + rand() * 0.035) + (rand() - 0.5) * 0.015,
          vy: dy * inv * 0.02 - 0.05 + (built.area < 0.01 ? (rand() - 0.45) * 0.08 : 0),
          vz: vz,
          spreadX: dx * inv * open,
          spreadY: dy * inv * open,
          axisA: axisA,
          axisB: axisB,
          speedA: (0.9 + rand() * 0.45) * (0.8 + smallness * 0.85),
          speedB: (0.15 + rand() * 0.35) * (0.55 + smallness * 0.7),
          flutterAmp: smallness * (0.003 + rand() * 0.008),
          flutterFreq: 2.2 + rand() * 3.2,
          phase: rand() * Math.PI * 2,
          qa: new THREE.Quaternion(),
          qb: new THREE.Quaternion()
        };
        mesh.position.set(built.cx, built.cy, 0);
        shardScene.add(mesh);
        shardMeshes.push(mesh);
      }
    }

    camera.left = -aspect;
    camera.right = aspect;
    camera.top = 1;
    camera.bottom = -1;
    camera.near = 0.01;
    camera.far = 12;
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function makeTarget(w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    rt.texture.generateMipmaps = false;
    rt.texture.minFilter = THREE.LinearFilter;
    rt.texture.magFilter = THREE.LinearFilter;
    return rt;
  }

  function setSize(w, h) {
    if (dead) return;
    const W = Math.max(1, Math.floor(Number(w) || 1));
    const H = Math.max(1, Math.floor(Number(h) || 1));
    if (W === curW && H === curH && breakRT) return;
    curW = W;
    curH = H;
    if (breakRT) breakRT.dispose();
    breakRT = makeTarget(W, H);
    compMat.uniforms.uBroken.value = breakRT.texture;
    shardMat.uniforms.uResolution.value.set(W, H);
    rebuild(W / H);
  }

  function placeShards(time) {
    for (let i = 0; i < shardMeshes.length; i++) {
      const mesh = shardMeshes[i];
      const s = mesh.userData;
      const localT = time - RELEASE - s.delay;
      if (localT <= 0) {
        mesh.position.set(s.cx + impactShift.x, s.cy + impactShift.y, 0);
        mesh.rotation.set(0, 0, 0);
        continue;
      }
      const open = 1 - Math.exp(-localT * 7);
      const gravT = Math.max(0, localT - s.gravLag);
      const fall = 0.5 * GRAVITY * gravT * gravT;
      const flutter = Math.sin(localT * s.flutterFreq + s.phase) * s.flutterAmp * Math.min(1, localT);
      mesh.position.set(
        s.cx + impactShift.x + (s.vx * localT + s.spreadX) * open + flutter,
        s.cy + impactShift.y + (s.vy * localT + s.spreadY) * open - fall,
        s.vz * open
      );
      const spinT = localT + 0.2 * (1 - Math.exp(-localT * 9));
      s.qa.setFromAxisAngle(s.axisA, s.speedA * spinT);
      s.qb.setFromAxisAngle(s.axisB, s.speedB * spinT);
      s.qa.multiply(s.qb);
      mesh.quaternion.copy(s.qa);
    }
  }

  function smoothstep(t) {
    const x = t < 0 ? 0 : t > 1 ? 1 : t;
    return x * x * (3 - 2 * x);
  }

  // Forward time for this frame. Reverse seconds start at the empty pane
  // and ease back through the fall, the seat, and the healing cracks.
  function effectTime(state) {
    const time = Math.max(0, Number(state && state.time) || 0);
    if (!state || state.reverse !== true) return time;
    return FALLEN * (1 - smoothstep(time / RETURN_SPAN));
  }

  function uvToPane(u, v, aspect) {
    return { x: (u - 0.5) * 2 * aspect, y: (v - 0.5) * 2 };
  }

  function placeImpact(state) {
    const hit = state && state.impact;
    let u;
    let v;
    if (hit && hit.length === 2 && isFinite(hit[0]) && isFinite(hit[1])) {
      u = hit[0];
      v = hit[1];
    } else {
      const uv = toUv(builtImpact.x, builtImpact.y, builtAspect);
      u = uv[0];
      v = uv[1];
    }
    const target = uvToPane(u, v, builtAspect);
    impactShift.x = target.x - builtImpact.x;
    impactShift.y = target.y - builtImpact.y;
    if (crackMesh) crackMesh.position.set(impactShift.x, impactShift.y, 0);
    imageMat.uniforms.uImpact.value.set(u, v);
  }

  function render(inputTexture, outputTarget, state) {
    if (dead) return;
    const tw = outputTarget && outputTarget.width;
    const th = outputTarget && outputTarget.height;
    if (tw && th && (tw !== curW || th !== curH || !breakRT)) setSize(tw, th);
    if (!breakRT) {
      const el = renderer.domElement;
      setSize(el && el.width ? el.width : 1280, el && el.height ? el.height : 720);
    }
    placeImpact(state);
    const time = effectTime(state);
    const strength = (state && typeof state.strength === 'number') ? state.strength : 1;

    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    renderer.getClearColor(clearColor);
    const prevAlpha = renderer.getClearAlpha();
    renderer.autoClear = false;

    try {
      imageMat.uniforms.uMap.value = inputTexture;
      crackMat.uniforms.uMap.value = inputTexture;
      shardMat.uniforms.uMap.value = inputTexture;
      compMat.uniforms.uInput.value = inputTexture;
      compMat.uniforms.uBroken.value = breakRT.texture;
      compMat.uniforms.uStrength.value = strength;

      const k = Math.min(1, time / CRACK_END);
      crackMat.uniforms.uReach.value = reachEnd * k;
      imageMat.uniforms.uFlash.value = time < 0.08 ? 1 - time / 0.08 : 0;
      const crackFade = time < RELEASE ? 1 : Math.max(0, 1 - (time - RELEASE) / 0.14);
      crackMat.uniforms.uFade.value = crackFade;
      if (imageMesh) imageMesh.visible = time < RELEASE;
      if (time >= RELEASE) placeShards(time);

      shardMat.uniforms.uResolution.value.set(curW, curH);
      renderer.setRenderTarget(breakRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.render(plateScene, camera);
      if (time >= RELEASE) {
        renderer.clearDepth();
        renderer.render(shardScene, camera);
      }
      if (crackFade > 0.001) renderer.render(crackScene, camera);

      renderer.setRenderTarget(outputTarget === undefined ? null : outputTarget);
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, true, true);
      renderer.render(compScene, compCamera);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.autoClear = prevAuto;
      renderer.setClearColor(clearColor, prevAlpha);
    }
  }

  function dispose() {
    if (dead) return;
    dead = true;
    clearBuilt();
    imageMat.dispose();
    voidMat.dispose();
    crackMat.dispose();
    shardMat.dispose();
    compMat.dispose();
    compGeo.dispose();
    if (breakRT) breakRT.dispose();
    breakRT = null;
  }

  return { setSize: setSize, render: render, dispose: dispose };
}
