// Logika website "Ngopi Rek!" — dipakai manusia (tombol) DAN agent (lewat webmcp.js).
// Prinsipnya: tool WebMCP cukup memanggil fungsi yang sudah ada di sini.

import { MENU, RESEP_AWAL, gabungResep, hitungHarga, ringkasResep, rupiah } from "./menu.js";

let resep = { ...RESEP_AWAL };
const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------------------
// 1. Fungsi inti yang dipakai bareng oleh tombol manual & tool WebMCP
// ---------------------------------------------------------------------------

/** Ubah isi gelas. Mengembalikan resep baru setelah animasi tuang selesai. */
export async function racikKopi(perubahan, oleh = "kamu") {
  resep = gabungResep(resep, perubahan);
  if (!resep.minuman) resep.minuman = "kopi_susu"; // racik tanpa minuman = default es kopi susu
  const durasi = gambarGelas(resep);
  sinkronkanKontrol();
  if (oleh === "kamu") catatLog(`· kamu mengubah racikan → ${ringkasResep(resep)}`, "manual");
  window.dispatchEvent(new CustomEvent("ngopi:racik", {
    detail: { resep: { ...resep }, perubahan, oleh, lapisan: hitungLapisan(resep), harga: hitungHarga(resep) },
  }));
  await jeda(durasi);
  return { ...resep };
}

export async function kosongkanGelas() {
  resep = { ...RESEP_AWAL, topping: [] };
  const durasi = gambarGelas(resep);
  sinkronkanKontrol();
  window.dispatchEvent(new CustomEvent("ngopi:kosongkan", { detail: { resep: { ...resep } } }));
  await jeda(durasi);
  return { ...resep };
}

export const ambilResep = () => ({ ...resep });

/** Kirim pesanan ke dapur. Kalau server tidak ada (mis. GitHub Pages), simpan di localStorage. */
export async function kirimPesanan({ nama, catatan, sumber }) {
  if (!resep.minuman) throw new Error("Gelas masih kosong. Racik minumannya dulu (tool racik_kopi).");
  if (!nama) throw new Error("Nama pemesan wajib diisi.");
  const data = { nama, catatan, sumber, resep };
  try {
    const res = await fetch("api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    if (res.status === 400) throw new Error((await res.json()).error);
    if (!res.ok) throw new TypeError("server tidak tersedia");
    return await res.json();
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    return simpanLokal(data); // mode statis tanpa server
  }
}

function simpanLokal({ nama, catatan, sumber, resep: r }) {
  const daftar = JSON.parse(localStorage.getItem("ngopi-rek-pesanan") || "[]");
  const baru = { id: daftar.length + 1, nama, catatan, sumber, resep: r, ringkasan: ringkasResep(r), harga: hitungHarga(r), waktu: new Date().toISOString() };
  daftar.push(baru);
  localStorage.setItem("ngopi-rek-pesanan", JSON.stringify(daftar));
  return baru;
}

// ---------------------------------------------------------------------------
// 2. Menggambar gelas
// ---------------------------------------------------------------------------

const WARNA = {
  gula_aren: "#7a4a24", gula_pasir: "#efe6d2", madu: "#e3a62a",
  full_cream: "#f7f1e6", oat: "#e8d8ba",
  espresso: "#4b2b18", americano: "#3a2315", matcha: "#7fb44a", foam: "#fff1bd",
};
const TINGGI_GULA = { less: 5, normal: 8, extra: 12 };
const JUMLAH_ES = { panas: 0, less_ice: 3, normal: 6, extra_ice: 10 };
const JEDA_LAPIS = 260; // ms antar lapisan, biar kelihatan "dituang"

function hitungLapisan(r) {
  if (!r.minuman) return [];
  const L = [];
  const pakaiSusu = r.susu !== "tanpa_susu";
  if (r.pemanis !== "tanpa") L.push({ k: "pemanis", warna: WARNA[r.pemanis], t: TINGGI_GULA[r.level_gula] });
  if (r.minuman === "americano") {
    L.push({ k: "kopi", warna: WARNA.americano, t: 60 });
  } else if (r.minuman === "matcha_latte") {
    if (pakaiSusu) L.push({ k: "susu", warna: WARNA[r.susu], t: 40 });
    L.push({ k: "kopi", warna: WARNA.matcha, t: 24 });
  } else {
    if (pakaiSusu) L.push({ k: "susu", warna: WARNA[r.susu], t: r.minuman === "cafe_latte" ? 44 : 36 });
    L.push({ k: "kopi", warna: WARNA.espresso, t: 9 + 8 * r.shot });
  }
  if (r.topping.includes("cheese_foam")) L.push({ k: "foam", warna: WARNA.foam, t: 9 });
  // skala supaya gelas terisi ±88%
  const total = L.reduce((s, x) => s + x.t, 0);
  const skala = 88 / total;
  let bawah = 0;
  return L.map((x) => {
    const lapis = { ...x, bawah, tinggi: x.t * skala };
    bawah += lapis.tinggi;
    return lapis;
  });
}

function gambarGelas(r) {
  const gelas = $("#gelas");
  const isi = $("#isi-gelas");
  const lapisan = hitungLapisan(r);

  gelas.classList.toggle("kosong", !r.minuman);
  gelas.classList.toggle("panas", r.minuman && r.es === "panas");
  gelas.classList.toggle("pakai-krim", r.topping.includes("whipped_cream"));
  gelas.classList.remove("ukuran-kecil", "ukuran-sedang", "ukuran-besar");
  gelas.classList.add(`ukuran-${r.ukuran}`);

  // lapisan cairan (dipakai ulang per kunci supaya transisinya halus)
  const ada = new Map([...isi.querySelectorAll(".lapis")].map((el) => [el.dataset.k, el]));
  lapisan.forEach((l, i) => {
    let el = ada.get(l.k);
    if (!el) {
      el = document.createElement("div");
      el.className = "lapis";
      el.dataset.k = l.k;
      el.style.bottom = `${l.bawah}%`;
      el.style.height = "0%";
      isi.appendChild(el);
    }
    ada.delete(l.k);
    el.style.transitionDelay = `${i * JEDA_LAPIS}ms`;
    el.style.background = l.warna;
    requestAnimationFrame(() => {
      el.style.bottom = `${l.bawah}%`;
      el.style.height = `${l.tinggi}%`;
    });
  });
  for (const el of ada.values()) {
    el.style.transitionDelay = "0ms";
    el.style.height = "0%";
    setTimeout(() => el.remove(), 700);
  }

  // es batu, boba, cincau
  isi.querySelectorAll(".butir").forEach((el) => el.remove());
  const tinggiCair = lapisan.reduce((s, l) => s + l.tinggi, 0);
  const delayButir = lapisan.length * JEDA_LAPIS;
  if (r.minuman && r.es !== "panas") tabur("es", JUMLAH_ES[r.es], tinggiCair * 0.35, tinggiCair - 6, delayButir);
  if (r.topping.includes("boba")) tabur("boba", 14, 2, 18, delayButir);
  if (r.topping.includes("cincau")) tabur("cincau", 9, 2, 20, delayButir);

  $("#ringkasan").textContent = ringkasResep(r);
  $("#harga").textContent = rupiah(hitungHarga(r));
  return Math.max(lapisan.length, 1) * JEDA_LAPIS + 700;
}

function tabur(jenis, jumlah, dari, sampai, delay) {
  const isi = $("#isi-gelas");
  const acak = acakTetap(jenis.length * 97 + jumlah); // posisi acak tapi selalu sama
  for (let i = 0; i < jumlah; i++) {
    const el = document.createElement("span");
    el.className = `butir butir-${jenis}`;
    el.style.left = `${16 + acak() * 64}%`;
    el.style.bottom = `${dari + acak() * Math.max(sampai - dari, 4)}%`;
    el.style.transform = `rotate(${acak() * 50 - 25}deg)`;
    el.style.animationDelay = `${delay + i * 40}ms`;
    isi.appendChild(el);
  }
}

// ---------------------------------------------------------------------------
// 3. Kontrol manual, checkout, log, toast
// ---------------------------------------------------------------------------

function isiPilihan() {
  for (const kunci of ["minuman", "ukuran", "susu", "pemanis", "level_gula", "es"]) {
    const sel = $(`#pil-${kunci}`);
    for (const [nilai, { label }] of Object.entries(MENU[kunci])) sel.add(new Option(label, nilai));
    sel.addEventListener("change", () => racikKopi({ [kunci]: sel.value || null }));
  }
  $("#pil-shot").addEventListener("change", (e) => racikKopi({ shot: Number(e.target.value) }));
  const wadah = $("#pil-topping");
  for (const [nilai, { label, harga }] of Object.entries(MENU.topping)) {
    const lbl = document.createElement("label");
    lbl.innerHTML = `<input type="checkbox" value="${nilai}"> ${label} <small>+${rupiah(harga)}</small>`;
    lbl.querySelector("input").addEventListener("change", () => {
      const dipilih = [...wadah.querySelectorAll("input:checked")].map((x) => x.value);
      racikKopi({ topping: dipilih });
    });
    wadah.appendChild(lbl);
  }
  $("#tombol-kosongkan").addEventListener("click", () => {
    kosongkanGelas();
    catatLog("· kamu mengosongkan gelas", "manual");
  });
}

function sinkronkanKontrol() {
  for (const kunci of ["minuman", "ukuran", "susu", "pemanis", "level_gula", "es"]) $(`#pil-${kunci}`).value = resep[kunci] ?? "";
  $("#pil-shot").value = String(resep.shot);
  $("#pil-topping").querySelectorAll("input").forEach((cb) => (cb.checked = resep.topping.includes(cb.value)));
}

async function prosesCheckout(form, sumber) {
  const data = Object.fromEntries(new FormData(form));
  const p = await kirimPesanan({ nama: data.nama?.trim(), catatan: data.catatan?.trim(), sumber });
  // Kosongkan isian satu per satu. Jangan pakai form.reset(): reset membatalkan tool yang sedang dipanggil agent.
  form.querySelectorAll("input").forEach((el) => (el.value = ""));
  await kosongkanGelas();
  tampilkanToast(`☕ Pesanan #${p.id} untuk ${p.nama} masuk dapur!`);
  catatLog(`✓ pesanan #${p.id} terkirim (${sumber}) → ${p.ringkasan}, ${rupiah(p.harga)}`, "sukses");
  window.dispatchEvent(new CustomEvent("ngopi:checkout", { detail: p }));
  return `Pesanan #${p.id} atas nama ${p.nama} sudah masuk dapur: ${p.ringkasan}. Total ${rupiah(p.harga)}.`;
}

function pasangCheckout() {
  const form = $("#form-checkout");
  form.addEventListener("submit", (e) => {
    e.preventDefault(); // wajib sebelum respondWith
    const sumber = e.agentInvoked ? "WebMCP" : "Manual";
    const hasil = prosesCheckout(form, sumber).catch((err) => {
      tampilkanToast(`⚠ ${err.message}`, true);
      catatLog(`✗ checkout gagal: ${err.message}`, "gagal");
      return `Checkout gagal: ${err.message}`;
    });
    // Kalau yang men-submit adalah agent, kirim hasilnya balik ke agent sebagai output tool.
    if (e.agentInvoked) e.respondWith(hasil);
  });
}

export function catatLog(teks, jenis = "agent") {
  const log = $("#log");
  const li = document.createElement("li");
  li.className = `log-${jenis}`;
  const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  li.textContent = `[${jam}] ${teks}`;
  log.appendChild(li);
  while (log.children.length > 40) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}

let timerToast;
function tampilkanToast(teks, gagal = false) {
  const t = $("#toast");
  t.textContent = teks;
  t.classList.toggle("toast-gagal", gagal);
  t.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => (t.hidden = true), 4000);
}

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

function acakTetap(benih) {
  let s = benih;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

isiPilihan();
pasangCheckout();
gambarGelas(resep);
window.dispatchEvent(new CustomEvent("ngopi:siap", {
  detail: { resep: { ...resep }, lapisan: hitungLapisan(resep), harga: hitungHarga(resep) },
}));
