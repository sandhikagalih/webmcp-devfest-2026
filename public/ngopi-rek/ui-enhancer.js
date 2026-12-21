// Layer UI interaktif untuk "Ngopi Rek!":
// Mengubah kontrol <select> standar menjadi kartu/pill taktil tanpa mengubah logika di app.js.

import { MENU, rupiah } from "./menu.js";
import { ambilResep } from "./app.js";
import { playClick } from "./sfx.js";

const $ = (sel, root = document) => root.querySelector(sel);

const MINUMAN_META = {
  kopi_susu: { ikon: "🧋", warna: "#7a4a24", desc: "Klasik Suroboyo" },
  americano: { ikon: "☕", warna: "#3a2315", desc: "Bold & ringan" },
  cafe_latte: { ikon: "🥛", warna: "#c79a6b", desc: "Creamy & lembut" },
  matcha_latte: { ikon: "🍵", warna: "#7fb44a", desc: "Earthy Jepang" },
};

const UKURAN_KODE = { kecil: "S", sedang: "M", besar: "L" };

const SWATCH_SUSU = {
  full_cream: "#f7f1e6",
  oat: "#e8d8ba",
  tanpa_susu: "transparent",
};

const SWATCH_PEMANIS = {
  gula_aren: "#7a4a24",
  gula_pasir: "#efe6d2",
  madu: "#e3a62a",
  tanpa: "transparent",
};

const ES_IKON = {
  panas: "🔥",
  less_ice: "🧊",
  normal: "🧊🧊",
  extra_ice: "❄️",
};

const TOPPING_IKON = {
  boba: "⚫",
  cincau: "◼️",
  cheese_foam: "🧀",
  whipped_cream: "🍦",
};

function formatDelta(harga) {
  if (!harga) return "";
  const abs = Math.abs(harga) / 1000;
  return harga > 0 ? `+${abs}rb` : `-${abs}rb`;
}

// ---------- Membangun Kontrol Visual ----------

const wadahVisual = $("#racik-visual");
const formNative = $("#form-racik");

function triggerNativeSelect(id, value) {
  const sel = $(`#${id}`);
  if (!sel) return;
  sel.value = value;
  sel.dispatchEvent(new Event("change", { bubbles: true }));
}

function triggerNativeTopping(nilai) {
  const cb = $(`#pil-topping input[value="${nilai}"]`);
  if (!cb) return;
  cb.checked = !cb.checked;
  cb.dispatchEvent(new Event("change", { bubbles: true }));
}

function buildVisualControls() {
  if (!wadahVisual || !formNative) return;

  wadahVisual.innerHTML = "";

  // 1. Minuman (Grid 2x2 visual cards)
  const secMinuman = createGroup("minuman", "Pilih Minuman");
  const gridMinuman = document.createElement("div");
  gridMinuman.className = "opsi-grid-minuman";
  for (const [key, { label, harga }] of Object.entries(MENU.minuman)) {
    const meta = MINUMAN_META[key] || { ikon: "☕", warna: "#4b2b18", desc: "" };
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kartu-minuman";
    btn.dataset.kunci = "minuman";
    btn.dataset.nilai = key;
    btn.innerHTML = `
      <span class="minuman-ikon" style="--dot:${meta.warna}">${meta.ikon}</span>
      <span class="minuman-teks">
        <strong>${label}</strong>
        <small>${meta.desc}</small>
      </span>
      <span class="minuman-harga">${rupiah(harga)}</span>
    `;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-minuman", key);
    });
    gridMinuman.appendChild(btn);
  }
  secMinuman.appendChild(gridMinuman);
  wadahVisual.appendChild(secMinuman);

  // 2. Baris: Ukuran & Shot Espresso
  const row1 = document.createElement("div");
  row1.className = "opsi-baris-2";

  const secUkuran = createGroup("ukuran", "Ukuran");
  const pillsUkuran = document.createElement("div");
  pillsUkuran.className = "segmented";
  for (const [key, { label, harga }] of Object.entries(MENU.ukuran)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "seg-btn";
    btn.dataset.kunci = "ukuran";
    btn.dataset.nilai = key;
    const delta = formatDelta(harga);
    btn.innerHTML = `<b>${UKURAN_KODE[key] || label}</b><small>${label}${delta ? ` ${delta}` : ""}</small>`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-ukuran", key);
    });
    pillsUkuran.appendChild(btn);
  }
  secUkuran.appendChild(pillsUkuran);
  row1.appendChild(secUkuran);

  const secShot = createGroup("shot", "Shot Espresso");
  const pillsShot = document.createElement("div");
  pillsShot.className = "segmented";
  [1, 2, 3].forEach((n) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "seg-btn";
    btn.dataset.kunci = "shot";
    btn.dataset.nilai = String(n);
    const delta = n > 1 ? `+${((n - 1) * MENU.harga_extra_shot) / 1000}rb` : "Std";
    btn.innerHTML = `<b>${n}x</b><small>${delta}</small>`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-shot", String(n));
    });
    pillsShot.appendChild(btn);
  });
  secShot.appendChild(pillsShot);
  row1.appendChild(secShot);
  wadahVisual.appendChild(row1);

  // 3. Susu (swatch pills)
  const secSusu = createGroup("susu", "Susu");
  const pillsSusu = document.createElement("div");
  pillsSusu.className = "chip-row";
  for (const [key, { label, harga }] of Object.entries(MENU.susu)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.dataset.kunci = "susu";
    btn.dataset.nilai = key;
    const sw = SWATCH_SUSU[key];
    const dot = sw === "transparent"
      ? `<span class="swatch swatch-kosong"></span>`
      : `<span class="swatch" style="background:${sw}"></span>`;
    const delta = formatDelta(harga);
    btn.innerHTML = `${dot}<span>${label}</span>${delta ? `<small>${delta}</small>` : ""}`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-susu", key);
    });
    pillsSusu.appendChild(btn);
  }
  secSusu.appendChild(pillsSusu);
  wadahVisual.appendChild(secSusu);

  // 4. Pemanis & Level Gula
  const secPemanis = createGroup("pemanis", "Pemanis");
  const pillsPemanis = document.createElement("div");
  pillsPemanis.className = "chip-row";
  for (const [key, { label, harga }] of Object.entries(MENU.pemanis)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn";
    btn.dataset.kunci = "pemanis";
    btn.dataset.nilai = key;
    const sw = SWATCH_PEMANIS[key];
    const dot = sw === "transparent"
      ? `<span class="swatch swatch-kosong"></span>`
      : `<span class="swatch" style="background:${sw}"></span>`;
    const delta = formatDelta(harga);
    btn.innerHTML = `${dot}<span>${label}</span>${delta ? `<small>${delta}</small>` : ""}`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-pemanis", key);
    });
    pillsPemanis.appendChild(btn);
  }
  secPemanis.appendChild(pillsPemanis);
  wadahVisual.appendChild(secPemanis);

  // 5. Level Gula & Es (2 kolom)
  const row2 = document.createElement("div");
  row2.className = "opsi-baris-2";

  const secGula = createGroup("level_gula", "Level Gula");
  const pillsGula = document.createElement("div");
  pillsGula.className = "segmented";
  for (const [key, { label }] of Object.entries(MENU.level_gula)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "seg-btn";
    btn.dataset.kunci = "level_gula";
    btn.dataset.nilai = key;
    const short = key === "less" ? "50%" : key === "normal" ? "100%" : "130%";
    btn.innerHTML = `<b>${short}</b><small>${label.replace(" sugar", "")}</small>`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-level_gula", key);
    });
    pillsGula.appendChild(btn);
  }
  secGula.appendChild(pillsGula);
  row2.appendChild(secGula);

  const secEs = createGroup("es", "Suhu & Es");
  const pillsEs = document.createElement("div");
  pillsEs.className = "segmented segmented-4";
  for (const [key, { label }] of Object.entries(MENU.es)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "seg-btn";
    btn.dataset.kunci = "es";
    btn.dataset.nilai = key;
    const shortLbl = key === "panas" ? "Panas" : key === "less_ice" ? "Less" : key === "normal" ? "Normal" : "Extra";
    btn.innerHTML = `<b>${ES_IKON[key] || "🧊"}</b><small>${shortLbl}</small>`;
    btn.title = label;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeSelect("pil-es", key);
    });
    pillsEs.appendChild(btn);
  }
  secEs.appendChild(pillsEs);
  row2.appendChild(secEs);
  wadahVisual.appendChild(row2);

  // 6. Topping (multi-select chips)
  const secTopping = createGroup("topping", "Topping (bisa pilih lebih dari satu)");
  const pillsTopping = document.createElement("div");
  pillsTopping.className = "chip-row";
  for (const [key, { label, harga }] of Object.entries(MENU.topping)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip-btn chip-topping";
    btn.dataset.kunci = "topping";
    btn.dataset.nilai = key;
    btn.innerHTML = `<span>${TOPPING_IKON[key] || "✨"} ${label}</span><small>${formatDelta(harga)}</small>`;
    btn.addEventListener("click", () => {
      playClick();
      triggerNativeTopping(key);
    });
    pillsTopping.appendChild(btn);
  }
  secTopping.appendChild(pillsTopping);
  wadahVisual.appendChild(secTopping);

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

  for (const kunci of ["minuman", "ukuran", "susu", "pemanis", "level_gula", "es"]) {
    wadahVisual.querySelectorAll(`[data-kunci="${kunci}"]`).forEach((btn) => {
      const aktif = btn.dataset.nilai === resep[kunci];
      btn.classList.toggle("aktif", aktif);
      btn.setAttribute("aria-pressed", String(aktif));
    });
  }

  wadahVisual.querySelectorAll(`[data-kunci="shot"]`).forEach((btn) => {
    const aktif = btn.dataset.nilai === String(resep.shot);
    btn.classList.toggle("aktif", aktif);
    btn.setAttribute("aria-pressed", String(aktif));
  });

  wadahVisual.querySelectorAll(`[data-kunci="topping"]`).forEach((btn) => {
    const aktif = resep.topping.includes(btn.dataset.nilai);
    btn.classList.toggle("aktif", aktif);
    btn.setAttribute("aria-pressed", String(aktif));
  });

  // Nonaktifkan opsi yang tidak berlaku (sesuai aturan menu.js)
  const grupSusu = wadahVisual.querySelector('[data-grup="susu"]');
  const grupShot = wadahVisual.querySelector('[data-grup="shot"]');
  const grupGula = wadahVisual.querySelector('[data-grup="level_gula"]');
  if (grupSusu) grupSusu.classList.toggle("disabled", resep.minuman === "americano");
  if (grupShot) grupShot.classList.toggle("disabled", resep.minuman === "matcha_latte");
  if (grupGula) grupGula.classList.toggle("disabled", resep.pemanis === "tanpa");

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

// ---------- Floating Ingredient Callouts di Panggung Gelas ----------

function showCallouts(resep, perubahan = {}, oleh = "kamu") {
  const box = $("#callout-container");
  if (!box || !resep?.minuman) return;

  const labels = [];
  if (perubahan.minuman) labels.push(`${MINUMAN_META[resep.minuman]?.ikon || "☕"} ${MENU.minuman[resep.minuman].label}`);
  if (perubahan.ukuran) labels.push(`Ukuran ${MENU.ukuran[resep.ukuran].label}`);
  if (perubahan.shot) labels.push(`${resep.shot}x Espresso Shot`);
  if (perubahan.susu) labels.push(MENU.susu[resep.susu].label);
  if (perubahan.pemanis) labels.push(MENU.pemanis[resep.pemanis].label);
  if (perubahan.level_gula) labels.push(MENU.level_gula[resep.level_gula].label);
  if (perubahan.es) labels.push(`${ES_IKON[resep.es]} ${MENU.es[resep.es].label}`);
  if (perubahan.topping && resep.topping.length) {
    labels.push(`+ ${resep.topping.map((t) => MENU.topping[t].label).join(", ")}`);
  }

  labels.slice(0, 3).forEach((teks, i) => {
    const pill = document.createElement("span");
    pill.className = `callout-pill ${oleh === "agent" ? "callout-agent" : ""}`;
    pill.textContent = oleh === "agent" ? `🤖 ${teks}` : teks;
    pill.style.setProperty("--idx", String(i));
    pill.style.left = `${i % 2 === 0 ? 14 : 58}%`;
    pill.style.top = `${20 + i * 16}%`;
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
    if (p < 1) {
      priceRaf = requestAnimationFrame(tick);
    } else {
      displayedPrice = targetPrice;
    }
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

window.addEventListener("ngopi:siap", (e) => {
  syncVisual(e.detail.resep);
  displayedPrice = e.detail.harga || 0;
});

window.addEventListener("ngopi:racik", (e) => {
  const { resep, perubahan, oleh, harga } = e.detail;
  syncVisual(resep, perubahan, oleh);
  showCallouts(resep, perubahan, oleh);
  if (typeof harga === "number") animatePrice(harga);
});

window.addEventListener("ngopi:kosongkan", (e) => {
  syncVisual(e.detail.resep);
  animatePrice(0);
});

window.addEventListener("ngopi:checkout", () => {
  launchConfetti();
});

window.addEventListener("ngopi:aduk", () => {
  const box = $("#callout-container");
  if (!box) return;
  const pill = document.createElement("span");
  pill.className = "callout-pill callout-aduk";
  pill.textContent = "🌀 Diaduk merata!";
  pill.style.left = "32%";
  pill.style.top = "18%";
  box.appendChild(pill);
  setTimeout(() => pill.remove(), 1500);
});
