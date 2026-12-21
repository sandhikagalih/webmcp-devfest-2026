// WebMCP "Jinggo, Bli!" — daftar menu (tools) yang kita kasih ke AI agent.
// Imperative API: daftarkan tool lewat JavaScript dengan document.modelContext.registerTool().
// Tool checkout ada di index.html (Declarative API: atribut toolname & tooldescription).

import { MENU, ringkasResep, hitungHarga, rupiah } from "./menu.js";
import { racikJinggo, kosongkanDaun, catatLog, tampilkanToast } from "./app.js";

const status = document.querySelector("#status-webmcp");

if (!("modelContext" in document)) {
  status.textContent = "WebMCP belum aktif di browser ini";
  status.className = "pill pill-merah";
  catatLog("$ WebMCP tidak terdeteksi. Pakai Chrome terbaru + chrome://flags/#enable-webmcp-testing", "gagal");
} else {
  daftarkanTools();
}

async function daftarkanTools() {
  const ctx = document.modelContext;

  // 1) Lihat menu ------------------------------------------------------------
  await ctx.registerTool({
    name: "lihat_menu",
    description:
      "Lihat menu Jinggo, Bli!: paket nasi jinggo beserta isi lauknya, porsi nasi, sambal, level pedas, tambahan, penyajian, harga, dan aturannya. Panggil ini kalau belum yakin pilihan apa saja yang ada.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: async () => {
      catatLog("> agent memanggil lihat_menu()");
      return JSON.stringify({
        ...MENU,
        aturan: [
          "Satu pesanan = satu porsi. Mau lebih dari satu: checkout dulu, lalu racik lagi dari awal.",
          "Paket tanpa daging tidak bisa ditambah sate lilit atau extra ayam.",
          "Lauk yang ada di 'tanpa' tidak bisa sekaligus ada di 'tambahan'.",
          "Tanpa sambal berarti level pedas 0.",
        ],
      });
    },
  });

  // 2) Racik jinggo ----------------------------------------------------------
  await ctx.registerTool({
    name: "racik_jinggo",
    description:
      "Racik satu nasi jinggo di atas daun yang tampil di halaman. Isi semua pilihan sekaligus, atau hanya bagian yang mau diubah (misalnya cuma level_pedas). Daun di layar pembeli langsung berubah. Satu racikan = satu porsi. Panggil ini sebelum checkout_pesanan.",
    inputSchema: {
      type: "object",
      properties: {
        paket: { type: "string", enum: Object.keys(MENU.paket), description: "Paket jinggo. Isi lauknya ada di lihat_menu." },
        porsi_nasi: { type: "string", enum: Object.keys(MENU.porsi_nasi) },
        sambal: { type: "string", enum: Object.keys(MENU.sambal) },
        level_pedas: { type: "integer", minimum: 0, maximum: 5, description: "0 = tidak pedas, 5 = pedas banget" },
        tanpa: {
          type: "array",
          items: { type: "string", enum: Object.keys(MENU.lauk) },
          description: "Lauk dari paket yang tidak mau, misalnya ['mi_goreng']. Kirim daftar lengkap; [] untuk lengkap.",
        },
        tambahan: {
          type: "array",
          items: { type: "string", enum: Object.keys(MENU.tambahan) },
          description: "Daftar tambahan. Kirim daftar lengkap; [] untuk tanpa tambahan.",
        },
        penyajian: { type: "string", enum: Object.keys(MENU.penyajian), description: "dibungkus daun, atau makan di sini" },
      },
    },
    execute: async (input) => {
      catatLog(`> agent memanggil racik_jinggo(${JSON.stringify(input)})`);
      try {
        const r = await racikJinggo(input, "agent");
        const hasil = `Daun sekarang: ${ringkasResep(r)}. Total ${rupiah(hitungHarga(r))}. Lanjutkan dengan checkout_pesanan kalau pembeli sudah setuju.`;
        catatLog(`< ${hasil}`, "hasil");
        return hasil;
      } catch (err) {
        // Validasi tetap jalan walau yang memanggil agent: kirim alasannya supaya agent bisa menjelaskan ke pembeli.
        catatLog(`✗ ditolak: ${err.message}`, "gagal");
        tampilkanToast(`⚠ ${err.message}`, true);
        return `Ditolak, racikan tidak diubah: ${err.message}`;
      }
    },
  });

  // 3) Kosongkan daun --------------------------------------------------------
  await ctx.registerTool({
    name: "kosongkan_daun",
    description: "Buang racikan di atas daun dan mulai dari awal.",
    inputSchema: { type: "object", properties: {} },
    execute: async () => {
      catatLog("> agent memanggil kosongkan_daun()");
      await kosongkanDaun();
      return "Daun sudah kosong lagi.";
    },
  });

  // Log untuk tool declarative (form checkout) supaya terlihat di layar
  ctx.addEventListener?.("toolactivated", (e) => {
    if (e.toolName === "checkout_pesanan") catatLog("> agent mengisi form checkout_pesanan… menunggu kamu klik Pesan");
  });
  ctx.addEventListener?.("toolcancel", (e) => catatLog(`· ${e.toolName} dibatalkan`, "manual"));

  status.textContent = "WebMCP aktif · 4 tool siap";
  status.className = "pill pill-hijau";
  catatLog("$ WebMCP aktif: lihat_menu, racik_jinggo, kosongkan_daun, checkout_pesanan", "info");
}
