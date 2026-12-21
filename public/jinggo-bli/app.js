// Logika website "Jinggo, Bli!" — dipakai manusia (tombol) DAN agent (lewat webmcp.js).
// Prinsipnya: tool WebMCP cukup memanggil fungsi yang sudah ada di sini.

import { MENU, RESEP_AWAL, gabungResep, hitungHarga, ringkasResep, laukDiDaun, rupiah } from "./menu.js";

let resep = baru();
const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------------------
// 1. Fungsi inti yang dipakai bareng oleh tombol manual & tool WebMCP
// ---------------------------------------------------------------------------

/** Racik jinggo di atas daun. Mengembalikan resep baru setelah animasinya selesai. */
export async function racikJinggo(perubahan, oleh = "kamu") {
  const hasil = gabungResep(resep, perubahan); // melempar Error kalau melanggar aturan menu
  if (!hasil.paket) hasil.paket = "jinggo_ayam"; // racik tanpa paket = jinggo ayam
  resep = hasil;
  tampilkanRingkasan(resep);
  sinkronkanKontrol();
  if (oleh === "kamu") catatLog(`· kamu mengubah racikan → ${ringkasResep(resep)}`, "manual");
  // Panggung 3D mengisi detail.durasi (ms) supaya agent baru dapat jawaban setelah animasinya selesai.
  const ev = new CustomEvent("jinggo:racik", {
    detail: { resep: { ...resep }, perubahan, oleh, daun: laukDiDaun(resep), harga: hitungHarga(resep), durasi: 900 },
  });
  window.dispatchEvent(ev);
  await jeda(ev.detail.durasi);
  return { ...resep };
}

export async function kosongkanDaun() {
  resep = baru();
  tampilkanRingkasan(resep);
  sinkronkanKontrol();
  window.dispatchEvent(new CustomEvent("jinggo:kosongkan", { detail: { resep: { ...resep } } }));
  await jeda(600);
  return { ...resep };
}

export const ambilResep = () => ({ ...resep });

/** Kirim pesanan ke dapur. Kalau server tidak ada (mis. GitHub Pages), simpan di localStorage. */
export async function kirimPesanan({ nama, catatan, sumber }) {
  if (!resep.paket) throw new Error("Daun masih kosong. Racik jinggonya dulu (tool racik_jinggo).");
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
  let daftar = [];
  try { daftar = JSON.parse(localStorage.getItem("jinggo-bli-pesanan") || "[]"); } catch {}
  const pesanan = { id: daftar.length + 1, nama, catatan, sumber, resep: r, ringkasan: ringkasResep(r), harga: hitungHarga(r), waktu: new Date().toISOString() };
  daftar.push(pesanan);
  try { localStorage.setItem("jinggo-bli-pesanan", JSON.stringify(daftar)); } catch {} // penyimpanan bisa diblokir browser; pesanan tetap jalan
  return pesanan;
}

function baru() {
  return { ...RESEP_AWAL, tanpa: [], tambahan: [] };
}

// ---------------------------------------------------------------------------
// 2. Ringkasan & fallback 2D (kalau WebGL tidak tersedia)
// ---------------------------------------------------------------------------

function tampilkanRingkasan(r) {
  $("#ringkasan").textContent = ringkasResep(r);
  $("#harga").textContent = rupiah(hitungHarga(r));
  gambarDaun2D(r);
}

function gambarDaun2D(r) {
  const { lauk } = laukDiDaun(r);
  $("#daun-2d").classList.toggle("kosong", !r.paket);
  const ul = $("#lauk-2d");
  ul.innerHTML = "";
  const isi = [...lauk.map((l) => MENU.lauk[l]?.label || MENU.tambahan[l]?.label), r.paket && r.sambal !== "tanpa" ? `${MENU.sambal[r.sambal].label} 🌶${r.level_pedas}` : null].filter(Boolean);
  isi.forEach((teks, i) => {
    const li = document.createElement("li");
    li.textContent = teks;
    li.style.setProperty("--a", `${(360 / isi.length) * i - 90}deg`);
    li.style.animationDelay = `${i * 80}ms`;
    ul.appendChild(li);
  });
}

// ---------------------------------------------------------------------------
// 3. Kontrol manual, checkout, log, toast
// ---------------------------------------------------------------------------

/** Tombol manual: rapikan pilihan yang bertabrakan dulu, baru racik. Agent tidak dibantu begini: ia dapat pesan error. */
export async function racikManual(perubahan) {
  const p = { ...perubahan };
  const paket = MENU.paket[p.paket || resep.paket];
  let tambahan = p.tambahan ?? resep.tambahan;
  let tanpa = p.tanpa ?? resep.tanpa;
  if (paket?.tanpa_daging) tambahan = tambahan.filter((t) => !MENU.tambahan[t].daging);
  if (p.tanpa) tambahan = tambahan.filter((t) => !tanpa.includes(MENU.tambahan[t].lauk));
  if (p.tambahan) tanpa = tanpa.filter((l) => !p.tambahan.some((t) => MENU.tambahan[t].lauk === l));
  // kirim hanya bagian yang berubah, supaya callout & sorotan di layar tepat
  if (p.tambahan || String(tambahan) !== String(resep.tambahan)) p.tambahan = tambahan;
  if (p.tanpa || String(tanpa) !== String(resep.tanpa)) p.tanpa = tanpa;
  try {
    return await racikJinggo(p);
  } catch (err) {
    tampilkanToast(`⚠ ${err.message}`, true);
    catatLog(`✗ ${err.message}`, "gagal");
    sinkronkanKontrol();
  }
}

function isiPilihan() {
  for (const kunci of ["paket", "porsi_nasi", "sambal", "penyajian"]) {
    const sel = $(`#pil-${kunci}`);
    for (const [nilai, { label }] of Object.entries(MENU[kunci])) sel.add(new Option(label, nilai));
    sel.addEventListener("change", () => racikManual({ [kunci]: sel.value || null }));
  }
  $("#pil-level_pedas").addEventListener("change", (e) => racikManual({ level_pedas: Number(e.target.value) }));
  pasangCentang("tanpa", MENU.lauk);
  pasangCentang("tambahan", MENU.tambahan);
  $("#tombol-kosongkan").addEventListener("click", () => {
    kosongkanDaun();
    catatLog("· kamu mengosongkan daun", "manual");
  });
}

function pasangCentang(kunci, daftar) {
  const wadah = $(`#pil-${kunci}`);
  for (const [nilai, { label, harga }] of Object.entries(daftar)) {
    const lbl = document.createElement("label");
    lbl.innerHTML = `<input type="checkbox" value="${nilai}"> ${label} ${harga ? `<small>+${rupiah(harga)}</small>` : ""}`;
    lbl.querySelector("input").addEventListener("change", () => {
      const dipilih = [...wadah.querySelectorAll("input:checked")].map((x) => x.value);
      racikManual({ [kunci]: dipilih });
    });
    wadah.appendChild(lbl);
  }
}

function sinkronkanKontrol() {
  for (const kunci of ["paket", "porsi_nasi", "sambal", "penyajian"]) $(`#pil-${kunci}`).value = resep[kunci] ?? "";
  $("#pil-level_pedas").value = String(resep.level_pedas);
  for (const kunci of ["tanpa", "tambahan"]) {
    $(`#pil-${kunci}`).querySelectorAll("input").forEach((cb) => (cb.checked = resep[kunci].includes(cb.value)));
  }
}

async function prosesCheckout(form, sumber) {
  const data = Object.fromEntries(new FormData(form));
  const p = await kirimPesanan({ nama: data.nama?.trim(), catatan: data.catatan?.trim(), sumber });
  // Kosongkan isian satu per satu. Jangan pakai form.reset(): reset membatalkan tool yang sedang dipanggil agent.
  form.querySelectorAll("input").forEach((el) => (el.value = ""));
  // Racikan di layar dibiarkan untuk animasi bungkus; pesanan berikutnya mulai dari daun baru.
  resep = baru();
  sinkronkanKontrol();
  $("#ringkasan").textContent = `Pesanan #${p.id} a.n. ${p.nama} ${p.resep.penyajian === "makan_di_sini" ? "siap disajikan" : "sudah dibungkus"}. Racik lagi untuk pesanan berikutnya.`;
  $("#harga").textContent = rupiah(p.harga);
  const ikon = p.resep.penyajian === "makan_di_sini" ? "🍽️" : "🍃";
  tampilkanToast(`${ikon} Pesanan #${p.id} untuk ${p.nama} masuk dapur!`);
  catatLog(`✓ pesanan #${p.id} terkirim (${sumber}) → ${p.ringkasan}, ${rupiah(p.harga)}`, "sukses");
  window.dispatchEvent(new CustomEvent("jinggo:checkout", { detail: p }));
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
export function tampilkanToast(teks, gagal = false) {
  const t = $("#toast");
  t.textContent = teks;
  t.classList.toggle("toast-gagal", gagal);
  t.hidden = false;
  clearTimeout(timerToast);
  timerToast = setTimeout(() => (t.hidden = true), 4000);
}

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));

isiPilihan();
pasangCheckout();
tampilkanRingkasan(resep);
window.dispatchEvent(new CustomEvent("jinggo:siap", { detail: { resep: { ...resep }, harga: 0 } }));
