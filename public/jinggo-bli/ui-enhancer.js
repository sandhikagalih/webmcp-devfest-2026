// Layer UI interaktif untuk "Jinggo, Bli!":
// Mengubah kontrol <select>/checkbox standar menjadi kartu & chip taktil tanpa mengubah logika di app.js.

import { MENU, rupiah } from "./menu.js";
import { ambilResep } from "./app.js";
import { playClick } from "./sfx.js";

const $ = (sel, root = document) => root.querySelector(sel);

const PAKET_META = {
  jinggo_ayam: { ikon: "🍗", warna: "#e8a33d" },
  jinggo_telur: { ikon: "🍳", warna: "#f5d34a" },
  jinggo_komplit: { ikon: "🍱", warna: "#ea4335" },
  jinggo_tanpa_daging: { ikon: "🥬", warna: "#34a853" },
};
const PORSI_KODE = { setengah: "½", biasa: "1", double: "2" };
const SAJI_IKON = { dibungkus: "🍃", makan_di_sini: "🍽️" };
const SWATCH_SAMBAL = { sambal_merah: "#c62828", sambal_matah: "#f4a261", tanpa: null };
const TAMBAHAN_IKON = { sate_lilit: "🍢", extra_ayam: "🍗", extra_telur: "🍳", kerupuk: "🍘", kacang: "🥜" };

function formatDelta(harga) {
  if (!harga) return "";
  const abs = Math.abs(harga) / 1000;
  return harga > 0 ? `+${abs}rb` : `-${abs}rb`;
}

// ---------- Membangun Kontrol Visual ----------

const wadahVisual = $("#racik-visual");
const formNative = $("#form-racik");

function ubahSelect(id, value) {
  const sel = $(`#${id}`);
  if (!sel) return;
  sel.value = value;
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

function ubahCentang(kunci, nilai) {
  const cb = $(`#pil-${kunci} input[value="${nilai}"]`);
  if (!cb) return;
  cb.checked = !cb.checked;
  cb.dispatchEvent(new Event("change", { bubbles: true }));
}

function tombol(kelas, kunci, nilai, html, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = kelas;
  btn.dataset.kunci = kunci;
  btn.dataset.nilai = nilai;
  btn.innerHTML = html;
  btn.addEventListener("click", () => {
    playClick();
    onClick();
  });
  return btn;
}

function buildVisualControls() {
  if (!wadahVisual || !formNative) return;
  wadahVisual.innerHTML = "";

  // 1. Paket (grid 2x2)
  const secPaket = createGroup("paket", "Pilih Paket");
  const gridPaket = document.createElement("div");
  gridPaket.className = "opsi-grid-paket";
  for (const [key, { label, harga, isi }] of Object.entries(MENU.paket)) {
    const meta = PAKET_META[key];
    const desc = isi.map((l) => MENU.lauk[l].label.split(" ")[0].toLowerCase()).join(", ");
    gridPaket.appendChild(
      tombol("kartu-paket", "paket", key, `
        <span class="paket-ikon" style="--dot:${meta.warna}">${meta.ikon}</span>
        <span class="paket-teks"><strong>${label}</strong><small class="paket-isi">${desc}</small></span>
        <span class="paket-harga">${rupiah(harga)}</span>`, () => ubahSelect("pil-paket", key))
    );
  }
  secPaket.appendChild(gridPaket);
  wadahVisual.appendChild(secPaket);

  // 2. Baris: Porsi nasi & Penyajian
  const row1 = document.createElement("div");
  row1.className = "opsi-baris-2";
  const secPorsi = createGroup("porsi_nasi", "Porsi Nasi");
  const segPorsi = document.createElement("div");
  segPorsi.className = "segmented";
  for (const [key, { label, harga }] of Object.entries(MENU.porsi_nasi)) {
    const delta = formatDelta(harga);
    segPorsi.appendChild(tombol("seg-btn", "porsi_nasi", key, `<b>${PORSI_KODE[key]}</b><small>${label}${delta ? ` ${delta}` : ""}</small>`, () => ubahSelect("pil-porsi_nasi", key)));
  }
  secPorsi.appendChild(segPorsi);
  row1.appendChild(secPorsi);

  const secSaji = createGroup("penyajian", "Penyajian");
  const segSaji = document.createElement("div");
  segSaji.className = "segmented segmented-2";
  for (const [key, { label }] of Object.entries(MENU.penyajian)) {
    segSaji.appendChild(tombol("seg-btn", "penyajian", key, `<b>${SAJI_IKON[key]}</b><small>${label}</small>`, () => ubahSelect("pil-penyajian", key)));
  }
  secSaji.appendChild(segSaji);
  row1.appendChild(secSaji);
  wadahVisual.appendChild(row1);

  // 3. Baris: Sambal & Level pedas
  const row2 = document.createElement("div");
  row2.className = "opsi-baris-2";
  const secSambal = createGroup("sambal", "Sambal");
  const chipSambal = document.createElement("div");
  chipSambal.className = "chip-row";
  for (const [key, { label, harga }] of Object.entries(MENU.sambal)) {
    const warna = SWATCH_SAMBAL[key];
    const dot = warna ? `<span class="swatch" style="background:${warna}"></span>` : `<span class="swatch swatch-kosong"></span>`;
    const delta = formatDelta(harga);
    chipSambal.appendChild(tombol("chip-btn", "sambal", key, `${dot}<span>${label.replace("Sambal ", "")}</span>${delta ? `<small>${delta}</small>` : ""}`, () => ubahSelect("pil-sambal", key)));
  }
  secSambal.appendChild(chipSambal);
  row2.appendChild(secSambal);

  const secPedas = createGroup("level_pedas", "Level Pedas");
  const segPedas = document.createElement("div");
  segPedas.className = "segmented segmented-6";
  for (let n = MENU.level_pedas.min; n <= MENU.level_pedas.max; n++) {
    const cabai = n ? `<small class="pedas-cabai">${"🌶".repeat(Math.min(n, 3))}${n > 3 ? "+" : ""}</small>` : "<small>-</small>";
    segPedas.appendChild(tombol("seg-btn", "level_pedas", String(n), `<b>${n}</b>${cabai}`, () => ubahSelect("pil-level_pedas", String(n))));
  }
  secPedas.appendChild(segPedas);
  row2.appendChild(secPedas);
  wadahVisual.appendChild(row2);

  // 4. Tanpa: lauk dari paket yang tidak mau
  const secTanpa = createGroup("tanpa", "Tanpa… (klik lauk yang tidak mau)");
  const chipTanpa = document.createElement("div");
  chipTanpa.className = "chip-row";
  for (const [key, { label }] of Object.entries(MENU.lauk)) {
    chipTanpa.appendChild(tombol("chip-btn chip-tanpa", "tanpa", key, `<span>${label}</span>`, () => ubahCentang("tanpa", key)));
  }
  secTanpa.appendChild(chipTanpa);
  wadahVisual.appendChild(secTanpa);

  // 5. Tambahan
  const secTambahan = createGroup("tambahan", "Tambahan (bisa pilih lebih dari satu)");
  const chipTambahan = document.createElement("div");
  chipTambahan.className = "chip-row";
  for (const [key, { label, harga }] of Object.entries(MENU.tambahan)) {
    chipTambahan.appendChild(tombol("chip-btn chip-tambahan", "tambahan", key, `<span>${TAMBAHAN_IKON[key] || "✨"} ${label}</span><small>${formatDelta(harga)}</small>`, () => ubahCentang("tambahan", key)));
  }
  secTambahan.appendChild(chipTambahan);
  wadahVisual.appendChild(secTambahan);

  // Sembunyikan form native secara visual (tetap aktif di DOM untuk app.js)
  formNative.classList.add("native-hidden");
}

function createGroup(nama, judul) {
  const div = document.createElement("div");
  div.className = "opsi-grup";
  div.dataset.grup = nama;
  const h = document.createElement("div");
  h.className = "opsi-label";
  h.textContent = judul;
  div.appendChild(h);
  return div;
}

// ---------- Sinkronisasi Status Visual & Highlight Agent ----------

function syncVisual(resep, perubahan = {}, oleh = "kamu") {
  if (!wadahVisual || !resep) return;
  const paket = MENU.paket[resep.paket];

  for (const kunci of ["paket", "porsi_nasi", "penyajian", "sambal", "level_pedas"]) {
    wadahVisual.querySelectorAll(`[data-kunci="${kunci}"]`).forEach((btn) => {
      const aktif = btn.dataset.nilai === String(resep[kunci]);
      btn.classList.toggle("aktif", aktif);
      btn.setAttribute("aria-pressed", String(aktif));
    });
  }
  for (const kunci of ["tanpa", "tambahan"]) {
    wadahVisual.querySelectorAll(`[data-kunci="${kunci}"]`).forEach((btn) => {
      const aktif = resep[kunci].includes(btn.dataset.nilai);
      btn.classList.toggle("aktif", aktif);
      btn.setAttribute("aria-pressed", String(aktif));
    });
  }

  // Tampilkan/nonaktifkan opsi sesuai aturan menu.js
  wadahVisual.querySelectorAll('[data-kunci="tanpa"]').forEach((btn) => (btn.hidden = !paket?.isi.includes(btn.dataset.nilai)));
  wadahVisual.querySelectorAll('[data-kunci="tambahan"]').forEach((btn) => {
    const t = MENU.tambahan[btn.dataset.nilai];
    btn.hidden = !!paket && btn.dataset.nilai === "sate_lilit" && paket.isi.includes("sate_lilit");
    btn.disabled = !!paket?.tanpa_daging && !!t.daging;
    btn.title = btn.disabled ? `${paket.label} tidak bisa ditambah ${t.label}` : "";
  });
  wadahVisual.querySelector('[data-grup="tanpa"]')?.classList.toggle("disabled", !paket);
  wadahVisual.querySelector('[data-grup="level_pedas"]')?.classList.toggle("disabled", resep.sambal === "tanpa");

  // Highlight khusus saat AI Agent mengubah kontrol
  if (oleh === "agent") {
    const badgeAgent = $("#badge-agent-aktif");
    if (badgeAgent) {
      badgeAgent.hidden = false;
      clearTimeout(badgeAgent._t);
      badgeAgent._t = setTimeout(() => (badgeAgent.hidden = true), 2400);
    }
    Object.keys(perubahan || {}).forEach((k) => {
      const grup = wadahVisual.querySelector(`[data-grup="${k}"]`);
      if (!grup) return;
      grup.classList.remove("agent-flash");
      void grup.offsetWidth;
      grup.classList.add("agent-flash");
      setTimeout(() => grup.classList.remove("agent-flash"), 1400);
    });
  }
}

// ---------- Floating Callouts di Panggung ----------

function showCallouts(resep, perubahan = {}, oleh = "kamu") {
  const box = $("#callout-container");
  if (!box || !resep?.paket) return;

  const labels = [];
  if (perubahan.paket) labels.push(`${PAKET_META[resep.paket]?.ikon || "🍃"} ${MENU.paket[resep.paket].label}`);
  if (perubahan.porsi_nasi) labels.push(`Nasi ${MENU.porsi_nasi[resep.porsi_nasi].label.toLowerCase()}`);
  if (perubahan.sambal) labels.push(MENU.sambal[resep.sambal].label);
  if (perubahan.level_pedas != null && resep.sambal !== "tanpa") labels.push(`🌶 Level ${resep.level_pedas}`);
  if (perubahan.tanpa?.length) labels.push(`Tanpa ${perubahan.tanpa.map((l) => MENU.lauk[l].label.toLowerCase()).join(", ")}`);
  if (perubahan.tambahan && resep.tambahan.length) labels.push(`+ ${resep.tambahan.map((t) => MENU.tambahan[t].label).join(", ")}`);
  if (perubahan.penyajian) labels.push(`${SAJI_IKON[resep.penyajian]} ${MENU.penyajian[resep.penyajian].label}`);

  labels.slice(0, 3).forEach((teks, i) => {
    const pill = document.createElement("span");
    pill.className = `callout-pill ${oleh === "agent" ? "callout-agent" : ""}`;
    pill.textContent = oleh === "agent" ? `🤖 ${teks}` : teks;
    pill.style.setProperty("--idx", String(i));
    pill.style.left = `${i % 2 === 0 ? 10 : 54}%`;
    pill.style.top = `${14 + i * 14}%`;
    box.appendChild(pill);
    setTimeout(() => pill.remove(), 1750);
  });
}

// ---------- Animasi Angka Harga (Rolling Counter) ----------

let displayedPrice = 0;
let priceRaf = 0;

function animatePrice(targetPrice) {
  const el = $("#harga");
  if (!el) return;
  cancelAnimationFrame(priceRaf);
  const start = displayedPrice;
  const diff = targetPrice - start;
  if (diff === 0) {
    el.textContent = rupiah(targetPrice);
    return;
  }
  const dur = 320;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    const val = Math.round((start + diff * eased) / 500) * 500;
    el.textContent = rupiah(p === 1 ? targetPrice : val);
    if (p < 1) priceRaf = requestAnimationFrame(tick);
    else displayedPrice = targetPrice;
  };
  priceRaf = requestAnimationFrame(tick);
}

// ---------- Confetti Checkout (Warna Google DevFest) ----------

function launchConfetti() {
  const canvas = $("#confetti-canvas");
  if (!canvas) return;
  const g = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#4285f4", "#ea4335", "#fbbc04", "#34a853", "#ffffff", "#1e1e1e"];
  const pieces = Array.from({ length: 75 }, () => ({
    x: canvas.width * (0.25 + Math.random() * 0.5),
    y: canvas.height * 0.55,
    vx: (Math.random() - 0.5) * 14,
    vy: -Math.random() * 14 - 5,
    size: 6 + Math.random() * 7,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
  }));

  function frame() {
    g.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.36;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= 0.013;
      if (p.life <= 0) continue;
      alive = true;
      g.save();
      g.globalAlpha = Math.max(0, p.life);
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      g.restore();
    }
    if (alive) requestAnimationFrame(frame);
    else g.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(frame);
}

// ---------- Inisialisasi & Event Listeners ----------

buildVisualControls();
syncVisual(ambilResep());

window.addEventListener("jinggo:siap", (e) => {
  syncVisual(e.detail.resep);
  displayedPrice = e.detail.harga || 0;
});

window.addEventListener("jinggo:racik", (e) => {
  const { resep, perubahan, oleh, harga } = e.detail;
  syncVisual(resep, perubahan, oleh);
  showCallouts(resep, perubahan, oleh);
  if (typeof harga === "number") animatePrice(harga);
});

window.addEventListener("jinggo:kosongkan", (e) => {
  syncVisual(e.detail.resep);
  animatePrice(0);
});

window.addEventListener("jinggo:checkout", (e) => {
  syncVisual(ambilResep());
  displayedPrice = e.detail?.harga || 0;
  setTimeout(launchConfetti, e.detail?.resep?.penyajian === "makan_di_sini" ? 900 : 2000); // tunggu bungkusnya jadi
});
