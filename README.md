# { Ngopi Rek! } · demo WebMCP vs MCP

Website pesan es kopi yang bisa diracik **AI agent langsung di halaman**. Dibuat untuk talk **WebMCP 101: Making Your Website Agent-Ready** di DevFest 2026 Surabaya.

Demo ini menunjukkan satu kasus yang sama dengan dua cara:

| | MCP | WebMCP |
| --- | --- | --- |
| Analogi | call center | pramuniaga di toko |
| Tool tinggal di | server (`mcp/server.js`) | halaman website (`public/webmcp.js`, `public/index.html`) |
| Dipakai dari | aplikasi AI, misalnya Gemini CLI | agent di browser, misalnya extension Model Context Tool Inspector |
| Yang dilihat pembeli | tidak ada, pesanan langsung masuk dapur | gelas teracik di depan mata, lalu pembeli klik **Pesan** |

## Isi repo

```
public/ngopi-rek/
  index.html   ← halaman utama + form checkout (Declarative API: toolname & tooldescription)
  webmcp.js    ← daftar tool untuk agent (Imperative API: document.modelContext.registerTool)
  app.js       ← logika website (dipakai tombol manual DAN tool agent)
  menu.js      ← data menu, dipakai bareng oleh website & MCP server
  dapur.html   ← layar dapur: semua pesanan masuk ke sini
mcp/ngopi-rek.js ← MCP server dengan tool yang sama (pesan_kopi)
.gemini/settings.json ← konfigurasi MCP untuk Gemini CLI
prompts/prompt_webmcp.md ← prompt siap pakai untuk AI coding assistant
```

## Cara menjalankan

Butuh **Node.js 20+** dan **Google Chrome** terbaru.

```bash
npm install
npm start
```

Buka `http://localhost:3000/ngopi-rek/` (website) dan `http://localhost:3000/ngopi-rek/dapur.html` (layar dapur).

### 1. Nyalakan WebMCP di Chrome

1. Buka `chrome://flags/#enable-webmcp-testing`, set ke **Enabled**, lalu relaunch Chrome.
2. Refresh halaman Ngopi Rek!. Pojok kanan atas harus tampil **WebMCP aktif · 4 tool siap**.

Untuk website yang sudah online, kamu bisa daftar **origin trial** WebMCP (Chrome 149+) supaya pengunjung tidak perlu menyalakan flag. Tempel tokennya di `<meta http-equiv="origin-trial">` di `index.html`.

### 2. Coba pakai agent (WebMCP)

1. Pasang extension **Model Context Tool Inspector** dari Chrome Web Store.
2. Masukkan **Gemini API key** (gratis dari [Google AI Studio](https://aistudio.google.com/apikey)) di extension.
3. Buka Ngopi Rek!, buka extension, lalu ketik misalnya: *"es kopi susu besar, gula aren less sugar, extra shot, tambah boba"*.
4. Lihat gelas teracik sendiri dan log di panel **agent.log**.
5. Minta checkout: *"checkout atas nama Dhika, meja 7"*. Form terisi otomatis, tapi **kamu** yang klik **Pesan sekarang**.

Prompt lain ada di [`prompts/prompt_webmcp.md`](prompts/prompt_webmcp.md).

### 3. Coba pakai MCP (Gemini CLI)

Pastikan `npm start` masih jalan, lalu di terminal lain, dari folder repo ini:

```bash
npm install -g @google/gemini-cli   # kalau belum ada
gemini
```

Gemini CLI otomatis membaca `.gemini/settings.json`. Ketik `/mcp` untuk memastikan server `ngopi-rek` terhubung, lalu minta:

> pesenin es kopi susu besar gula aren less sugar pakai boba atas nama Andi

Pesanan langsung muncul di layar dapur dengan label **via MCP · terminal**, tanpa membuka website.

Tes MCP server tanpa Gemini CLI: `npm test` (server harus sudah jalan).

## Mode statis (GitHub Pages)

Folder `public/` bisa di-hosting statis, misalnya lewat GitHub Pages (workflow sudah ada di `.github/workflows/pages.yml`). Tanpa server, pesanan disimpan di `localStorage` browser dan layar dapur membacanya dari sana. Bagian MCP hanya jalan di lokal.

## Catatan

- WebMCP masih **eksperimen**: API-nya masih berubah. Tutorial lama (awal 2026) memakai `navigator.modelContext`; versi sekarang `document.modelContext`. Selalu cek [dokumentasi resmi](https://developer.chrome.com/docs/ai/webmcp).
- Jangan pakai `form.reset()` saat agent sedang men-submit form: reset membatalkan tool yang sedang dipanggil. Kosongkan isian satu per satu.

## Belajar lebih lanjut

- [WPU Course (wpucourse.id)](https://wpucourse.id/) — belajar Web Development dan AI Engineering lebih lanjut
- [WebMCP — Chrome for Developers](https://developer.chrome.com/docs/ai/webmcp)
- [When to use WebMCP and MCP](https://developer.chrome.com/docs/ai/webmcp/compare-mcp)
- [webmcp.org](https://webmcp.org/) — panduan komunitas
- [Awesome WebMCP](https://github.com/GoogleChromeLabs/webmcp-tools/blob/main/AWESOME_WEBMCP.md) — 50+ demo siap dicoba
- [What is the Model Context Protocol?](https://modelcontextprotocol.io/docs/getting-started/intro)

---

Dibuat oleh [Sandhika Galih](https://sandhikagalih.id) untuk DevFest 2026 Surabaya · #janganlupatitikkoma
