// MCP server "Jinggo, Bli!" — tool yang SAMA, tapi "tinggal" di server, bukan di halaman.
// Dipakai dari aplikasi AI seperti Gemini CLI (lihat .gemini/settings.json).
// Ia tidak melihat halaman: pesanan langsung dikirim ke API dapur.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MENU, ringkasResep, hitungHarga, rupiah, gabungResep, RESEP_AWAL } from "../public/jinggo-bli/menu.js";

const API = process.env.JINGGO_API || "http://localhost:3000/jinggo-bli";
const pilihan = (kunci) => z.enum(Object.keys(MENU[kunci]));
const gagal = (teks) => ({ isError: true, content: [{ type: "text", text: teks }] });

const server = new McpServer({ name: "jinggo-bli", version: "1.0.0" });

// 1) Lihat menu --------------------------------------------------------------
server.registerTool(
  "lihat_menu",
  {
    description: "Lihat menu Jinggo, Bli!: paket nasi jinggo beserta isi lauknya, porsi nasi, sambal, level pedas, tambahan, penyajian, dan harganya.",
    annotations: { readOnlyHint: true },
  },
  async () => ({ content: [{ type: "text", text: JSON.stringify(MENU) }] })
);

// 2) Pesan jinggo --------------------------------------------------------------
server.registerTool(
  "pesan_jinggo",
  {
    description:
      "Pesan satu nasi jinggo di Jinggo, Bli! atas nama pembeli. Pesanan langsung masuk ke layar dapur. Isi paket dan nama; pilihan lain boleh dikosongkan (pakai standar). Mau lebih dari satu porsi: panggil lagi per porsi.",
    inputSchema: {
      nama: z.string().describe("Nama pembeli, ditulis di label bungkusan"),
      paket: pilihan("paket").describe("Paket jinggo"),
      porsi_nasi: pilihan("porsi_nasi").optional(),
      sambal: pilihan("sambal").optional(),
      level_pedas: z.number().int().min(0).max(5).optional().describe("0 = tidak pedas, 5 = pedas banget"),
      tanpa: z.array(pilihan("lauk")).optional().describe("Lauk dari paket yang tidak mau"),
      tambahan: z.array(pilihan("tambahan")).optional(),
      penyajian: pilihan("penyajian").optional().describe("dibungkus daun, atau makan di sini"),
      catatan: z.string().optional().describe("Catatan untuk dapur, misalnya nomor meja"),
    },
    annotations: { readOnlyHint: false },
  },
  async ({ nama, catatan, ...racikan }) => {
    let resep;
    try {
      resep = gabungResep(RESEP_AWAL, racikan); // aturan menu yang sama dengan website
    } catch (err) {
      return gagal(`Pesanan ditolak: ${err.message}`);
    }
    const res = await fetch(`${API}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama, catatan, resep, sumber: "MCP" }),
    }).catch(() => null);
    if (!res) return gagal(`Dapur tidak bisa dihubungi di ${API}. Sudah jalankan npm start?`);
    const data = await res.json();
    if (!res.ok) return gagal(`Gagal memesan: ${data.error}`);
    return {
      content: [{ type: "text", text: `Pesanan #${data.id} atas nama ${data.nama} masuk dapur: ${ringkasResep(resep)}. Total ${rupiah(hitungHarga(resep))}.` }],
    };
  }
);

await server.connect(new StdioServerTransport());
console.error(`🍃 MCP server Jinggo, Bli! siap (API: ${API})`); // stderr: stdout dipakai protokol MCP
