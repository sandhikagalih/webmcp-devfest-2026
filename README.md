# { Studi Kasus WebMCP } · DevFest 2026

Dua warung, satu pola: website yang tetap enak dipakai manusia, sekaligus bisa diracik **AI agent langsung di halaman** lewat WebMCP. Tiap studi kasus dibuat untuk talk Sandhika Galih di DevFest 2026, satu untuk tiap kota.

![Landing page Studi Kasus WebMCP](docs/screenshot-landing.png)

| | ☕ Ngopi Rek! | 🍃 Jinggo, Bli! |
| --- | --- | --- |
| Event | DevFest Surabaya 2026 (GDG Surabaya) | DevFest Bali 2026 (GDG Bali) |
| Talk | WebMCP 101: Making Your Website Agent-Ready | Intro to WebMCP: Building Websites That AI Agents Understand |
| Studi kasus | agent meracik es kopi 3D | agent meracik nasi jinggo 3D, dibungkus daun saat pembeli klik **Pesan** |
| Folder | `public/ngopi-rek/` | `public/jinggo-bli/` |
| Tool WebMCP | `lihat_menu`, `racik_kopi`, `kosongkan_gelas`, `checkout_pesanan` | `lihat_menu`, `racik_jinggo`, `kosongkan_daun`, `checkout_pesanan` |
| MCP server | `mcp/ngopi-rek.js` (`pesan_kopi`) | `mcp/jinggo-bli.js` (`pesan_jinggo`) |

Tiap studi kasus menunjukkan satu kasus yang sama dengan dua cara:

| | MCP | WebMCP |
| --- | --- | --- |
| Analogi | call center | pramuniaga di toko |
| Tool tinggal di | server (`mcp/*.js`) | halaman website (`webmcp.js`, `index.html`) |
| Dipakai dari | aplikasi AI, misalnya Gemini CLI | agent di browser, misalnya extension Model Context Tool Inspector |
| Yang dilihat pembeli | tidak ada, pesanan langsung masuk dapur | pesanan teracik di depan mata, lalu pembeli klik **Pesan** |

## Isi repo

```
public/
  index.html, landing.css  ← landing page: pilih studi kasus
  ngopi-rek/               ← website Ngopi Rek! + layar dapur (dapur.html)
  jinggo-bli/              ← website Jinggo, Bli! + layar dapur (dapur.html)
  vendor/three/            ← Three.js r170, dipakai bareng (demo tetap jalan walau wifi venue lemot)
  assets/                  ← gambar kartu di landing page
mcp/
  ngopi-rek.js             ← MCP server Ngopi Rek! (pesan_kopi)
  jinggo-bli.js            ← MCP server Jinggo, Bli! (pesan_jinggo)
server.js                  ← satu server untuk semua: website, API pesanan, layar dapur
.gemini/settings.json      ← kedua MCP server untuk Gemini CLI
.env.example               ← contoh .env (API key Gemini dari AI Studio)
prompts/prompt_webmcp.md   ← prompt siap pakai untuk AI coding assistant + contoh prompt demo
```

Di dalam folder tiap studi kasus polanya sama: `index.html` (form checkout = Declarative API), `webmcp.js` (tool untuk agent = Imperative API), `app.js` (logika website, dipakai tombol manual **dan** tool agent), `menu.js` (data menu + aturannya, dipakai bareng website & MCP server), dan `dapur.html`.

## Cara menjalankan

Butuh **Node.js 20+** dan **Google Chrome** terbaru.

```bash
npm install
cp .env.example .env    # isi GEMINI_API_KEY dengan API key dari Google AI Studio
npm start
```

| Halaman | Alamat |
| --- | --- |
| Landing page | `http://localhost:3000` |
| Ngopi Rek! | `http://localhost:3000/ngopi-rek/` · dapur: `/ngopi-rek/dapur.html` |
| Jinggo, Bli! | `http://localhost:3000/jinggo-bli/` · dapur: `/jinggo-bli/dapur.html` |

Antrean dapur tiap studi kasus terpisah.

### Satu API key untuk semua

Kode website dan MCP server tidak memakai API key. Key dari [Google AI Studio](https://aistudio.google.com/apikey) dipakai oleh agent-nya:

- **Gemini CLI** (ronde MCP) membaca `GEMINI_API_KEY` dari file `.env` di root repo ini, untuk kedua studi kasus.
- **Model Context Tool Inspector** (ronde WebMCP) menyimpan key di pengaturan extension. Cukup diisi sekali, berlaku untuk kedua halaman.

File `.env` sudah masuk `.gitignore`, jadi key tidak ikut ter-commit.

### 1. Nyalakan WebMCP di Chrome

1. Buka `chrome://flags/#enable-webmcp-testing`, set ke **Enabled**, lalu relaunch Chrome.
2. Buka salah satu studi kasus. Pojok kanan atas harus tampil **WebMCP aktif · 4 tool siap**.

Untuk website yang sudah online, kamu bisa daftar **origin trial** WebMCP (Chrome 149+) supaya pengunjung tidak perlu menyalakan flag. Tempel tokennya di `<meta http-equiv="origin-trial">` di `index.html` studi kasusnya.

### 2. Coba pakai agent (WebMCP)

1. Pasang extension **Model Context Tool Inspector** dari Chrome Web Store, lalu isi Gemini API key-nya.
2. Buka studi kasus, buka extension, lalu ketik misalnya:
   - Ngopi Rek!: *"es kopi susu besar, gula aren less sugar, extra shot, tambah boba"*
   - Jinggo, Bli!: *"jinggo ayam, pedes level 4, gak pake mi, tambah kerupuk"*
3. Lihat pesanan teracik sendiri dan log di panel **agent.log**.
4. Minta checkout: *"checkout atas nama Komang, meja 3"*. Form terisi otomatis, tapi **kamu** yang klik **Pesan sekarang**.

Prompt lain ada di [`prompts/prompt_webmcp.md`](prompts/prompt_webmcp.md).

### 3. Coba pakai MCP (Gemini CLI)

Pastikan `npm start` masih jalan, lalu di terminal lain, dari folder repo ini:

```bash
npm install -g @google/gemini-cli   # kalau belum ada
npm run gemini:jinggo               # atau: npm run gemini:ngopi
```

Kedua MCP server terdaftar di `.gemini/settings.json`. Script di atas menjalankan `gemini` dengan **satu** server saja (`--allowed-mcp-server-names`), supaya `lihat_menu` milik dua warung tidak tertukar saat demo. Ketik `/mcp` untuk memastikan server terhubung, lalu minta misalnya:

> pesenin jinggo komplit nasi double, sambal matah level 3, tambah kerupuk, atas nama Ketut

Pesanan langsung muncul di layar dapur dengan label **via MCP · terminal**, tanpa membuka website.

Tes kedua MCP server tanpa Gemini CLI: `npm test` (server harus sudah jalan).

## ☕ Ngopi Rek! (DevFest Surabaya 2026)

Agent meracik es kopi di gelas 3D: minuman, ukuran, shot espresso, susu, pemanis, level gula, es, dan topping (boba, cincau, cheese foam, whipped cream). Pilihan yang tidak masuk akal dirapikan oleh `menu.js`, misalnya americano otomatis tanpa susu.

## 🍃 Jinggo, Bli! (DevFest Bali 2026)

Agent meracik satu nasi jinggo di atas daun pisang. Saat pembeli klik **Pesan**, daunnya melipat jadi bungkusan, ditusuk lidi, dan diberi label nama.

| Pilihan | Nilai |
| --- | --- |
| `paket` | `jinggo_ayam` · `jinggo_telur` · `jinggo_komplit` · `jinggo_tanpa_daging` |
| `porsi_nasi` | `setengah` · `biasa` · `double` |
| `sambal` | `sambal_merah` · `sambal_matah` · `tanpa` |
| `level_pedas` | 0–5 (jumlah cabai rawit di daun) |
| `tanpa` | lauk dari paket yang tidak mau, misalnya `mi_goreng` |
| `tambahan` | `sate_lilit` · `extra_ayam` · `extra_telur` · `kerupuk` · `kacang` |
| `penyajian` | `dibungkus` (daun dilipat + label nama) · `makan_di_sini` (bendera nama di nasi) |

Aturan yang dicek di `menu.js`, baik untuk tombol manual, WebMCP, maupun MCP:

- Satu racikan = satu porsi. Mau beli lebih dari satu: checkout dulu, lalu racik lagi dari awal.
- Paket tanpa daging tidak bisa ditambah sate lilit atau extra ayam. Kalau agent mencoba, tool menolak dan memberi alasannya.
- Lauk yang ada di `tanpa` tidak bisa sekaligus ada di `tambahan`.
- Tanpa sambal berarti level pedas 0.

Harga di kedua menu hanya contoh untuk demo.

## Mode statis (GitHub Pages)

Folder `public/` bisa di-hosting statis lewat GitHub Pages (workflow ada di `.github/workflows/pages.yml`; aktifkan di **Settings → Pages → Source: GitHub Actions**). Landing page tampil di `https://sandhikagalih.github.io/webmcp-devfest-2026/`, kedua studi kasus di subfolder masing-masing. Tanpa server, pesanan disimpan di `localStorage` browser dan layar dapur membacanya dari sana. Bagian MCP hanya jalan di lokal.

## Menambah studi kasus baru

1. Salin salah satu folder studi kasus di `public/`, ganti menu, tampilan, dan nama tool-nya.
2. Daftarkan foldernya di objek `KASUS` di `server.js`.
3. Tambahkan MCP server di `mcp/` dan daftarkan di `.gemini/settings.json`.
4. Tambahkan kartunya di `public/index.html`.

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

Dibuat oleh [Sandhika Galih](https://sandhikagalih.id) untuk DevFest 2026 Surabaya & Bali · #janganlupatitikkoma
