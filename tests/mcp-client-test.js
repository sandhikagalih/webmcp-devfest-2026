// Tes cepat MCP server tiap studi kasus tanpa Gemini CLI: daftar tool, satu pesanan, dan pesanan yang harus ditolak.
// Jalankan server dulu (npm start), lalu: npm test

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const KASUS = [
  {
    nama: "Ngopi Rek!",
    server: "mcp/ngopi-rek.js",
    pesan: { name: "pesan_kopi", arguments: { nama: "Tes MCP", minuman: "kopi_susu", ukuran: "besar", level_gula: "less", topping: ["boba"] } },
    ditolak: [{ name: "pesan_kopi", arguments: { nama: "Tes", minuman: "teh_tarik" } }],
  },
  {
    nama: "Jinggo, Bli!",
    server: "mcp/jinggo-bli.js",
    pesan: { name: "pesan_jinggo", arguments: { nama: "Tes MCP", paket: "jinggo_ayam", level_pedas: 4, tanpa: ["mi_goreng"], tambahan: ["kerupuk"] } },
    ditolak: [
      { name: "pesan_jinggo", arguments: { nama: "Tes", paket: "nasi_padang" } },
      { name: "pesan_jinggo", arguments: { nama: "Tes", paket: "jinggo_tanpa_daging", tambahan: ["sate_lilit"] } },
    ],
  },
];

let gagal = false;
for (const k of KASUS) {
  const client = new Client({ name: "tes-studi-kasus", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: "node", args: [k.server] }));
  const { tools } = await client.listTools();
  console.log(`\n[${k.nama}] tool tersedia: ${tools.map((t) => t.name).join(", ")}`);

  const hasil = await client.callTool(k.pesan);
  console.log(hasil.isError ? "  GAGAL:" : "  OK:", hasil.content[0].text);
  gagal ||= !!hasil.isError;

  for (const salah of k.ditolak) {
    const r = await client.callTool(salah);
    console.log(`  ditolak (${JSON.stringify(salah.arguments)}):`, r.isError === true);
    gagal ||= r.isError !== true;
  }
  await client.close();
}
process.exit(gagal ? 1 : 0);
