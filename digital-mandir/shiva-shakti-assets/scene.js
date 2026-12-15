import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

(function () {
  const statusEl = document.getElementById('status');
  const canvas = document.getElementById('c');
  const hint = document.getElementById('hint');
  if (!canvas) return;
  if (statusEl) statusEl.textContent = 'Building the room';

  const ROOT = 'shiva-shakti-assets/';
  function asset(path) {
    const table = window.SHRINE_ASSETS;
    if (table && table[path]) return table[path];
    return ROOT + path;
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const shortSide = Math.min(window.screen.width || 4000, window.screen.height || 4000, window.innerWidth, window.innerHeight);
  const tier = coarsePointer && shortSide < 540 ? 'phone' : coarsePointer ? 'tablet' : 'desktop';
  document.documentElement.dataset.tier = tier;
  window.SHRINE_TIER = tier;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier === 'desktop',
    alpha: false,
    powerPreference: tier === 'desktop' ? 'high-performance' : 'low-power',
    stencil: false,
    depth: true
  });
  renderer.setClearColor(0x100c09, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  renderer.shadowMap.enabled = tier === 'desktop';
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x100c09);
  scene.fog = new THREE.Fog(0x100c09, 6.5, 11);

  const camera = new THREE.PerspectiveCamera(64, 1, 0.06, 30);
  camera.rotation.order = 'YXZ';

  const mgr = new THREE.LoadingManager();
  mgr.onLoad = function () {
    freezeStatic();
    if (statusEl) statusEl.classList.add('gone');
  };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (statusEl) {
      statusEl.classList.remove('gone');
      statusEl.textContent = 'The room ran out of memory. Refresh to continue.';
    }
  }, false);
  mgr.onError = function (url) {
    if (!statusEl) return;
    statusEl.classList.remove('gone');
    statusEl.textContent = 'Could not load an asset.';
    console.error(url);
  };
  const texLoader = new THREE.TextureLoader(mgr);
  const gltfLoader = new GLTFLoader(mgr);

  function tex(url, repeat, srgb) {
    const t = texLoader.load(asset(url));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace;
    t.anisotropy = tier === 'phone' ? 1 : tier === 'tablet' ? 2 : 4;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
  }

  const wallC = tex('tex/wood/WoodFloor041_1K-JPG_Color.jpg', [2.4, 1.6], true);
  const wallN = tex('tex/wood/WoodFloor041_1K-JPG_NormalGL.jpg', [2.4, 1.6], false);
  const wallR = tex('tex/wood/WoodFloor041_1K-JPG_Roughness.jpg', [2.4, 1.6], false);
  const floorC = tex('tex/wood/WoodFloor041_1K-JPG_Color.jpg', [3.2, 2.4], true);
  const floorN = tex('tex/wood/WoodFloor041_1K-JPG_NormalGL.jpg', [3.2, 2.4], false);
  const floorR = tex('tex/wood/WoodFloor041_1K-JPG_Roughness.jpg', [3.2, 2.4], false);
  const metN = tex('tex/metal/Metal034_1K-JPG_NormalGL.jpg', [1, 1], false);
  const metR = tex('tex/metal/Metal034_1K-JPG_Roughness.jpg', [1, 1], false);
  const metM = tex('tex/metal/Metal034_1K-JPG_Metalness.jpg', [1, 1], false);
  const fabN = tex('tex/fabric/Fabric030_1K-JPG_NormalGL.jpg', [2, 2], false);
  const fabR = tex('tex/fabric/Fabric030_1K-JPG_Roughness.jpg', [2, 2], false);

  const wood = new THREE.MeshStandardMaterial({
    map: wallC, normalMap: wallN, roughnessMap: wallR,
    color: 0x8a684c, roughness: 0.86, metalness: 0.0
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorC, normalMap: floorN, roughnessMap: floorR,
    color: 0x5c4030, roughness: 0.9, metalness: 0.0
  });
  const redWood = new THREE.MeshStandardMaterial({
    map: wallC, normalMap: wallN, roughnessMap: wallR,
    color: 0x8a382c, roughness: 0.78, metalness: 0.0
  });
  const redDeep = new THREE.MeshStandardMaterial({
    map: wallC, normalMap: wallN, roughnessMap: wallR,
    color: 0x7a4638, roughness: 0.8, metalness: 0.0
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xf0c27a, normalMap: metN, roughnessMap: metR, metalnessMap: metM,
    metalness: 0.92, roughness: 0.38, envMapIntensity: 0.55
  });
  const copper = new THREE.MeshStandardMaterial({
    color: 0xc47a48, normalMap: metN, roughnessMap: metR, metalnessMap: metM,
    metalness: 0.88, roughness: 0.42, envMapIntensity: 0.45
  });
  const stone = new THREE.MeshStandardMaterial({ color: 0x8f877c, roughness: 0.72, metalness: 0.02 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x5c564e, roughness: 0.84, metalness: 0.02 });
  const nandiStone = new THREE.MeshStandardMaterial({ color: 0x7d7162, roughness: 0.88, metalness: 0.0 });
  const clay = new THREE.MeshStandardMaterial({ color: 0xa85a38, roughness: 0.92, metalness: 0.0 });
  const cloth = new THREE.MeshStandardMaterial({
    color: 0x7a1e2a, normalMap: fabN, roughnessMap: fabR, roughness: 0.86, metalness: 0.0
  });
  const mount = new THREE.MeshStandardMaterial({ color: 0x5c1822, roughness: 0.9, metalness: 0.0 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f6a32, roughness: 0.7, metalness: 0.0 });
  const rudraMat = new THREE.MeshStandardMaterial({ color: 0x6a3418, roughness: 0.5, metalness: 0.05 });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xe07a28, roughness: 0.6, metalness: 0.0 });
  const snakeMat = new THREE.MeshStandardMaterial({ color: 0x2c2924, roughness: 0.45, metalness: 0.25 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd9c7a2, roughness: 0.7, metalness: 0.0 });
  const vermilion = new THREE.MeshStandardMaterial({ color: 0xc42820, roughness: 0.45, metalness: 0.0, emissive: 0x3a0806, emissiveIntensity: 0.3 });

  function imageMat(url) {
    const map = tex(url, null, true);
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.72, metalness: 0,
      emissive: 0x3a2418, emissiveMap: map, emissiveIntensity: 0.42
    });
  }

  function put(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    (parent || scene).add(m);
    return m;
  }
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cylG = (rt, rb, h, n) => new THREE.CylinderGeometry(rt, rb, h, n || 20);
  const sphG = (r, n) => new THREE.SphereGeometry(r, n || 18, n || 14);

  function lathe(pts, n) {
    return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n || 24);
  }

  // Room. Inner faces: back z=BACK, sides x=±SIDE, ceiling y=CEIL.
  const BACK = -2.0;
  const SIDE = 2.48;
  const CEIL = 2.70;
  const FRONT = 2.16;
  const ALTAR = 0.52;

  const floor = put(boxG(SIDE * 2 + 0.4, 0.08, FRONT - BACK + 0.5), floorMat, 0, -0.04, (FRONT + BACK) / 2);
  floor.receiveShadow = true;
  put(boxG(SIDE * 2 + 0.24, 0.1, FRONT - BACK + 0.36), wood, 0, CEIL + 0.04, 0);
  put(boxG(SIDE * 2 + 0.24, CEIL + 0.12, 0.12), wood, 0, CEIL / 2, BACK - 0.06);
  put(boxG(0.12, CEIL + 0.12, FRONT - BACK + 0.24), wood, -SIDE - 0.06, CEIL / 2, (FRONT + BACK) / 2);
  put(boxG(0.12, CEIL + 0.12, FRONT - BACK + 0.24), wood, SIDE + 0.06, CEIL / 2, (FRONT + BACK) / 2);
  put(boxG(SIDE * 2 + 0.24, CEIL + 0.12, 0.12), wood, 0, CEIL / 2, FRONT + 0.06);

  // Ceiling beams and a Newar lattice on the wall behind the seat.
  [-1.15, -0.05, 0.95].forEach((z) => {
    put(boxG(SIDE * 2 - 0.2, 0.07, 0.09), redWood, 0, CEIL - 0.05, z);
  });
  (function lattice() {
    const g = new THREE.Group();
    const W = 0.62, H = 0.86;
    put(boxG(W, 0.04, 0.03), redWood, 0, H / 2, 0, g);
    put(boxG(W, 0.04, 0.03), redWood, 0, -H / 2, 0, g);
    put(boxG(0.04, H, 0.03), redWood, W / 2, 0, 0, g);
    put(boxG(0.04, H, 0.03), redWood, -W / 2, 0, 0, g);
    for (let i = 0; i < 4; i++) put(boxG(0.018, H - 0.08, 0.02), wood, -0.22 + i * 0.15, 0, 0.01, g);
    for (let i = 0; i < 5; i++) put(boxG(W - 0.08, 0.018, 0.02), wood, 0, -0.3 + i * 0.15, 0.01, g);
    g.position.set(0, 1.55, FRONT - 0.04);
    scene.add(g);
  })();

  // A wool rug over most of the floor. The pattern is the field and border; the carpet map supplies the pile.
  const rugN = tex('tex/carpet/Carpet001_1K-JPG_NormalGL.jpg', [4, 3], false);
  const rugR = tex('tex/carpet/Carpet001_1K-JPG_Roughness.jpg', [4, 3], false);
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = 1024;
  rugCanvas.height = 768;
  (function drawRug(g) {
    g.fillStyle = '#7c2030';
    g.fillRect(0, 0, 1024, 768);
    g.fillStyle = '#1a2744';
    g.fillRect(0, 0, 1024, 52);
    g.fillRect(0, 716, 1024, 52);
    g.fillRect(0, 0, 52, 768);
    g.fillRect(972, 0, 52, 768);
    g.fillStyle = '#e4d0a4';
    g.fillRect(52, 52, 920, 16);
    g.fillRect(52, 700, 920, 16);
    g.fillRect(52, 52, 16, 664);
    g.fillRect(956, 52, 16, 664);
    g.strokeStyle = '#c6a15a';
    g.lineWidth = 5;
    g.strokeRect(86, 86, 852, 596);
    g.strokeStyle = 'rgba(70,16,24,0.55)';
    g.lineWidth = 2;
    for (let x = 150; x < 900; x += 64) {
      for (let y = 140; y < 640; y += 64) {
        g.beginPath();
        g.moveTo(x, y - 14); g.lineTo(x + 14, y); g.lineTo(x, y + 14); g.lineTo(x - 14, y);
        g.closePath();
        g.stroke();
      }
    }
    g.fillStyle = '#641828';
    g.beginPath();
    g.ellipse(512, 384, 130, 96, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e4d0a4';
    g.lineWidth = 8;
    g.stroke();
    g.beginPath();
    g.ellipse(512, 384, 72, 50, 0, 0, Math.PI * 2);
    g.stroke();
  })(rugCanvas.getContext('2d'));
  const rugMap = new THREE.CanvasTexture(rugCanvas);
  rugMap.colorSpace = THREE.SRGBColorSpace;
  rugMap.anisotropy = tier === 'phone' ? 1 : tier === 'tablet' ? 2 : 4;
  const rug = put(new THREE.PlaneGeometry(4.4, 3.5), new THREE.MeshStandardMaterial({
    map: rugMap, normalMap: rugN, roughnessMap: rugR, roughness: 0.92, metalness: 0
  }), 0, 0.012, -0.2);
  rug.rotation.x = -Math.PI / 2;
  rug.castShadow = false;
  rug.receiveShadow = true;

  function hang(url, aspect, x, y, z, rotY, outerW, outerH) {
    const g = new THREE.Group();
    const t = 0.05;
    const d = 0.038;
    const bar = (w, h, px, py) => put(boxG(w, h, d), redWood, px, py, 0, g);
    bar(outerW, t, 0, (outerH - t) / 2);
    bar(outerW, t, 0, -(outerH - t) / 2);
    bar(t, outerH - t * 2, (outerW - t) / 2, 0);
    bar(t, outerH - t * 2, -(outerW - t) / 2, 0);
    const innerW = outerW - t * 2;
    const innerH = outerH - t * 2;
    let iw, ih;
    if (aspect > innerW / innerH) { iw = innerW; ih = iw / aspect; }
    else { ih = innerH; iw = ih * aspect; }
    const backing = put(new THREE.PlaneGeometry(innerW, innerH), mount, 0, 0, 0.006, g);
    backing.castShadow = false;
    const liner = put(new THREE.PlaneGeometry(iw + 0.028, ih + 0.028), brass, 0, 0, 0.01, g);
    liner.castShadow = false;
    const img = put(new THREE.PlaneGeometry(iw, ih), imageMat(url), 0, 0, 0.016, g);
    img.castShadow = false;
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    scene.add(g);
  }

  // Three equal bays. Left is Vajrayana, center is the union, right is Shakti.
  const bayW = 1.26;
  const bayH = 1.16;
  const bayY = 1.40;
  const bayZ = BACK + 0.04;
  hang('paint/avalokiteshvara.jpg', 1280 / 1502, -1.40, bayY, bayZ, 0, bayW, bayH);
  hang('paint/ardhanari.jpg', 1280 / 1772, 0, bayY, bayZ, 0, bayW, bayH);
  hang('paint/kali-bhairava.jpg', 1280 / 2090, 1.40, bayY, bayZ, 0, bayW, bayH);

  // Piers between the bays, stopping at the beam.
  [-0.70, 0.70].forEach((x) => put(boxG(0.07, 1.22, 0.05), redWood, x, 1.28, BACK + 0.025));

  // Beam, then the long Newar manuscript cover resting on it.
  put(boxG(4.15, 0.09, 0.08), redWood, 0, 2.04, BACK + 0.045);
  hang('paint/lintel.jpg', 1920 / 245, 0, 2.40, BACK + 0.05, 0, 3.85, 3.85 / (1920 / 245));

  // Kirtimukha at the center of the beam, and a makara at each end.
  (function kirtimukha() {
    const g = new THREE.Group();
    put(sphG(0.075, 16), brass, 0, 0, 0, g).scale.set(1.15, 1, 0.7);
    put(sphG(0.016, 10), stoneDark, -0.028, 0.02, 0.05, g);
    put(sphG(0.016, 10), stoneDark, 0.028, 0.02, 0.05, g);
    put(boxG(0.09, 0.012, 0.02), brass, 0, 0.045, 0.04, g);
    for (let i = 0; i < 5; i++) {
      const leafM = put(cylG(0.004, 0.016, 0.07, 6), brass, -0.04 + i * 0.02, -0.06, 0.02, g);
      leafM.rotation.x = 0.5;
    }
    g.position.set(0, 2.02, BACK + 0.11);
    scene.add(g);
  })();
  [-1.85, 1.85].forEach((x) => {
    const horn = put(cylG(0.012, 0.034, 0.22, 8), brass, x, 2.0, BACK + 0.1);
    horn.rotation.z = x > 0 ? -0.9 : 0.9;
    horn.rotation.x = 0.4;
  });

  // Side walls, one painting each, same size, above the shelves.
  hang('paint/bhairava.jpg', 1280 / 1430, -SIDE + 0.04, 1.92, -0.35, Math.PI / 2, 0.78, 0.92);
  hang('paint/ganesha.jpg', 1280 / 1311, SIDE - 0.04, 1.92, -0.35, -Math.PI / 2, 0.78, 0.92);
  // The long bare stretches of the side walls. Public-domain portraits, kept off the big paintings.
  const sideL = -SIDE + 0.04;
  const sideR = SIDE - 0.04;
  hang('paint/sai.jpg', 535 / 768, sideL, 1.42, 0.55, Math.PI / 2, 0.42, 0.58);
  hang('paint/nath.jpg', 1295 / 2100, sideL, 1.48, 1.28, Math.PI / 2, 0.4, 0.64);
  hang('paint/yantra.jpg', 1, sideL, 0.58, 1.85, Math.PI / 2, 0.36, 0.36);
  hang('paint/shankara.png', 1584 / 998, sideR, 1.38, 0.62, -Math.PI / 2, 0.7, 0.48);
  hang('paint/lahiri.jpg', 1199 / 1466, sideR, 1.5, 1.32, -Math.PI / 2, 0.4, 0.56);
  hang('paint/yantra.jpg', 1, sideR, 0.56, 1.82, -Math.PI / 2, 0.34, 0.34);
  // Back of each side wall, clear of the shelves.
  hang('paint/yukteswar.jpg', 929 / 1505, sideL, 1.58, -1.72, Math.PI / 2, 0.38, 0.62);
  hang('paint/vivekananda.jpg', 1312 / 1910, sideL, 1.52, -1.12, Math.PI / 2, 0.46, 0.70);
  hang('paint/sarada.jpg', 715 / 941, sideL, 0.92, -1.42, Math.PI / 2, 0.36, 0.46);
  hang('paint/timalsina.jpg', 1, sideR, 1.48, -1.72, -Math.PI / 2, 0.50, 0.54);
  hang('paint/ramakrishna.jpg', 1340 / 1675, sideR, 1.50, -1.12, -Math.PI / 2, 0.50, 0.68);

  // Altar. Red wood, three inset panels, a lip. Objects sit on ALTAR.
  const altarBody = put(boxG(3.24, ALTAR, 1.12), redWood, 0, ALTAR / 2, -1.38);
  altarBody.castShadow = true;
  altarBody.receiveShadow = true;
  put(boxG(3.32, 0.045, 1.2), redDeep, 0, ALTAR - 0.02, -1.38);
  [-0.95, 0, 0.95].forEach((x) => put(boxG(0.7, 0.42, 0.025), redDeep, x, 0.36, -0.80));
  put(boxG(3.05, 0.018, 0.02), brass, 0, 0.58, -0.785);
  const asana = put(new THREE.PlaneGeometry(0.5, 0.38), cloth, 0, ALTAR + 0.008, -1.52);
  asana.rotation.x = -Math.PI / 2;
  asana.castShadow = false;

  // Lingam on its peetham. Spout toward the seat. Naga and bilva stay on the stone.
  (function lingam() {
    return;
    const g = new THREE.Group();
    put(boxG(0.34, 0.08, 0.3), stoneDark, 0, 0.04, 0, g);
    const yoni = put(cylG(0.12, 0.13, 0.04, 28), stoneDark, 0, 0.1, 0, g);
    yoni.scale.set(1.5, 1, 0.95);
    const spout = put(boxG(0.05, 0.022, 0.09), stoneDark, 0, 0.1, 0.15, g);
    spout.rotation.x = -0.3;
    put(cylG(0.048, 0.054, 0.18, 24), stone, 0, 0.21, 0, g);
    put(sphG(0.048, 18), stone, 0, 0.3, 0, g).scale.y = 0.7;
    put(sphG(0.014, 10), vermilion, 0, 0.24, 0.04, g);
    const coil = put(new THREE.TorusGeometry(0.075, 0.01, 8, 18), snakeMat, 0, 0.13, -0.01, g);
    coil.rotation.x = Math.PI / 2;
    put(cylG(0.01, 0.01, 0.16, 8), snakeMat, 0, 0.22, -0.07, g);
    const hood = put(sphG(0.05, 14), snakeMat, 0, 0.32, -0.07, g);
    hood.scale.set(1.35, 1.0, 0.28);
    for (let i = 0; i < 3; i++) {
      const lf = put(cylG(0.005, 0.016, 0.05, 6), leaf, -0.02 + i * 0.02, 0.36, 0.015, g);
      lf.rotation.z = (i - 1) * 0.45;
      lf.rotation.x = -0.5;
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      put(sphG(0.012, 8), i % 2 ? flowerMat : vermilion, Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.07, g);
    }
    g.position.set(0, ALTAR, -1.52);
    scene.add(g);
  })();

  function pot(profile, mat, x, y, z) {
    return put(lathe(profile, 22), mat, x, y, z);
  }
  const kalashProfile = [[0.01, 0], [0.07, 0.01], [0.095, 0.05], [0.1, 0.09], [0.06, 0.13], [0.035, 0.16], [0.055, 0.185], [0.04, 0.2]];
  pot(kalashProfile, brass, 0.5, ALTAR, -1.48);
  put(cylG(0.058, 0.058, 0.035, 16), cloth, 0.5, ALTAR + 0.145, -1.48);
  put(sphG(0.04, 14), rudraMat, 0.5, ALTAR + 0.22, -1.48);

  // Trishula on Shiva's right, the viewer's left.
  (function trishul() {
    return;
    const x = -1.12;
    put(cylG(0.05, 0.06, 0.03, 12), brass, x, ALTAR + 0.015, -1.5);
    put(cylG(0.008, 0.008, 0.42, 8), brass, x, ALTAR + 0.24, -1.5);
    put(cylG(0.007, 0.004, 0.16, 6), brass, x, ALTAR + 0.52, -1.5);
    [-0.045, 0.045].forEach((dx) => {
      const p = put(cylG(0.006, 0.003, 0.11, 6), brass, x + dx, ALTAR + 0.48, -1.5);
      p.rotation.z = dx > 0 ? -0.25 : 0.25;
    });
  })();

  // Damaru on its own cushion, clear of the trishula.
  put(boxG(0.1, 0.025, 0.08), cloth, -1.42, ALTAR + 0.012, -1.22);
  const drumA = put(cylG(0.012, 0.045, 0.05, 12), copper, -1.42, ALTAR + 0.05, -1.22);
  drumA.rotation.z = Math.PI;
  put(cylG(0.012, 0.045, 0.05, 12), copper, -1.42, ALTAR + 0.09, -1.22);
  put(sphG(0.01, 8), brass, -1.39, ALTAR + 0.07, -1.18);

  // Sri Yantra upright on a stand, Shakti's side, in front of the bay and clear of the pier.
  (function yantra() {
    put(boxG(0.16, 0.04, 0.12), wood, 0.98, ALTAR + 0.02, -1.12);
    put(boxG(0.02, 0.22, 0.02), wood, 0.92, ALTAR + 0.14, -1.16);
    put(boxG(0.02, 0.22, 0.02), wood, 1.04, ALTAR + 0.14, -1.16);
    const plate = put(new THREE.PlaneGeometry(0.3, 0.3), imageMat('paint/yantra.jpg'), 0.98, ALTAR + 0.24, -1.14);
    plate.castShadow = false;
  })();

  // Tall Newar lamp, distinct from the bowl diyas and the hanging lamps.
  pot([[0.04, 0], [0.05, 0.02], [0.018, 0.08], [0.016, 0.2], [0.055, 0.24], [0.07, 0.27], [0.04, 0.29]], brass, 1.38, ALTAR, -1.42);

  // Incense, conch, water, flowers — each a different object, all on the altar.
  pot([[0.02, 0], [0.05, 0.01], [0.055, 0.03], [0.02, 0.04]], brass, -1.22, ALTAR, -1.12);
  const ash = put(cylG(0.04, 0.04, 0.012, 12), stoneDark, -1.22, ALTAR + 0.045, -1.12);
  ash.castShadow = false;
  // A loose cluster of sticks around the holder, not a row of offering bowls.
  const incenseTips = [];
  [
    [-1.31, -1.14, -0.1],
    [-1.26, -1.13, -0.03],
    [-1.21, -1.14, 0.06],
    [-1.16, -1.13, 0.11],
    [-1.29, -1.08, 0.04],
    [-1.23, -1.08, -0.08],
    [-1.18, -1.19, -0.05],
    [-1.27, -1.19, 0.08]
  ].forEach((p) => {
    const stick = put(cylG(0.003, 0.003, 0.16, 5), rudraMat, p[0], ALTAR + 0.12, p[1]);
    stick.rotation.z = p[2];
    incenseTips.push({
      x: p[0] + Math.sin(stick.rotation.z) * 0.08,
      y: ALTAR + 0.2,
      z: p[1]
    });
  });

  (function conch() {
    put(cylG(0.008, 0.008, 0.07, 6), brass, -0.9, ALTAR + 0.035, -1.02).rotation.z = 0.4;
    put(cylG(0.008, 0.008, 0.07, 6), brass, -0.86, ALTAR + 0.035, -0.98).rotation.z = -0.5;
    put(cylG(0.008, 0.008, 0.07, 6), brass, -0.9, ALTAR + 0.035, -0.96).rotation.x = 0.4;
    const shell = put(lathe([[0.01, 0], [0.035, 0.02], [0.04, 0.06], [0.015, 0.1]], 12), stone, -0.88, ALTAR + 0.07, -0.99);
    shell.rotation.z = 0.6;
  })();

  pot([[0.02, 0], [0.045, 0.015], [0.05, 0.06], [0.03, 0.09], [0.04, 0.1]], copper, 1.22, ALTAR, -1.22);
  pot([[0.02, 0], [0.06, 0.015], [0.065, 0.04]], brass, 1.42, ALTAR, -1.0);
  for (let i = 0; i < 6; i++) {
    put(sphG(0.018, 8), i % 2 ? flowerMat : vermilion, 1.42 + Math.cos(i) * 0.03, ALTAR + 0.07, -1.0 + Math.sin(i) * 0.03);
  }

  // Nandi on his own plinth, in front of the altar, facing the lingam.
  (function nandi() {
    return;
    const g = new THREE.Group();
    put(boxG(0.32, 0.07, 0.22), stoneDark, 0, 0.035, 0, g);
    put(boxG(0.045, 0.09, 0.045), nandiStone, -0.06, 0.1, 0.05, g);
    put(boxG(0.045, 0.09, 0.045), nandiStone, 0.06, 0.1, 0.05, g);
    put(boxG(0.04, 0.055, 0.05), nandiStone, -0.055, 0.09, -0.09, g);
    put(boxG(0.04, 0.055, 0.05), nandiStone, 0.055, 0.09, -0.09, g);
    const body = put(sphG(0.08, 16), nandiStone, 0, 0.18, -0.01, g);
    body.scale.set(0.8, 0.58, 1.45);
    put(sphG(0.04, 12), nandiStone, 0, 0.24, 0.0, g);
    put(sphG(0.035, 10), nandiStone, 0, 0.18, -0.12, g);
    const head = put(sphG(0.04, 12), nandiStone, 0, 0.2, -0.19, g);
    head.scale.set(0.72, 0.68, 1.05);
    [-1, 1].forEach((s) => {
      const horn = put(cylG(0.005, 0.011, 0.06, 6), nandiStone, s * 0.025, 0.25, -0.17, g);
      horn.rotation.z = s * -0.65;
      put(sphG(0.014, 8), nandiStone, s * 0.035, 0.21, -0.17, g);
    });
    const tail = put(cylG(0.007, 0.009, 0.09, 6), nandiStone, 0, 0.18, 0.1, g);
    tail.rotation.x = 1.15;
    g.position.set(0, 0, -0.5);
    scene.add(g);
  })();

  // Side shelves. Left holds the Vajrayana set. Right holds the Shakta set.
  const shelfWood = wood.clone();
  shelfWood.color = new THREE.Color(0xd8b48a);
  function shelf(sign, y, z, len) {
    const cx = sign * (SIDE - 0.2);
    // Shallow board so the end face doesn't read as a black block from the side.
    const board = put(boxG(0.24, 0.035, len), shelfWood, cx + sign * 0.06, y, z);
    board.castShadow = false;
    return cx;
  }
  const leftX = shelf(-1, 0.98, -0.58, 1.05);
  const rightX = shelf(1, 0.98, -0.58, 1.05);
  const leftLow = shelf(-1, 0.46, 0.55, 0.72);
  const rightLow = shelf(1, 0.46, 0.55, 0.72);
  const leftMid = shelf(-1, 0.7, 0.05, 0.55);
  const rightMid = shelf(1, 0.7, 0.08, 0.55);
  // A second pair, farther forward, for the smaller figures.
  const leftFront = shelf(-1, 0.78, 1.35, 0.9);
  const rightFront = shelf(1, 0.78, 1.35, 0.9);

  // Chaitya, eyes toward the room, then vajra and ghanta.
  (function chaitya(x, y, z) {
    return;
    put(boxG(0.16, 0.04, 0.16), stone, x, y + 0.02, z);
    put(boxG(0.12, 0.035, 0.12), stone, x, y + 0.055, z);
    put(boxG(0.09, 0.03, 0.09), stoneDark, x, y + 0.085, z);
    const dome = put(sphG(0.05, 16), stone, x, y + 0.12, z);
    dome.scale.y = 0.65;
    const harmika = put(boxG(0.04, 0.04, 0.04), stone, x, y + 0.175, z);
    const eyeC = document.createElement('canvas');
    eyeC.width = 64; eyeC.height = 64;
    const eg = eyeC.getContext('2d');
    eg.fillStyle = '#f4efe4';
    eg.fillRect(0, 0, 64, 64);
    eg.fillStyle = '#1c3c8a';
    eg.beginPath(); eg.ellipse(20, 28, 8, 6, 0, 0, Math.PI * 2); eg.fill();
    eg.beginPath(); eg.ellipse(44, 28, 8, 6, 0, 0, Math.PI * 2); eg.fill();
    eg.fillStyle = '#111';
    eg.beginPath(); eg.arc(20, 28, 2.5, 0, Math.PI * 2); eg.fill();
    eg.beginPath(); eg.arc(44, 28, 2.5, 0, Math.PI * 2); eg.fill();
    eg.beginPath(); eg.moveTo(32, 34); eg.quadraticCurveTo(36, 46, 32, 52); eg.quadraticCurveTo(28, 46, 32, 34); eg.fill();
    const eyeTex = new THREE.CanvasTexture(eyeC);
    eyeTex.colorSpace = THREE.SRGBColorSpace;
    const eyes = put(new THREE.PlaneGeometry(0.038, 0.038), new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.6 }), x + 0.021, y + 0.175, z);
    eyes.rotation.y = Math.PI / 2;
    eyes.castShadow = false;
    for (let i = 0; i < 9; i++) {
      const r = 0.028 - i * 0.002;
      put(cylG(r, r, 0.012, 10), brass, x, y + 0.21 + i * 0.016, z);
    }
    harmika.castShadow = true;
  })(leftX, 0.98, -0.9);

  (function vajra(x, y, z) {
    return;
    const g = new THREE.Group();
    put(cylG(0.012, 0.018, 0.05, 10), brass, 0, 0, 0, g);
    put(sphG(0.02, 12), brass, 0, 0, 0, g);
    [1, -1].forEach((dir) => {
      put(cylG(0.006, 0.01, 0.055, 6), brass, 0, dir * 0.05, 0, g);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const p = put(cylG(0.004, 0.008, 0.04, 5), brass, Math.cos(a) * 0.016, dir * 0.04, Math.sin(a) * 0.016, g);
        p.rotation.z = Math.cos(a) * -dir * 0.45;
        p.rotation.x = Math.sin(a) * dir * 0.45;
      }
    });
    g.position.set(x, y + 0.08, z);
    g.rotation.x = Math.PI / 2;
    scene.add(g);
  })(leftX, 0.98, -0.45);

  // Hanging lamps. These are the light of the room.
  const lampLights = [];
  function flameCanvas() {
    const frames = [];
    for (let i = 0; i < 5; i++) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 128;
      const g = c.getContext('2d');
      const lean = Math.sin(i * 1.3) * 7;
      function blob(x, y, rx, ry, color) {
        const grd = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
        grd.addColorStop(0, color);
        grd.addColorStop(1, 'rgba(255,50,0,0)');
        g.fillStyle = grd;
        g.beginPath();
        g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }
      blob(32, 104, 16, 20, 'rgba(170,32,0,0.5)');
      blob(32 + lean * 0.25, 80, 11, 26, 'rgba(255,86,10,0.82)');
      blob(32 + lean * 0.65, 52, 6.5, 22, 'rgba(255,156,36,0.88)');
      blob(32 + lean, 32, 3.2, 12, 'rgba(255,236,190,0.96)');
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      frames.push(t);
    }
    return frames;
  }
  const flameMaps = flameCanvas();
  const flames = [];
  function addFlame(x, y, z, s) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flameMaps[0], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sprite.center.set(0.5, 0.08);
    sprite.position.set(x, y, z);
    sprite.scale.set(0.05 * s, 0.14 * s, 1);
    sprite.userData.phase = Math.random() * 6;
    scene.add(sprite);
    flames.push(sprite);
  }

  [-0.85, 0.05, 0.9].forEach((x, i) => {
    const z = -0.05;
    for (let k = 0; k < 5; k++) put(cylG(0.006, 0.006, 0.06, 6), brass, x, CEIL - 0.08 - k * 0.055, z);
    put(cylG(0.06, 0.02, 0.025, 16), brass, x, 2.22, z);
    put(lathe([[0.015, 0], [0.055, 0.01], [0.07, 0.035], [0.035, 0.05]], 16), brass, x, 2.16, z);
    addFlame(x, 2.22, z, 1.15);
    if (tier === 'desktop') {
      const light = new THREE.PointLight(0xffb15a, 2.2, 5.2, 2);
      light.position.set(x, 2.18, z);
      scene.add(light);
      lampLights.push(light);
    }
  });

  // Tall Newar lamp, distinct from the bowl diyas.
  addFlame(1.38, ALTAR + 0.3, -1.42, 0.7);

  const smokeMap = (function () {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 160;
    const g = c.getContext('2d');
    for (let i = 0; i < 6; i++) {
      const ox = 32 + Math.sin(i * 1.8) * 8;
      const oy = 24 + i * 22;
      const grd = g.createRadialGradient(ox, oy, 1, ox, oy, 20);
      grd.addColorStop(0, 'rgba(226,220,210,0.55)');
      grd.addColorStop(0.42, 'rgba(186,180,170,0.18)');
      grd.addColorStop(1, 'rgba(160,154,146,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(ox, oy, 14, 22, 0, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const smokes = [];
  let smokeHeld = false;
  incenseTips.forEach((tip, n) => {
    addFlame(tip.x, tip.y, tip.z, 0.22);
    const puffs = tier === 'phone' ? 2 : 4;
    for (let i = 0; i < puffs; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeMap, transparent: true, depthWrite: false, opacity: reduce ? 0.28 : 0,
        color: 0xd2ccc2, depthTest: true
      }));
      s.center.set(0.5, 0.08);
      s.userData.life = (i / puffs + n * 0.17) % 1;
      s.userData.tip = tip;
      s.userData.phase = n * 1.7 + i * 0.85;
      s.userData.drift = (i % 2 ? 1 : -1) * (0.03 + (i % 3) * 0.014);
      if (reduce) {
        s.position.set(tip.x + s.userData.drift * 0.4, tip.y + 0.28, tip.z);
        s.scale.set(0.06, 0.14, 1);
      }
      scene.add(s);
      smokes.push(s);
    }
  });

  // Light from above. A soft overhead wash, plus the three lamps.
  const hemi = new THREE.HemisphereLight(0x6a5040, 0x1a100c, tier === 'desktop' ? 0.22 : 0.62);
  scene.add(hemi);
  if (tier !== 'desktop') scene.add(new THREE.AmbientLight(0xffd2a8, 0.38));
  const day = new THREE.DirectionalLight(0xffe2c4, tier === 'desktop' ? 0.42 : 0.82);
  day.position.set(0.3, 6.2, -0.2);
  day.target.position.set(0, 0.4, -1.2);
  day.castShadow = tier === 'desktop';
  day.shadow.mapSize.set(1024, 1024);
  day.shadow.camera.left = -4;
  day.shadow.camera.right = 4;
  day.shadow.camera.top = 4;
  day.shadow.camera.bottom = -4;
  day.shadow.camera.near = 0.5;
  day.shadow.camera.far = 12;
  day.shadow.bias = -0.0005;
  day.shadow.normalBias = 0.03;
  scene.add(day);
  scene.add(day.target);
  if (tier === 'desktop') {
    const niche = new THREE.PointLight(0xffc48a, 1.1, 3.4, 2);
    niche.position.set(0, 2.35, -1.15);
    scene.add(niche);
  }

  (function env() {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(
      new THREE.SphereGeometry(6, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x2a1810, side: THREE.BackSide })
    ));
    const p = new THREE.PointLight(0xffaa66, 6, 8);
    p.position.set(0, 3, 0);
    room.add(p);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(room, 0.04).texture;
    pm.dispose();
  })();

  // Seated, already inside, looking up the shrine wall.
  camera.position.set(0, 1.02, 1.18);
  let yaw = 0;
  let pitch = -0.2;
  let fov = 64;
  let journeyRun = null;
  let fx = null;
  let onResizeExtra = null;
  let lingamRoot = null;
  let lingamHover = false;
  let lingamMats = [];
  let lingamYellow = 0;
  let lingamWhite = 0;
  let lingamMeasured = false;
  let lingamDotReady = false;
  const lingamDot = new THREE.Vector3();
  const lingamDotNdc = new THREE.Vector3();
  function setFov(v) {
    fov = Math.max(20, Math.min(64, v));
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  function hideHint() { if (hint) hint.classList.add('gone'); }

  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (!lookLocked && (e.key === '-' || e.key === '_')) setFov(fov + 3);
    if (!lookLocked && (e.key === '=' || e.key === '+')) setFov(fov - 3);
    if (e.key.toLowerCase() === 'b') ring();
    hideHint();
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  let dragging = false, lx = 0, ly = 0;
  let press = null;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const lingamGlow = new THREE.PointLight(0xffd24a, 0, 2.6, 2);
  lingamGlow.visible = false;
  scene.add(lingamGlow);
  const lingamRims = [];
  function addLingamRim(root) {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uGlow: { value: 0.55 },
        uYellow: { value: 0 },
        uWhite: { value: 0 },
        uTime: { value: 0 },
        uHover: { value: 0 }
      },
      vertexShader: [
        'varying vec3 vN;',
        'varying vec3 vW;',
        'varying vec3 vLocal;',
        'void main() {',
        '  vLocal = position;',
        '  vec4 world = modelMatrix * vec4(position, 1.0);',
        '  vW = world.xyz;',
        '  vN = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * world;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform float uYellow;',
        'uniform float uWhite;',
        'uniform float uTime;',
        'varying vec3 vN;',
        'varying vec3 vW;',
        'varying vec3 vLocal;',
        'void main() {',
        '  vec3 viewDir = normalize(cameraPosition - vW);',
        '  float fres = pow(1.0 - abs(dot(normalize(vN), viewDir)), 2.2);',
        '  float ang = atan(vLocal.z, vLocal.x);',
        '  float head = fract(uTime * 0.32) * 6.2831853;',
        '  float delta = atan(sin(ang - head), cos(ang - head));',
        '  float core = exp(-pow(delta / 0.055, 2.0));',
        '  float tail = exp(-pow(max(-delta, 0.0) / 0.42, 2.0)) * smoothstep(0.2, -0.02, delta);',
        '  vec3 yellow = vec3(1.0, 0.74, 0.08) * fres * uYellow * 0.55;',
        '  vec3 white = vec3(1.0, 0.98, 0.94) * fres * uWhite;',
        '  vec3 comet = vec3(1.0, 0.08, 0.03) * tail * 1.6 + vec3(1.0, 0.97, 0.94) * core * 2.4;',
        '  float alpha = fres * (uYellow * 0.32 + uWhite) + fres * (tail * 0.85 + core);',
        '  gl_FragColor = vec4(yellow + white + comet * fres, clamp(alpha, 0.0, 1.0));',
        '}'
      ].join('\n')
    });
    const meshes = [];
    root.traverse((o) => {
      if (o.isMesh && o.geometry) meshes.push(o);
    });
    meshes.forEach((o) => {
      const rim = new THREE.Mesh(o.geometry, mat);
      rim.scale.setScalar(1.045);
      rim.castShadow = false;
      rim.receiveShadow = false;
      rim.renderOrder = 2;
      rim.raycast = function () {};
      o.add(rim);
    });
    lingamRims.push(mat);
  }

  function hitLingam(clientX, clientY) {
    if (!lingamRoot || journeyRun) return false;
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    return raycaster.intersectObject(lingamRoot, true).length > 0;
  }

  const fingers = new Map();
  let pinchDist = 0;
  const lookLocked = tier !== 'desktop';
  const lookX = tier === 'phone' ? 0.016 : tier === 'tablet' ? 0.012 : 0.011;
  const lookY = tier === 'phone' ? 0.011 : tier === 'tablet' ? 0.009 : 0.008;
  function pinchSpan() {
    const pts = Array.from(fingers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
  canvas.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) {
      pinchDist = pinchSpan();
      press = null;
      dragging = false;
      hideHint();
      return;
    }
    const hit = hitLingam(e.clientX, e.clientY);
    press = { x: e.clientX, y: e.clientY, hit: hit, moved: false };
    if (hit && !journeyRun) {
      if (window.shrineAudio && window.shrineAudio.beginJourney) window.shrineAudio.beginJourney();
      startJourney();
    }
    dragging = !lookLocked && !hit;
    lx = e.clientX; ly = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    hideHint();
  });
  canvas.addEventListener('pointermove', (e) => {
    const canHover = tier === 'desktop' && !journeyRun && !dragging && fingers.size < 2;
    if (canHover) lingamHover = hitLingam(e.clientX, e.clientY);
    else if (dragging || journeyRun) lingamHover = false;
    canvas.style.cursor = lingamHover && !journeyRun ? 'pointer' : '';
    if (!fingers.has(e.pointerId)) return;
    if (lookLocked) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) {
      const span = pinchSpan();
      if (pinchDist > 0) setFov(fov + (pinchDist - span) * (tier === 'phone' ? 0.09 : 0.06));
      pinchDist = span;
      return;
    }
    if (press && press.hit && !press.moved) {
      const dist = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (dist > (tier === 'phone' ? 14 : 8)) { press.moved = true; dragging = true; }
    }
    if (!dragging || journeyRun) return;
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    yaw -= dx * lookX;
    pitch = Math.max(-0.9, Math.min(0.55, pitch + dy * lookY));
  });
  function endPointer(e) {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinchDist = 0;
    if (fingers.size > 0) return;
    if (press && press.hit && !press.moved && !journeyRun) {
      if (window.shrineAudio && window.shrineAudio.beginJourney) window.shrineAudio.beginJourney();
      startJourney();
    }
    press = null;
    dragging = false;
  }
  canvas.addEventListener('pointerleave', () => {
    lingamHover = false;
    canvas.style.cursor = '';
  });
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (lookLocked) return;
    setFov(fov + Math.sign(e.deltaY) * 2.4);
    hideHint();
  }, { passive: false });
  const zin = document.getElementById('zin');
  const zout = document.getElementById('zout');
  if (!lookLocked && zin) zin.addEventListener('click', () => { setFov(fov - 4); hideHint(); });
  if (!lookLocked && zout) zout.addEventListener('click', () => { setFov(fov + 4); hideHint(); });
  setTimeout(hideHint, 9000);

  function blocked(x, z) {
    if (Math.abs(x) > SIDE - 0.28) return true;
    if (z < BACK + 0.32 || z > FRONT - 0.32) return true;
    if (Math.abs(x) < 1.72 && z < -0.7 && z > -2.05) return true;
    if (x < -0.85 && x > -1.65 && z < 0.28 && z > -0.42) return true;
    if (x > 0.85 && x < 1.6 && z < 0.42 && z > -0.2) return true;
    if (x < -1.95 && z > -1.2 && z < 0.95) return true;
    if (x > 1.95 && z > -1.2 && z < 0.95) return true;
    if (x < -1.6 && z > 1.15 && z < 1.95) return true;
    if (x < -1.85 && z > 0.9 && z < 1.85) return true;
    if (x > 1.85 && z > 0.9 && z < 1.85) return true;
    if ((x + 0.72) ** 2 + (z - 0.72) ** 2 < 0.12) return true;
    if (x * x + (z - 1.15) ** 2 < 0.14) return true;
    if ((x - 0.85) ** 2 + (z - 0.62) ** 2 < 0.1) return true;
    if (x > 1.65 && z > 1.1 && z < 1.9) return true;
    if (x < -1.75 && z < -1.15 && z > -1.95) return true;
    return false;
  }

  function ring() {
    try {
      if (window.shrineAudio && window.shrineAudio.unlock) window.shrineAudio.unlock();
      const ctx = window.shrineAudio && window.shrineAudio.ctx;
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(740, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 1.4);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 1.7);
    } catch (err) { /* audio is optional */ }
  }

  function placeGLB(path, x, y, z, height, rotY, dress) {
    gltfLoader.load(asset(path), (gltf) => {
      const root = gltf.scene;
      root.rotation.y = rotY || 0;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const s = height / Math.max(size.y, 0.0001);
      root.scale.setScalar(s);
      root.updateMatrixWorld(true);
      const fitted = new THREE.Box3().setFromObject(root);
      const center = new THREE.Vector3();
      fitted.getCenter(center);
      root.position.set(x - center.x, y - fitted.min.y, z - center.z);
      root.traverse((o) => {
        if (!o.isMesh) return;
        const casts = tier === 'desktop' && (path === 'models/lingam.glb' || path === 'models/ganesha.glb');
        o.castShadow = casts;
        o.receiveShadow = false;
      });
      if (dress) dress(root);
      if (path === 'models/lingam.glb') {
        lingamRoot = root;
        addLingamRim(root);
        root.updateMatrixWorld(true);
        let stone = null;
        root.traverse((o) => {
          if (stone || !o.isMesh || !o.geometry) return;
          if (o.material && o.material.type === 'ShaderMaterial') return;
          stone = o;
        });
        if (stone) lingamDot.copy(stone.localToWorld(new THREE.Vector3(0, 0.49, 0.158)));
        lingamDotReady = true;
        lingamMats = [];
        root.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          if (o.material.type === 'ShaderMaterial') return;
          o.layers.enable(1);
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (m.emissive && m.type !== 'ShaderMaterial') lingamMats.push(m);
          });
        });
      }
      scene.add(root);
      root.updateMatrixWorld(true);
      adoptShelfMurti(path, root);
      if (path === 'models/diya.glb') {
        addFlame(x, y + height * 0.7, z, 0.36);
      }
    });
  }
  // Upper side shelves. One sculpture each, none repeated.
  placeGLB('models/guanyin.glb', leftX, 0.98, -0.22, 0.32, Math.PI / 2);
  placeGLB('models/nataraja.glb', rightX, 0.98, -0.92, 0.34, -Math.PI / 2);
  placeGLB('models/bell.glb', rightX, 0.98, -0.55, 0.13, 0.2);
  placeGLB('models/vishnu-garuda.glb', rightX, 0.98, -0.22, 0.30, -Math.PI / 2);

  function stoneDress(root) {
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        m.metalness = 0.02;
        m.metalnessMap = null;
        m.roughness = 0.92;
        m.color.set(0xa89078);
        if (m.normalMap) m.normalScale.set(1.6, 1.6);
      });
    });
  }

  function chowki(x, z, w, d, h) {
    put(boxG(w, 0.045, d), wood, x, h - 0.022, z);
    const legH = h - 0.045;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((s) => {
      put(boxG(0.04, legH, 0.04), wood, x + s[0] * (w * 0.5 - 0.05), legH / 2, z + s[1] * (d * 0.5 - 0.05));
    });
    return h;
  }

  // Real models for the objects whose shape matters. Pots and bowls stay simple.
  // The lingam is MiniPoly, CC BY. Everything else here is CC0.
  placeGLB('models/lingam.glb', 0, ALTAR, -1.5, 0.52, 0);
  placeGLB('models/ganesha.glb', -1.05, ALTAR, -1.22, 0.46, 0);
  placeGLB('models/trishul.glb', -1.38, ALTAR, -1.5, 0.58, 0);
  placeGLB('models/stupa.glb', leftX, 0.98, -0.85, 0.34, 0.4, stoneDress);
  // Smaller figures on the forward shelves. A different murti on every board.
  placeGLB('models/diya.glb', leftFront, 0.78, 1.02, 0.07, 0.2);
  placeGLB('models/durga.glb', leftFront, 0.78, 1.28, 0.26, Math.PI / 2);
  placeGLB('models/trishul.glb', leftFront, 0.78, 1.52, 0.28, 0.5);
  placeGLB('models/bell.glb', leftFront, 0.78, 1.7, 0.11, 0.9);
  placeGLB('models/diya.glb', rightFront, 0.78, 1.02, 0.07, -0.4);
  placeGLB('models/saraswati.glb', rightFront, 0.78, 1.22, 0.22, -Math.PI / 2);
  placeGLB('models/avalokiteshvara.glb', rightFront, 0.78, 1.55, 0.28, -Math.PI / 2);
  placeGLB('models/bell.glb', rightFront, 0.78, 1.74, 0.11, 1.2);
  // The low boards under the portraits.
  placeGLB('models/hanuman.glb', leftLow, 0.46, 0.4, 0.22, Math.PI / 2);
  placeGLB('models/bell.glb', leftLow, 0.46, 0.66, 0.11, 0.4);
  placeGLB('models/diya.glb', leftLow, 0.46, 0.78, 0.06, 0.2);
  placeGLB('models/lakshmi.glb', rightLow, 0.46, 0.32, 0.20, -Math.PI / 2);
  placeGLB('models/krishna.glb', rightLow, 0.46, 0.70, 0.22, -Math.PI / 2);
  // The stretch between the front shelf and the upper shelf.
  placeGLB('models/green-tara.glb', leftMid, 0.7, -0.05, 0.20, Math.PI / 2);
  placeGLB('models/diya.glb', leftMid, 0.7, 0.18, 0.06, 0.3);
  placeGLB('models/bell.glb', rightMid, 0.7, -0.04, 0.12, 0.5);
  placeGLB('models/uma.glb', rightMid, 0.7, 0.18, 0.20, -Math.PI / 2);
  [-0.62, -0.32, -0.02, 0.28, 0.58].forEach((x, i) => {
    placeGLB('models/diya.glb', x, ALTAR, -1.0, 0.075, i % 2 ? 0.4 : -0.2);
  });

  // Low tables on the rug, off the center, so the floor in front of the lingam stays clear.
  const leftTable = chowki(-1.22, -0.05, 0.58, 0.4, 0.34);
  placeGLB('models/diya.glb', -1.34, leftTable, -0.08, 0.07, 0.6);
  pot([[0.02, 0], [0.045, 0.02], [0.04, 0.07], [0.028, 0.1]], brass, -1.1, leftTable, 0.02);

  const rightTable = chowki(1.18, 0.12, 0.52, 0.38, 0.3);
  placeGLB('models/bell.glb', 1.28, rightTable, 0.08, 0.14, 0.3);
  placeGLB('models/diya.glb', 1.06, rightTable, 0.16, 0.065, -0.4);

  // Plants stay off the aisle. Floor plants are the tall kind. Tables get the small ones.
  // Poly Haven, CC0.
  function planter(x, y, z, radius) {
    const h = radius * 1.2;
    pot([[radius * 0.58, 0], [radius, h * 0.12], [radius * 0.92, h * 0.68], [radius * 0.6, h]], clay, x, y, z);
    return y + h * 0.7;
  }
  function placePlant(path, x, y, z, maxHeight, maxSpan, rotY) {
    gltfLoader.load(asset(path), (gltf) => {
      const root = gltf.scene;
      root.children.slice().forEach((ch) => {
        if (Math.hypot(ch.position.x, ch.position.z) > 0.35) root.remove(ch);
      });
      root.rotation.y = rotY || 0;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const span = Math.max(size.x, size.z, 0.0001);
      const s = Math.min(maxHeight / Math.max(size.y, 0.0001), maxSpan / span);
      root.scale.setScalar(s);
      root.updateMatrixWorld(true);
      const fitted = new THREE.Box3().setFromObject(root);
      const center = new THREE.Vector3();
      fitted.getCenter(center);
      root.position.set(x - center.x, y - fitted.min.y, z - center.z);
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false;
        o.receiveShadow = false;
      });
      scene.add(root);
    });
  }
  const leafy = 'models/plants/potted_plant_02/potted_plant_02_1k.gltf';
  const succulent = 'models/plants/potted_plant_04/potted_plant_04_1k.gltf';
  const calathea = 'models/plants/calathea_orbifolia_01/calathea_orbifolia_01_1k.gltf';
  const anthurium = 'models/plants/anthurium_botany_01/anthurium_botany_01_1k.gltf';
  const pachira = 'models/plants/pachira_aquatica_01/pachira_aquatica_01_1k.gltf';
  // Tall floor plants, one species to a corner, clear of the altar and the aisle.
  placePlant(leafy, -2.05, 0.02, 1.55, 1.15, 0.66, 0.5);
  placePlant(pachira, 2.06, planter(2.06, 0.02, 1.48, 0.2), 1.48, 1.08, 0.6, -0.6);
  placePlant(anthurium, -2.12, planter(-2.12, 0.02, -1.55, 0.16), -1.55, 0.72, 0.55, 0.8);
  // Small on the left table, medium on the right.
  placePlant(succulent, -1.2, leftTable, -0.1, 0.15, 0.11, 0.4);
  placePlant(calathea, 1.14, planter(1.14, rightTable, -0.02, 0.08), -0.02, 0.28, 0.18, 1.1);



  // The player sits on the rug. No open harmonium model turned up, so this is the seat and the tabla.
  const seatCloth = new THREE.MeshStandardMaterial({
    color: 0x7a2432, normalMap: fabN, roughnessMap: fabR, roughness: 0.9, metalness: 0
  });
  const seatIndigo = new THREE.MeshStandardMaterial({
    color: 0x24345c, normalMap: fabN, roughnessMap: fabR, roughness: 0.9, metalness: 0
  });
  function cushion(x, z, rw, rd, mat, rot) {
    const m = put(new THREE.SphereGeometry(0.5, 20, 14), mat, x, 0.055, z);
    m.scale.set(rw, 0.1, rd);
    m.rotation.y = rot || 0;
  }
  cushion(-0.72, 0.72, 0.42, 0.42, seatCloth, 0.2);
  cushion(0.15, 1.15, 0.46, 0.46, seatIndigo, 0.4);
  cushion(0.85, 0.62, 0.4, 0.4, seatCloth, -0.3);
  cushion(-1.05, 1.25, 0.36, 0.36, seatIndigo, 0.6);
  cushion(1.05, 1.22, 0.38, 0.38, seatCloth, 0.1);
  placeGLB('models/tabla.glb', -0.72, 0.02, 0.38, 0.22, 0.5);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const maxDpr = tier === 'phone' ? 1 : tier === 'tablet' ? 1.1 : 1.35;
    const maxEdge = tier === 'phone' ? 780 : tier === 'tablet' ? 1080 : 1440;
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (Math.max(w, h) * dpr > maxEdge) dpr = maxEdge / Math.max(w, h);
    renderer.setPixelRatio(Math.max(1, dpr));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (onResizeExtra) onResizeExtra();
  }
  window.addEventListener('resize', resize);
  resize();

  // Journey. Modules in ./effects are adopted when they export createEffect; otherwise the inline pass runs.
  const GLASS1_END = 3.7;
  const KALEIDO_START = 1.75;
  const EDGES_START = 5.7;
  const FIRE_END = 10.7;
  const LIGHT_END = 15.7;
  const WATER_END = 20.7;
  const WIND_END = 25.7;
  const HOLE_END = 32.7;
  const SUN_OUT = 3.1;
  const HOLE_VISUAL_END = HOLE_END + SUN_OUT;
  // Glass return overlaps the last 1.3s of the sun, then the pieces come home.
  const GLASS_FALL = 3.4;
  const RETURN_LEAD = 1.3;
  const RETURN_SPAN = 3.5;
  const RETURN_IN = 0.5;
  const RETURN_OUT = 0.55;
  const RETURN_START = HOLE_END - RETURN_LEAD;
  const GLASS2_END = RETURN_START + RETURN_SPAN + RETURN_OUT;
  const FADE_END = GLASS2_END + 1.6;
  const RT_OPT = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  };
  let sceneRT = null;
  let savedRT = null;
  let rtA = null;
  let rtB = null;

  const VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  function makeFullscreen(fragment) {
    const uniforms = {
      tDiffuse: { value: null },
      tLive: { value: null },
      time: { value: 0 },
      amount: { value: 1 },
      strength: { value: 1 },
      aspect: { value: 1 },
      mode: { value: 0 },
      resolution: { value: new THREE.Vector2(1, 1) }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const passScene = new THREE.Scene();
    passScene.add(quad);
    const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return {
      uniforms: uniforms,
      draw: function (output) {
        renderer.setRenderTarget(output || null);
        renderer.render(passScene, passCam);
      }
    };
  }

  const COPY_FRAG = [
    'uniform sampler2D tDiffuse;',
    'varying vec2 vUv;',
    'void main() {',
    '  gl_FragColor = texture2D(tDiffuse, vUv);',
    '}'
  ].join('\n');

  const PRESENT_FRAG = [
    'uniform sampler2D tDiffuse;',
    'varying vec2 vUv;',
    'void main() {',
    '  gl_FragColor = texture2D(tDiffuse, vUv);',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');

  const GLASS_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tLive;',
    'uniform float time;',
    'uniform float strength;',
    'uniform float aspect;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 live = texture2D(tLive, vUv).rgb;',
    '  vec2 c = vUv - 0.5;',
    '  c.x *= aspect;',
    '  float r = length(c);',
    '  float ang = atan(c.y, c.x);',
    '  float rJ = r + sin(ang * 6.0) * 0.012;',
    '  float spokes = 15.0;',
    '  float ringW = 0.16;',
    '  float segF = (ang + 3.14159265) / 6.2831853 * spokes;',
    '  float seg = floor(segF);',
    '  float segU = fract(segF);',
    '  float ring = floor(max(rJ, 0.0) / ringW);',
    '  float ringU = fract(rJ / ringW);',
    '  float spokeDist = min(segU, 1.0 - segU) * (6.2831853 / spokes) * max(r, 0.02);',
    '  float ringDist = min(ringU, 1.0 - ringU) * ringW;',
    '  float edge = min(spokeDist, ringDist);',
    '  float crackReach = clamp(time / 0.72, 0.0, 1.0) * 1.55;',
    '  float ringReach = clamp((time - 0.26) / 0.7, 0.0, 1.0) * 1.45;',
    '  float radialOn = step(r, crackReach) * (1.0 - smoothstep(0.0, 0.0022, spokeDist));',
    '  float ringOn = step(r, ringReach) * (1.0 - smoothstep(0.0, 0.0018, ringDist));',
    '  float web = max(radialOn, ringOn);',
    '  float release = smoothstep(1.45, 1.72, time);',
    '  float rnd = fract(sin(seg * 12.9898 + ring * 78.233) * 43758.5453);',
    '  float age = max(time - 1.52 - ring * 0.045, 0.0);',
    '  float fall = (0.5 * age * age + 0.05 * age) * release;',
    '  float spin = (rnd - 0.5) * 2.6 * age * release;',
    '  float outward = age * (0.025 + rnd * 0.06) * release;',
    '  float baseAng = (seg + 0.5) / spokes * 6.2831853 - 3.14159265;',
    '  float cr = (ring + 0.5) * ringW;',
    '  vec2 center = vec2(cos(baseAng), sin(baseAng)) * cr;',
    '  vec2 disp = vec2(cos(baseAng), sin(baseAng)) * outward + vec2(0.0, -fall);',
    '  vec2 relNow = c - (center + disp);',
    '  float ics = cos(spin);',
    '  float isn = sin(spin);',
    '  vec2 relRest = vec2(ics * relNow.x + isn * relNow.y, -isn * relNow.x + ics * relNow.y);',
    '  vec2 rest = center + relRest;',
    '  float restR = length(rest);',
    '  float restAng = atan(rest.y, rest.x);',
    '  float restSegF = (restAng + 3.14159265) / 6.2831853 * spokes;',
    '  float restRing = floor(max(restR, 0.0) / ringW);',
    '  float same = step(abs(floor(restSegF) - seg), 0.5) * step(abs(restRing - ring), 0.5);',
    '  float restSegU = fract(restSegF);',
    '  float restRingU = fract(restR / ringW);',
    '  float restSpoke = min(restSegU, 1.0 - restSegU) * (6.2831853 / spokes) * max(restR, 0.02);',
    '  float restRingD = min(restRingU, 1.0 - restRingU) * ringW;',
    '  float restEdge = min(restSpoke, restRingD);',
    '  float gone = smoothstep(0.55, 1.05, fall);',
    '  float body = same * (1.0 - smoothstep(0.0, 0.02, restEdge)) * (1.0 - gone) * release;',
    '  vec2 bend = disp * 0.08;',
    '  vec2 ruv = vUv + vec2(bend.x / max(aspect, 0.001), bend.y);',
    '  vec3 through = texture2D(tLive, clamp(ruv, 0.001, 0.999)).rgb;',
    '  vec3 glass = mix(live, through, 0.28);',
    '  float rim = same * (1.0 - smoothstep(0.0, 0.0032, restEdge)) * release * (1.0 - gone);',
    '  glass += vec3(0.86, 0.95, 1.0) * (rim * 0.28 + body * 0.04);',
    '  vec3 cracked = live + vec3(0.92, 0.98, 1.0) * web * 0.35 * (1.0 - release);',
    '  vec3 glassCol = mix(cracked, mix(live, glass, clamp(body, 0.0, 1.0)), release);',
    '  gl_FragColor = vec4(mix(live, glassCol, clamp(strength, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');

  const GLITCH_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float time;',
    'uniform float amount;',
    'varying vec2 vUv;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main() {',
    '  vec3 clean = texture2D(tDiffuse, vUv).rgb;',
    '  float kind = mod(floor(time * 1.7), 3.0);',
    '  vec2 sampleUv = vUv;',
    '  float split = 0.0;',
    '  if (kind < 0.5) {',
    '    float y = fract(time * 0.41);',
    '    float h = 0.012 + hash(vec2(floor(time * 5.0), 2.0)) * 0.028;',
    '    if (abs(vUv.y - y) < h) sampleUv.x += (hash(vec2(y, 4.0)) - 0.5) * 0.14;',
    '  } else if (kind < 1.5) {',
    '    split = 0.004 + 0.012 * amount;',
    '  } else {',
    '    vec2 cell = floor(vUv * vec2(16.0, 10.0));',
    '    if (hash(cell + floor(time * 6.0)) > 0.8) {',
    '      sampleUv += (vec2(hash(cell + 1.7), hash(cell + 8.2)) - 0.5) * 0.2;',
    '    }',
    '  }',
    '  float r = texture2D(tDiffuse, sampleUv + vec2(split, 0.0)).r;',
    '  float g = texture2D(tDiffuse, sampleUv).g;',
    '  float b = texture2D(tDiffuse, sampleUv - vec2(split, 0.0)).b;',
    '  vec3 col = vec3(r, g, b);',
    '  if (kind > 1.5) {',
    '    vec2 cell = floor(vUv * vec2(16.0, 10.0));',
    '    if (hash(cell + floor(time * 6.0)) > 0.86) col = floor(col * 5.0) / 5.0;',
    '  }',
    '  gl_FragColor = vec4(mix(clean, col, clamp(amount, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');

  const GLYPH_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float time;',
    'uniform float amount;',
    'varying vec2 vUv;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'void main() {',
    '  vec3 base = texture2D(tDiffuse, vUv).rgb;',
    '  float cols = 22.0;',
    '  float column = floor(vUv.x * cols);',
    '  float thresh = mix(0.98, 0.42, clamp(amount, 0.0, 1.0));',
    '  for (int i = 0; i < 4; i++) {',
    '    float fi = float(i);',
    '    float h = hash(vec2(column, fi * 13.7));',
    '    float show = step(thresh, h);',
    '    float gy = fract(h * 5.0 - time * (0.1 + h * 0.16));',
    '    float gx = (column + 0.18 + h * 0.64) / cols;',
    '    float dx = abs(vUv.x - gx);',
    '    float dy = abs(vUv.y - gy);',
    '    float stem = step(dx, 0.0032) * step(dy, 0.02);',
    '    float arm = step(abs(dy - 0.005), 0.002) * step(dx, 0.009);',
    '    float mark = step(length(vec2(dx * 2.4, dy - 0.012)), 0.0035);',
    '    float on = max(stem, max(arm, mark)) * show;',
    '    if (on > 0.5) {',
    '      vec2 src = vec2(clamp(gx, 0.05, 0.95), clamp(0.28 + hash(vec2(column, fi + 2.0)) * 0.58, 0.12, 0.92));',
    '      vec3 ink = texture2D(tDiffuse, src).rgb + vec3(0.1);',
    '      base = mix(base, ink, 0.92);',
    '    }',
    '  }',
    '  gl_FragColor = vec4(base, 1.0);',
    '}'
  ].join('\n');

  const EDGE_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float time;',
    'uniform float amount;',
    'uniform float mode;',
    'varying vec2 vUv;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(41.1, 289.3))) * 43758.5453); }',
    'void main() {',
    '  vec2 uv = vUv;',
    '  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));',
    '  float band = 1.0 - smoothstep(0.0, 0.16, edge);',
    '  vec3 base = texture2D(tDiffuse, uv).rgb;',
    '  vec3 fx = base;',
    '  if (mode < 0.5) {',
    '    float n = hash(vec2(floor(uv.x * 48.0 + uv.y * 10.0), floor(time * 14.0)));',
    '    float flame = band * (0.35 + 0.65 * n) * (0.55 + 0.45 * sin(uv.x * 28.0 + time * 7.0));',
    '    vec3 fire = mix(vec3(0.5, 0.06, 0.0), vec3(1.0, 0.74, 0.28), pow(band, 0.6));',
    '    fx = mix(base, fire, clamp(flame * 1.35, 0.0, 1.0));',
    '  } else if (mode < 1.5) {',
    '    float jag = floor(uv.y * 34.0 + sin(uv.x * 16.0 + time * 18.0) * 3.0);',
    '    float bolt = step(0.74, hash(vec2(jag, floor(time * 10.0))));',
    '    float flash = step(0.42, hash(vec2(floor(time * 7.0), 2.0)));',
    '    fx = base + vec3(0.72, 0.88, 1.0) * bolt * flash * band * 1.7;',
    '  } else if (mode < 2.5) {',
    '    float wave = sin(uv.x * 34.0 + time * 3.1) * 0.014 * band;',
    '    wave += sin(uv.y * 26.0 - time * 2.2) * 0.01 * band;',
    '    vec3 water = texture2D(tDiffuse, clamp(uv + vec2(wave, wave * 0.45), 0.001, 0.999)).rgb;',
    '    water = mix(water, vec3(0.12, 0.42, 0.58), band * 0.5);',
    '    fx = mix(base, water, band);',
    '  } else {',
    '    float streak = hash(vec2(floor(uv.y * 46.0), floor(time * 7.0)));',
    '    vec2 wuv = uv + vec2(band * (0.02 + streak * 0.06), 0.0);',
    '    vec3 wind = texture2D(tDiffuse, clamp(wuv, 0.001, 0.999)).rgb;',
    '    wind = mix(wind, vec3(0.84, 0.86, 0.82), band * streak * 0.6);',
    '    fx = mix(base, wind, band * 0.92);',
    '  }',
    '  gl_FragColor = vec4(mix(base, fx, clamp(amount, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');

  const HOLE_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float time;',
    'uniform float amount;',
    'uniform float aspect;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 clean = texture2D(tDiffuse, vUv).rgb;',
    '  vec2 c = vUv - 0.5;',
    '  c.x *= aspect;',
    '  float r = length(c);',
    '  float ang = atan(c.y, c.x);',
    '  float radius = 0.02 + clamp(time / 7.0, 0.0, 1.0) * 1.35;',
    '  float pull = smoothstep(radius + 0.3, radius, r) * 0.07;',
    '  vec2 dir = r > 0.0001 ? c / r : vec2(0.0);',
    '  vec2 bent = c + dir * pull;',
    '  vec2 uv = vec2(bent.x / max(aspect, 0.001), bent.y) + 0.5;',
    '  vec3 sceneCol = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;',
    '  float outside = smoothstep(radius - 0.008, radius + 0.02, r);',
    '  float ring = smoothstep(0.028, 0.0, abs(r - radius));',
    '  float spike = pow(max(sin(ang * 7.0 + time * 2.3), 0.0), 14.0);',
    '  float flare = spike * smoothstep(0.14, 0.0, abs(r - radius));',
    '  vec3 col = sceneCol * outside;',
    '  col += vec3(1.0, 0.58, 0.18) * ring * 1.2;',
    '  col += vec3(1.0, 0.82, 0.45) * flare * 1.5;',
    '  gl_FragColor = vec4(mix(clean, col, clamp(amount, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');

  const KALEIDO_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float time;',
    'uniform float amount;',
    'uniform float aspect;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 clean = texture2D(tDiffuse, vUv).rgb;',
    '  vec2 c = vUv - 0.5;',
    '  c.x *= aspect;',
    '  float r0 = length(c);',
    '  float ang0 = atan(c.y, c.x);',
    '  float ease = smoothstep(0.2, 2.8, time);',
    '  float breathe = mix(1.0, 0.55 + 0.45 * sin(time * 0.7), ease);',
    '  float twist = sin(time * 0.42) * 1.85 * ease;',
    '  float ang = ang0 + time * 0.22 * ease + twist * r0;',
    '  ang += sin(r0 * 10.0 - time * 2.1) * 0.22 * smoothstep(0.03, 0.22, r0) * ease;',
    '  float r = pow(max(r0, 0.0001), mix(1.0, 0.72, ease)) * breathe;',
    '  r += sin(ang0 * 5.0 + time * 1.15) * 0.14 * r0 * ease;',
    '  r *= 1.0 + 0.65 * r0 * sin(time * 0.58) * ease;',
    '  float seg = 6.2831853 / 5.0;',
    '  float a = mod(ang, seg);',
    '  float folded = a;',
    '  if (folded > seg * 0.5) folded = seg - folded;',
    '  float seamD = min(folded, seg * 0.5 - folded);',
    '  float seam = smoothstep(0.0, 0.0035, seamD);',
    '  vec2 q = vec2(cos(folded), sin(folded)) * r;',
    '  q.x /= max(aspect, 0.001);',
    '  vec2 uv = mix(vUv, clamp(q + 0.5, 0.001, 0.999), ease);',
    '  float shift = (1.0 - seam) * 0.002 * ease;',
    '  vec3 col;',
    '  col.r = texture2D(tDiffuse, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;',
    '  col.g = texture2D(tDiffuse, uv).g;',
    '  col.b = texture2D(tDiffuse, clamp(uv - vec2(shift, shift * 0.4), 0.001, 0.999)).b;',
    '  col *= mix(1.0, mix(0.94, 1.0, seam), ease);',
    '  float panels = 5.0;',
    '  float id = floor(clamp(vUv.x, 0.0, 0.999) * panels);',
    '  float local = fract(vUv.x * panels);',
    '  float fromLeft = 1.0 - mod(id, 2.0);',
    '  float intro = smoothstep(0.05, 1.25, time);',
    '  float slide = clamp((intro * 1.4 - id * 0.06) / 0.85, 0.0, 1.0);',
    '  float visL = smoothstep(slide + 0.05, slide - 0.03, local);',
    '  float visR = smoothstep((1.0 - slide) - 0.05, (1.0 - slide) + 0.03, local);',
    '  float vis = mix(visR, visL, fromLeft);',
    '  float lead = mix(abs(local - (1.0 - slide)), abs(local - slide), fromLeft);',
    '  float edgeLit = (1.0 - smoothstep(0.0, 0.02, lead)) * (1.0 - smoothstep(0.88, 1.0, slide)) * (1.0 - ease * 0.65);',
    '  vec3 shown = mix(clean, col, vis);',
    '  shown += vec3(0.95, 0.98, 1.0) * edgeLit * 0.35;',
    '  gl_FragColor = vec4(mix(clean, shown, clamp(amount, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');

  const CURVE_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform float amount;',
    'uniform float aspect;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 p = vUv - 0.5;',
    '  p.x *= aspect;',
    '  float r2 = dot(p, p);',
    '  float k1 = amount * 1.15;',
    '  float k2 = amount * 0.85;',
    '  float denom = 1.0 + k1 * r2 + k2 * r2 * r2;',
    '  vec2 src = p / max(denom, 0.001);',
    '  src.x /= max(aspect, 0.001);',
    '  vec2 uv = clamp(src + 0.5, 0.001, 0.999);',
    '  gl_FragColor = vec4(texture2D(tDiffuse, uv).rgb, 1.0);',
    '}'
  ].join('\n');

  const presentPass = makeFullscreen(PRESENT_FRAG);
  const copyPass = makeFullscreen(COPY_FRAG);
  const RETURN_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tSaved;',
    'uniform float fade;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 fx = texture2D(tDiffuse, vUv).rgb;',
    '  vec3 saved = texture2D(tSaved, vUv).rgb;',
    '  gl_FragColor = vec4(mix(fx, saved, clamp(fade, 0.0, 1.0)), 1.0);',
    '  #include <encodings_fragment>',
    '}'
  ].join('\n');
  const returnUniforms = {
    tDiffuse: { value: null },
    tSaved: { value: null },
    fade: { value: 0 }
  };
  const returnMat = new THREE.ShaderMaterial({
    uniforms: returnUniforms,
    vertexShader: VERT,
    fragmentShader: RETURN_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  });
  const returnScene = new THREE.Scene();
  const returnQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), returnMat);
  returnQuad.frustumCulled = false;
  returnScene.add(returnQuad);
  const returnCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const lingamBox = new THREE.Box3();
  const lingamCenter = new THREE.Vector3();
  const lingamLabelPos = new THREE.Vector3();

  function createGlassInline() {
    const pass = makeFullscreen(GLASS_FRAG);
    const copy = makeFullscreen(COPY_FRAG);
    let capture = null;
    let capW = 0;
    let capH = 0;
    let lastTime = 99;
    function ensureCap(w, h) {
      w = Math.max(2, w | 0);
      h = Math.max(2, h | 0);
      if (capture && capW === w && capH === h) return;
      if (capture) capture.dispose();
      capture = new THREE.WebGLRenderTarget(w, h, RT_OPT);
      capW = w;
      capH = h;
      lastTime = 99;
    }
    return {
      setSize: function (w, h) {
        ensureCap(w, h);
        pass.uniforms.resolution.value.set(w, h);
        pass.uniforms.aspect.value = w / Math.max(h, 1);
      },
      render: function (input, output, state) {
        const w = (output && output.width) || 2;
        const h = (output && output.height) || 2;
        ensureCap(w, h);
        pass.uniforms.aspect.value = w / Math.max(h, 1);
        let play = state.time || 0;
        if (state.reverse === true) {
          play = (typeof state.forwardTime === 'number')
            ? state.forwardTime
            : Math.max(0, GLASS_FALL - play);
        }
        if (play + 0.03 < lastTime) {
          copy.uniforms.tDiffuse.value = input;
          copy.draw(capture);
        }
        lastTime = play;
        pass.uniforms.tDiffuse.value = capture.texture;
        pass.uniforms.tLive.value = input;
        pass.uniforms.time.value = play;
        pass.uniforms.strength.value = state.strength == null ? 1 : state.strength;
        pass.draw(output);
      },
      dispose: function () { if (capture) capture.dispose(); }
    };
  }

  function createGlitchInline() {
    const pass = makeFullscreen(GLITCH_FRAG);
    return {
      setSize: function () {},
      render: function (input, output, state) {
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.time.value = state.time || 0;
        pass.uniforms.amount.value = state.amount || 0;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function createGlyphsInline() {
    const pass = makeFullscreen(GLYPH_FRAG);
    return {
      setSize: function () {},
      render: function (input, output, state) {
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.time.value = state.time || 0;
        pass.uniforms.amount.value = state.amount || 0;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function createEdgesInline() {
    const pass = makeFullscreen(EDGE_FRAG);
    const modes = { fire: 0, lightning: 1, water: 2, wind: 3 };
    return {
      setSize: function () {},
      render: function (input, output, state) {
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.time.value = state.time || 0;
        pass.uniforms.amount.value = state.amount == null ? 1 : state.amount;
        pass.uniforms.mode.value = modes[state.mode] || 0;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function createBlackholeInline() {
    const pass = makeFullscreen(HOLE_FRAG);
    return {
      setSize: function (w, h) {
        pass.uniforms.aspect.value = w / Math.max(h, 1);
      },
      render: function (input, output, state) {
        const w = (output && output.width) || 2;
        const h = (output && output.height) || 2;
        pass.uniforms.aspect.value = w / Math.max(h, 1);
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.time.value = state.time || 0;
        pass.uniforms.amount.value = state.amount == null ? 1 : state.amount;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function createKaleidoInline() {
    const pass = makeFullscreen(KALEIDO_FRAG);
    return {
      setSize: function (w, h) {
        pass.uniforms.aspect.value = w / Math.max(h, 1);
      },
      render: function (input, output, state) {
        const w = (output && output.width) || 2;
        const h = (output && output.height) || 2;
        pass.uniforms.aspect.value = w / Math.max(h, 1);
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.time.value = state.time || 0;
        pass.uniforms.amount.value = state.amount == null ? 1 : state.amount;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function createCurveInline() {
    const pass = makeFullscreen(CURVE_FRAG);
    return {
      setSize: function (w, h) {
        pass.uniforms.aspect.value = w / Math.max(h, 1);
      },
      render: function (input, output, state) {
        const w = (output && output.width) || 2;
        const h = (output && output.height) || 2;
        pass.uniforms.aspect.value = w / Math.max(h, 1);
        pass.uniforms.tDiffuse.value = input;
        pass.uniforms.amount.value = state.amount || 0;
        pass.draw(output);
      },
      dispose: function () {}
    };
  }

  function guardEffect(name, primary, inlineFx) {
    let useInline = false;
    return {
      setSize: function (w, h) {
        const cur = useInline ? inlineFx : primary;
        try { if (cur.setSize) cur.setSize(w, h); }
        catch (err) {
          useInline = true;
          if (inlineFx.setSize) inlineFx.setSize(w, h);
        }
      },
      render: function (input, output, state) {
        const cur = useInline ? inlineFx : primary;
        try { cur.render(input, output, state); }
        catch (err) {
          if (!useInline) console.warn(name + ' failed, using inline', err);
          useInline = true;
          inlineFx.render(input, output, state);
        }
      },
      dispose: function () {
        try { primary.dispose && primary.dispose(); } catch (err) {}
        try { inlineFx.dispose && inlineFx.dispose(); } catch (err) {}
      }
    };
  }

  function drawingSize() {
    const v = new THREE.Vector2();
    renderer.getDrawingBufferSize(v);
    const cap = tier === 'phone' ? 560 : tier === 'tablet' ? 800 : 1280;
    const long = Math.max(v.x, v.y);
    if (long > cap) {
      const s = cap / long;
      v.x *= s;
      v.y *= s;
    }
    v.x = Math.max(2, Math.round(v.x));
    v.y = Math.max(2, Math.round(v.y));
    return v;
  }

  function makeRT(w, h) {
    return new THREE.WebGLRenderTarget(w, h, RT_OPT);
  }

  function ensureTargets() {
    const size = drawingSize();
    if (sceneRT && sceneRT.width === size.x && sceneRT.height === size.y) return size;
    if (sceneRT) sceneRT.dispose();
    if (savedRT) savedRT.dispose();
    if (rtA) rtA.dispose();
    if (rtB) rtB.dispose();
    sceneRT = makeRT(size.x, size.y);
    savedRT = makeRT(size.x, size.y);
    rtA = makeRT(size.x, size.y);
    rtB = makeRT(size.x, size.y);
    if (journeyRun) journeyRun.needSave = true;
    Object.keys(fx).forEach(function (k) {
      if (fx[k] && fx[k].setSize) fx[k].setSize(size.x, size.y);
    });
    return size;
  }

  const APPROACH_GLIDE = 2.6;
  const APPROACH_SETTLE = 0.95;
  const RETURN_EASE = 1.5;
  const SEAT_Y = 1.02;
  const SEAT_Z = 1.18;
  const SEAT_FOV = 42;
  const OPEN_FOV = 64;
  const SEAT_PITCH = -0.2;
  const OVER_Z = 1.34;
  const OVER_FOV = 46.5;

  let poseAnim = null;
  let settleAnim = null;
  let curveAmount = 0;

  function smooth01(k) {
    const x = k < 0 ? 0 : k > 1 ? 1 : k;
    return x * x * (3 - 2 * k);
  }

  function shortestTurn(from, to) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function applyPose(x, y, z, yawV, pitchV, fovV) {
    camera.position.set(x, y, z);
    yaw = yawV;
    pitch = pitchV;
    fov = fovV;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.rotation.set(pitch, yaw, 0);
  }

  function holdSeat() {
    applyPose(0, SEAT_Y, SEAT_Z, 0, SEAT_PITCH, SEAT_FOV);
  }

  function holdOpen() {
    applyPose(0, SEAT_Y, SEAT_Z, 0, SEAT_PITCH, OPEN_FOV);
  }

  function beginApproach() {
    settleAnim = null;
    curveAmount = 0;
    poseAnim = {
      t: 0,
      from: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: yaw,
        pitch: pitch,
        fov: fov
      }
    };
  }

  function stepApproach(dt) {
    if (!poseAnim) return false;
    poseAnim.t += dt;
    const a = poseAnim.from;
    const t = poseAnim.t;
    if (t < APPROACH_GLIDE) {
      const u = t / APPROACH_GLIDE;
      const s = smooth01(u);
      applyPose(
        a.x + (0 - a.x) * s,
        a.y + (SEAT_Y - a.y) * s,
        a.z + (OVER_Z - a.z) * s,
        a.yaw + shortestTurn(a.yaw, 0) * s,
        a.pitch + (SEAT_PITCH - a.pitch) * s,
        a.fov + (OVER_FOV - a.fov) * s
      );
      curveAmount = smooth01((u - 0.45) / 0.55);
    } else {
      const s = smooth01((t - APPROACH_GLIDE) / APPROACH_SETTLE);
      applyPose(
        0,
        SEAT_Y,
        OVER_Z + (SEAT_Z - OVER_Z) * s,
        0,
        SEAT_PITCH,
        OVER_FOV + (SEAT_FOV - OVER_FOV) * s
      );
      curveAmount = 1 - s;
    }
    if (t >= APPROACH_GLIDE + APPROACH_SETTLE) {
      holdSeat();
      curveAmount = 0;
      poseAnim = null;
      return false;
    }
    return true;
  }

  function beginReturnEase() {
    settleAnim = {
      t: 0,
      from: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
        yaw: yaw,
        pitch: pitch,
        fov: fov,
        curve: curveAmount
      }
    };
  }

  function stepReturnEase(dt) {
    if (!settleAnim) return;
    settleAnim.t += dt;
    const s = smooth01(settleAnim.t / RETURN_EASE);
    const a = settleAnim.from;
    applyPose(
      a.x + (0 - a.x) * s,
      a.y + (SEAT_Y - a.y) * s,
      a.z + (SEAT_Z - a.z) * s,
      a.yaw + shortestTurn(a.yaw, 0) * s,
      a.pitch + (SEAT_PITCH - a.pitch) * s,
      a.fov + (OPEN_FOV - a.fov) * s
    );
    curveAmount = a.curve * (1 - s);
    if (settleAnim.t >= RETURN_EASE) {
      holdOpen();
      curveAmount = 0;
      settleAnim = null;
    }
  }

  function resetPose() {
    poseAnim = null;
    settleAnim = null;
    curveAmount = 0;
    holdSeat();
  }

  function applyDolly(dollyT, dur) {
    const period = 16;
    dur = Math.max(0.001, dur || (HOLE_END - KALEIDO_START));
    const k = (1 - Math.cos((dollyT / period) * Math.PI * 2)) / 2;
    const z = 1.18 + (-0.40 - 1.18) * k;
    const swayT = Math.min(1, dollyT / dur);
    const ampFade = swayT < 0.72 ? 1 : 1 - smooth01((swayT - 0.72) / 0.28);
    const sway = Math.sin(swayT * Math.PI * 2) * 0.48 * ampFade;
    camera.position.set(sway, 1.02, z);
    const depth = Math.max(0.35, Math.abs(-1.5 - z));
    yaw = Math.atan2(-sway, depth);
    const aim = Math.atan2(0.82 - 1.02, depth);
    pitch = -0.2 + (aim + 0.2) * k;
    camera.rotation.set(pitch, yaw, 0);
  }

  function phaseName(t) {
    if (t < KALEIDO_START) return 'glass';
    if (t < EDGES_START) return 'kaleidoscope';
    if (t < FIRE_END) return 'fire';
    if (t < LIGHT_END) return 'lightning';
    if (t < WATER_END) return 'water';
    if (t < WIND_END) return 'wind';
    if (t < HOLE_END) return 'blackhole';
    if (t < GLASS2_END) return 'glass2';
    return 'fade';
  }

  function glitchPulse(t, dense) {
    const period = dense ? 0.46 : 0.8;
    const dur = dense ? 0.14 : 0.11;
    const phase = t % period;
    if (phase > dur) return 0;
    return Math.sin((phase / dur) * Math.PI) * (dense ? 1 : 0.75);
  }

  function glitchState(t, dense) {
    if (window.shrineEffects && window.shrineEffects.glitch === 'module') {
      return { time: t, amount: dense ? 0.95 : 0.7 };
    }
    const g = glitchPulse(t, dense);
    if (g <= 0.04) return null;
    return { time: t, amount: g };
  }

  function glyphAmt(t) {
    const start = 0.4;
    const full = 1.0;
    if (t < start) return 0;
    let a = t < full ? (t - start) / (full - start) : 1;
    if (t > GLASS2_END) a *= Math.max(0, 1 - (t - GLASS2_END) / Math.max(0.001, FADE_END - GLASS2_END));
    return a;
  }

  function lingamImpact() {
    if (!lingamDotReady) return [0.5, 0.62];
    camera.updateMatrixWorld();
    lingamDotNdc.copy(lingamDot).project(camera);
    return [lingamDotNdc.x * 0.5 + 0.5, lingamDotNdc.y * 0.5 + 0.5];
  }

  function edgeWeight(t, start, end) {
    const fade = 0.85;
    if (t < start || t > end) return 0;
    const inn = Math.min(1, (t - start) / fade);
    const out = Math.min(1, (end - t) / fade);
    return Math.min(inn, out);
  }

  function chainFor(t) {
    const list = [];
    const impact = lingamImpact();
    if (t < GLASS1_END) {
      const glassOut = t < GLASS1_END - 0.9 ? 1 : Math.max(0, (GLASS1_END - t) / 0.9);
      list.push({ fx: fx.glass, state: { time: t, strength: glassOut, impact: impact } });
      const gState = glitchState(t, false);
      if (gState) list.push({ fx: fx.glitch, state: gState });
    }
    if (t >= KALEIDO_START && t < WIND_END) {
      list.push({ fx: fx.kaleido, state: { time: t - KALEIDO_START, amount: 1 } });
      const bands = [
        ['fire', EDGES_START, FIRE_END],
        ['lightning', FIRE_END - 0.85, LIGHT_END],
        ['water', LIGHT_END - 0.85, WATER_END],
        ['wind', WATER_END - 0.85, WIND_END]
      ];
      bands.forEach(function (band) {
        const amount = edgeWeight(t, band[1], band[2]);
        if (amount > 0.02) {
          list.push({ fx: fx.edges, state: { time: Math.max(0, t - band[1]), mode: band[0], amount: amount } });
        }
      });
    } else if (t >= WIND_END && t < HOLE_VISUAL_END) {
      const ht = Math.max(0, t - WIND_END);
      const grow = Math.min(1, ht / 7);
      const tail = t < HOLE_VISUAL_END - 0.65 ? 1 : Math.max(0, (HOLE_VISUAL_END - t) / 0.65);
      list.push({ fx: fx.kaleido, state: { time: t - KALEIDO_START, amount: Math.max(0, 1 - grow) * tail } });
      list.push({ fx: fx.blackhole, state: { time: ht, amount: tail } });
    }
    const back = glassReturnState(t);
    if (back) {
      back.impact = impact;
      list.push({ fx: fx.glass, state: back });
    }
    const gy = glyphAmt(t);
    if (gy > 0.04) list.push({ fx: fx.glyphs, state: { time: t, amount: gy * 0.72 } });
    if (curveAmount > 0.004) list.push({ fx: fx.curve, state: { amount: curveAmount } });
    return list;
  }

  function glassReturnState(t) {
    if (t < RETURN_START) return null;
    const into = t - RETURN_START;
    if (into >= RETURN_SPAN + RETURN_OUT) return null;
    let strength = 1;
    if (into < RETURN_IN) strength = into / RETURN_IN;
    else if (into > RETURN_SPAN) strength = Math.max(0, 1 - (into - RETURN_SPAN) / RETURN_OUT);
    if (strength <= 0.02) return null;
    const u = Math.min(1, into / RETURN_SPAN);
    return {
      reverse: true,
      time: into,
      forwardTime: GLASS_FALL * (1 - u),
      strength: strength
    };
  }

  function stepJourney(dt) {
    if (!journeyRun) return;
    journeyRun.t += dt;
    const t = journeyRun.t;
    if (poseAnim) {
      const still = stepApproach(dt);
      if (!still) journeyRun.needSave = true;
    } else if (t >= KALEIDO_START && t < HOLE_END) {
      if (journeyRun.dollyFrom == null) journeyRun.dollyFrom = t;
      applyDolly(t - journeyRun.dollyFrom, HOLE_END - journeyRun.dollyFrom);
      curveAmount = 0;
    } else if (t < KALEIDO_START) {
      holdSeat();
      curveAmount = 0;
    } else {
      if (!journeyRun.returnEase) {
        journeyRun.returnEase = true;
        beginReturnEase();
      }
      stepReturnEase(dt);
    }
    stepMurtis(dt);
    const phase = phaseName(t);
    document.body.dataset.journey = phase;
    window.shrinePhase = { t: t, phase: phase, effects: window.shrineEffects };
    if (t >= GLASS2_END && !journeyRun.released) {
      journeyRun.released = true;
      smokeHeld = false;
      if (reduce) {
        smokes.forEach(function (sp) { sp.material.opacity = 0.28; });
      }
      if (window.shrineAudio && window.shrineAudio.endJourney) window.shrineAudio.endJourney();
      const choseEl = document.getElementById('chose');
      if (choseEl) choseEl.classList.remove('on');
    }
    if (t >= FADE_END) {
      curveAmount = 0;
      settleAnim = null;
      journeyRun = null;
      const goBtn = document.getElementById('journeyStart');
      if (goBtn && tier !== 'desktop') goBtn.classList.remove('gone');
      delete document.body.dataset.journey;
      window.shrinePhase = null;
      const choseEl = document.getElementById('chose');
      if (choseEl) choseEl.classList.remove('on');
    }
  }

  const MURTI_CYCLE = {
    'models/ganesha.glb': { i: 0, sides: 5, dir: 1 },
    'models/saraswati.glb': { i: 1, sides: 5, dir: -1 },
    'models/hanuman.glb': { i: 2, sides: 8, dir: 1 },
    'models/nataraja.glb': { i: 3, sides: 5, dir: -1 },
    'models/uma.glb': { i: 4, sides: 3, dir: 1 },
    'models/green-tara.glb': { i: 5, sides: 8, dir: -1 }
  };
  const murtiCast = new Array(6);
  const murtiScene = new THREE.Scene();
  murtiScene.environment = scene.environment;
  murtiScene.add(new THREE.AmbientLight(0xfff6ee, 0.78));
  const murtiKey = new THREE.DirectionalLight(0xfff3e2, 2.15);
  murtiKey.position.set(0.55, 2.05, 4.6);
  murtiScene.add(murtiKey);
  const murtiFill = new THREE.DirectionalLight(0xf0ddd0, 0.7);
  murtiFill.position.set(-2.2, 1.15, 2.8);
  murtiScene.add(murtiFill);
  const murtiCam = new THREE.PerspectiveCamera(28, 1, 0.05, 20);
  murtiCam.position.set(0, 0.46, 3.4);
  murtiCam.lookAt(0, 0.4, 0);
  const murtiRT = new THREE.WebGLRenderTarget(512, 512, RT_OPT);
  const murtiClear = new THREE.Color(0x000000);
  const MURTI_FRAG = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tMurti;',
    'uniform float sides;',
    'uniform float scale;',
    'uniform float fold;',
    'uniform float aspect;',
    'uniform float fade;',
    'uniform float pix;',
    'uniform float spread;',
    'uniform float pixTime;',
    'varying vec2 vUv;',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'void main() {',
    '  vec4 base = texture2D(tDiffuse, vUv);',
    '  float s = max(scale, 0.0008) * 0.72;',
    '  vec2 p = (vUv - 0.5) / s;',
    '  p.x *= aspect;',
    '  float ang = atan(p.y, p.x);',
    '  float slice = 6.2831853 / max(sides, 1.0);',
    '  float rel = mod(ang - fold, 6.2831853);',
    '  if (rel < 0.0) rel += 6.2831853;',
    '  float sector = floor(rel / slice);',
    '  float sectorCenter = fold + (sector + 0.5) * slice;',
    '  float delta = 1.5707963 - sectorCenter;',
    '  float cs = cos(delta);',
    '  float sn = sin(delta);',
    '  vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);',
    '  q.y -= 0.38;',
    '  q.x /= max(aspect, 0.001);',
    '  vec2 uv = q + 0.5;',
    '  vec2 rad = uv - 0.5;',
    '  float radLen = length(rad);',
    '  vec2 rd = rad / max(radLen, 0.0008);',
    '  float grain = hash(vec2(floor(pixTime * 1.6), floor(radLen * 16.0)));',
    '  float cells = mix(110.0, mix(36.0, 9.0, grain), clamp(pix, 0.0, 1.0));',
    '  vec2 grid = vec2(cells, cells);',
    '  vec2 id = floor(uv * grid);',
    '  float h = hash(id + floor(pixTime * 2.4));',
    '  float push = spread * (0.015 + h * 0.11) * (0.25 + radLen);',
    '  vec2 suv = clamp(uv - rd * push, 0.002, 0.998);',
    '  vec2 snapped = clamp((floor(suv * grid) + 0.5) / grid, 0.002, 0.998);',
    '  suv = mix(suv, snapped, smoothstep(0.05, 0.4, pix) * (0.3 + 0.7 * h));',
    '  vec4 samp = texture2D(tMurti, suv);',
    '  float cr = texture2D(tMurti, clamp(suv + rd * pix * 0.012, 0.0, 1.0)).r;',
    '  vec3 glass = vec3(mix(samp.r, cr, pix * 0.75), samp.g, samp.b);',
    '  glass += vec3(0.84, 0.93, 1.0) * pix * 0.16 * smoothstep(0.35, 0.7, h);',
    '  float keep = smoothstep(pix * 0.9, pix * 0.25, h);',
    '  float alive = mix(1.0, keep, smoothstep(0.12, 0.78, pix));',
    '  float a = samp.a * alive * fade;',
    '  gl_FragColor = vec4(mix(base.rgb, glass, clamp(a, 0.0, 1.0)), 1.0);',
    '}'
  ].join('\n');
  const murtiPass = makeFullscreen(MURTI_FRAG);
  murtiPass.uniforms.tMurti = { value: null };
  murtiPass.uniforms.sides = { value: 5 };
  murtiPass.uniforms.scale = { value: 1 };
  murtiPass.uniforms.fold = { value: 0 };
  murtiPass.uniforms.fade = { value: 1 };
  murtiPass.uniforms.pix = { value: 0 };
  murtiPass.uniforms.spread = { value: 0 };
  murtiPass.uniforms.pixTime = { value: 0 };

  function adoptShelfMurti(path, root) {
    const spec = MURTI_CYCLE[path];
    if (!spec || murtiCast[spec.i]) return;
    const raw = root.clone(true);
    raw.position.set(0, 0, 0);
    raw.rotation.set(0, 0, 0);
    raw.scale.set(1, 1, 1);
    raw.updateMatrixWorld(true);
    raw.traverse((o) => {
      if (!o.isMesh) return;
      if (Array.isArray(o.material)) o.material = o.material.map(function (m) { return m.clone(); });
      else if (o.material) o.material = o.material.clone();
      o.castShadow = false;
      o.receiveShadow = false;
    });
    const box = new THREE.Box3().setFromObject(raw);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    raw.position.copy(center).multiplyScalar(-1);
    const fit = Math.min(1.15 / Math.max(size.y, 0.0001), 0.9 / Math.max(size.x, size.z, 0.0001));
    const pivot = new THREE.Group();
    pivot.add(raw);
    pivot.scale.setScalar(fit);
    pivot.position.y = 0.5;
    pivot.visible = false;
    murtiScene.add(pivot);
    murtiCast[spec.i] = {
      pivot: pivot,
      sides: spec.sides,
      dir: spec.dir,
      phase: 0,
      fold: spec.i * 0.35,
      rt: null,
      stamp: 0
    };
    paintMurti(murtiCast[spec.i]);
  }

  function murtiClock() {
    const start = KALEIDO_START + 0.4;
    const end = WIND_END;
    const n = murtiCast.length;
    const overlap = 1.85;
    const span = Math.max(0.001, end - start);
    const life = (span + overlap * (n - 1)) / n;
    return { start: start, end: end, n: n, overlap: overlap, life: life, step: life - overlap };
  }

  function stepMurtis(dt) {
    if (!journeyRun) return;
    const t = journeyRun.t;
    const c = murtiClock();
    const rate = reduce ? 0.16 : 0.7;
    for (let i = 0; i < c.n; i++) {
      const cast = murtiCast[i];
      if (!cast) continue;
      const u = (t - (c.start + i * c.step)) / c.life;
      if (u <= 0 || u >= 1) {
        cast.phase = 0;
        cast.pivot.rotation.set(0, 0, 0);
        continue;
      }
      const leave = u > 0.58 ? smooth01(Math.min(1, (u - 0.58) / 0.42)) : 0;
      const spinDir = (leave > 0.2 ? -1 : 1) * cast.dir;
      cast.phase += dt * spinDir * (rate * 0.45 + leave * 0.8);
      cast.pivot.rotation.y = Math.sin(cast.phase) * (0.22 + leave * 0.28);
      cast.pivot.rotation.x = Math.sin(cast.phase * 1.7) * leave * 0.12;
      cast.pivot.rotation.z = Math.cos(cast.phase * 1.4) * leave * 0.08;
      cast.fold += dt * spinDir * (reduce ? 0.03 : 0.08);
    }
  }

  function murtiSlots(t) {
    const c = murtiClock();
    const out = [];
    for (let i = 0; i < c.n; i++) {
      const cast = murtiCast[i];
      if (!cast) continue;
      const u = (t - (c.start + i * c.step)) / c.life;
      if (u <= 0 || u >= 1) continue;
      const leave = smooth01(Math.min(1, Math.max(0, (u - 0.58) / 0.42)));
      const arrive = 1 - smooth01(Math.min(1, u / 0.42));
      const fade = (1 - arrive) * (1 - leave);
      const pix = Math.max(arrive, leave);
      const spread = leave - arrive;
      if (fade < 0.02 && pix < 0.04) continue;
      out.push({
        cast: cast, scale: 1, fade: fade, pix: pix, spread: spread,
        sides: cast.sides, fold: cast.fold
      });
    }
    return out;
  }

  function murtiGlitch(t) {
    const c = murtiClock();
    let g = 0;
    const half = c.overlap * 0.5;
    for (let i = 0; i < c.n - 1; i++) {
      const mid = c.start + (i + 1) * c.step + half;
      const x = Math.abs(t - mid) / half;
      if (x < 1) g = Math.max(g, Math.cos(x * Math.PI * 0.5) * 0.92);
    }
    const exit0 = c.start + (c.n - 1) * c.step + 0.72 * c.life;
    if (t >= exit0 && t <= c.end + 0.15) {
      g = Math.max(g, Math.min(1, (t - exit0) / Math.max(0.001, c.end - exit0)));
    }
    return g;
  }

  let murtiRedraw = 0;

  function murtiCacheSize() {
    if (tier === 'phone') return 256;
    if (tier === 'tablet') return 320;
    return 384;
  }

  function paintMurti(cast) {
    if (!cast || !cast.pivot) return;
    const s = murtiCacheSize();
    if (!cast.rt) {
      cast.rt = new THREE.WebGLRenderTarget(s, s, RT_OPT);
      cast.rt.texture.generateMipmaps = false;
    }
    cast.pivot.visible = true;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.autoClear;
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(murtiClear);
    const prevShadow = renderer.shadowMap.enabled;
    const prevAspect = murtiCam.aspect;
    try {
      renderer.shadowMap.enabled = false;
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(cast.rt);
      renderer.clear(true, true, true);
      murtiCam.aspect = 1;
      murtiCam.updateProjectionMatrix();
      renderer.render(murtiScene, murtiCam);
      cast.stamp = performance.now();
    } finally {
      murtiCam.aspect = prevAspect;
      murtiCam.updateProjectionMatrix();
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(murtiClear, prevAlpha);
      renderer.autoClear = prevClear;
      renderer.shadowMap.enabled = prevShadow;
      cast.pivot.visible = false;
    }
  }

  const haloMaskMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  haloMaskMat.toneMapped = false;
  const haloClear = new THREE.Color(0x000000);
  let haloMask = null;
  let haloBlur = null;
  let haloW = 0;
  let haloH = 0;
  const HALO_BLUR = [
    'uniform sampler2D tA;',
    'uniform vec2 texel;',
    'varying vec2 vUv;',
    'float tap(vec2 o) { return texture2D(tA, vUv + texel * o).r; }',
    'void main() {',
    '  float a = tap(vec2(0.0, 0.0)) * 0.18;',
    '  a += (tap(vec2(1.6, 0.0)) + tap(vec2(-1.6, 0.0)) + tap(vec2(0.0, 1.6)) + tap(vec2(0.0, -1.6))) * 0.1;',
    '  a += (tap(vec2(1.2, 1.2)) + tap(vec2(-1.2, 1.2)) + tap(vec2(1.2, -1.2)) + tap(vec2(-1.2, -1.2))) * 0.08;',
    '  a += (tap(vec2(3.4, 0.0)) + tap(vec2(-3.4, 0.0)) + tap(vec2(0.0, 3.4)) + tap(vec2(0.0, -3.4))) * 0.06;',
    '  a += (tap(vec2(2.6, 2.6)) + tap(vec2(-2.6, 2.6)) + tap(vec2(2.6, -2.6)) + tap(vec2(-2.6, -2.6))) * 0.045;',
    '  gl_FragColor = vec4(a);',
    '}'
  ].join('\n');
  const HALO_COMP = [
    'uniform sampler2D tA;',
    'uniform sampler2D tB;',
    'uniform float uStrength;',
    'varying vec2 vUv;',
    'void main() {',
    '  float solid = texture2D(tA, vUv).r;',
    '  float soft = texture2D(tB, vUv).r;',
    '  float outside = smoothstep(0.05, 0.42, soft) * (1.0 - smoothstep(0.15, 0.72, solid));',
    '  float edge = pow(outside, 0.8) * uStrength;',
    '  vec3 col = vec3(1.0, 0.98, 0.95) * edge;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');
  function makeHaloPass(fragment, blending) {
    const uniforms = {
      tA: { value: null },
      tB: { value: null },
      texel: { value: new THREE.Vector2(1, 1) },
      uStrength: { value: 1 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT,
      fragmentShader: fragment,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      transparent: true,
      blending: blending
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    const passScene = new THREE.Scene();
    passScene.add(quad);
    const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return {
      uniforms: uniforms,
      draw: function (output) {
        renderer.setRenderTarget(output || null);
        renderer.render(passScene, passCam);
      }
    };
  }
  const haloBlurPass = makeHaloPass(HALO_BLUR, THREE.NormalBlending);
  const haloCompPass = makeHaloPass(HALO_COMP, THREE.AdditiveBlending);

  function ensureHalo() {
    const aspect = Math.max(0.2, camera.aspect || 1);
    const long = tier === 'phone' ? 240 : tier === 'tablet' ? 360 : 520;
    const w = aspect >= 1 ? long : Math.max(2, Math.round(long * aspect));
    const h = aspect >= 1 ? Math.max(2, Math.round(long / aspect)) : long;
    if (haloMask && haloW === w && haloH === h) return;
    if (haloMask) haloMask.dispose();
    if (haloBlur) haloBlur.dispose();
    const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false };
    haloMask = new THREE.WebGLRenderTarget(w, h, opt);
    haloBlur = new THREE.WebGLRenderTarget(w, h, opt);
    haloMask.texture.generateMipmaps = false;
    haloBlur.texture.generateMipmaps = false;
    haloW = w;
    haloH = h;
  }

  function drawSilhouetteGlow() {
    if (!lingamRoot || journeyRun) return;
    ensureHalo();
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.autoClear;
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(haloClear);
    const prevShadow = renderer.shadowMap.enabled;
    const prevBg = scene.background;
    const prevFog = scene.fog;
    const prevOverride = scene.overrideMaterial;
    const prevLayers = camera.layers.mask;
    try {
      renderer.shadowMap.enabled = false;
      renderer.autoClear = true;
      scene.background = null;
      scene.fog = null;
      scene.overrideMaterial = haloMaskMat;
      camera.layers.set(1);
      renderer.setClearColor(0x000000, 1);
      renderer.setRenderTarget(haloMask);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      camera.layers.mask = prevLayers;
      haloBlurPass.uniforms.tA.value = haloMask.texture;
      haloBlurPass.uniforms.texel.value.set(1.15 / haloW, 1.15 / haloH);
      haloBlurPass.draw(haloBlur);
      haloCompPass.uniforms.tA.value = haloMask.texture;
      haloCompPass.uniforms.tB.value = haloBlur.texture;
      haloCompPass.uniforms.uStrength.value = lingamWhite;
      renderer.autoClear = false;
      haloCompPass.draw(null);
    } finally {
      scene.background = prevBg;
      scene.fog = prevFog;
      scene.overrideMaterial = prevOverride;
      camera.layers.mask = prevLayers;
      renderer.shadowMap.enabled = prevShadow;
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(haloClear, prevAlpha);
      renderer.autoClear = prevClear;
    }
  }

  function renderView() {
    if (!journeyRun || !fx) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      drawSilhouetteGlow();
      return;
    }
    const size = ensureTargets();
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);
    if (journeyRun.needSave && savedRT && !poseAnim) {
      copyPass.uniforms.tDiffuse.value = sceneRT.texture;
      copyPass.draw(savedRT);
      journeyRun.needSave = false;
    }
    const passes = chainFor(journeyRun.t);
    let input = sceneRT.texture;
    let ti = 0;
    const targets = [rtA, rtB];
    try {
      for (let i = 0; i < passes.length; i++) {
        const out = targets[ti];
        ti ^= 1;
        renderer.autoClear = true;
        renderer.setRenderTarget(out);
        renderer.clear();
        const pass = passes[i];
        if (pass.fx.setSize) pass.fx.setSize(size.x, size.y);
        pass.fx.render(input, out, pass.state);
        input = out.texture;
      }
      const murtiNow = murtiSlots(journeyRun.t);
      if (tier !== 'phone') {
        let due = null;
        for (let m = 0; m < murtiNow.length; m++) {
          const c = murtiNow[m].cast;
          if (!c.rt) paintMurti(c);
          if (!due || (c.stamp || 0) <= (due.stamp || 0)) due = c;
        }
        murtiRedraw += 1;
        if (due && (tier === 'desktop' || murtiRedraw % 4 === 0)) paintMurti(due);
      } else {
        for (let m = 0; m < murtiNow.length; m++) {
          if (!murtiNow[m].cast.rt) paintMurti(murtiNow[m].cast);
        }
      }
      for (let m = 0; m < murtiNow.length; m++) {
        if (!murtiNow[m].cast.rt) continue;
        const out = targets[ti];
        ti ^= 1;
        murtiPass.uniforms.tDiffuse.value = input;
        murtiPass.uniforms.tMurti.value = murtiNow[m].cast.rt.texture;
        murtiPass.uniforms.sides.value = murtiNow[m].sides;
        murtiPass.uniforms.scale.value = murtiNow[m].scale;
        murtiPass.uniforms.fold.value = murtiNow[m].fold;
        murtiPass.uniforms.fade.value = murtiNow[m].fade;
        murtiPass.uniforms.pix.value = murtiNow[m].pix;
        murtiPass.uniforms.spread.value = murtiNow[m].spread;
        murtiPass.uniforms.pixTime.value = journeyRun.t;
        murtiPass.uniforms.aspect.value = size.x / Math.max(size.y, 1);
        renderer.autoClear = true;
        murtiPass.draw(out);
        input = out.texture;
      }
      const gAmt = murtiGlitch(journeyRun.t);
      if (gAmt > 0.08 && fx.glitch && fx.glitch.render) {
        const out = targets[ti];
        ti ^= 1;
        if (fx.glitch.setSize) fx.glitch.setSize(size.x, size.y);
        fx.glitch.render(input, out, { time: journeyRun.t, amount: gAmt });
        input = out.texture;
      }
      const span = Math.max(0.001, FADE_END - GLASS2_END);
      const back = journeyRun.t < GLASS2_END ? 0 : Math.min(1, (journeyRun.t - GLASS2_END) / span);
      if (back > 0 && savedRT) {
        returnUniforms.tDiffuse.value = input;
        returnUniforms.tSaved.value = savedRT.texture;
        returnUniforms.fade.value = back;
        renderer.setRenderTarget(null);
        renderer.render(returnScene, returnCam);
      } else {
        presentPass.uniforms.tDiffuse.value = input;
        presentPass.draw(null);
      }
    } catch (err) {
      console.error('journey render', err);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(null);
      renderer.autoClear = true;
    }
  }

  function startJourney() {
    beginApproach();
    smokeHeld = true;
    smokes.forEach(function (sp) { sp.material.opacity = 0; });
    journeyRun = { t: 0, released: false, needSave: false };
    lingamHover = false;
    hideHint();
    const goBtn = document.getElementById('journeyStart');
    if (goBtn) goBtn.classList.add('gone');
    const choseEl = document.getElementById('chose');
    if (choseEl) choseEl.classList.add('on');
    const journeyLabel = document.getElementById('journeyLabel');
    if (journeyLabel) journeyLabel.style.opacity = '0';
    document.body.dataset.journey = 'glass';
    window.shrinePhase = { t: 0, phase: 'glass', effects: window.shrineEffects };
  }

  function adoptEffect(name, factory) {
    if (journeyRun) return;
    if (!factory || !window.shrineEffects || window.shrineEffects[name] === 'module') return;
    try {
      const primary = factory({ renderer: renderer });
      if (!primary || typeof primary.render !== 'function') return;
      fx[name] = guardEffect(name, primary, fx[name]);
      window.shrineEffects[name] = 'module';
      if (sceneRT && fx[name].setSize) fx[name].setSize(sceneRT.width, sceneRT.height);
      console.info('shrine effect module', name);
    } catch (err) {
      console.warn(name, err);
    }
  }

  fx = {
    glass: createGlassInline(),
    glitch: createGlitchInline(),
    glyphs: createGlyphsInline(),
    edges: createEdgesInline(),
    blackhole: createBlackholeInline(),
    kaleido: createKaleidoInline(),
    curve: createCurveInline()
  };
  window.shrineEffects = {
    glass: 'inline',
    glitch: 'inline',
    glyphs: 'inline',
    edges: 'inline',
    blackhole: 'inline',
    kaleido: 'inline'
  };

  onResizeExtra = function () {
    if (!sceneRT) return;
    const size = drawingSize();
    sceneRT.dispose();
    if (savedRT) savedRT.dispose();
    rtA.dispose();
    rtB.dispose();
    sceneRT = makeRT(size.x, size.y);
    savedRT = makeRT(size.x, size.y);
    rtA = makeRT(size.x, size.y);
    rtB = makeRT(size.x, size.y);
    if (journeyRun) journeyRun.needSave = true;
    Object.keys(fx).forEach(function (k) {
      if (fx[k] && fx[k].setSize) fx[k].setSize(size.x, size.y);
    });
  };

  /* UPGRADE_EFFECTS */
  (function scheduleUpgrade() {
    const urls = {
      glass: './effects/glass.js',
      glitch: './effects/glitch.js',
      glyphs: './effects/glyphs.js',
      edges: './effects/edges.js',
      blackhole: './effects/blackhole.js'
    };
    if (tier === 'phone') {
      delete urls.glass;
      delete urls.blackhole;
    }
    const deadline = performance.now() + 8000;
    (async function poll() {
      while (performance.now() < deadline) {
        const names = Object.keys(urls).filter(function (n) { return window.shrineEffects[n] !== 'module'; });
        if (!names.length) return;
        await Promise.all(names.map(async function (name) {
          try {
            let mod;
            const packed = window.SHRINE_EFFECTS && window.SHRINE_EFFECTS[name];
            if (packed) {
              const blob = new Blob([packed], { type: 'text/javascript' });
              mod = await import(URL.createObjectURL(blob));
            } else {
              mod = await import(urls[name] + '?v=78');
            }
            if (mod && typeof mod.createEffect === 'function') adoptEffect(name, mod.createEffect);
          } catch (err) { /* module still being written */ }
        }));
        if (Object.keys(urls).every(function (n) { return window.shrineEffects[n] === 'module'; })) return;
        await new Promise(function (r) { setTimeout(r, 450); });
      }
    })();
  })();
  /* END_UPGRADE_EFFECTS */

  window.shrineStartJourney = function () {
    if (journeyRun) return;
    if (window.shrineAudio && window.shrineAudio.beginJourney) window.shrineAudio.beginJourney();
    startJourney();
  };
  const journeyStartBtn = document.getElementById('journeyStart');
  if (journeyStartBtn) {
    journeyStartBtn.addEventListener('click', function (e) {
      e.preventDefault();
      window.shrineStartJourney();
    });
  }
  if (hint && tier !== 'desktop') hint.innerHTML = 'Tap the lingam';

  function touchLive() {
    for (let i = 0; i < flames.length; i++) flames[i].updateMatrixWorld();
    if (!smokeHeld) {
      for (let i = 0; i < smokes.length; i++) smokes[i].updateMatrixWorld();
    }
  }

  function freezeStatic() {
    scene.traverse((o) => { o.updateMatrix(); });
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { o.matrixAutoUpdate = false; });
    scene.matrixWorldAutoUpdate = false;
    flames.forEach((s) => { s.matrixAutoUpdate = true; });
    smokes.forEach((s) => { s.matrixAutoUpdate = true; });
    if (lingamRoot && !lingamMeasured) {
      lingamBox.setFromObject(lingamRoot);
      lingamBox.getCenter(lingamCenter);
      lingamGlow.position.copy(lingamCenter);
      lingamGlow.updateMatrix();
      lingamMeasured = true;
    }
    renderer.shadowMap.needsUpdate = true;
  }

  const clock = new THREE.Clock();
  let renderWait = 0;
  let labelShown = false;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    let movingCam = false;
    if (!journeyRun) {
      if (!lookLocked) {
        const f = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
        const s = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
        if (f || s) {
          movingCam = true;
          const sp = dt * 0.95;
          const nx = camera.position.x + (-Math.sin(yaw) * f + Math.cos(yaw) * s) * sp;
          const nz = camera.position.z + (-Math.cos(yaw) * f - Math.sin(yaw) * s) * sp;
          if (!blocked(nx, camera.position.z)) camera.position.x = nx;
          if (!blocked(camera.position.x, nz)) camera.position.z = nz;
        }
      }
      camera.position.y = 1.02;
      camera.rotation.y = yaw;
      camera.rotation.x = pitch;
    } else {
      stepJourney(dt);
    }

    if (!reduce) {
      flames.forEach((sp) => {
        const i = Math.floor(t * 10 + sp.userData.phase) % flameMaps.length;
        if (sp.material.map !== flameMaps[i]) sp.material.map = flameMaps[i];
        const flick = 0.92 + Math.sin(t * 14 + sp.userData.phase) * 0.08;
        sp.scale.y = Math.abs(sp.scale.x) * 2.6 * flick;
      });
      if (!smokeHeld) {
        smokes.forEach((sp) => {
          const tip = sp.userData.tip;
          sp.userData.life += dt * (0.1 + (sp.userData.phase % 1) * 0.035);
          if (sp.userData.life > 1) sp.userData.life -= 1;
          const life = sp.userData.life;
          const sway = Math.sin(life * 8.5 + sp.userData.phase) * (0.01 + life * 0.045);
          const swayZ = Math.cos(life * 5.2 + sp.userData.phase) * (0.008 + life * 0.02);
          sp.position.set(
            tip.x + sway + sp.userData.drift * life,
            tip.y + life * 0.78,
            tip.z + swayZ
          );
          sp.material.opacity = Math.sin(life * Math.PI) * 0.42;
          sp.scale.set(0.045 + life * 0.12, 0.09 + life * 0.32, 1);
        });
      }
    }
    if (smokeHeld) smokes.forEach((sp) => { sp.material.opacity = 0; });
    if (lingamRoot) {
      const hovered = lingamHover && !journeyRun;
      const yellowWave = 0.5 + 0.5 * Math.sin(t * 0.9);
      lingamYellow = journeyRun ? 0 : yellowWave * (hovered ? 0.42 : 0.28);
      const kick = Math.pow(Math.max(0, Math.sin(t * 1.55)), 1.7);
      lingamWhite = journeyRun ? 0 : (0.16 + kick * 1.45 + (hovered ? 0.22 : 0));
      lingamGlow.intensity = lingamYellow * 0.65;
      lingamGlow.visible = lingamGlow.intensity > 0.04;
      lingamRims.forEach((m) => {
        m.uniforms.uYellow.value = lingamYellow;
        m.uniforms.uWhite.value = lingamWhite;
        m.uniforms.uTime.value = t;
        m.uniforms.uHover.value = hovered ? 1 : 0;
      });
      for (let i = 0; i < lingamMats.length; i++) {
        const m = lingamMats[i];
        m.emissive.setHex(0xffc83a);
        m.emissiveIntensity = lingamYellow * 0.28;
      }
      const label = document.getElementById('journeyLabel');
      if (label && (hovered || labelShown)) {
        if (!lingamMeasured) {
          lingamBox.setFromObject(lingamRoot);
          lingamBox.getCenter(lingamCenter);
          lingamGlow.position.copy(lingamCenter);
          lingamMeasured = true;
        }
        lingamLabelPos.copy(lingamCenter);
        lingamLabelPos.y = lingamBox.max.y + 0.14;
        lingamLabelPos.project(camera);
        label.style.left = ((lingamLabelPos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
        label.style.top = ((-lingamLabelPos.y * 0.5 + 0.5) * window.innerHeight) + 'px';
        const show = hovered && lingamLabelPos.z < 1;
        label.style.opacity = show ? '1' : '0';
        labelShown = show;
      }
    }
    const busy = !!(journeyRun || dragging || movingCam || poseAnim);
    const cap = tier === 'desktop'
      ? (busy ? 0 : 1 / 30)
      : (busy ? 1 / 30 : (tier === 'phone' ? 1 / 18 : 1 / 24));
    renderWait += dt;
    if (cap > 0 && renderWait < cap) return;
    renderWait = 0;
    if (scene.matrixWorldAutoUpdate === false) touchLive();
    renderView();
  }
  frame();
})();
