// Panggung Gelas 3D Stylized Toon untuk "Ngopi Rek!" menggunakan Three.js (Vanilla ES Modules).
// Mendengarkan event dari app.js tanpa mengubah logika inti WebMCP/menu.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ambilResep } from "./app.js";

const container = document.querySelector("#panggung-3d");
const panggung = document.querySelector("#panggung");
const tombolAduk = document.querySelector("#tombol-aduk");
const tombolReset = document.querySelector("#tombol-reset-kamera");
const statusAduk = document.querySelector("#status-aduk");

if (!container || !panggung) {
  throw new Error("Container #panggung-3d tidak ditemukan");
}

// ---------- Utilitas Warna & Geometri ----------

const CUP_H = 2.45;
const R_BOT = 0.66;
const R_TOP = 1.02;
const INNER_MARGIN = 0.055;
const BASE_Y = -1.12;
const INNER_H = CUP_H - 0.16;

const UKURAN_SCALE = { kecil: 0.86, sedang: 1.0, besar: 1.15 };
const JUMLAH_ES = { panas: 0, less_ice: 3, normal: 9, extra_ice: 18 };
const OPASITAS_LAPIS = {
  pemanis: 0.72,
  susu: 0.74,
  kopi: 0.75,
  foam: 0.9,
};

function innerRadiusAt(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return THREE.MathUtils.lerp(R_BOT - INNER_MARGIN, R_TOP - INNER_MARGIN, clamped);
}

function acakTetap(benih) {
  let s = benih;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

function createToonGradientMap() {
  // 3-step cel-shading ramp: bayangan lembut, midtone cerah, highlight bersih
  const data = new Uint8Array([150, 215, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createStrawTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = "#ea4335";
  for (let y = -128; y < 384; y += 44) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y + 36);
    g.lineTo(128, y + 58);
    g.lineTo(0, y + 22);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCupStickerTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 280;
  const g = canvas.getContext("2d");

  // Kartu stiker neo-brutalist
  const pad = 16;
  const r = 28;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;

  // Hard offset shadow
  g.fillStyle = "#1e1e1e";
  roundRect(g, pad + 8, pad + 8, w, h, r);
  g.fill();

  // Body putih + border hitam tebal
  g.fillStyle = "#ffffff";
  roundRect(g, pad, pad, w, h, r);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = "#1e1e1e";
  g.stroke();

  // 4 titik warna Google DevFest
  const dots = ["#4285f4", "#ea4335", "#fbbc04", "#34a853"];
  dots.forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(198 + i * 38, 62, 11, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#1e1e1e";
    g.stroke();
  });

  // Judul { Ngopi Rek! }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 54px 'Google Sans Flex', system-ui, sans-serif";
  g.fillStyle = "#1e1e1e";
  g.fillText("{ Ngopi Rek! }", canvas.width / 2, 142);

  // Sub DevFest Surabaya 2026
  g.font = "600 26px 'Roboto Mono', monospace";
  g.fillStyle = "#5f6368";
  g.fillText("DevFest SBY '26 · WebMCP", canvas.width / 2, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

// Material shader khusus dinding gelas transparan dengan outline tinta neo-brutalist di tepi siluet (360°)
function createToonGlassMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uInkColor: { value: new THREE.Color("#1e1e1e") },
      uGlassColor: { value: new THREE.Color("#ffffff") },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uInkColor;
      uniform vec3 uGlassColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        // Garis siluet tinta tajam di pinggir gelas
        float edge = 1.0 - smoothstep(0.24, 0.34, ndotv);
        // Sedikit kilau putih lembut di pinggir dalam
        float rimGlow = (1.0 - smoothstep(0.32, 0.58, ndotv)) * 0.24;
        // Garis highlight kartun vertikal
        float streak = smoothstep(0.11, 0.13, vUv.x) * (1.0 - smoothstep(0.16, 0.18, vUv.x))
                     * smoothstep(0.12, 0.18, vUv.y) * (1.0 - smoothstep(0.84, 0.90, vUv.y));
        vec3 col = mix(uGlassColor, uInkColor, edge);
        float alpha = clamp(0.11 + rimGlow + streak * 0.42 + edge * 0.88, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function addInkOutline(mesh, thickness = 1.06) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x1e1e1e, side: THREE.BackSide });
  const outline = new THREE.Mesh(mesh.geometry, mat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
  return outline;
}

// ---------- Inisialisasi Scene Three.js ----------

let renderer, scene, camera, controls;
const toonGradient = createToonGradientMap();

function initScene() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();

  const w = container.clientWidth || 360;
  const h = container.clientHeight || 420;
  camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 50);
  camera.position.set(0.35, 1.25, 6.15);

  renderer.setSize(w, h, false);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 4.0;
  controls.maxDistance = 8.6;
  controls.minPolarAngle = 0.48;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.set(0, 0.18, 0);
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.75;

  // Jeda auto-rotate sejenak saat pengguna memutar sendiri
  let resumeTimer;
  controls.addEventListener("start", () => {
    controls.autoRotate = false;
    clearTimeout(resumeTimer);
  });
  controls.addEventListener("end", () => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      controls.autoRotate = true;
    }, 3500);
  });

  // Pencahayaan studio cerah untuk cel-shading
  scene.add(new THREE.AmbientLight(0xffffff, 0.92));

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.35);
  keyLight.position.set(4, 7, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd4f1ff, 0.65);
  rimLight.position.set(-5, 3, -4);
  scene.add(rimLight);

  // Responsif terhadap perubahan ukuran wadah
  const ro = new ResizeObserver(() => {
    const nw = container.clientWidth;
    const nh = container.clientHeight;
    if (!nw || !nh) return;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  });
  ro.observe(container);

  panggung.classList.add("mode-3d");
}

// ---------- Konstruksi Gelas & Elemen 3D ----------

const rootGroup = new THREE.Group();
const cupGroup = new THREE.Group();
const liquidGroup = new THREE.Group();
const iceGroup = new THREE.Group();
const toppingGroup = new THREE.Group();
const steamGroup = new THREE.Group();
const fxGroup = new THREE.Group();

let shadowDisc;
let strawGroup;
let whipGroup;
let pourMesh;
let rippleRing;

function buildCup() {
  scene.add(rootGroup);
  rootGroup.add(cupGroup);

  // Bayangan tatakan neo-brutalist di bawah gelas
  const shadowGeo = new THREE.CircleGeometry(1.12, 40);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1e1e1e, transparent: true, opacity: 0.14 });
  shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = BASE_Y - 0.18;
  rootGroup.add(shadowDisc);

  // Lapisan cairan, es batu, dan topping berada di dalam gelas
  cupGroup.add(liquidGroup);
  cupGroup.add(iceGroup);
  cupGroup.add(toppingGroup);
  cupGroup.add(steamGroup);
  cupGroup.add(fxGroup);

  // Alas gelas bagian bawah (tebal & semi-transparan)
  const baseGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(R_BOT, R_BOT * 0.97, 0.08, 40),
    new THREE.MeshToonMaterial({ color: 0xeaf7fc, transparent: true, opacity: 0.55, gradientMap: toonGradient })
  );
  baseGlass.position.y = BASE_Y + 0.04;
  cupGroup.add(baseGlass);

  // Ring tinta bawah
  const bottomRim = new THREE.Mesh(
    new THREE.TorusGeometry(R_BOT, 0.032, 12, 48),
    new THREE.MeshBasicMaterial({ color: 0x1e1e1e })
  );
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.position.y = BASE_Y + 0.01;
  cupGroup.add(bottomRim);

  // Dinding gelas transparan + shader outline tinta
  const wallGeo = new THREE.CylinderGeometry(R_TOP, R_BOT, CUP_H, 48, 1, true);
  const wallMesh = new THREE.Mesh(wallGeo, createToonGlassMaterial());
  wallMesh.position.y = BASE_Y + CUP_H / 2;
  wallMesh.renderOrder = 10;
  cupGroup.add(wallMesh);

  // Bibir gelas (putih dalam + ring tinta luar)
  const topRimInner = new THREE.Mesh(
    new THREE.TorusGeometry(R_TOP, 0.036, 12, 48),
    new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGradient })
  );
  topRimInner.rotation.x = Math.PI / 2;
  topRimInner.position.y = BASE_Y + CUP_H;
  cupGroup.add(topRimInner);

  const topRimOutline = new THREE.Mesh(
    new THREE.TorusGeometry(R_TOP + 0.012, 0.024, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0x1e1e1e })
  );
  topRimOutline.rotation.x = Math.PI / 2;
  topRimOutline.position.y = BASE_Y + CUP_H + 0.015;
  cupGroup.add(topRimOutline);

  // Stiker mini { Ngopi Rek! } DevFest SBY '26 melengkung di bagian depan-bawah gelas
  const stickerH = 0.52;
  const stickerY = BASE_Y + CUP_H * 0.44;
  const rMidTop = THREE.MathUtils.lerp(R_BOT, R_TOP, 0.44 + (stickerH / 2) / CUP_H) + 0.014;
  const rMidBot = THREE.MathUtils.lerp(R_BOT, R_TOP, 0.44 - (stickerH / 2) / CUP_H) + 0.014;
  const stickerGeo = new THREE.CylinderGeometry(rMidTop, rMidBot, stickerH, 24, 1, true, -0.52, 1.04);
  const stickerMat = new THREE.MeshBasicMaterial({
    map: createCupStickerTexture(),
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
  stickerMesh.position.y = stickerY;
  stickerMesh.renderOrder = 12;
  cupGroup.add(stickerMesh);

  // Sedotan bergaris merah-putih
  strawGroup = new THREE.Group();
  const strawGeo = new THREE.CylinderGeometry(0.062, 0.062, 3.1, 20);
  const strawMat = new THREE.MeshToonMaterial({ map: createStrawTexture(), gradientMap: toonGradient });
  const strawMesh = new THREE.Mesh(strawGeo, strawMat);
  addInkOutline(strawMesh, 1.14);
  strawGroup.add(strawMesh);
  strawGroup.position.set(0.24, BASE_Y + CUP_H * 0.68, -0.04);
  strawGroup.rotation.z = -0.22;
  strawGroup.visible = false;
  cupGroup.add(strawGroup);

  // Whipped cream 3D realistis (piped star-nozzle rosette)
  whipGroup = buildWhippedCream();
  whipGroup.position.y = BASE_Y + CUP_H - 0.14;
  whipGroup.visible = false;
  whipGroup.scale.setScalar(0.01);
  cupGroup.add(whipGroup);

  // Aliran tuang (pouring stream)
  const pourGeo = new THREE.CylinderGeometry(0.055, 0.08, 2.3, 16);
  const pourMat = new THREE.MeshToonMaterial({ color: 0x4b2b18, gradientMap: toonGradient, transparent: true, opacity: 0.92 });
  pourMesh = new THREE.Mesh(pourGeo, pourMat);
  pourMesh.visible = false;
  fxGroup.add(pourMesh);

  // Cincin riak permukaan cairan saat dituang / diaduk
  const rippleGeo = new THREE.RingGeometry(0.12, 0.19, 32);
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  rippleRing = new THREE.Mesh(rippleGeo, rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.visible = false;
  fxGroup.add(rippleRing);

  // Partikel uap panas (6 gelembung/wisp lembut)
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + (i % 3) * 0.035, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
    );
    puff.userData = {
      phase: i * 1.05,
      xOff: (i % 3 - 1) * 0.28,
      zOff: ((i + 1) % 3 - 1) * 0.16,
    };
    steamGroup.add(puff);
  }
}

function buildWhippedCream() {
  const group = new THREE.Group();

  // Material krim lembut (velvety café whipped cream)
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffcf5,
    roughness: 0.36,
    metalness: 0.02,
    emissive: 0x261f16,
    emissiveIntensity: 0.16,
  });

  // 1. Bantalan krim empuk yang menutup permukaan gelas secara penuh
  const bedGeo = new THREE.SphereGeometry(R_TOP - 0.07, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const bed = new THREE.Mesh(bedGeo, creamMat);
  bed.scale.set(1, 0.34, 1);
  bed.position.y = 0.0;
  group.add(bed);

  // 2. Pusaran krim rendah berbentuk rosette bergerigi (efek spuit bintang / star piping nozzle)
  const points = [];
  const turns = 1.75;
  const pathSamples = 56;
  for (let i = 0; i <= pathSamples; i++) {
    const t = i / pathSamples;
    const angle = t * turns * Math.PI * 2;
    const radius = Math.pow(1 - t, 0.85) * 0.62;
    // Naik lembut lalu melengkung anggun sedikit ke samping di puncak
    const y = 0.09 + Math.sin(t * Math.PI * 0.5) * 0.34 + t * 0.08;
    const tipLean = Math.pow(t, 4) * 0.11;
    points.push(new THREE.Vector3(Math.cos(angle) * radius + tipLean, y, Math.sin(angle) * radius));
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const tubularSegs = 88;
  const radialSegs = 28;
  const flutes = 7; // 7 rusuk spuit bintang
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const P = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Tebal gemuk di bawah, meruncing halus ke puncak lembut
    const baseR = THREE.MathUtils.lerp(0.24, 0.025, Math.pow(t, 1.35));
    const fluteDepth = THREE.MathUtils.lerp(0.23, 0.1, t);

    for (let j = 0; j <= radialSegs; j++) {
      const phi = (j / radialSegs) * Math.PI * 2;
      const r = baseR * (1 + fluteDepth * Math.cos(flutes * phi + t * 4.0));
      const sin = Math.sin(phi);
      const cos = Math.cos(phi);

      const vx = P.x + r * (cos * N.x + sin * B.x);
      const vy = P.y + r * (cos * N.y + sin * B.y);
      const vz = P.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const swirlGeo = new THREE.BufferGeometry();
  swirlGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  swirlGeo.setIndex(indices);
  swirlGeo.computeVertexNormals();

  const swirl = new THREE.Mesh(swirlGeo, creamMat);
  group.add(swirl);

  // 3. Taburan halus bubuk cokelat / kayu manis di puncak krim
  const dustMat = new THREE.MeshBasicMaterial({ color: 0x6d452a });
  const rand = acakTetap(777);
  for (let i = 0; i < 16; i++) {
    const t = 0.25 + rand() * 0.65;
    const p = curve.getPointAt(t);
    const speck = new THREE.Mesh(new THREE.SphereGeometry(0.015 + rand() * 0.008, 6, 6), dustMat);
    const a = rand() * Math.PI * 2;
    const off = 0.08 + rand() * 0.12;
    speck.position.set(p.x + Math.cos(a) * off, p.y + 0.13 + rand() * 0.05, p.z + Math.sin(a) * off);
    group.add(speck);
  }

  return group;
}

// ---------- State Animasi & Pembaruan Resep ----------

let currentResep = null;
let currentLapisan = [];
let layerMeshes = [];
let iceItems = [];
let toppingItems = [];

let targetScale = 1.0;
let currentScale = 1.0;
let targetWhipScale = 0.0;
let currentWhipScale = 0.0;
let isHot = false;
let isBlended = false;
let blendColor = new THREE.Color("#7a5233");

let pourState = { active: false, t: 0, dur: 0.55, topY: 0, color: new THREE.Color("#4b2b18") };
let shakeState = { active: false, t: 0, dur: 0.9 };
let celebrateState = { active: false, t: 0, dur: 0.85 };
let bounceImpulse = 0;
let cameraGlide = null;

function disposeGroup(group) {
  while (group.children.length) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

function computeBlendedColor(lapisan) {
  if (!lapisan.length) return new THREE.Color("#8b5a2b");
  let r = 0, g = 0, b = 0, total = 0;
  for (const l of lapisan) {
    if (l.k === "foam") continue; // cheese foam tetap ringan atau ikut sedikit
    const c = new THREE.Color(l.warna);
    r += c.r * l.tinggi;
    g += c.g * l.tinggi;
    b += c.b * l.tinggi;
    total += l.tinggi;
  }
  if (!total) return new THREE.Color(lapisan[0].warna);
  return new THREE.Color(r / total, g / total, b / total);
}

function updateLiquidLayers(lapisan, animatePour = false, pourHex = null) {
  disposeGroup(liquidGroup);
  layerMeshes = [];

  if (!lapisan.length) return 0;

  let maxTopY = BASE_Y + 0.1;
  const isAmericano = currentResep?.minuman === "americano";

  lapisan.forEach((l, idx) => {
    const tBot = l.bawah / 100;
    const tTop = (l.bawah + l.tinggi) / 100;
    const yBot = BASE_Y + 0.08 + tBot * INNER_H;
    const yTop = BASE_Y + 0.08 + tTop * INNER_H;
    const h = Math.max(0.03, yTop - yBot);
    const rBot = innerRadiusAt(tBot) - 0.01;
    const rTop = innerRadiusAt(tTop) - 0.01;

    // Silinder terbuka (openEnded = true) agar tidak ada sekat datar di dalam cairan transparan
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 40, 1, true);
    geo.translate(0, h / 2, 0); // pivot di bagian bawah lapisan agar skala Y naik dari dasar

    const targetCol = new THREE.Color(l.warna);
    const baseOpacity = isAmericano && l.k === "kopi"
      ? 0.68
      : (OPASITAS_LAPIS[l.k] ?? 0.74);

    const mat = new THREE.MeshToonMaterial({
      color: isBlended && l.k !== "foam" ? blendColor.clone() : targetCol.clone(),
      gradientMap: toonGradient,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = yBot;
    mesh.scale.y = animatePour ? 0.02 : 1;
    mesh.renderOrder = 4;
    mesh.userData = {
      key: l.k,
      baseColor: targetCol,
      delay: animatePour ? idx * 0.12 : 0,
      progress: animatePour ? 0 : 1,
    };

    liquidGroup.add(mesh);
    layerMeshes.push(mesh);

    // Alas bawah cairan (hanya pada lapisan terbawah)
    if (idx === 0) {
      const botDisc = new THREE.Mesh(
        new THREE.CircleGeometry(rBot, 36),
        new THREE.MeshBasicMaterial({
          color: isBlended ? blendColor.clone() : targetCol.clone(),
          transparent: true,
          opacity: baseOpacity * 0.85,
          depthWrite: false,
        })
      );
      botDisc.rotation.x = Math.PI / 2;
      botDisc.position.y = yBot + 0.002;
      botDisc.renderOrder = 4;
      botDisc.userData = { key: l.k, isCap: true };
      liquidGroup.add(botDisc);
    }

    maxTopY = Math.max(maxTopY, yTop);
  });

  // Permukaan atas cairan (meniskus berwarna + kilau lembut)
  const topLayer = lapisan[lapisan.length - 1];
  const tSurf = (topLayer.bawah + topLayer.tinggi) / 100;
  const rSurf = innerRadiusAt(tSurf) - 0.012;
  const topCol = new THREE.Color(topLayer.warna);
  const topOpacity = topLayer.k === "foam" ? 0.92 : 0.76;

  const surfMesh = new THREE.Mesh(
    new THREE.CircleGeometry(rSurf, 40),
    new THREE.MeshToonMaterial({
      color: isBlended && topLayer.k !== "foam" ? blendColor.clone() : topCol.clone(),
      gradientMap: toonGradient,
      transparent: true,
      opacity: topOpacity,
      depthWrite: false,
    })
  );
  surfMesh.rotation.x = -Math.PI / 2;
  surfMesh.position.y = maxTopY + 0.002;
  surfMesh.renderOrder = 5;
  surfMesh.userData = { key: topLayer.k, isCap: true };
  liquidGroup.add(surfMesh);

  const glossRing = new THREE.Mesh(
    new THREE.RingGeometry(rSurf * 0.78, rSurf * 0.96, 36),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false })
  );
  glossRing.rotation.x = -Math.PI / 2;
  glossRing.position.y = maxTopY + 0.006;
  glossRing.renderOrder = 6;
  liquidGroup.add(glossRing);

  if (animatePour) {
    const colHex = pourHex || lapisan[lapisan.length - 1].warna;
    triggerPour(colHex, maxTopY);
  }

  return maxTopY;
}

function triggerPour(hexColor, surfaceY) {
  pourState.active = true;
  pourState.t = 0;
  pourState.topY = surfaceY;
  pourState.color.set(hexColor);
  pourMesh.material.color.copy(pourState.color);
  pourMesh.visible = true;
  rippleRing.position.y = surfaceY + 0.012;
  rippleRing.visible = true;
}

function updateIce(resep, topY) {
  disposeGroup(iceGroup);
  iceItems = [];

  if (!resep?.minuman || resep.es === "panas") return;
  const count = JUMLAH_ES[resep.es] || 0;
  const rand = acakTetap(count * 73 + 19);

  const iceMatBase = new THREE.MeshStandardMaterial({
    color: 0xf2fcff,
    roughness: 0.14,
    metalness: 0.04,
    emissive: 0xc2ecff,
    emissiveIntensity: 0.24,
    transparent: true,
    opacity: 0.7,
    depthWrite: true,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });

  const topT = Math.min(0.95, Math.max(0.55, (topY - BASE_Y - 0.08) / INNER_H));
  const surfaceCubes = resep.es === "extra_ice" ? 6 : resep.es === "normal" ? 3 : 2;

  for (let i = 0; i < count; i++) {
    const size = (resep.es === "extra_ice" ? 0.27 : 0.28) + rand() * 0.07;
    const geo = new THREE.BoxGeometry(size, size, size);
    const cube = new THREE.Mesh(geo, iceMatBase.clone());
    cube.renderOrder = 2;

    // Inti kristal putih di dalam es agar tetap jelas terlihat menembus kopi gelap
    const core = new THREE.Mesh(new THREE.BoxGeometry(size * 0.56, size * 0.56, size * 0.56), coreMat);
    core.renderOrder = 2;
    cube.add(core);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    edges.renderOrder = 3;
    cube.add(edges);

    const isSurface = i < surfaceCubes;
    let targetY;
    let tHeight;

    if (isSurface) {
      // Es mengapung tepat di permukaan & sebagian menyembul ke atas (sangat kentara di extra/normal)
      const peek = resep.es === "extra_ice" ? 0.06 + rand() * 0.1 : -0.02 + rand() * 0.06;
      targetY = Math.min(BASE_Y + CUP_H - size * 0.38, topY + peek);
      tHeight = Math.min(0.95, (targetY - BASE_Y) / INNER_H);
    } else {
      // Es di bawah permukaan: normal mengisi paruh atas, extra_ice padat sampai setengah-bawah gelas
      const depthSpan = resep.es === "extra_ice" ? 0.56 : 0.34;
      const frac = (i - surfaceCubes) / Math.max(1, count - surfaceCubes);
      tHeight = Math.max(0.28, topT - 0.08 - frac * depthSpan - rand() * 0.05);
      targetY = BASE_Y + 0.14 + tHeight * INNER_H;
    }

    const maxR = Math.max(0.16, innerRadiusAt(tHeight) - size * 0.62);
    // Sebagian besar es menempel dekat dinding gelas agar langsung terlihat dari luar 360°
    const nearWall = i % 3 !== 2;
    const rad = nearWall ? maxR * (0.72 + rand() * 0.25) : rand() * maxR * 0.55;
    const angle = (i / count) * Math.PI * 2 * 2.3 + rand() * 0.45;

    cube.position.set(Math.cos(angle) * rad, targetY + 1.35 + i * 0.08, Math.sin(angle) * rad);
    cube.rotation.set(rand() * 1.4, rand() * 2.2, rand() * 1.4);
    cube.userData = {
      targetY,
      dropDelay: i * 0.032,
      dropped: false,
      phase: rand() * Math.PI * 2,
      baseRotX: cube.rotation.x,
      baseRotZ: cube.rotation.z,
    };
    iceGroup.add(cube);
    iceItems.push(cube);
  }
}

function updateToppings(resep) {
  disposeGroup(toppingGroup);
  toppingItems = [];
  if (!resep?.minuman) return;

  // Boba (mutiara tapioka gelap mengilap — disusun melingkar di dinding bawah gelas + bagian dalam)
  if (resep.topping.includes("boba")) {
    const rand = acakTetap(404);
    const bobaMat = new THREE.MeshStandardMaterial({
      color: 0x221109,
      roughness: 0.22,
      metalness: 0.08,
    });
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xb88b6a });
    const totalBoba = 26;
    const wallRingCount = 16;

    for (let i = 0; i < totalBoba; i++) {
      const r = 0.105 + rand() * 0.018;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), bobaMat);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 8, 8), shineMat);
      dot.position.set(r * 0.45, r * 0.45, r * 0.45);
      pearl.add(dot);

      let angle, dist, targetY;
      if (i < wallRingCount) {
        // 2 baris melingkar menempel dekat dinding gelas agar terlihat jelas lewat cairan transparan
        const row = i < 9 ? 0 : 1;
        const idxInRow = row === 0 ? i : i - 9;
        const rowLen = row === 0 ? 9 : wallRingCount - 9;
        angle = (idxInRow / rowLen) * Math.PI * 2 + row * 0.35 + (rand() - 0.5) * 0.16;
        targetY = BASE_Y + 0.19 + row * 0.18 + rand() * 0.04;
        const tY = (targetY - BASE_Y - 0.08) / INNER_H;
        dist = innerRadiusAt(tY) - r - 0.018;
      } else {
        angle = rand() * Math.PI * 2;
        dist = Math.sqrt(rand()) * (R_BOT - 0.24);
        targetY = BASE_Y + 0.18 + rand() * 0.24;
      }

      pearl.position.set(Math.cos(angle) * dist, targetY + 1.05, Math.sin(angle) * dist);
      pearl.userData = { targetY, delay: i * 0.018, vy: 0 };
      toppingGroup.add(pearl);
      toppingItems.push(pearl);
    }
  }

  // Cincau (potongan dadu gelap mengilap — disusun dekat dinding gelas bawah-tengah agar kentara)
  if (resep.topping.includes("cincau")) {
    const rand = acakTetap(909);
    const cincauMat = new THREE.MeshStandardMaterial({
      color: 0x162415,
      roughness: 0.24,
      metalness: 0.06,
    });
    const cincauEdgeMat = new THREE.LineBasicMaterial({ color: 0x3b5939, transparent: true, opacity: 0.55 });
    const totalCincau = 16;
    const wallCount = 11;

    for (let i = 0; i < totalCincau; i++) {
      const s = 0.175 + rand() * 0.04;
      const geo = new THREE.BoxGeometry(s, s * 0.85, s);
      const cube = new THREE.Mesh(geo, cincauMat);
      cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), cincauEdgeMat));

      let angle, dist, targetY;
      if (i < wallCount) {
        angle = (i / wallCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
        targetY = BASE_Y + 0.24 + (i % 3) * 0.22 + rand() * 0.08;
        const tY = (targetY - BASE_Y - 0.08) / INNER_H;
        dist = innerRadiusAt(tY) - s * 0.65;
      } else {
        angle = rand() * Math.PI * 2;
        dist = Math.sqrt(rand()) * (R_BOT - 0.22);
        targetY = BASE_Y + 0.26 + rand() * 0.48;
      }

      cube.position.set(Math.cos(angle) * dist, targetY + 1.15, Math.sin(angle) * dist);
      cube.rotation.set(rand(), rand(), rand());
      cube.userData = { targetY, delay: i * 0.025, vy: 0 };
      toppingGroup.add(cube);
      toppingItems.push(cube);
    }
  }
}

function applyResep(resep, lapisan, perubahan = {}, oleh = "kamu") {
  const prevMinuman = currentResep?.minuman;
  currentResep = resep;
  currentLapisan = lapisan || [];
  isBlended = false;
  if (statusAduk) statusAduk.hidden = true;

  const hasDrink = Boolean(resep?.minuman);
  if (tombolAduk) tombolAduk.disabled = !hasDrink;

  targetScale = UKURAN_SCALE[resep?.ukuran] || 1.0;
  isHot = Boolean(hasDrink && resep.es === "panas");
  strawGroup.visible = hasDrink && !isHot;
  targetWhipScale = hasDrink && resep.topping.includes("whipped_cream") ? 1.0 : 0.0;
  if (targetWhipScale > 0) whipGroup.visible = true;

  // Tentukan apakah perlu animasi aliran tuang
  const shouldPour = hasDrink && (
    !prevMinuman || perubahan.minuman || perubahan.susu || perubahan.pemanis || perubahan.shot || perubahan.level_gula
  );
  let pourHex = null;
  if (perubahan.susu && resep.susu !== "tanpa_susu") {
    pourHex = resep.susu === "oat" ? "#e8d8ba" : "#f7f1e6";
  } else if (perubahan.pemanis && resep.pemanis !== "tanpa") {
    pourHex = { gula_aren: "#7a4a24", gula_pasir: "#efe6d2", madu: "#e3a62a" }[resep.pemanis];
  } else if (perubahan.shot) {
    pourHex = "#4b2b18";
  }

  const topY = updateLiquidLayers(currentLapisan, shouldPour, pourHex);
  updateIce(resep, topY || BASE_Y + 1.5);
  updateToppings(resep);

  bounceImpulse = 0.14;

  // Koreografi kamera lembut saat AI agent meracik
  if (oleh === "agent" && hasDrink) {
    cameraGlide = {
      t: 0,
      dur: 0.75,
      from: camera.position.clone(),
      to: new THREE.Vector3(1.15, 1.45, 5.75),
    };
  }
}

// ---------- Aksi Aduk / Kocok & Reset Kamera ----------

function adukGelas() {
  if (!currentResep?.minuman || shakeState.active) return;
  shakeState.active = true;
  shakeState.t = 0;
  isBlended = true;
  blendColor = computeBlendedColor(currentLapisan);
  if (statusAduk) statusAduk.hidden = false;
  window.dispatchEvent(new CustomEvent("ngopi:aduk", { detail: { resep: currentResep } }));
}

function resetKamera() {
  cameraGlide = {
    t: 0,
    dur: 0.55,
    from: camera.position.clone(),
    to: new THREE.Vector3(0.35, 1.25, 6.15),
  };
  controls.autoRotate = true;
}

if (tombolAduk) tombolAduk.addEventListener("click", adukGelas);
if (tombolReset) tombolReset.addEventListener("click", resetKamera);

// ---------- Render Loop 60fps ----------

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // 1. Skala ukuran gelas + pantulan elastis
  bounceImpulse = THREE.MathUtils.lerp(bounceImpulse, 0, dt * 7);
  currentScale = THREE.MathUtils.lerp(currentScale, targetScale, dt * 8);
  const s = currentScale + Math.sin(elapsed * 18) * bounceImpulse * 0.25;
  cupGroup.scale.set(s, s, s);
  shadowDisc.scale.setScalar(currentScale * 0.96);

  // 2. Animasi lapisan cairan naik & pencampuran warna saat diaduk
  for (const mesh of layerMeshes) {
    if (mesh.userData.progress < 1) {
      if (mesh.userData.delay > 0) {
        mesh.userData.delay -= dt;
      } else {
        mesh.userData.progress = Math.min(1, mesh.userData.progress + dt * 2.4);
        const eased = 1 - Math.pow(1 - mesh.userData.progress, 3);
        mesh.scale.y = Math.max(0.02, eased);
      }
    }
    if (isBlended && mesh.userData.key !== "foam") {
      mesh.material.color.lerp(blendColor, dt * 3.8);
    }
  }
  if (isBlended) {
    for (const child of liquidGroup.children) {
      if (child.userData?.isCap && child.userData.key !== "foam" && child.material?.color) {
        child.material.color.lerp(blendColor, dt * 3.8);
      }
    }
  }

  // 3. Animasi aliran tuang + cincin riak
  if (pourState.active) {
    pourState.t += dt;
    const p = pourState.t / pourState.dur;
    if (p >= 1) {
      pourState.active = false;
      pourMesh.visible = false;
      rippleRing.visible = false;
    } else {
      const streamH = Math.max(0.2, 2.7 - pourState.topY);
      pourMesh.scale.set(Math.sin(p * Math.PI) * 1.15, streamH / 2.3, Math.sin(p * Math.PI) * 1.15);
      pourMesh.position.y = pourState.topY + streamH / 2;
      const rs = 0.6 + p * 3.2;
      rippleRing.scale.setScalar(rs);
      rippleRing.material.opacity = (1 - p) * 0.7;
    }
  }

  // 4. Es batu jatuh lalu mengambang pelan
  for (const cube of iceItems) {
    const u = cube.userData;
    if (!u.dropped) {
      if (u.dropDelay > 0) {
        u.dropDelay -= dt;
      } else {
        cube.position.y = THREE.MathUtils.lerp(cube.position.y, u.targetY, dt * 9);
        if (Math.abs(cube.position.y - u.targetY) < 0.02) u.dropped = true;
      }
    } else {
      const shakeBoost = shakeState.active ? 0.09 : 0.025;
      cube.position.y = u.targetY + Math.sin(elapsed * 2.4 + u.phase) * shakeBoost;
      cube.rotation.x = u.baseRotX + Math.sin(elapsed * 1.7 + u.phase) * 0.08;
      cube.rotation.z = u.baseRotZ + Math.cos(elapsed * 1.5 + u.phase) * 0.08;
    }
  }

  // 5. Topping boba & cincau jatuh ke dasar
  for (const item of toppingItems) {
    const u = item.userData;
    if (u.delay > 0) {
      u.delay -= dt;
    } else {
      item.position.y = THREE.MathUtils.lerp(item.position.y, u.targetY, dt * 10);
    }
  }

  // 6. Whipped cream pop-in/out
  currentWhipScale = THREE.MathUtils.lerp(currentWhipScale, targetWhipScale, dt * 9);
  whipGroup.scale.setScalar(Math.max(0.001, currentWhipScale));
  if (targetWhipScale === 0 && currentWhipScale < 0.02) whipGroup.visible = false;

  // 7. Partikel uap panas
  steamGroup.children.forEach((puff) => {
    if (!isHot) {
      puff.material.opacity = THREE.MathUtils.lerp(puff.material.opacity, 0, dt * 6);
      return;
    }
    const u = puff.userData;
    const cycle = ((elapsed * 0.55 + u.phase) % 2.4) / 2.4;
    puff.position.set(
      u.xOff + Math.sin(elapsed * 2.2 + u.phase) * 0.14,
      BASE_Y + CUP_H + 0.15 + cycle * 1.15,
      u.zOff + Math.cos(elapsed * 1.8 + u.phase) * 0.1
    );
    puff.scale.setScalar(0.6 + cycle * 0.8);
    puff.material.opacity = Math.sin(cycle * Math.PI) * 0.48;
  });

  // 8. Animasi kocok / aduk gelas
  if (shakeState.active) {
    shakeState.t += dt;
    const p = shakeState.t / shakeState.dur;
    if (p >= 1) {
      shakeState.active = false;
      cupGroup.position.set(0, 0, 0);
      cupGroup.rotation.set(0, 0, 0);
    } else {
      const decay = 1 - p;
      cupGroup.rotation.z = Math.sin(p * Math.PI * 10) * 0.24 * decay;
      cupGroup.rotation.y = Math.sin(p * Math.PI * 4) * 0.55 * decay;
      cupGroup.position.y = Math.abs(Math.sin(p * Math.PI * 6)) * 0.22 * decay;
    }
  } else if (celebrateState.active) {
    celebrateState.t += dt;
    const p = celebrateState.t / celebrateState.dur;
    if (p >= 1) {
      celebrateState.active = false;
      cupGroup.position.y = 0;
      cupGroup.rotation.y = 0;
    } else {
      cupGroup.position.y = Math.sin(p * Math.PI) * 0.55;
      cupGroup.rotation.y = p * Math.PI * 2;
    }
  } else {
    // Mengambang super halus saat idle
    cupGroup.position.y = Math.sin(elapsed * 1.6) * 0.035;
  }

  // 9. Camera glide halus (reset / koreografi agent)
  if (cameraGlide) {
    cameraGlide.t += dt;
    const p = Math.min(1, cameraGlide.t / cameraGlide.dur);
    const eased = 1 - Math.pow(1 - p, 3);
    camera.position.lerpVectors(cameraGlide.from, cameraGlide.to, eased);
    if (p >= 1) cameraGlide = null;
  }

  controls.update();
  renderer.render(scene, camera);
}

// ---------- Boot & Event Listeners ----------

try {
  initScene();
  buildCup();
  animate();

  // Sinkronisasi awal
  const awal = ambilResep();
  if (awal) applyResep(awal, [], {}, "init");

  window.addEventListener("ngopi:siap", (e) => {
    const { resep, lapisan } = e.detail;
    applyResep(resep, lapisan, {}, "init");
  });

  window.addEventListener("ngopi:racik", (e) => {
    const { resep, lapisan, perubahan, oleh } = e.detail;
    applyResep(resep, lapisan, perubahan, oleh);
  });

  window.addEventListener("ngopi:kosongkan", (e) => {
    applyResep(e.detail.resep, [], {}, "kamu");
  });

  window.addEventListener("ngopi:checkout", () => {
    celebrateState.active = true;
    celebrateState.t = 0;
  });
} catch (err) {
  console.warn("[Ngopi Rek! 3D] Fallback ke mode 2D:", err);
  panggung.classList.remove("mode-3d");
}
