// Penghubung app.js ↔ panggung 3D (jinggo3d.js).
// app.js tidak tahu apa-apa soal Three.js: ia cuma menyiarkan event jinggo:*, panggung ini yang menggambar.

import { createJinggoStage } from "./jinggo3d.js";
import { ambilResep } from "./app.js";
import { laukDiDaun } from "./menu.js";

const panggung = document.querySelector("#panggung");
const container = document.querySelector("#panggung-3d");
const hint = document.querySelector("#hint-3d");

// resep website → yang perlu digambar di atas daun
function visual(r) {
  if (!r?.paket) return null;
  const { lauk, dobel } = laukDiDaun(r);
  return { porsi: r.porsi_nasi, lauk, dobel, sambal: r.sambal, level_pedas: r.level_pedas };
}

try {
  panggung.classList.add("mode-3d"); // tampilkan dulu wadahnya supaya ukuran kanvas benar
  const stage = createJinggoStage(container);
  window.jinggoStage = stage; // memudahkan eksperimen di DevTools

  const awal = visual(ambilResep());
  if (awal) stage.terapkan(awal);

  window.addEventListener("jinggo:racik", (e) => {
    const { resep, oleh } = e.detail;
    const detik = stage.terapkan(visual(resep), { oleh });
    if (typeof detik === "number") e.detail.durasi = Math.round(detik * 1000);
  });
  window.addEventListener("jinggo:kosongkan", () => stage.kosongkan());
  window.addEventListener("jinggo:checkout", (e) => {
    stage.sajikan({ nama: e.detail.nama, penyajian: e.detail.resep?.penyajian });
  });

  document.querySelector("#tombol-reset-kamera")?.addEventListener("click", () => stage.resetKamera());
  container.addEventListener("pointerdown", () => hint && (hint.style.opacity = "0.35"), { once: true });
} catch (err) {
  console.warn("[Jinggo, Bli! 3D] Fallback ke mode 2D:", err);
  panggung.classList.remove("mode-3d");
}
