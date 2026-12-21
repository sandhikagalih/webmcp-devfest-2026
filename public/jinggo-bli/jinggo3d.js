// Panggung 3D "Jinggo, Bli!" — Three.js (vanilla ES modules), gaya toon + garis tinta seperti gelas Ngopi Rek!.
// Semua objek dibuat prosedural (tanpa file model). Dipakai lewat createJinggoStage(container):
//   stage.terapkan(visual, { oleh })  // visual = { porsi, lauk[], dobel[], sambal, level_pedas } | null
//   stage.sajikan({ nama, penyajian }) // dibungkus daun + lidi + label, atau makan di sini (bendera nama)
//   stage.kosongkan()                  // daun kosong lagi
// Setelah sajikan(), racikan berikutnya otomatis memakai tampah baru (yang lama "diantar" keluar).
//   stage.resetKamera()

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const INK = 0x1e1e1e;

// ---------- utilitas ----------
const E = {
  lin: (t) => t,
  inQuad: (t) => t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function acak(benih) { let s = benih % 233280; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
function kanvas(w, h, gambar) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  gambar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const RAMP = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
})();
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...extra });
const tinta = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
function garis(mesh, k = 1.05) { const o = new THREE.Mesh(mesh.geometry, tinta); o.scale.setScalar(k); o.raycast = () => {}; mesh.add(o); return mesh; }
function buang(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material !== tinta) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (!m.userData.shared) m.dispose(); });
  });
  obj.removeFromParent();
}

// tampah: cekungan landai; daun & lauk mengikuti permukaannya
const TAMPAH_R = 2.42;
const tinggiTampah = (r) => 0.034 * r * r;
const tinggiDaun = (r) => tinggiTampah(r) + 0.035;

// slot lauk mengelilingi nasi (sudut: 0 = kanan, 90 = depan/kamera)
const SLOT = {
  mi_goreng: { a: 142, r: 1.2 },
  ayam_suwir: { a: 190, r: 1.22 },
  telur_dadar: { a: 101, r: 1.22 },
  serundeng: { a: 62, r: 1.22 },
  sambal: { a: 28, r: 1.0 },
  sate_lilit: { a: 350, r: 1.25 },
  tempe_orek: { a: 312, r: 1.18 },
  kacang: { a: 262, r: 1.2 },
  kerupuk: { a: 228, r: 0.86 },
};
function posisiSlot(id) {
  const s = SLOT[id]; const a = (s.a * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * s.r, tinggiDaun(s.r), Math.sin(a) * s.r);
}

// ======================================================================
export function createJinggoStage(container, opsi = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opsi.capture });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const ARAH_AWAL = new THREE.Vector3(0.02, 0.6, 0.8).normalize();
  let jarakPas = 8;
  camera.position.copy(ARAH_AWAL).multiplyScalar(jarakPas);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.075; controls.enablePan = false;
  controls.minDistance = 4.2; controls.maxDistance = 10; controls.minPolarAngle = 0.35; controls.maxPolarAngle = Math.PI * 0.42;
  controls.target.set(0, 0.25, 0);
  controls.autoRotate = opsi.autoRotate !== false; controls.autoRotateSpeed = 0.55;
  let jedaPutar;
  controls.addEventListener("start", () => { controls.autoRotate = false; clearTimeout(jedaPutar); });
  controls.addEventListener("end", () => { clearTimeout(jedaPutar); jedaPutar = setTimeout(() => (controls.autoRotate = opsi.autoRotate !== false), 3500); });

  scene.add(new THREE.AmbientLight(0xffffff, 0.92));
  const key = new THREE.DirectionalLight(0xfffaf0, 1.4); key.position.set(4, 8, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xd4f1ff, 0.6); rim.position.set(-5, 3, -4); scene.add(rim);

  const titikKamera = (arah, f = 1) => arah.clone().normalize().multiplyScalar(jarakPas * f).add(controls.target);
  let sudahUkur = false;
  function ukur() {
    const w = container.clientWidth || 640, h = container.clientHeight || 480;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
    const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    jarakPas = Math.max(2.75 / Math.tan(hf / 2), 2.0 / Math.tan(vf / 2)) * 1.04;
    controls.minDistance = jarakPas * 0.5; controls.maxDistance = jarakPas * 1.5;
    if (!sudahUkur) { camera.position.copy(titikKamera(ARAH_AWAL)); sudahUkur = true; }
  }
  ukur(); new ResizeObserver(ukur).observe(container);

  // ---------- sistem tween ----------
  const tweens = [];
  function tween(dur, update, { delay = 0, ease = E.lin, done } = {}) {
    const tw = { t: -delay, dur, update, ease, done }; tweens.push(tw); return tw;
  }
  function jalankanTween(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i]; tw.t += dt; if (tw.t < 0) continue;
      const p = Math.min(1, tw.t / tw.dur); tw.update(tw.ease(p), p);
      if (p >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
  }

  // ---------- 1. tampah anyaman bambu ----------
  const meja = new THREE.Group(); scene.add(meja);
  const texAnyam = kanvas(1024, 1024, (g, w, h) => {
    g.fillStyle = "#8a6534"; g.fillRect(0, 0, w, h);
    const sel = 46, pal = ["#e2c088", "#d5af72", "#c99f5f", "#e9cd97"]; const r = acak(7);
    for (let i = 0; i < w / sel + 1; i++) for (let j = 0; j < h / sel + 1; j++) {
      const x = i * sel, y = j * sel; const hor = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        g.fillStyle = pal[Math.floor(r() * pal.length)];
        if (hor) g.fillRect(x + 1, y + 1 + k * (sel / 3), sel - 2, sel / 3 - 3); else g.fillRect(x + 1 + k * (sel / 3), y + 1, sel / 3 - 3, sel - 2);
      }
      g.fillStyle = "rgba(255,255,255,.18)"; if (hor) g.fillRect(x + 3, y + 3, sel - 6, 2); else g.fillRect(x + 3, y + 3, 2, sel - 6);
    }
  });
  texAnyam.wrapS = texAnyam.wrapT = THREE.RepeatWrapping;
  {
    const geo = new THREE.RingGeometry(0.001, TAMPAH_R, 96, 28); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position; const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, tinggiTampah(Math.hypot(x, z))); uv.setXY(i, x / 1.7 + 0.5, z / 1.7 + 0.5); }
    geo.computeVertexNormals();
    const alas = new THREE.Mesh(geo, toon(0xffffff, { map: texAnyam, side: THREE.DoubleSide })); meja.add(alas);
    const texBibir = kanvas(512, 64, (g, w, h) => {
      g.fillStyle = "#b88a4c"; g.fillRect(0, 0, w, h);
      for (let x = -h; x < w; x += 22) { g.fillStyle = "#e0bd82"; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 14, h); g.lineTo(x + h + 14, 0); g.lineTo(x + h, 0); g.fill(); }
    });
    texBibir.wrapS = THREE.RepeatWrapping; texBibir.repeat.set(10, 1);
    const yBibir = tinggiTampah(TAMPAH_R);
    const bibir = garis(new THREE.Mesh(new THREE.TorusGeometry(TAMPAH_R, 0.1, 14, 120), toon(0xffffff, { map: texBibir })), 1.0);
    bibir.children[0].scale.set(1.0, 1.0, 1.0); bibir.rotation.x = Math.PI / 2; bibir.position.y = yBibir;
    const tepi = new THREE.Mesh(new THREE.TorusGeometry(TAMPAH_R + 0.012, 0.118, 10, 120), tinta); tepi.rotation.x = Math.PI / 2; tepi.position.y = yBibir;
    meja.add(tepi, bibir);
    const bayang = new THREE.Mesh(new THREE.CircleGeometry(TAMPAH_R * 1.04, 64), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.12 }));
    bayang.rotation.x = -Math.PI / 2; bayang.position.y = -0.09; meja.add(bayang);
  }

  // ---------- hidangan (bisa dibungkus & melompat) ----------
  const hidangan = new THREE.Group(); scene.add(hidangan);
  const daunGrup = new THREE.Group(); hidangan.add(daunGrup);
  const makanan = new THREE.Group(); hidangan.add(makanan);
  const dekor = new THREE.Group(); hidangan.add(dekor);

  // ---------- 2. daun pisang (2 lembar, bisa melipat jadi bungkusan) ----------
  function texDaun(benih) {
    return kanvas(1024, 768, (g, w, h) => {
      const r = acak(benih);
      g.clearRect(0, 0, w, h);
      // bentuk lembar: persegi panjang membulat, ujung sobek bergelombang
      const path = new Path2D(); const m = 26, pts = [];
      for (let i = 0; i <= 40; i++) pts.push([m + (w - 2 * m) * (i / 40), m + 6 * Math.sin(i * 1.7) * (r() * 0.6 + 0.4)]);
      for (let i = 0; i <= 30; i++) pts.push([w - m - 10 * Math.abs(Math.sin(i * 2.3 + r())) - 4 * r(), m + (h - 2 * m) * (i / 30)]);
      for (let i = 40; i >= 0; i--) pts.push([m + (w - 2 * m) * (i / 40), h - m - 6 * Math.sin(i * 1.3) * (r() * 0.6 + 0.4)]);
      for (let i = 30; i >= 0; i--) pts.push([m + 10 * Math.abs(Math.sin(i * 2.9 + r())) + 4 * r(), m + (h - 2 * m) * (i / 30)]);
      path.moveTo(...pts[0]); pts.forEach((p) => path.lineTo(...p)); path.closePath();
      g.save(); g.clip(path);
      const gr = g.createLinearGradient(0, 0, w * 0.3, h); gr.addColorStop(0, "#4fae3f"); gr.addColorStop(0.55, "#3f9a35"); gr.addColorStop(1, "#2f7f2b");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // urat daun sejajar
      for (let x = -h * 0.4; x < w + 20; x += 11 + r() * 5) {
        g.strokeStyle = r() > 0.75 ? "rgba(200,245,170,.55)" : "rgba(160,225,130,.35)"; g.lineWidth = r() > 0.8 ? 2.4 : 1.4;
        g.beginPath(); g.moveTo(x, h + 10); g.lineTo(x + h * 0.4, -10); g.stroke();
      }
      // kilau
      g.fillStyle = "rgba(255,255,255,.10)"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w * (0.2 + r() * 0.6), h * (0.2 + r() * 0.6), 160, 26, -1.1, 0, 6.3); g.fill(); }
      g.restore();
      g.lineWidth = 12; g.strokeStyle = "#1e1e1e"; g.stroke(path);
    });
  }
  const B = 0.68, H = 0.44; // ukuran bungkusan (setengah lebar, tinggi)
  const daun = [];
  function buatDaun(w, d, rotY, benih, lapis) {
    const tex = texDaun(benih);
    const geo = new THREE.PlaneGeometry(w, d, 72, 54); geo.rotateX(-Math.PI / 2); geo.rotateY(rotY);
    const p = geo.attributes.position; const n = p.count;
    const buka = new Float32Array(n * 3), s = new Float32Array(n), dir = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      const y = tinggiDaun(r) + lapis * 0.012 + 0.025 * Math.sin(x * 3.1 + z * 2.3) * clamp01(r - 0.9);
      buka[i * 3] = x; buka[i * 3 + 1] = y; buka[i * 3 + 2] = z;
      const m = Math.max(Math.abs(x), Math.abs(z)) || 1e-6; s[i] = m - B; dir[i * 2] = x / m; dir[i * 2 + 1] = z / m;
      p.setY(i, y);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, toon(0xffffff, { map: tex, side: THREE.DoubleSide, alphaTest: 0.5, transparent: false }));
    mesh.userData = { buka, s, dir, lapis };
    daunGrup.add(mesh); daun.push(mesh); return mesh;
  }
  buatDaun(4.35, 3.15, 0.32, 11, 0);
  buatDaun(4.1, 2.9, -1.12, 23, 1);

  let lipat = 0; // 0 = terbuka, 1 = terbungkus
  function terapkanLipat(w) {
    lipat = w;
    const e1 = E.inOutCubic(clamp01(w / 0.5)), e2 = E.inOutCubic(clamp01((w - 0.3) / 0.7));
    const t1 = e1 * Math.PI / 2, t2 = e2 * Math.PI / 2;
    for (const mesh of daun) {
      const { buka, s, dir, lapis } = mesh.userData; const p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const bx = buka[i * 3], by = buka[i * 3 + 1], bz = buka[i * 3 + 2], si = s[i];
        if (si <= 0) { p.setXYZ(i, bx, by + (0.02 + lapis * 0.004 - by) * e1, bz); continue; }
        let R, Y;
        if (si <= H || t2 === 0) { R = B + si * Math.cos(t1); Y = 0.02 + si * Math.sin(t1); }
        else {
          const hx = B + H * Math.cos(t1), hy = 0.02 + H * Math.sin(t1), L = si - H, phi = t1 + t2;
          R = hx + L * Math.cos(phi); Y = hy + L * Math.sin(phi) + (0.012 + L * 0.03 + lapis * 0.01) * e2;
        }
        Y += (by - 0.02) * (1 - e1);
        R = Math.max(0.03, R);
        p.setXYZ(i, dir[i * 2] * R, Y, dir[i * 2 + 1] * R);
      }
      p.needsUpdate = true; mesh.geometry.computeVertexNormals();
    }
  }

  // ---------- 3. nasi cetak berbutir ----------
  function buatNasi() {
    const g = new THREE.Group();
    const prof = [[0.74, 0], [0.75, 0.04], [0.735, 0.16], [0.7, 0.33], [0.63, 0.5], [0.52, 0.64], [0.38, 0.73], [0.2, 0.775], [0, 0.78]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 64);
    const dasar = garis(new THREE.Mesh(geo, toon(0xf6f1e4)), 1.03); g.add(dasar);
    // butir nasi di permukaan
    const r = acak(101), N = 620;
    const butir = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.026, 0.06, 2, 6), toon(0xffffff), N);
    const o = new THREE.Object3D(), up = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const t = Math.sqrt(r()) * 0.98, a = r() * Math.PI * 2;
      const seg = Math.min(prof.length - 2, Math.floor(t * (prof.length - 1))), f = t * (prof.length - 1) - seg;
      const R = THREE.MathUtils.lerp(prof[seg].x, prof[seg + 1].x, f), Y = THREE.MathUtils.lerp(prof[seg].y, prof[seg + 1].y, f);
      up.set(Math.cos(a) * R, Y, Math.sin(a) * R);
      o.position.copy(up).multiplyScalar(1.012); o.position.y += 0.008;
      o.rotation.set(r() * 3, r() * 3, r() * 3); o.updateMatrix(); butir.setMatrixAt(i, o.matrix);
      butir.setColorAt(i, new THREE.Color().setHSL(0.11, 0.35, 0.93 + r() * 0.06));
    }
    g.add(butir);
    // bawang goreng + irisan cabai di puncak
    const bw = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.01, 0.03), toon(0xffffff), 34);
    for (let i = 0; i < 34; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.34; o.position.set(Math.cos(a) * d, 0.78 - d * d * 0.5 + 0.02, Math.sin(a) * d);
      o.rotation.set((r() - 0.5) * 0.8, r() * 6.28, (r() - 0.5) * 0.8); o.updateMatrix(); bw.setMatrixAt(i, o.matrix);
      bw.setColorAt(i, new THREE.Color().setHSL(0.07, 0.75, 0.42 + r() * 0.15));
    }
    g.add(bw);
    const cabai = garis(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 10, 24), toon(0xe53935)), 1.12);
    cabai.rotation.set(-Math.PI / 2 + 0.25, 0, 0.3); cabai.position.set(0.04, 0.8, 0.05); g.add(cabai);
    return g;
  }

  // ---------- helper gundukan lauk ----------
  function gundukan(R, Hh, warna, benih = 1) {
    const geo = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = geo.attributes.position; const r = acak(benih);
    for (let i = 0; i < p.count; i++) { const k = 1 + (r() - 0.5) * 0.12; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
    geo.computeVertexNormals();
    const m = garis(new THREE.Mesh(geo, toon(warna)), 1.045); m.scale.set(R, Hh, R * 0.88); return m;
  }
  function sebar(inst, R, Hh, r, { ofsY = 0.01, ratakan = 0.7, warna } = {}) {
    const o = new THREE.Object3D();
    for (let i = 0; i < inst.count; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.95, x = Math.cos(a) * d * R, z = Math.sin(a) * d * R * 0.88;
      const y = Hh * Math.sqrt(Math.max(0, 1 - d * d)) + ofsY * r();
      o.position.set(x, y, z); o.rotation.set((r() - 0.5) * ratakan * 2, r() * 6.28, (r() - 0.5) * ratakan * 2);
      o.scale.setScalar(0.8 + r() * 0.45); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
      if (warna) inst.setColorAt(i, warna(r));
    }
    inst.instanceMatrix.needsUpdate = true; return inst;
  }

  // ---------- 4. lauk ----------
  const BANGUN = {
    ayam_suwir() {
      const g = new THREE.Group(), r = acak(201), R = 0.46, Hh = 0.24;
      g.add(gundukan(R, Hh, 0xd96a2c, 3));
      for (let v = 0; v < 3; v++) {
        const geo = new THREE.CapsuleGeometry(0.022, 0.3, 2, 5); const p = geo.attributes.position; const k = (v - 1) * 1.6 + 0.4;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + k * y * y); }
        geo.computeVertexNormals(); geo.rotateX(Math.PI / 2);
        g.add(sebar(new THREE.InstancedMesh(geo, toon(0xffffff), 34), R, Hh, r, { ofsY: 0.05, ratakan: 0.35, warna: (q) => new THREE.Color().setHSL(0.045 + q() * 0.03, 0.72, 0.42 + q() * 0.16) }));
      }
      g.add(sebar(new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.02, 0.03), toon(0xc62828), 10), R * 0.8, Hh, r, { ofsY: 0.05 }));
      return g;
    },
    mi_goreng() {
      const g = new THREE.Group(), r = acak(301), R = 0.5, Hh = 0.26;
      g.add(gundukan(R, Hh, 0xe7b545, 5));
      const geos = [[], []];
      for (let i = 0; i < 26; i++) {
        const a0 = r() * 6.28, d0 = r() * 0.6, x0 = Math.cos(a0) * d0 * R, z0 = Math.sin(a0) * d0 * R * 0.85, arah = r() * 6.28;
        const pts = [], L = 0.55 + r() * 0.4, frek = 9 + r() * 6, amp = 0.035 + r() * 0.02;
        for (let k = 0; k <= 30; k++) {
          const t = k / 30, px = x0 + Math.cos(arah) * (t - 0.5) * L - Math.sin(arah) * Math.sin(t * frek) * amp;
          const pz = z0 + Math.sin(arah) * (t - 0.5) * L + Math.cos(arah) * Math.sin(t * frek) * amp;
          const dd = Math.min(0.99, Math.hypot(px / R, pz / (R * 0.88)));
          pts.push(new THREE.Vector3(px, Hh * Math.sqrt(1 - dd * dd) + 0.02 + 0.015 * Math.sin(t * frek * 1.3), pz));
        }
        geos[i % 4 === 0 ? 1 : 0].push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.022, 6));
      }
      g.add(new THREE.Mesh(mergeGeometries(geos[0]), toon(0xf4cd5a)));
      g.add(new THREE.Mesh(mergeGeometries(geos[1]), toon(0xd9a233)));
      g.add(sebar(new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.008, 0.04), toon(0x43a047), 8), R * 0.8, Hh, r, { ofsY: 0.05 }));
      return g;
    },
    tempe_orek() {
      const g = new THREE.Group(), r = acak(401), R = 0.44, Hh = 0.22;
      g.add(gundukan(R, Hh, 0x8a4b1c, 7));
      g.add(sebar(new THREE.InstancedMesh(new RoundedBoxGeometry(0.11, 0.065, 0.08, 2, 0.018), toon(0xffffff), 46), R, Hh, r, { ofsY: 0.04, ratakan: 0.6, warna: (q) => new THREE.Color().setHSL(0.07, 0.62, 0.28 + q() * 0.12) }));
      const kacang = new THREE.SphereGeometry(0.045, 12, 8); kacang.scale(1.45, 0.85, 1);
      g.add(sebar(new THREE.InstancedMesh(kacang, toon(0x9b3f22), 12), R * 0.9, Hh, r, { ofsY: 0.05 }));
      g.add(sebar(new THREE.InstancedMesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), toon(0xe53935), 7), R * 0.8, Hh, r, { ofsY: 0.06 }));
      return g;
    },
    serundeng() {
      const g = new THREE.Group(), r = acak(501), R = 0.44, Hh = 0.2;
      g.add(gundukan(R, Hh, 0xb3742c, 9));
      g.add(sebar(new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.011, 0.014), toon(0xffffff), 420), R, Hh, r, { ofsY: 0.03, ratakan: 1.2, warna: (q) => new THREE.Color().setHSL(0.08, 0.6, 0.3 + q() * 0.2) }));
      return g;
    },
    telur_dadar() {
      const g = new THREE.Group(), r = acak(601);
      const tex = kanvas(256, 64, (c, w, h) => { c.fillStyle = "#ffd54a"; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(190,120,20,${0.15 + r() * 0.25})`; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 4, 0, 6.3); c.fill(); } });
      for (let i = 0; i < 9; i++) {
        const geo = new THREE.BoxGeometry(0.62, 0.018, 0.085, 24, 1, 1); const p = geo.attributes.position; const fase = r() * 6;
        for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setY(k, p.getY(k) + 0.035 * Math.sin(x * 9 + fase) + 0.18 * (0.1 - x * x)); }
        geo.computeVertexNormals();
        const strip = garis(new THREE.Mesh(geo, toon(0xffffff, { map: tex })), 1.07);
        strip.position.set((r() - 0.5) * 0.25, 0.03 + i * 0.022, (i - 4) * 0.075 + (r() - 0.5) * 0.03);
        strip.rotation.y = (r() - 0.5) * 0.7 + 0.3; g.add(strip);
      }
      return g;
    },
    sate_lilit() {
      const g = new THREE.Group();
      const texDaging = kanvas(256, 512, (c, w, h) => {
        const rr = acak(77); c.fillStyle = "#e3a85a"; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(120,55,15,${0.25 + rr() * 0.35})`; c.beginPath(); c.ellipse(rr() * w, rr() * h, 18 + rr() * 30, 6 + rr() * 8, rr() * 3, 0, 6.3); c.fill(); }
        for (let y = 0; y < h; y += 34) { c.fillStyle = "rgba(255,230,170,.35)"; c.fillRect(0, y, w, 6); }
      });
      for (let j = 0; j < 2; j++) {
        const sate = new THREE.Group();
        const stick = new THREE.CylinderGeometry(0.032, 0.045, 1.7, 10, 10); const p = stick.attributes.position; const col = [];
        const c1 = new THREE.Color("#f1ecc0"), c2 = new THREE.Color("#7cb342");
        for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 0.85) / 1.7; const c = c1.clone().lerp(c2, clamp01((t - 0.35) / 0.6)); col.push(c.r, c.g, c.b); }
        stick.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        sate.add(garis(new THREE.Mesh(stick, toon(0xffffff, { vertexColors: true })), 1.16));
        const prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24; prof.push(new THREE.Vector2(0.13 * Math.sin(Math.PI * t) ** 0.55 + 0.01, (t - 0.5) * 0.92)); }
        const dg = new THREE.LatheGeometry(prof, 32); const q = dg.attributes.position;
        for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a + y * 30); q.setX(i, x * k); q.setZ(i, z * k); }
        dg.computeVertexNormals();
        const daging = garis(new THREE.Mesh(dg, toon(0xffffff, { map: texDaging })), 1.05); daging.position.y = -0.42; sate.add(daging);
        sate.rotation.set(0, 0, -Math.PI / 2 - 0.05); sate.rotation.order = "YXZ";
        sate.position.set(0.42, 0.15 + j * 0.02, (j - 0.5) * 0.36);
        const wrap = new THREE.Group(); wrap.add(sate); wrap.rotation.y = -0.12 + j * 0.05; g.add(wrap);
      }
      return g;
    },
    kacang() {
      const g = new THREE.Group(), r = acak(701), R = 0.3, Hh = 0.13;
      g.add(gundukan(R, Hh, 0x9b4a24, 13));
      const geo = new THREE.SphereGeometry(0.05, 14, 10); geo.scale(1.5, 0.9, 1);
      g.add(sebar(new THREE.InstancedMesh(geo, toon(0xffffff), 26), R, Hh, r, { ofsY: 0.04, warna: (q) => (q() > 0.75 ? new THREE.Color("#f1d9a8") : new THREE.Color().setHSL(0.04, 0.55, 0.32 + q() * 0.1)) }));
      return g;
    },
    kerupuk() {
      const g = new THREE.Group();
      const tex = kanvas(256, 256, (c, w, h) => { const r = acak(9); c.fillStyle = "#f7e9c6"; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = "rgba(200,170,110,.6)"; c.lineWidth = 2; c.beginPath(); c.arc(r() * w, r() * h, 4 + r() * 10, 0, 6.3); c.stroke(); } });
      const geo = new THREE.CircleGeometry(0.34, 48, 0, Math.PI * 2); const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), d = Math.hypot(x, y); const k = 1 + 0.08 * Math.sin(a * 7) * (d / 0.34); p.setXYZ(i, x * k, y * k, 0.05 * Math.sin(a * 3) * d / 0.34); }
      geo.computeVertexNormals();
      const k = garis(new THREE.Mesh(geo, toon(0xffffff, { map: tex, side: THREE.DoubleSide })), 1.05);
      k.rotation.set(-0.45, 0.4, 0); k.position.y = 0.3; g.add(k); return g;
    },
  };

  // ---------- 5. sambal ----------
  function buatSambal(jenis, level) {
    const g = new THREE.Group(), r = acak(801 + level * 13), skala = 0.82 + level * 0.06;
    const minyak = new THREE.Mesh(new THREE.CircleGeometry(0.34 * skala, 32), new THREE.MeshBasicMaterial({ color: 0xe65100, transparent: true, opacity: 0.35 }));
    minyak.rotation.x = -Math.PI / 2; minyak.position.y = 0.006; g.add(minyak);
    if (jenis === "sambal_matah") {
      const bawang = new THREE.InstancedMesh(new THREE.TorusGeometry(0.06, 0.013, 8, 18), toon(0xf3d3dc), 20);
      g.add(sebar(bawang, 0.28 * skala, 0.12, r, { ofsY: 0.06, ratakan: 1 }));
      g.add(sebar(new THREE.InstancedMesh(new THREE.TorusGeometry(0.035, 0.012, 8, 14), toon(0xe53935), 4 + level * 3), 0.26 * skala, 0.12, r, { ofsY: 0.08, ratakan: 1 }));
      g.add(sebar(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 6), toon(0xc5e1a5), 14), 0.26 * skala, 0.12, r, { ofsY: 0.08, ratakan: 1.4 }));
    } else {
      for (let i = 0; i < 6; i++) {
        const geo = new THREE.IcosahedronGeometry(0.11 + r() * 0.04, 2); const p = geo.attributes.position;
        for (let k = 0; k < p.count; k++) { const f = 1 + (r() - 0.5) * 0.18; p.setXYZ(k, p.getX(k) * f, p.getY(k) * f * 0.7, p.getZ(k) * f); }
        geo.computeVertexNormals();
        const blob = garis(new THREE.Mesh(geo, toon(i % 2 ? 0xc62828 : 0xd84315)), 1.06);
        const a = (i / 6) * 6.28 + r(); const d = i === 0 ? 0 : 0.13; blob.position.set(Math.cos(a) * d * skala, 0.06 + (i === 0 ? 0.06 : 0), Math.sin(a) * d * skala);
        blob.scale.setScalar(skala); g.add(blob);
      }
      g.add(sebar(new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 6, 4), toon(0xffe082), 18), 0.25 * skala, 0.16, r, { ofsY: 0.05 }));
    }
    for (let i = 0; i < level; i++) {
      const c = new THREE.Group();
      const badan = garis(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.15, 4, 8), toon(0xe53935)), 1.12); badan.rotation.z = Math.PI / 2; c.add(badan);
      const tangkai = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.06, 8), toon(0x2e7d32)); tangkai.rotation.z = Math.PI / 2; tangkai.position.x = 0.11; c.add(tangkai);
      const a = r() * 6.28; c.position.set(Math.cos(a) * 0.2 * skala, 0.16 + r() * 0.04, Math.sin(a) * 0.2 * skala); c.rotation.set((r() - 0.5) * 0.5, r() * 6.28, 0.15); g.add(c);
    }
    g.userData.api = level >= 4; // api kecil untuk level tinggi
    return g;
  }

  // ---------- 6. uap & api ----------
  const uap = new THREE.Group(); hidangan.add(uap);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1 + (i % 3) * 0.03, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    m.userData = { fase: i * 0.9, x: (i % 3 - 1) * 0.22, z: ((i + 1) % 3 - 1) * 0.16 }; uap.add(m);
  }
  const api = new THREE.Group(); hidangan.add(api);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff7043 : 0xffca28, transparent: true, opacity: 0 }));
    m.userData = { fase: i * 0.55 }; api.add(m);
  }

  // ---------- 7. bungkus: lidi + label ----------
  function texLabel(nama) {
    return kanvas(512, 260, (g, w, h) => {
      g.fillStyle = "#1e1e1e"; g.beginPath(); g.roundRect(18, 18, w - 26, h - 26, 26); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(8, 8, w - 26, h - 26, 26); g.fill(); g.lineWidth = 9; g.strokeStyle = "#1e1e1e"; g.stroke();
      ["#4285f4", "#ea4335", "#fbbc04", "#34a853"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(196 + i * 36, 52, 10, 0, 6.3); g.fill(); g.lineWidth = 3; g.stroke(); });
      g.fillStyle = "#1e1e1e"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 50px 'Google Sans', system-ui, sans-serif"; g.fillText("{ Jinggo, Bli! }", w / 2 - 9, 112);
      g.font = "700 34px 'Google Sans', system-ui, sans-serif"; g.fillStyle = "#1a73e8"; g.fillText(nama ? `a.n. ${nama}`.slice(0, 20) : "siap diantar", w / 2 - 9, 164);
      g.font = "600 22px 'Roboto Mono', monospace"; g.fillStyle = "#5f6368"; g.fillText("DevFest Bali '26 · WebMCP", w / 2 - 9, 210);
    });
  }
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.58), new THREE.MeshBasicMaterial({ map: texLabel(""), transparent: true }));
  label.rotation.x = -Math.PI / 2; label.position.set(0, H + 0.075, 0.14); label.visible = false; dekor.add(label);
  const lidi = new THREE.Group();
  { const batang = garis(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.3, 8), toon(0xb0864b)), 1.3); lidi.add(batang);
    const ujung = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 8), toon(0xb0864b)); ujung.position.y = -0.69; ujung.rotation.x = Math.PI; lidi.add(ujung); }
  lidi.visible = false; dekor.add(lidi);
  // bendera nama untuk "makan di sini"
  const bendera = new THREE.Group();
  { const tiang = garis(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.05, 8), toon(0xb0864b)), 1.3); tiang.position.y = 0.52; bendera.add(tiang);
    const kain = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.49), new THREE.MeshBasicMaterial({ map: texLabel(""), transparent: true, side: THREE.DoubleSide }));
    kain.position.set(0.5, 0.8, 0); bendera.add(kain); bendera.userData.kain = kain; }
  bendera.visible = false; dekor.add(bendera);

  // ---------- state & resep ----------
  let resep = null, nasi = null, sambal = null, kunciSambal = "";
  const lauk = new Map();
  let porsiSkala = 1, terbungkus = false, selesai = false;

  function masukJatuh(obj, { delay = 0, tinggi = 2.6, dur = 0.5 } = {}) {
    const dasarY = obj.position.y; obj.position.y = dasarY + tinggi; obj.visible = false;
    tween(dur, (e) => { obj.visible = true; obj.position.y = dasarY + tinggi * (1 - e); obj.rotation.z = (1 - e) * 0.35; }, {
      delay, ease: E.inQuad,
      done: () => {
        obj.position.y = dasarY; obj.rotation.z = 0;
        tween(0.5, (_, p) => { const s = Math.exp(-p * 6) * Math.sin(p * Math.PI * 3); obj.scale.set(1 + 0.2 * s, 1 - 0.32 * s, 1 + 0.2 * s); }, { done: () => obj.scale.set(1, 1, 1) });
      },
    });
  }
  function keluar(obj, delay = 0) {
    tween(0.32, (e) => { obj.scale.setScalar(Math.max(0.001, 1 - e)); obj.position.y += 0.02; }, { delay, ease: E.inQuad, done: () => buang(obj) });
  }
  function masukGeser(obj, delay = 0) {
    const akhir = obj.position.clone(); const awal = akhir.clone().add(new THREE.Vector3(3.2, 1.2, 0)); obj.position.copy(awal); obj.visible = false;
    tween(0.65, (e) => { obj.visible = true; obj.position.lerpVectors(awal, akhir, e); obj.rotation.y = (1 - e) * 0.9; }, { delay, ease: E.outBack });
  }

  function munculNasi(delay = 0) {
    nasi = buatNasi(); nasi.position.set(0, tinggiDaun(0), 0); nasi.scale.setScalar(0.001); makanan.add(nasi);
    // cetakan nasi turun, lalu diangkat
    const cetak = new THREE.Group();
    const prof = [[0.8, 0], [0.78, 0.35], [0.7, 0.62], [0.52, 0.8], [0.3, 0.88], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y));
    const mangkuk = garis(new THREE.Mesh(new THREE.LatheGeometry(prof, 48), toon(0xcfd8dc, { side: THREE.DoubleSide })), 1.03); cetak.add(mangkuk);
    const pegangan = garis(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 10, 24), toon(0xb0bec5)), 1.1); pegangan.position.y = 0.95; cetak.add(pegangan);
    cetak.position.set(0, 3, 0); cetak.scale.setScalar(porsiSkala * 1.03); cetak.visible = false; dekor.add(cetak);
    tween(0.4, (e) => { cetak.visible = true; cetak.position.y = 3 - (3 - tinggiDaun(0)) * e; }, { delay, ease: E.inQuad, done: () => {
      tween(0.18, (_, p) => { const s = Math.sin(p * Math.PI); cetak.scale.set(porsiSkala * (1 + 0.08 * s), porsiSkala * (1 - 0.1 * s), porsiSkala * (1 + 0.08 * s)); });
      nasi.scale.setScalar(porsiSkala);
      tween(0.45, (e) => { cetak.position.y = tinggiDaun(0) + e * 2.6; cetak.rotation.z = e * 0.4; }, { delay: 0.22, ease: E.inOutCubic, done: () => buang(cetak) });
      tween(0.55, (_, p) => { const s = Math.exp(-p * 5) * Math.sin(p * Math.PI * 3); nasi.scale.set(porsiSkala * (1 + 0.12 * s), porsiSkala * (1 - 0.16 * s), porsiSkala * (1 + 0.12 * s)); }, { delay: 0.3 });
    } });
  }

  function buatLauk(id, delay) {
    const slot = new THREE.Group(); slot.position.copy(posisiSlot(id));
    const isi = BANGUN[id](); if (id !== "sate_lilit" && id !== "kerupuk") isi.scale.setScalar(1.2); slot.add(isi); const dasar = slot.position.clone();
    if (id === "sate_lilit") { slot.rotation.y = 0; makanan.add(slot); masukGeser(slot, delay); }
    else { slot.rotation.y = -((SLOT[id].a * Math.PI) / 180) + Math.PI / 2; makanan.add(slot); masukJatuh(slot, { delay }); }
    if (id === "serundeng" || id === "kacang") hujanButir(dasar, id === "serundeng" ? 0xb3742c : 0x9b4a24, delay);
    return slot;
  }
  function tambahExtra(slot, id, delay) {
    const ex = new THREE.Group(); const isi = BANGUN[id](); isi.scale.setScalar(0.95); isi.rotation.y = 0.9; ex.add(isi);
    ex.position.set(0.04, 0.11, -0.03); slot.add(ex); masukJatuh(ex, { delay, tinggi: 2.0, dur: 0.42 });
    return ex;
  }
  function hujanButir(pos, warna, delay) {
    const n = 40, r = acak(Math.floor(delay * 1000) + 3);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.012, 0.016), toon(warna), n); dekor.add(inst);
    const o = new THREE.Object3D(), data = [];
    for (let i = 0; i < n; i++) data.push({ x: pos.x + (r() - 0.5) * 0.6, z: pos.z + (r() - 0.5) * 0.5, d: r() * 0.4, rx: r() * 6, ry: r() * 6 });
    tween(0.9, (_, p) => {
      data.forEach((b, i) => { const q = clamp01((p * 0.9 - b.d * 0.5) / 0.5); o.position.set(b.x, 2.4 - (2.4 - pos.y - 0.1) * q * q, b.z); o.rotation.set(b.rx + p * 8, b.ry, 0); o.scale.setScalar(q > 0 && q < 1 ? 1 : 0.001); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
      inst.instanceMatrix.needsUpdate = true;
    }, { delay, done: () => buang(inst) });
  }
  function aturSambal(jenis, level, delay) {
    const kunci = jenis === "tanpa" ? "" : `${jenis}:${level}`;
    if (kunci === kunciSambal) return; kunciSambal = kunci;
    if (sambal) { keluar(sambal); sambal = null; }
    if (!kunci) return;
    const slot = new THREE.Group(); slot.position.copy(posisiSlot("sambal")); slot.add(buatSambal(jenis, level)); makanan.add(slot); sambal = slot;
    masukJatuh(slot, { delay, tinggi: 2.2, dur: 0.42 });
    tween(0.45, (_, p) => { slot.children[0].scale.set(1 + 0.25 * Math.sin(p * Math.PI) * (1 - p), 1, 1 + 0.25 * Math.sin(p * Math.PI) * (1 - p)); }, { delay: delay + 0.42 });
  }

  const SKALA_PORSI = { setengah: 0.86, biasa: 1.1, double: 1.28 };
  function terapkan(baru, { oleh = "kamu" } = {}) {
    if (!baru) return kosongkan();
    let delay = 0;
    if (selesai) delay = gantiHidangan();
    else if (terbungkus) buka();
    resep = { porsi: "biasa", lauk: [], dobel: [], sambal: "sambal_merah", level_pedas: 2, ...baru };
    const skala = SKALA_PORSI[resep.porsi] || 1.1;
    if (!nasi) { porsiSkala = skala; munculNasi(delay); delay += 0.75; }
    else if (skala !== porsiSkala) { const dari = porsiSkala; porsiSkala = skala; tween(0.4, (e) => nasi.scale.setScalar(dari + (skala - dari) * e), { ease: E.outBack }); }
    const ingin = new Set(resep.lauk || []), dobel = new Set(resep.dobel || []);
    for (const [id, obj] of lauk) if (!ingin.has(id)) { keluar(obj); lauk.delete(id); }
    const urutan = ["mi_goreng", "ayam_suwir", "telur_dadar", "tempe_orek", "serundeng", "kacang", "kerupuk", "sate_lilit"];
    for (const id of urutan) if (ingin.has(id) && !lauk.has(id)) { lauk.set(id, buatLauk(id, delay)); delay += 0.22; }
    for (const [id, obj] of lauk) {
      const ada = obj.userData.extra;
      if (dobel.has(id) && !ada) { obj.userData.extra = tambahExtra(obj, id, delay + 0.2); delay += 0.22; }
      else if (!dobel.has(id) && ada) { keluar(ada); obj.userData.extra = null; }
    }
    aturSambal(resep.sambal || "tanpa", Number(resep.level_pedas) || 0, delay);
    if (oleh === "agent") glide(titikKamera(new THREE.Vector3(0.38, 0.58, 0.72), 0.9), 0.9);
    return delay + 0.7; // lama animasi (detik)
  }

  // Pesanan sebelumnya sudah jadi: tampah lama "diantar" keluar ke kanan, tampah baru masuk dari kiri.
  function gantiHidangan() {
    selesai = false; controls.autoRotate = false;
    const lama = [...lauk.values(), nasi, sambal].filter(Boolean);
    lauk.clear(); nasi = null; sambal = null; kunciSambal = ""; resep = null;
    tween(0.42, (e) => { hidangan.position.x = 7 * e; hidangan.rotation.y = -0.5 * e; }, { ease: E.inQuad, done: () => {
      lama.forEach(buang); terapkanLipat(0); makanan.scale.set(1, 1, 1);
      terbungkus = false; label.visible = false; lidi.visible = false; bendera.visible = false;
      tween(0.45, (e) => { hidangan.position.x = -7 * (1 - e); hidangan.rotation.y = 0.5 * (1 - e); }, { ease: E.outCubic, done: () => {
        hidangan.position.x = 0; hidangan.rotation.y = 0; controls.autoRotate = opsi.autoRotate !== false;
      } });
    } });
    return 0.95; // jeda sebelum isi baru boleh masuk
  }

  function kosongkan() {
    if (selesai) { gantiHidangan(); return; }
    if (terbungkus) buka(true);
    for (const [, obj] of lauk) keluar(obj, Math.random() * 0.15); lauk.clear();
    if (sambal) { keluar(sambal); sambal = null; } kunciSambal = "";
    if (nasi) { keluar(nasi, 0.1); nasi = null; }
    resep = null;
  }

  function bungkus({ nama = "" } = {}) {
    if (!nasi || terbungkus || selesai) return false;
    terbungkus = true; selesai = true; controls.autoRotate = false;
    glide(titikKamera(new THREE.Vector3(0.05, 0.66, 0.75), 0.8), 0.7);
    label.material.map.dispose(); label.material.map = texLabel(nama); label.material.needsUpdate = true;
    // 1) padatkan makanan ke tengah, 2) daun melipat, 3) lidi menancap, 4) label ditempel, 5) lompat & putar
    const sate = lauk.get("sate_lilit"); if (sate) tween(0.3, (e) => sate.scale.setScalar(Math.max(0.001, 1 - e)), { ease: E.inQuad });
    tween(0.45, (e) => { makanan.scale.set(1 - 0.6 * e, 1 - 0.45 * e, 1 - 0.6 * e); }, { ease: E.inOutCubic });
    tween(1.25, (e) => terapkanLipat(e), { delay: 0.25, ease: E.lin });
    lidi.visible = false; label.visible = false;
    tween(0.3, (e) => { lidi.visible = true; lidi.position.set(1.0 - 0.95 * e, H + 0.5 - 0.42 * e, -0.42); lidi.rotation.set(0, 0.35, 1.38); }, { delay: 1.55, ease: E.inQuad });
    tween(0.35, (_, p) => { label.visible = true; const s = p < 1 ? 1 + 0.35 * Math.sin(p * Math.PI) : 1; label.scale.setScalar(Math.max(0.01, p * s)); }, { delay: 1.85, ease: E.outBack });
    tween(0.9, (_, p) => { hidangan.position.y = Math.sin(p * Math.PI) * 0.7; hidangan.rotation.y = E.inOutCubic(p) * Math.PI * 2; }, { delay: 2.25, done: () => { hidangan.position.y = 0; hidangan.rotation.y = 0; controls.autoRotate = opsi.autoRotate !== false; } });
    return true;
  }
  function buka(cepat = false) {
    terbungkus = false; label.visible = false; lidi.visible = false;
    const dari = lipat; tween(cepat ? 0.25 : 0.5, (e) => terapkanLipat(dari * (1 - e)), { ease: E.inOutCubic });
    const s0 = makanan.scale.clone(); tween(cepat ? 0.25 : 0.5, (e) => makanan.scale.set(s0.x + (1 - s0.x) * e, s0.y + (1 - s0.y) * e, s0.z + (1 - s0.z) * e), { ease: E.outCubic });
    const sate = lauk.get("sate_lilit"); if (sate) tween(0.3, (e) => sate.scale.setScalar(Math.max(0.001, e)), { delay: 0.2 });
  }

  // Makan di sini: tetap di tampah, bendera nama ditancapkan di nasi, lalu tampah melompat.
  function sajikanDiSini({ nama = "" } = {}) {
    if (!nasi || selesai) return false;
    selesai = true; controls.autoRotate = false;
    glide(titikKamera(new THREE.Vector3(0.08, 0.5, 0.86), 0.85), 0.7);
    const kain = bendera.userData.kain; kain.material.map.dispose(); kain.material.map = texLabel(nama); kain.material.needsUpdate = true;
    const dasarY = tinggiDaun(0) + 0.5 * porsiSkala; bendera.position.set(-0.06, dasarY + 1.6, 0.06); bendera.rotation.set(0, 0, 0);
    tween(0.35, (e) => { bendera.visible = true; bendera.position.y = dasarY + 1.6 * (1 - e); }, { delay: 0.2, ease: E.inQuad, done: () => {
      tween(0.6, (_, p) => { bendera.rotation.z = Math.exp(-p * 5) * Math.sin(p * Math.PI * 4) * 0.25; });
    } });
    tween(0.9, (_, p) => { hidangan.position.y = Math.sin(p * Math.PI) * 0.55; hidangan.rotation.y = E.inOutCubic(p) * Math.PI * 2; }, { delay: 0.75, done: () => { hidangan.position.y = 0; hidangan.rotation.y = 0; controls.autoRotate = opsi.autoRotate !== false; } });
    return true;
  }
  function sajikan({ nama = "", penyajian = "dibungkus" } = {}) {
    return penyajian === "makan_di_sini" ? sajikanDiSini({ nama }) : bungkus({ nama });
  }

  // ---------- kamera ----------
  let luncur = null;
  function glide(ke, dur = 0.6) { luncur = { t: 0, dur, dari: camera.position.clone(), ke }; }
  function resetKamera() { glide(titikKamera(ARAH_AWAL), 0.55); controls.autoRotate = opsi.autoRotate !== false; }

  // ---------- loop ----------
  const jam = new THREE.Clock(); let waktu = 0, jeda = !!opsi.manual;
  function step(dt) {
    waktu += dt; jalankanTween(dt);
    const panas = !!nasi && !terbungkus;
    uap.children.forEach((m) => {
      if (!panas) { m.material.opacity = Math.max(0, m.material.opacity - dt * 3); return; }
      const u = m.userData, c = ((waktu * 0.5 + u.fase) % 2.6) / 2.6;
      m.position.set(u.x + Math.sin(waktu * 2 + u.fase) * 0.1, 0.95 * porsiSkala + c * 1.1, u.z);
      m.scale.setScalar(0.6 + c * 0.9); m.material.opacity = Math.sin(c * Math.PI) * 0.45;
    });
    const nyala = !!sambal && sambal.children[0]?.userData.api && !terbungkus;
    api.children.forEach((m, i) => {
      if (!nyala) { m.material.opacity = 0; return; }
      const c = ((waktu * 1.4 + m.userData.fase) % 1.2) / 1.2, p = sambal.position;
      m.position.set(p.x + Math.sin(waktu * 9 + i) * 0.06, p.y + 0.25 + c * 0.5, p.z + Math.cos(waktu * 7 + i) * 0.05);
      m.scale.setScalar(1.2 - c); m.material.opacity = (1 - c) * 0.85;
    });
    if (!selesai && !terbungkus && lipat === 0) hidangan.position.y = Math.sin(waktu * 1.4) * 0.012;
    if (luncur) { luncur.t += dt; const p = Math.min(1, luncur.t / luncur.dur); camera.position.lerpVectors(luncur.dari, luncur.ke, E.outCubic(p)); if (p >= 1) luncur = null; }
    controls.update(); renderer.render(scene, camera);
  }
  (function loop() { requestAnimationFrame(loop); const dt = Math.min(jam.getDelta(), 0.05); if (!jeda) step(dt); })();

  return {
    terapkan, kosongkan, sajikan, bungkus, resetKamera,
    step, setManual: (v) => (jeda = v), renderer, camera, controls,
    get resep() { return resep ? { ...resep } : null; }, get terbungkus() { return terbungkus; }, get selesai() { return selesai; },
  };
}
