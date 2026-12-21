// MCP server "Ngopi Rek!" — tool yang SAMA, tapi "tinggal" di server, bukan di halaman.
// Dipakai dari aplikasi AI seperti Gemini CLI (lihat .gemini/settings.json).
// Ia tidak melihat halaman: pesanan langsung dikirim ke API dapur.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MENU, ringkasResep, hitungHarga, rupiah, gabungResep, RESEP_AWAL } from "../public/ngopi-rek/menu.js";

const API = process.env.NGOPI_API || "http://localhost:3000/ngopi-rek";
const pilihan = (kunci) => z.enum(Object.keys(MENU[kunci]));

const server = new McpServer({ name: "ngopi-rek", version: "1.0.0" });

// 1) Lihat menu --------------------------------------------------------------
server.registerTool(
  "lihat_menu",
  {
    description: "Lihat menu Ngopi Rek!: pilihan minuman, ukuran, susu, pemanis, level gula, es, topping, dan harganya.",
    annotations: { readOnlyHint: true },
  },
  async () => ({ content: [{ type: "text", text: JSON.stringify(MENU) }] })
);

// 2) Pesan kopi ----------------------------------------------------------------
server.registerTool(
  "pesan_kopi",
  {
    description:
      "Pesan minuman di Ngopi Rek! atas nama pembeli. Pesanan langsung masuk ke layar dapur. Isi minuman dan nama; pilihan lain boleh dikosongkan (pakai standar).",
    inputSchema: {
      nama: z.string().describe("Nama pembeli yang dipanggil saat minuman siap"),
      minuman: pilihan("minuman").describe("Jenis minuman"),
      ukuran: pilihan("ukuran").optional(),
      shot: z.number().int().min(1).max(3).optional().describe("Jumlah shot espresso (1-3)"),
      susu: pilihan("susu").optional(),
      pemanis: pilihan("pemanis").optional(),
      level_gula: pilihan("level_gula").optional(),
      es: pilihan("es").optional().describe("panas = tanpa es"),
      topping: z.array(pilihan("topping")).optional(),
      catatan: z.string().optional().describe("Catatan untuk barista, misalnya nomor meja"),
    },
    annotations: { readOnlyHint: false },
  },
  async ({ nama, catatan, ...racikan }) => {
    const resep = gabungResep(RESEP_AWAL, racikan);
    const res = await fetch(`${API}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama, catatan, resep, sumber: "MCP" }),
    });
    const data = await res.json();
    if (!res.ok) return { isError: true, content: [{ type: "text", text: `Gagal memesan: ${data.error}` }] };
    return {
      content: [{ type: "text", text: `Pesanan #${data.id} atas nama ${data.nama} masuk dapur: ${ringkasResep(resep)}. Total ${rupiah(hitungHarga(resep))}.` }],
    };
  }
);

await server.connect(new StdioServerTransport());
console.error(`☕ MCP server Ngopi Rek! siap (API: ${API})`); // stderr: stdout dipakai protokol MCP
