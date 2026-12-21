# Prompt: tambahkan WebMCP ke website kamu

Salin prompt ini ke AI coding assistant kamu (Gemini, Antigravity, Claude, Cursor, dll.), lalu sesuaikan nama tool dengan fitur website kamu.

```text
Tambahkan WebMCP ke halaman ini.
- Pakai document.modelContext.registerTool (bukan navigator.modelContext, itu versi lama).
- Buat tool: cari_produk, tambah_ke_keranjang, lihat_keranjang.
- Tiap tool: name, description yang jelas (anggap description itu prompt untuk agent),
  inputSchema (JSON Schema), dan execute yang memanggil fungsi yang sudah ada di website.
- Kalau WebMCP tidak tersedia di browser, website harus tetap jalan normal.
- Form checkout: tambah atribut toolname & tooldescription, dan toolparamdescription di tiap input.
  Jangan pakai toolautosubmit: pembeli yang klik tombol bayar.
- Di handler submit: panggil preventDefault(), lalu kalau event.agentInvoked true,
  kirim hasilnya ke agent dengan event.respondWith(promise).
- Rujukan: https://developer.chrome.com/docs/ai/webmcp
```

## Prompt untuk mencoba demo Ngopi Rek! (di extension Model Context Tool Inspector)

- "Aku mau es kopi susu besar, gula aren less sugar, extra shot, tambah boba."
- "Eh, gulanya jadi normal aja, terus tambah cheese foam."
- "Ganti jadi matcha latte pakai oat milk, es dikit, whipped cream."
- "Bikinin americano panas tanpa gula, terus checkout atas nama Dhika, catatan meja 7."
- "Menu apa aja yang ada di sini? Rekomendasiin yang paling manis."

## Prompt untuk mencoba demo Jinggo, Bli! (di extension Model Context Tool Inspector)

- "Jinggo ayam satu, pedes level 4, gak pake mi, tambah kerupuk."
- "Eh, sambalnya ganti matah aja, terus nasinya double."
- "Aku vegetarian. Jinggo tanpa daging, sambal matah, makan di sini."
- "Tanpa daging tapi tambah sate lilit ya." (agent akan ditolak oleh tool, lalu menjelaskan kenapa)
- "Bikinin jinggo komplit extra ayam, terus checkout atas nama Komang, catatan meja 3."
- "Menu apa aja yang ada di sini? Rekomendasiin yang paling pedas."
