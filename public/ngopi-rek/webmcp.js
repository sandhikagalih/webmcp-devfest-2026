// WebMCP "Ngopi Rek!" — daftar menu (tools) yang kita kasih ke AI agent.
// Imperative API: daftarkan tool lewat JavaScript dengan document.modelContext.registerTool().
// Tool checkout ada di index.html (Declarative API: atribut toolname & tooldescription).

import { MENU, ringkasResep, hitungHarga, rupiah } from "./menu.js";
import { racikKopi, kosongkanGelas, catatLog } from "./app.js";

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
      "Lihat menu Ngopi Rek!: pilihan minuman, ukuran, susu, pemanis, level gula, es, topping, dan harganya. Panggil ini kalau belum yakin pilihan apa saja yang ada.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: async () => {
      catatLog("> agent memanggil lihat_menu()");
      return JSON.stringify(MENU);
    },
  });

  // 2) Racik kopi ------------------------------------------------------------
  await ctx.registerTool({
    name: "racik_kopi",
    description:
      "Racik minuman di gelas yang tampil di halaman. Isi semua pilihan sekaligus, atau hanya bagian yang mau diubah (misalnya cuma level_gula). Gelas langsung berubah di layar pembeli. Panggil ini sebelum checkout_pesanan.",
    inputSchema: {
      type: "object",
      properties: {
        minuman: { type: "string", enum: Object.keys(MENU.minuman), description: "Jenis minuman" },
        ukuran: { type: "string", enum: Object.keys(MENU.ukuran) },
        shot: { type: "integer", minimum: 1, maximum: 3, description: "Jumlah shot espresso (1-3)" },
        susu: { type: "string", enum: Object.keys(MENU.susu) },
        pemanis: { type: "string", enum: Object.keys(MENU.pemanis) },
        level_gula: { type: "string", enum: Object.keys(MENU.level_gula) },
        es: { type: "string", enum: Object.keys(MENU.es), description: "panas = tanpa es" },
        topping: {
          type: "array",
          items: { type: "string", enum: Object.keys(MENU.topping) },
          description: "Daftar topping. Kirim daftar lengkap; [] untuk tanpa topping.",
        },
      },
    },
    execute: async (input) => {
      catatLog(`> agent memanggil racik_kopi(${JSON.stringify(input)})`);
      const r = await racikKopi(input, "agent");
      const hasil = `Gelas sekarang: ${ringkasResep(r)}. Total ${rupiah(hitungHarga(r))}. Lanjutkan dengan checkout_pesanan kalau pembeli sudah setuju.`;
      catatLog(`< ${hasil}`, "hasil");
      return hasil;
    },
  });

  // 3) Kosongkan gelas -------------------------------------------------------
  await ctx.registerTool({
    name: "kosongkan_gelas",
    description: "Buang isi gelas dan mulai racik dari awal.",
    inputSchema: { type: "object", properties: {} },
    execute: async () => {
      catatLog("> agent memanggil kosongkan_gelas()");
      await kosongkanGelas();
      return "Gelas sudah kosong lagi.";
    },
  });

  // Log untuk tool declarative (form checkout) supaya terlihat di layar
  ctx.addEventListener?.("toolactivated", (e) => {
    if (e.toolName === "checkout_pesanan") catatLog("> agent mengisi form checkout_pesanan… menunggu kamu klik Pesan");
  });
  ctx.addEventListener?.("toolcancel", (e) => catatLog(`· ${e.toolName} dibatalkan`, "manual"));

  status.textContent = "WebMCP aktif · 4 tool siap";
  status.className = "pill pill-hijau";
  catatLog("$ WebMCP aktif: lihat_menu, racik_kopi, kosongkan_gelas, checkout_pesanan", "info");
}
