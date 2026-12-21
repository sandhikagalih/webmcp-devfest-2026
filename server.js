// Server kecil "Studi Kasus WebMCP": menyajikan landing page, website tiap studi kasus,
// dan API pesanan + layar dapur untuk masing-masing. Tanpa framework, cukup Node.js.
// Jalankan: npm start → http://localhost:3000

import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import * as ngopiRek from "./public/ngopi-rek/menu.js";
import * as jinggoBli from "./public/jinggo-bli/menu.js";

try {
  process.loadEnvFile?.(); // baca .env kalau ada (misalnya PORT)
} catch {}

// Daftar studi kasus: folder di public/ + menu & aturannya. Studi kasus baru cukup ditambah di sini.
const KASUS = {
  "ngopi-rek": { nama: "Ngopi Rek!", ikon: "☕", menu: ngopiRek, wajib: "minuman", pesanWajib: "Minuman belum dipilih" },
  "jinggo-bli": { nama: "Jinggo, Bli!", ikon: "🍃", menu: jinggoBli, wajib: "paket", pesanWajib: "Paket jinggo belum dipilih" },
};
for (const k of Object.values(KASUS)) {
  k.pesanan = [];
  k.pendengar = new Set(); // koneksi layar dapur (Server-Sent Events)
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT = fileURLToPath(new URL("./public/", import.meta.url));
const TIPE = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

function kirimJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(data));
}

function siarkan(kasus, event, data) {
  for (const res of kasus.pendengar) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function bacaBody(req) {
  let isi = "";
  for await (const potong of req) isi += potong;
  return isi ? JSON.parse(isi) : {};
}

async function layaniApi(req, res, kasus, jalur) {
  const { MENU, RESEP_AWAL, gabungResep, hitungHarga, ringkasResep } = kasus.menu;

  if (jalur === "menu") return kirimJson(res, 200, MENU);
  if (jalur === "orders" && req.method === "GET") return kirimJson(res, 200, kasus.pesanan);

  if (jalur === "orders" && req.method === "POST") {
    try {
      const body = await bacaBody(req);
      const resep = gabungResep(RESEP_AWAL, body.resep); // aturan menu yang sama dengan website & MCP
      if (!resep[kasus.wajib]) throw new Error(kasus.pesanWajib);
      if (!body.nama) throw new Error("Nama pemesan wajib diisi");
      const baru = {
        id: kasus.pesanan.length + 1,
        nama: String(body.nama).slice(0, 40),
        catatan: String(body.catatan || "").slice(0, 120),
        resep,
        ringkasan: ringkasResep(resep),
        harga: hitungHarga(resep),
        sumber: ["MCP", "WebMCP", "Manual"].includes(body.sumber) ? body.sumber : "Manual",
        waktu: new Date().toISOString(),
      };
      kasus.pesanan.push(baru);
      siarkan(kasus, "pesanan", baru);
      console.log(`${kasus.ikon} [${kasus.nama}] Pesanan #${baru.id} (${baru.sumber}) untuk ${baru.nama}: ${baru.ringkasan}`);
      return kirimJson(res, 201, baru);
    } catch (err) {
      return kirimJson(res, 400, { error: err.message });
    }
  }

  if (jalur === "orders" && req.method === "DELETE") {
    kasus.pesanan.length = 0;
    siarkan(kasus, "reset", {});
    return kirimJson(res, 200, { ok: true });
  }

  if (jalur === "stream") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": "*" });
    res.write("retry: 2000\n\n");
    kasus.pendengar.add(res);
    req.on("close", () => kasus.pendengar.delete(res));
    return;
  }

  return kirimJson(res, 404, { error: "API tidak ditemukan" });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,DELETE", "Access-Control-Allow-Headers": "Content-Type" });
    return res.end();
  }

  // ---------- API per studi kasus: /<studi-kasus>/api/<jalur> ----------
  const api = url.pathname.match(/^\/([\w-]+)\/api\/(\w+)$/);
  if (api && KASUS[api[1]]) return layaniApi(req, res, KASUS[api[1]], api[2]);

  // ---------- File statis ----------
  const file = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    let path = file;
    if ((await stat(path)).isDirectory()) {
      // /ngopi-rek → /ngopi-rek/ supaya alamat relatif (app.js, api/orders) tetap benar
      if (!url.pathname.endsWith("/")) {
        res.writeHead(301, { Location: url.pathname + "/" + url.search });
        return res.end();
      }
      path = join(path, "index.html");
    }
    const isi = await readFile(path);
    res.writeHead(200, { "Content-Type": TIPE[extname(path)] || "application/octet-stream" });
    res.end(isi);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Halaman tidak ditemukan");
  }
});

server.listen(PORT, () => {
  console.log(`\n🧭 Studi Kasus WebMCP jalan di http://localhost:${PORT}`);
  for (const [folder, k] of Object.entries(KASUS)) {
    console.log(`${k.ikon} ${k.nama.padEnd(13)} http://localhost:${PORT}/${folder}/   · dapur: /${folder}/dapur.html`);
  }
  console.log("");
});
